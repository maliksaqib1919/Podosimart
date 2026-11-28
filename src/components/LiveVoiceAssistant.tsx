import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Globe,
  Loader2,
  Lock,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Play,
  Send,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Volume2,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useStore } from '../context/StoreContext';
import {
  ASSISTANT_VOICE_PROFILES,
  CUSTOMER_PROFILES,
} from '../data/seed';
import {
  getAntiCancelStrings,
  getAssistantGreetingSample,
  getVoiceCancelledBackToOrderLine,
  getVoiceVerificationReadback,
  getVoiceVerifiedConfirmationLine,
  getVoiceWrongPinRetryLine,
} from '../i18n/translations';
import type {
  AssistantVoiceName,
  PaymentMethod,
  VoiceCallState,
} from '../types';
import { sendAssistantTurnWithAI } from '../utils/aiClient';
import {
  createBrowserSpeechRecognizer,
  ensureUnlockedAudioContext,
  float32ToPcm16Base64,
  pcm16Base64ToFloat32,
  playHumanSpeech,
  speakIncomingOrderHinglish,
  stopHumanSpeech,
  unlockSpeechAudio,
  type SpeechRecognitionLike,
} from '../utils/audio';
import {
  doesTranscriptMatchPin,
  isCancelIntentPhrase,
  isCheckoutIntentPhrase,
  isRemoveItemIntentPhrase,
  parseHinglishCartLocal,
} from '../utils/hinglishParser';
import { AssistantAvatar } from './AssistantAvatar';

interface LiveTranscriptEntry {
  id: number;
  speaker: 'user' | 'assistant';
  text: string;
}

interface LiveVoiceAssistantProps {
  open: boolean;
  onClose: () => void;
}

type ConnectionPhase = 'idle' | 'connecting' | 'connected' | 'error';

function generateVoicePin(): string {
  // Random 2-digit PIN between 12 and 98 (avoiding 00/10/11 speech ambiguities)
  return String(Math.floor(12 + Math.random() * 87));
}

/**
 * Fraud-Resistant Multilingual Real-Human AI Voice Assistant (Nayan, Meera, Vikram).
 * Enforces a strict 3-state machine:
 *   1. TAKING_ORDER          — Add/remove items; casual "okay/haan" NEVER places an order.
 *   2. AWAITING_VERIFICATION — Displays Final Order Confirmation Card + random 2-digit Voice PIN + full audio readback.
 *   3. CONFIRMED_LOCKED      — Locks only on spoken matching PIN or explicit Verify & Lock button, then auto-ends cleanly.
 */
export function LiveVoiceAssistant({ open, onClose }: LiveVoiceAssistantProps) {
  const {
    activeTab,
    setActiveTab,
    setFocusedOrderId,
    setTrackingOrderId,
    subscribedStores,
    settings,
    serverAIStatus,
    updateSettings,
    routedCartLines,
    shopRoutingGroups,
    cartItemCount,
    cartSubtotal,
    addMultipleToCart,
    updateCartQty,
    placeOrder,
    getProfileTrust,
    isProfileHighCancelRisk,
    showToast,
  } = useStore();
  const { language, languageMeta, speechLang, t } = useLanguage();
  const antiCancel = useMemo(() => getAntiCancelStrings(language), [language]);

  const role: 'merchant' | 'customer' = activeTab === 'merchant' ? 'merchant' : 'customer';

  const activeProfile = useMemo(
    () =>
      CUSTOMER_PROFILES.find((p) => p.id === settings.defaultProfileId) ??
      CUSTOMER_PROFILES[0],
    [settings.defaultProfileId],
  );
  const profileTrust = getProfileTrust(activeProfile.id);
  const isHighCancelRisk = isProfileHighCancelRisk(activeProfile.id);
  const canUseKhata = activeProfile.verified && !isHighCancelRisk;

  const rawSelectedVoice: AssistantVoiceName = settings.assistantVoice ?? 'Puck';
  const selectedVoice: AssistantVoiceName =
    rawSelectedVoice === 'Zephyr' ? 'Kore' : rawSelectedVoice;
  const activeVoiceProfile = useMemo(
    () =>
      ASSISTANT_VOICE_PROFILES.find((p) => p.voiceName === selectedVoice) ??
      ASSISTANT_VOICE_PROFILES[0],
    [selectedVoice],
  );

  // Strict 2-Step Verification State Machine
  const [callState, setCallState] = useState<VoiceCallState>('TAKING_ORDER');
  const [verificationPin, setVerificationPin] = useState<string | null>(null);
  const [wrongPinAttempts, setWrongPinAttempts] = useState<number>(0);
  const [voicePaymentMethod, setVoicePaymentMethod] = useState<PaymentMethod>(() =>
    canUseKhata ? 'KHATA' : 'COD',
  );

  useEffect(() => {
    if (!canUseKhata && voicePaymentMethod === 'KHATA') {
      setVoicePaymentMethod('COD');
    }
  }, [canUseKhata, voicePaymentMethod]);

  const [phase, setPhase] = useState<ConnectionPhase>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [isModelSpeaking, setIsModelSpeaking] = useState(false);
  const [isBrowserListening, setIsBrowserListening] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const [isPreviewingVoice, setIsPreviewingVoice] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [transcripts, setTranscripts] = useState<LiveTranscriptEntry[]>([]);
  const [quickText, setQuickText] = useState('');

  // Lifecycle & non-blocking teardown refs (never rely on stale state inside callbacks)
  const isCallActiveRef = useRef<boolean>(false);
  const isEndingCallRef = useRef<boolean>(false);
  const isOrderConfirmedRef = useRef<boolean>(false);
  const handsFreeCallRef = useRef<boolean>(false);
  const wsReadyRef = useRef<boolean>(false);
  const callStageRef = useRef<'TAKING_ORDER' | 'AWAITING_PIN' | 'ORDER_PLACED'>('TAKING_ORDER');
  const activePinRef = useRef<string | null>(null);
  const wrongPinAttemptsRef = useRef<number>(0);
  const isModelSpeakingRef = useRef<boolean>(false);
  const suppressWsMicRef = useRef<boolean>(false);
  const speechTimeoutRef = useRef<number | null>(null);
  const pinListenFallbackTimerRef = useRef<number | null>(null);
  const pinRestartTimerRef = useRef<number | null>(null);
  const wsConnectTimeoutRef = useRef<number | null>(null);
  const handsFreeRestartTimerRef = useRef<number | null>(null);
  const handsFreeSpeakFallbackRef = useRef<number | null>(null);
  const wsEchoReleaseTimerRef = useRef<number | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const mutedRef = useRef<boolean>(false);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeOutputSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const liveUserBufferRef = useRef<string>('');
  const liveOutputBufferRef = useRef<string>('');
  const liveTurnAddedQtyRef = useRef<Record<string, number>>({});
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  // Fresh value refs for callbacks
  const languageRef = useRef(language);
  const speechLangRef = useRef(speechLang);
  const personaRef = useRef(activeVoiceProfile);
  const cartCountRef = useRef(cartItemCount);
  const cartSubtotalRef = useRef(cartSubtotal);
  const shopGroupsCountRef = useRef(shopRoutingGroups.length);
  const placeOrderRef = useRef(placeOrder);
  const activeProfileRef = useRef(activeProfile);
  const voicePaymentRef = useRef<PaymentMethod>(canUseKhata ? voicePaymentMethod : 'COD');
  const isHighCancelRiskRef = useRef(isHighCancelRisk);
  const voiceAlertsEnabledRef = useRef(settings.voiceAlertsEnabled);
  const serverLiveAvailableRef = useRef<boolean>(Boolean(serverAIStatus.serverLiveAvailable));
  const serverStatusCheckedRef = useRef<boolean>(Boolean(serverAIStatus.checked));
  const translationsRef = useRef(t);
  const antiCancelRef = useRef(antiCancel);
  const onCloseRef = useRef(onClose);

  mutedRef.current = muted;
  languageRef.current = language;
  speechLangRef.current = speechLang;
  personaRef.current = activeVoiceProfile;
  cartCountRef.current = cartItemCount;
  cartSubtotalRef.current = cartSubtotal;
  shopGroupsCountRef.current = shopRoutingGroups.length;
  placeOrderRef.current = placeOrder;
  activeProfileRef.current = activeProfile;
  voicePaymentRef.current = canUseKhata ? voicePaymentMethod : 'COD';
  isHighCancelRiskRef.current = isHighCancelRisk;
  voiceAlertsEnabledRef.current = settings.voiceAlertsEnabled;
  serverLiveAvailableRef.current = Boolean(serverAIStatus.serverLiveAvailable);
  serverStatusCheckedRef.current = Boolean(serverAIStatus.checked);
  translationsRef.current = t;
  antiCancelRef.current = antiCancel;
  onCloseRef.current = onClose;

  const cartSummaryText = useMemo(() => {
    if (routedCartLines.length === 0) return 'Cart is currently empty';
    return (
      routedCartLines
        .map((l) => `${l.quantity}x ${l.product.name} (₹${l.lineTotal})`)
        .join(', ') + ` | Total ₹${cartSubtotal}`
    );
  }, [routedCartLines, cartSubtotal]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcripts]);

  const stopBrowserRecognitionOnly = useCallback(() => {
    try {
      if (pinListenFallbackTimerRef.current !== null) {
        window.clearTimeout(pinListenFallbackTimerRef.current);
        pinListenFallbackTimerRef.current = null;
      }
      if (pinRestartTimerRef.current !== null) {
        window.clearTimeout(pinRestartTimerRef.current);
        pinRestartTimerRef.current = null;
      }
      if (handsFreeRestartTimerRef.current !== null) {
        window.clearTimeout(handsFreeRestartTimerRef.current);
        handsFreeRestartTimerRef.current = null;
      }
      if (handsFreeSpeakFallbackRef.current !== null) {
        window.clearTimeout(handsFreeSpeakFallbackRef.current);
        handsFreeSpeakFallbackRef.current = null;
      }
    } catch {
      pinListenFallbackTimerRef.current = null;
      pinRestartTimerRef.current = null;
      handsFreeRestartTimerRef.current = null;
      handsFreeSpeakFallbackRef.current = null;
    }
    try {
      const rec = recognitionRef.current;
      if (rec) {
        rec.onresult = null;
        rec.onerror = null;
        rec.onend = null;
        try {
          rec.abort?.();
        } catch {
          // Ignore abort errors
        }
        try {
          rec.stop();
        } catch {
          // Ignore stop errors
        }
      }
    } catch {
      // Ignore
    }
    recognitionRef.current = null;
    setIsBrowserListening(false);
  }, []);

  const stopLiveInputHardware = useCallback(() => {
    stopBrowserRecognitionOnly();

    try {
      if (processorRef.current) {
        processorRef.current.onaudioprocess = null;
        processorRef.current.disconnect();
      }
    } catch {
      // Ignore
    }
    processorRef.current = null;

    try {
      if (sourceNodeRef.current) {
        sourceNodeRef.current.disconnect();
      }
    } catch {
      // Ignore
    }
    sourceNodeRef.current = null;

    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => {
          try {
            track.stop();
          } catch {
            // Ignore track stop errors
          }
        });
      }
    } catch {
      // Ignore
    }
    streamRef.current = null;

    try {
      if (inputCtxRef.current) {
        const ctx = inputCtxRef.current;
        inputCtxRef.current = null;
        void ctx.close().catch(() => {});
      }
    } catch {
      inputCtxRef.current = null;
    }

    try {
      if (wsRef.current) {
        const ws = wsRef.current;
        wsRef.current = null;
        ws.onopen = null;
        ws.onmessage = null;
        ws.onerror = null;
        ws.onclose = null;
        if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
          ws.close();
        }
      }
    } catch {
      wsRef.current = null;
    }
  }, [stopBrowserRecognitionOnly]);

  const stopAllPlayback = useCallback(() => {
    try {
      if (wsEchoReleaseTimerRef.current !== null) {
        window.clearTimeout(wsEchoReleaseTimerRef.current);
        wsEchoReleaseTimerRef.current = null;
      }
    } catch {
      wsEchoReleaseTimerRef.current = null;
    }
    try {
      stopHumanSpeech();
    } catch {
      // Ignore
    }
    try {
      for (const node of activeOutputSourcesRef.current) {
        try {
          node.onended = null;
          node.stop();
        } catch {
          // Ignore already stopped sources
        }
      }
      activeOutputSourcesRef.current.clear();
    } catch {
      // Ignore
    }
    try {
      if (outputCtxRef.current) {
        nextStartTimeRef.current = outputCtxRef.current.currentTime;
      } else {
        nextStartTimeRef.current = 0;
      }
    } catch {
      nextStartTimeRef.current = 0;
    }
    isModelSpeakingRef.current = false;
    setIsModelSpeaking(false);
  }, []);

  /**
   * Safe, strictly non-blocking teardown of all mic, speech recognition,
   * speech synthesis, WebAudio contexts, timers, and Gemini Live WebSocket.
   */
  const cleanupCallResources = useCallback(() => {
    isEndingCallRef.current = true;
    isCallActiveRef.current = false;
    handsFreeCallRef.current = false;
    wsReadyRef.current = false;
    suppressWsMicRef.current = false;

    try {
      if (speechTimeoutRef.current !== null) {
        window.clearTimeout(speechTimeoutRef.current);
        speechTimeoutRef.current = null;
      }
      if (wsConnectTimeoutRef.current !== null) {
        window.clearTimeout(wsConnectTimeoutRef.current);
        wsConnectTimeoutRef.current = null;
      }
      if (handsFreeRestartTimerRef.current !== null) {
        window.clearTimeout(handsFreeRestartTimerRef.current);
        handsFreeRestartTimerRef.current = null;
      }
      if (handsFreeSpeakFallbackRef.current !== null) {
        window.clearTimeout(handsFreeSpeakFallbackRef.current);
        handsFreeSpeakFallbackRef.current = null;
      }
    } catch {
      speechTimeoutRef.current = null;
      wsConnectTimeoutRef.current = null;
      handsFreeRestartTimerRef.current = null;
      handsFreeSpeakFallbackRef.current = null;
    }

    stopLiveInputHardware();
    stopAllPlayback();

    try {
      if (outputCtxRef.current) {
        const outCtx = outputCtxRef.current;
        outputCtxRef.current = null;
        void outCtx.close().catch(() => {});
      }
    } catch {
      outputCtxRef.current = null;
    }

    liveUserBufferRef.current = '';
    liveOutputBufferRef.current = '';
    liveTurnAddedQtyRef.current = {};
  }, [stopLiveInputHardware, stopAllPlayback]);

  /**
   * Immediately closes call UI FIRST so the app never freezes or hangs,
   * then releases every audio/speech/WebSocket resource safely.
   */
  const endCall = useCallback(
    (closeModal = true) => {
      isEndingCallRef.current = true;
      isCallActiveRef.current = false;
      handsFreeCallRef.current = false;
      wsReadyRef.current = false;
      callStageRef.current = 'TAKING_ORDER';
      activePinRef.current = null;
      wrongPinAttemptsRef.current = 0;

      // Immediately update UI state FIRST so UI responds in 0ms
      setCallState('TAKING_ORDER');
      setVerificationPin(null);
      setWrongPinAttempts(0);
      setPhase('idle');
      setIsBrowserListening(false);
      setIsModelSpeaking(false);
      setIsThinking(false);
      setIsPlacingOrder(false);
      setMicLevel(0);
      setMuted(false);

      if (closeModal) {
        onCloseRef.current();
      }

      // Tear down hardware/audio/network resources safely without blocking UI
      cleanupCallResources();
    },
    [cleanupCallResources],
  );

  // Reset state machine when modal opens, clean up on close/unmount
  useEffect(() => {
    if (open) {
      isEndingCallRef.current = false;
      isOrderConfirmedRef.current = false;
      suppressWsMicRef.current = false;
      callStageRef.current = 'TAKING_ORDER';
      activePinRef.current = null;
      wrongPinAttemptsRef.current = 0;
      setCallState('TAKING_ORDER');
      setVerificationPin(null);
      setWrongPinAttempts(0);
      setErrorMsg(null);
      setIsPlacingOrder(false);
    } else {
      cleanupCallResources();
      callStageRef.current = 'TAKING_ORDER';
      activePinRef.current = null;
      wrongPinAttemptsRef.current = 0;
      setCallState('TAKING_ORDER');
      setVerificationPin(null);
      setWrongPinAttempts(0);
      setPhase('idle');
      setIsBrowserListening(false);
      setIsModelSpeaking(false);
      setIsThinking(false);
      setIsPlacingOrder(false);
      setMicLevel(0);
    }
    return () => {
      cleanupCallResources();
    };
  }, [open, cleanupCallResources]);

  const appendTranscript = useCallback(
    (speaker: 'user' | 'assistant', chunk: string, mergeWithLast = false) => {
      const clean = chunk.trim();
      if (!clean) return;
      setTranscripts((prev) => {
        const last = prev[prev.length - 1];
        if (mergeWithLast && last && last.speaker === speaker) {
          return [
            ...prev.slice(0, -1),
            {
              ...last,
              text: `${last.text} ${clean}`.replace(/\s+/g, ' ').trim(),
            },
          ];
        }
        return [...prev, { id: Date.now() + Math.random(), speaker, text: clean }];
      });
    },
    [],
  );

  const speakAssistantLine = useCallback(
    (line: string, _preferFast = false, onFinished?: () => void) => {
      if (isEndingCallRef.current) {
        onFinished?.();
        return;
      }
      // Strictly pause/stop SpeechRecognition BEFORE generating/playing AI audio to eliminate mobile echo loop
      stopBrowserRecognitionOnly();
      stopAllPlayback();
      isModelSpeakingRef.current = true;
      setIsModelSpeaking(true);
      void playHumanSpeech(line, {
        voiceName: personaRef.current.voiceName,
        style: personaRef.current.stylePrompt,
        lang: speechLangRef.current,
        appLanguage: languageRef.current,
        preferPreviewTts: true,
        onComplete: () => {
          isModelSpeakingRef.current = false;
          if (!isEndingCallRef.current) {
            setIsModelSpeaking(false);
            onFinished?.();
          }
        },
      });
    },
    [stopAllPlayback, stopBrowserRecognitionOnly],
  );

  // Forward refs to allow mutually recursive hands-free listeners + turns without stale closures
  const startHandsFreePinListenerRef = useRef<() => boolean>(() => false);
  const startHandsFreeOrderListenerRef = useRef<() => boolean>(() => false);
  const processUserUtteranceRef = useRef<(rawText: string, speakReply?: boolean) => Promise<void>>(
    async () => {},
  );

  /**
   * Speaks an assistant line via Gemini TTS WAV/AudioContext and, if the user is in continuous
   * Hands-Free Call Mode, keeps SpeechRecognition strictly paused until audio `onended` fires,
   * then resumes listening after a short acoustic echo-settle delay.
   */
  const speakLineWithHandsFreeResume = useCallback(
    (line: string, preferFast = false) => {
      stopBrowserRecognitionOnly();
      if (isEndingCallRef.current || isOrderConfirmedRef.current) return;

      let resumed = false;
      const resumeIfHandsFree = (fromFallback = false) => {
        if (resumed) return;
        resumed = true;
        if (handsFreeSpeakFallbackRef.current !== null) {
          window.clearTimeout(handsFreeSpeakFallbackRef.current);
          handsFreeSpeakFallbackRef.current = null;
        }
        if (fromFallback && isModelSpeakingRef.current) {
          stopAllPlayback();
        }
        if (
          handsFreeCallRef.current &&
          !isEndingCallRef.current &&
          !isOrderConfirmedRef.current &&
          !mutedRef.current &&
          callStageRef.current === 'TAKING_ORDER'
        ) {
          // 320ms mobile acoustic echo-settle delay after audio `onended` before reopening mic
          handsFreeRestartTimerRef.current = window.setTimeout(() => {
            startHandsFreeOrderListenerRef.current();
          }, 320);
        }
      };

      // Generous ceiling so Gemini TTS fetch + full playback never gets cut off early
      const fallbackMs = Math.min(18000, Math.max(9500, line.length * 130));
      handsFreeSpeakFallbackRef.current = window.setTimeout(
        () => resumeIfHandsFree(true),
        fallbackMs,
      );
      speakAssistantLine(line, preferFast, () => resumeIfHandsFree(false));
    },
    [speakAssistantLine, stopAllPlayback, stopBrowserRecognitionOnly],
  );

  /**
   * Return cleanly from AWAITING_PIN -> TAKING_ORDER without placing any order.
   */
  const cancelVerificationBackToOrder = useCallback(
    (customSpokenLine?: string) => {
      if (isOrderConfirmedRef.current || isEndingCallRef.current) return;
      stopBrowserRecognitionOnly();
      suppressWsMicRef.current = false;
      callStageRef.current = 'TAKING_ORDER';
      activePinRef.current = null;
      wrongPinAttemptsRef.current = 0;
      setCallState('TAKING_ORDER');
      setVerificationPin(null);
      setWrongPinAttempts(0);

      const line = customSpokenLine ?? getVoiceCancelledBackToOrderLine(languageRef.current);
      appendTranscript('assistant', line);
      if (handsFreeCallRef.current) {
        speakLineWithHandsFreeResume(line, true);
      } else {
        speakAssistantLine(line, true);
      }
    },
    [appendTranscript, speakAssistantLine, speakLineWithHandsFreeResume, stopBrowserRecognitionOnly],
  );

  /**
   * Step A: Transition TAKING_ORDER -> AWAITING_PIN.
   * Generates a random 2-digit Voice PIN, renders Final Order Confirmation Card,
   * reads back the summary + PIN in the active language, and AUTOMATICALLY starts
   * hands-free SpeechRecognition right after speaking (plus a fallback timer).
   */
  const enterVerificationState = useCallback(
    (overrideCount?: number, overrideSubtotal?: number) => {
      if (
        isOrderConfirmedRef.current ||
        isEndingCallRef.current ||
        callStageRef.current === 'ORDER_PLACED'
      ) {
        return;
      }

      if (isHighCancelRiskRef.current) {
        const blockedMsg = antiCancelRef.current.voiceCheckoutBlockedMsg;
        setErrorMsg(blockedMsg);
        appendTranscript('assistant', blockedMsg);
        speakAssistantLine(blockedMsg, true);
        return;
      }

      const effectiveCount = overrideCount ?? cartCountRef.current;
      const effectiveSubtotal = overrideSubtotal ?? cartSubtotalRef.current;

      if (effectiveCount <= 0) {
        const emptyPrompt = translationsRef.current.assistant.emptyCartConfirmPrompt;
        appendTranscript('assistant', emptyPrompt);
        speakAssistantLine(emptyPrompt, true);
        return;
      }

      // Stop any prior listening so assistant's own voice reading the PIN cannot self-trigger
      stopBrowserRecognitionOnly();
      suppressWsMicRef.current = true;
      liveUserBufferRef.current = '';
      liveOutputBufferRef.current = '';
      liveTurnAddedQtyRef.current = {};

      const pin = generateVoicePin();
      callStageRef.current = 'AWAITING_PIN';
      activePinRef.current = pin;
      wrongPinAttemptsRef.current = 0;

      setCallState('AWAITING_VERIFICATION');
      setVerificationPin(pin);
      setWrongPinAttempts(0);
      setErrorMsg(null);

      const readbackLine = getVoiceVerificationReadback(
        languageRef.current,
        effectiveCount,
        effectiveSubtotal,
        pin,
      );
      appendTranscript('assistant', readbackLine);

      let startedListening = false;
      const beginListeningForPin = (fromFallback = false) => {
        if (startedListening) return;
        startedListening = true;
        if (pinListenFallbackTimerRef.current !== null) {
          window.clearTimeout(pinListenFallbackTimerRef.current);
          pinListenFallbackTimerRef.current = null;
        }
        if (fromFallback && isModelSpeakingRef.current) {
          // Stop any stuck TTS cleanly before opening the mic so echo cannot self-trigger
          stopAllPlayback();
        }
        if (
          isEndingCallRef.current ||
          isOrderConfirmedRef.current ||
          callStageRef.current !== 'AWAITING_PIN'
        ) {
          suppressWsMicRef.current = false;
          return;
        }
        // 320ms mobile acoustic echo-settle delay after audio `onended`, then open SpeechRecognition
        pinRestartTimerRef.current = window.setTimeout(() => {
          const startedLocalRec = startHandsFreePinListenerRef.current();
          // Keep WS mic suppressed while browser SpeechRecognition is active (avoids double-trigger);
          // if SpeechRecognition is unavailable/blocked, seamlessly fall back to WS inputTranscript
          suppressWsMicRef.current = startedLocalRec;
        }, 320);
      };

      // Generous fallback timer so Gemini TTS fetch + full PIN readback never gets cut off early
      const fallbackMs = Math.min(18000, Math.max(10000, readbackLine.length * 130));
      pinListenFallbackTimerRef.current = window.setTimeout(
        () => beginListeningForPin(true),
        fallbackMs,
      );
      speakAssistantLine(readbackLine, false, () => beginListeningForPin(false));
    },
    [appendTranscript, speakAssistantLine, stopAllPlayback, stopBrowserRecognitionOnly],
  );

  /**
   * Step C: Transition AWAITING_PIN -> ORDER_PLACED.
   * Triggered ONLY when spoken 2-digit PIN matches locally (`doesTranscriptMatchPin`)
   * OR user clicks the backup "Verify & Lock Order (PIN)" button.
   * Calls the EXACT shared `placeOrder()` function, saves to state + localStorage +
   * custom order event, clears cart, speaks 1-sentence confirmation, auto-ends call
   * non-blockingly (3s fallback), opens Live Delivery Tracker, and fires Merchant alert.
   */
  const triggerVerifiedOrderPlacement = useCallback(() => {
    if (isOrderConfirmedRef.current || isEndingCallRef.current) return;
    if (callStageRef.current !== 'AWAITING_PIN') return;

    if (isHighCancelRiskRef.current) {
      setErrorMsg(antiCancelRef.current.voiceCheckoutBlockedMsg);
      return;
    }

    if (shopGroupsCountRef.current === 0 && cartCountRef.current === 0) {
      cancelVerificationBackToOrder(translationsRef.current.assistant.emptyCartConfirmPrompt);
      return;
    }

    const usedPin = activePinRef.current ?? undefined;

    // Immediately lock stage ref so it can NEVER double-fire
    callStageRef.current = 'ORDER_PLACED';
    isOrderConfirmedRef.current = true;
    isCallActiveRef.current = false;
    suppressWsMicRef.current = false;
    setCallState('CONFIRMED_LOCKED');
    setIsPlacingOrder(true);
    setIsBrowserListening(false);

    // Ensure shared Web Audio context stays unlocked for the upcoming Merchant Voice Alert
    ensureUnlockedAudioContext();

    // Stop mic/recognition/WS input immediately so nothing interrupts confirmation
    stopLiveInputHardware();
    stopAllPlayback();

    const placedOrder = placeOrderRef.current(
      activeProfileRef.current,
      voicePaymentRef.current,
      {
        suppressVoiceAlert: true,
        verificationMethod: 'Voice PIN Verified',
        isVerifiedOrder: true,
        voicePinUsed: usedPin,
      },
    );

    if (!placedOrder) {
      isOrderConfirmedRef.current = false;
      callStageRef.current = 'TAKING_ORDER';
      activePinRef.current = null;
      setCallState('TAKING_ORDER');
      setVerificationPin(null);
      setIsPlacingOrder(false);
      appendTranscript('assistant', translationsRef.current.assistant.emptyCartConfirmPrompt);
      return;
    }

    const confirmSentence = getVoiceVerifiedConfirmationLine(
      languageRef.current,
      placedOrder.id,
    );
    appendTranscript('assistant', confirmSentence);

    let finalized = false;
    const finishAndOpenTracker = () => {
      if (finalized) return;
      finalized = true;

      try {
        if (speechTimeoutRef.current !== null) {
          window.clearTimeout(speechTimeoutRef.current);
          speechTimeoutRef.current = null;
        }
      } catch {
        speechTimeoutRef.current = null;
      }

      endCall(true);

      showToast(
        `${translationsRef.current.assistant.orderPlacedToastTitle} (${antiCancelRef.current.voiceVerifiedBadge})`,
        `#${placedOrder.id} · ${translationsRef.current.assistant.orderPlacedToastSub}`,
        'emerald',
      );
      setActiveTab('customer');
      setFocusedOrderId(placedOrder.id);
      setTrackingOrderId(placedOrder.id);

      // Fire the natural Merchant (Dukaandar) Voice Alert cleanly right after the call closes
      if (voiceAlertsEnabledRef.current && placedOrder.splits[0]) {
        const firstSplit = placedOrder.splits[0];
        const activeLang = languageRef.current;
        const activeSpeechLang = speechLangRef.current;
        window.setTimeout(() => {
          speakIncomingOrderHinglish(
            placedOrder,
            firstSplit,
            activeSpeechLang,
            'Kore',
            activeLang,
          );
        }, 300);
      }
    };

    // Safety fallback so endCall() always triggers cleanly after Gemini TTS finishes or times out
    speechTimeoutRef.current = window.setTimeout(finishAndOpenTracker, 7500);

    void playHumanSpeech(confirmSentence, {
      voiceName: personaRef.current.voiceName,
      style: personaRef.current.stylePrompt,
      lang: speechLangRef.current,
      appLanguage: languageRef.current,
      preferPreviewTts: true,
      onComplete: finishAndOpenTracker,
    });
  }, [
    appendTranscript,
    cancelVerificationBackToOrder,
    endCall,
    setActiveTab,
    setFocusedOrderId,
    setTrackingOrderId,
    showToast,
    stopAllPlayback,
    stopLiveInputHardware,
  ]);

  /**
   * Step B: Local spoken/typed PIN verification while in AWAITING_PIN.
   * Intercepts BEFORE Gemini — matches PIN -> ORDER_PLACED; cancel/nahi -> TAKING_ORDER;
   * wrong PIN retries once (and restarts hands-free listening), or returns to TAKING_ORDER after 2 misses.
   */
  const handleVerificationTurn = useCallback(
    (text: string) => {
      const expectedPin = activePinRef.current;
      if (!expectedPin || callStageRef.current !== 'AWAITING_PIN') {
        cancelVerificationBackToOrder();
        return;
      }

      if (isCancelIntentPhrase(text)) {
        cancelVerificationBackToOrder();
        return;
      }

      if (doesTranscriptMatchPin(text, expectedPin)) {
        triggerVerifiedOrderPlacement();
        return;
      }

      // Wrong PIN or unrelated phrase during verification — NEVER place order
      const nextAttempts = wrongPinAttemptsRef.current + 1;
      wrongPinAttemptsRef.current = nextAttempts;
      setWrongPinAttempts(nextAttempts);

      if (nextAttempts >= 2) {
        const returnLine = getVoiceWrongPinRetryLine(languageRef.current, expectedPin, true);
        cancelVerificationBackToOrder(returnLine);
      } else {
        stopBrowserRecognitionOnly();
        suppressWsMicRef.current = true;
        const retryLine = getVoiceWrongPinRetryLine(languageRef.current, expectedPin, false);
        appendTranscript('assistant', retryLine);

        let restarted = false;
        const resumePinListening = (fromFallback = false) => {
          if (restarted) return;
          restarted = true;
          if (pinListenFallbackTimerRef.current !== null) {
            window.clearTimeout(pinListenFallbackTimerRef.current);
            pinListenFallbackTimerRef.current = null;
          }
          if (fromFallback && isModelSpeakingRef.current) {
            stopAllPlayback();
          }
          if (
            !isEndingCallRef.current &&
            !isOrderConfirmedRef.current &&
            callStageRef.current === 'AWAITING_PIN'
          ) {
            pinRestartTimerRef.current = window.setTimeout(() => {
              const startedLocalRec = startHandsFreePinListenerRef.current();
              suppressWsMicRef.current = startedLocalRec;
            }, 320);
          } else {
            suppressWsMicRef.current = false;
          }
        };

        const retryFallbackMs = Math.min(16000, Math.max(9000, retryLine.length * 130));
        pinListenFallbackTimerRef.current = window.setTimeout(
          () => resumePinListening(true),
          retryFallbackMs,
        );
        speakAssistantLine(retryLine, false, () => resumePinListening(false));
      }
    },
    [
      appendTranscript,
      cancelVerificationBackToOrder,
      speakAssistantLine,
      stopAllPlayback,
      stopBrowserRecognitionOnly,
      triggerVerifiedOrderPlacement,
    ],
  );

  /**
   * Automatically starts and keeps SpeechRecognition actively listening while in AWAITING_PIN,
   * intercepting EVERY interim and final transcript locally via `doesTranscriptMatchPin`.
   * Never opens while AI audio is playing (`isModelSpeakingRef.current`).
   */
  const startHandsFreePinListener = useCallback((): boolean => {
    if (
      isEndingCallRef.current ||
      isOrderConfirmedRef.current ||
      isModelSpeakingRef.current ||
      callStageRef.current !== 'AWAITING_PIN' ||
      !activePinRef.current
    ) {
      return false;
    }
    if (recognitionRef.current) return true;

    const recognizer = createBrowserSpeechRecognizer(speechLangRef.current);
    if (!recognizer) return false;

    recognizer.lang = speechLangRef.current;
    recognizer.continuous = false;
    recognizer.interimResults = true;
    recognitionRef.current = recognizer;
    isCallActiveRef.current = true;
    setIsBrowserListening(true);

    let captured = '';
    let resolvedLocally = false;

    recognizer.onresult = (event) => {
      if (
        isEndingCallRef.current ||
        isOrderConfirmedRef.current ||
        callStageRef.current !== 'AWAITING_PIN'
      ) {
        return;
      }

      let combined = '';
      let hasFinal = false;
      for (let i = 0; i < event.results.length; i += 1) {
        combined += event.results[i][0].transcript;
        if (event.results[i].isFinal) hasFinal = true;
      }
      captured = combined.trim();
      setQuickText(captured);

      const expectedPin = activePinRef.current;
      // INTERCEPT IMMEDIATELY ON INTERIM OR FINAL MATCH — ZERO MANUAL CLICK NEEDED
      if (expectedPin && doesTranscriptMatchPin(captured, expectedPin)) {
        resolvedLocally = true;
        setQuickText('');
        stopBrowserRecognitionOnly();
        appendTranscript('user', captured);
        triggerVerifiedOrderPlacement();
        return;
      }

      if (hasFinal && isCancelIntentPhrase(captured)) {
        resolvedLocally = true;
        setQuickText('');
        stopBrowserRecognitionOnly();
        appendTranscript('user', captured);
        cancelVerificationBackToOrder();
      }
    };

    recognizer.onerror = (event) => {
      setIsBrowserListening(false);
      if (recognitionRef.current === recognizer) {
        recognitionRef.current = null;
      }
      if (
        !resolvedLocally &&
        !isEndingCallRef.current &&
        !isOrderConfirmedRef.current &&
        callStageRef.current === 'AWAITING_PIN'
      ) {
        if (event.error === 'no-speech' || event.error === 'network') {
          // Browser simply timed out waiting for user speech — keep listening smoothly
          pinRestartTimerRef.current = window.setTimeout(() => {
            const restarted = startHandsFreePinListenerRef.current();
            suppressWsMicRef.current = restarted;
          }, 280);
        } else {
          // Hardware/permission error (e.g. audio-capture conflict with Live WS mic) — fall back to WS
          suppressWsMicRef.current = false;
        }
      }
    };

    recognizer.onend = () => {
      setIsBrowserListening(false);
      if (recognitionRef.current === recognizer) {
        recognitionRef.current = null;
      }
      if (
        resolvedLocally ||
        isEndingCallRef.current ||
        isOrderConfirmedRef.current ||
        callStageRef.current !== 'AWAITING_PIN'
      ) {
        return;
      }

      const finalSpoken = captured.trim();
      setQuickText('');
      if (finalSpoken) {
        appendTranscript('user', finalSpoken);
        handleVerificationTurn(finalSpoken);
      } else if (!isModelSpeakingRef.current) {
        // Auto-restart hands-free listening if no speech was captured yet
        pinRestartTimerRef.current = window.setTimeout(() => {
          const restarted = startHandsFreePinListenerRef.current();
          suppressWsMicRef.current = restarted;
        }, 260);
      }
    };

    try {
      recognizer.start();
      return true;
    } catch {
      setIsBrowserListening(false);
      if (recognitionRef.current === recognizer) {
        recognitionRef.current = null;
      }
      return false;
    }
  }, [
    appendTranscript,
    cancelVerificationBackToOrder,
    handleVerificationTurn,
    stopBrowserRecognitionOnly,
    triggerVerifiedOrderPlacement,
  ]);

  startHandsFreePinListenerRef.current = startHandsFreePinListener;

  const scheduleOutputAudioChunk = useCallback((base64Pcm: string) => {
    if (isEndingCallRef.current || !isCallActiveRef.current) return;
    const outCtx = outputCtxRef.current;
    if (!outCtx) return;
    if (outCtx.state === 'suspended') {
      void outCtx.resume().catch(() => {});
    }

    try {
      const float32 = pcm16Base64ToFloat32(base64Pcm);
      if (float32.length === 0) return;

      const audioBuffer = outCtx.createBuffer(1, float32.length, 24000);
      audioBuffer.copyToChannel(float32 as unknown as Float32Array<ArrayBuffer>, 0);

      const src = outCtx.createBufferSource();
      src.buffer = audioBuffer;

      const gainNode = outCtx.createGain();
      const now = outCtx.currentTime;
      const isFreshBurst = nextStartTimeRef.current <= now + 0.005;
      const startAt = isFreshBurst ? now + 0.04 : nextStartTimeRef.current;
      nextStartTimeRef.current = startAt + audioBuffer.duration;

      if (isFreshBurst) {
        gainNode.gain.setValueAtTime(0.001, startAt);
        gainNode.gain.linearRampToValueAtTime(1.0, startAt + 0.008);
      } else {
        gainNode.gain.setValueAtTime(1.0, startAt);
      }

      src.connect(gainNode);
      gainNode.connect(outCtx.destination);

      if (wsEchoReleaseTimerRef.current !== null) {
        window.clearTimeout(wsEchoReleaseTimerRef.current);
        wsEchoReleaseTimerRef.current = null;
      }

      activeOutputSourcesRef.current.add(src);
      isModelSpeakingRef.current = true;
      suppressWsMicRef.current = true;
      setIsModelSpeaking(true);

      src.onended = () => {
        activeOutputSourcesRef.current.delete(src);
        if (activeOutputSourcesRef.current.size === 0 && !isEndingCallRef.current) {
          isModelSpeakingRef.current = false;
          setIsModelSpeaking(false);
          // Hold WS mic briefly after audio finishes to prevent mobile speaker echo feedback
          wsEchoReleaseTimerRef.current = window.setTimeout(() => {
            wsEchoReleaseTimerRef.current = null;
            if (
              activeOutputSourcesRef.current.size === 0 &&
              !isEndingCallRef.current &&
              callStageRef.current === 'TAKING_ORDER'
            ) {
              suppressWsMicRef.current = false;
            }
          }, 280);
        }
      };

      src.start(startAt);
    } catch {
      // Ignore malformed PCM frames cleanly
    }
  }, []);

  /**
   * Process a user message from Voice Mic, Quick Chips, or Text Input in the selected language.
   * Strictly respects the 3-state machine:
   * - In AWAITING_VERIFICATION: only accepts matching 2-digit PIN or cancel.
   * - In TAKING_ORDER: adds/removes items; casual "okay/haan/theek hai" NEVER places an order;
   *   explicit checkout intent transitions ONLY to AWAITING_VERIFICATION (never directly places).
   */
  const processUserUtterance = useCallback(
    async (rawText: string, speakReply = true) => {
      const text = rawText.trim();
      if (!text || isEndingCallRef.current || isOrderConfirmedRef.current) return;

      // Pause active browser recognition while processing & speaking so the mic never hears itself
      stopBrowserRecognitionOnly();
      appendTranscript('user', text);

      // STATE 2: AWAITING_PIN — intercept strictly BEFORE Gemini
      if (callStageRef.current === 'AWAITING_PIN') {
        handleVerificationTurn(text);
        return;
      }

      // STATE 1: TAKING_ORDER
      const localItems = parseHinglishCartLocal(text).items;
      const isRemoveIntent = isRemoveItemIntentPhrase(text);

      if (role === 'customer' && localItems.length > 0) {
        if (isRemoveIntent) {
          for (const item of localItems) {
            updateCartQty(item.productId, -item.quantity);
          }
        } else {
          addMultipleToCart(localItems);
        }
      }

      // STRICT checkout intent check — casual words like "okay", "haan", "theek hai" return FALSE
      const wantsCheckout = role === 'customer' && isCheckoutIntentPhrase(text);
      const pendingAddedCount =
        !isRemoveIntent ? localItems.reduce((acc, i) => acc + i.quantity, 0) : 0;

      if (wantsCheckout && (cartCountRef.current > 0 || pendingAddedCount > 0)) {
        // Wait 140ms so React cart/subtotal state flushes before reading back total & PIN
        window.setTimeout(() => {
          enterVerificationState();
        }, 140);
        return;
      }

      // If Gemini Live WebSocket is active, forward directly over WS
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        try {
          wsRef.current.send(JSON.stringify({ text }));
          return;
        } catch {
          // Fall through to structured assistant-turn endpoint
        }
      }

      setIsThinking(true);
      try {
        const turn = await sendAssistantTurnWithAI(
          {
            text,
            role,
            personaName: activeVoiceProfile.personaName,
            language: languageRef.current,
            cartSummary: cartSummaryText,
            cartCount: cartCountRef.current + pendingAddedCount,
          },
          settings.aiMode,
        );

        if (isEndingCallRef.current || isOrderConfirmedRef.current) return;

        // Avoid double-adding if localItems already updated cart
        if (role === 'customer' && localItems.length === 0 && turn.items.length > 0 && !isRemoveIntent) {
          addMultipleToCart(turn.items);
        }

        const totalCartAfterTurn =
          cartCountRef.current +
          pendingAddedCount +
          (localItems.length === 0 && !isRemoveIntent
            ? turn.items.reduce((acc, i) => acc + i.quantity, 0)
            : 0);

        // HARD SAFETY GUARD: If user expressed checkout OR Gemini flagged confirmation/prematurely said order placed,
        // ALWAYS enter Step 2 (AWAITING_PIN) — NEVER claim order is placed in TAKING_ORDER!
        const replyClaimsPlaced =
          /(?:order\s+(?:is\s+)?(?:placed|confirmed|booked)|order\s+place\s+ho\s+gaya|ऑर्डर\s+प्लेस\s+हो\s+गया|ऑर्डर\s+कन्फर्म\s+हो\s+गया)/i.test(
            turn.reply || '',
          );

        if (
          role === 'customer' &&
          totalCartAfterTurn > 0 &&
          (isCheckoutIntentPhrase(text) || turn.isOrderConfirmation || replyClaimsPlaced)
        ) {
          window.setTimeout(() => {
            enterVerificationState();
          }, 80);
          return;
        }

        if (turn.reply) {
          appendTranscript('assistant', turn.reply);
          if (speakReply) {
            if (handsFreeCallRef.current) {
              speakLineWithHandsFreeResume(turn.reply, true);
            } else {
              speakAssistantLine(turn.reply, false);
            }
          }
        }
      } finally {
        if (!isEndingCallRef.current) {
          setIsThinking(false);
        }
      }
    },
    [
      activeVoiceProfile.personaName,
      addMultipleToCart,
      appendTranscript,
      cartSummaryText,
      enterVerificationState,
      handleVerificationTurn,
      role,
      settings.aiMode,
      speakAssistantLine,
      speakLineWithHandsFreeResume,
      stopBrowserRecognitionOnly,
      updateCartQty,
    ],
  );

  processUserUtteranceRef.current = processUserUtterance;

  /**
   * Continuous Hands-Free Order Listening Loop (used automatically on Vercel / mobile Chrome
   * or whenever the /api/live WebSocket stream is unavailable). Zero red errors!
   */
  const startHandsFreeOrderListener = useCallback((): boolean => {
    if (
      isEndingCallRef.current ||
      isOrderConfirmedRef.current ||
      !handsFreeCallRef.current ||
      mutedRef.current ||
      isModelSpeakingRef.current ||
      callStageRef.current !== 'TAKING_ORDER'
    ) {
      return false;
    }
    if (recognitionRef.current) return true;

    const recognizer = createBrowserSpeechRecognizer(speechLangRef.current);
    if (!recognizer) {
      // Browser lacks SpeechRecognition; stay cleanly connected for quick chips & text input
      return false;
    }

    recognizer.lang = speechLangRef.current;
    recognizer.continuous = false;
    recognizer.interimResults = true;
    recognitionRef.current = recognizer;
    isCallActiveRef.current = true;
    setIsBrowserListening(true);

    let captured = '';

    recognizer.onresult = (event) => {
      if (
        isEndingCallRef.current ||
        isOrderConfirmedRef.current ||
        !handsFreeCallRef.current ||
        callStageRef.current !== 'TAKING_ORDER'
      ) {
        return;
      }
      let combined = '';
      for (let i = 0; i < event.results.length; i += 1) {
        combined += event.results[i][0].transcript;
      }
      captured = combined.trim();
      setQuickText(captured);
    };

    recognizer.onerror = (event) => {
      setIsBrowserListening(false);
      if (recognitionRef.current === recognizer) {
        recognitionRef.current = null;
      }
      // Never show a red error banner on normal silence/network/aborted recognition events
      if (
        !isEndingCallRef.current &&
        !isOrderConfirmedRef.current &&
        handsFreeCallRef.current &&
        !mutedRef.current &&
        !isModelSpeakingRef.current &&
        callStageRef.current === 'TAKING_ORDER' &&
        (event.error === 'no-speech' || event.error === 'network' || event.error === 'aborted')
      ) {
        handsFreeRestartTimerRef.current = window.setTimeout(() => {
          startHandsFreeOrderListenerRef.current();
        }, 420);
      }
    };

    recognizer.onend = () => {
      setIsBrowserListening(false);
      if (recognitionRef.current === recognizer) {
        recognitionRef.current = null;
      }
      if (
        isEndingCallRef.current ||
        isOrderConfirmedRef.current ||
        !handsFreeCallRef.current ||
        callStageRef.current !== 'TAKING_ORDER'
      ) {
        return;
      }

      const finalSpoken = captured.trim();
      setQuickText('');
      if (finalSpoken) {
        void processUserUtteranceRef.current(finalSpoken, true);
      } else if (!mutedRef.current && !isModelSpeakingRef.current) {
        handsFreeRestartTimerRef.current = window.setTimeout(() => {
          startHandsFreeOrderListenerRef.current();
        }, 350);
      }
    };

    try {
      recognizer.start();
      return true;
    } catch {
      setIsBrowserListening(false);
      if (recognitionRef.current === recognizer) {
        recognitionRef.current = null;
      }
      return false;
    }
  }, []);

  startHandsFreeOrderListenerRef.current = startHandsFreeOrderListener;

  /**
   * Seamless, silent auto-fallback into Continuous Hands-Free Voice Call Mode
   * using Web Speech API + Gemini/local intelligence + natural Indian voice TTS.
   * Releases any WebSocket/AudioContext first so Android Chrome frees the mic cleanly.
   */
  const startHandsFreeFallbackCall = useCallback(() => {
    if (isEndingCallRef.current || handsFreeCallRef.current) return;

    try {
      if (wsConnectTimeoutRef.current !== null) {
        window.clearTimeout(wsConnectTimeoutRef.current);
        wsConnectTimeoutRef.current = null;
      }
    } catch {
      wsConnectTimeoutRef.current = null;
    }

    // Release any pending WS / MediaStream / AudioContext so Android Chrome frees the mic
    stopLiveInputHardware();
    stopAllPlayback();

    handsFreeCallRef.current = true;
    wsReadyRef.current = false;
    isCallActiveRef.current = true;
    setErrorMsg(null);
    setPhase('connected');

    const greeting = getAssistantGreetingSample(
      languageRef.current,
      personaRef.current.personaName,
    );
    appendTranscript('assistant', greeting);
    speakLineWithHandsFreeResume(greeting, true);
  }, [appendTranscript, speakLineWithHandsFreeResume, stopAllPlayback, stopLiveInputHardware]);

  const handlePreviewVoice = async (voiceName: AssistantVoiceName) => {
    unlockSpeechAudio();
    const profile =
      ASSISTANT_VOICE_PROFILES.find((p) => p.voiceName === voiceName) ??
      ASSISTANT_VOICE_PROFILES[0];
    setErrorMsg(null);
    setIsPreviewingVoice(true);
    try {
      const sampleText = getAssistantGreetingSample(language, profile.personaName);
      await playHumanSpeech(sampleText, {
        voiceName: profile.voiceName,
        style: profile.stylePrompt,
        lang: speechLang,
        appLanguage: language,
      });
    } finally {
      setIsPreviewingVoice(false);
    }
  };

  /**
   * Browser Web Speech API voice ordering with dynamic `recognition.lang`
   * matching English (en-IN), Hinglish/Hindi (hi-IN), Bengali (bn-IN), Marathi (mr-IN).
   */
  const toggleBrowserVoiceOrder = () => {
    if (isBrowserListening) {
      isCallActiveRef.current = false;
      try {
        recognitionRef.current?.abort?.();
        recognitionRef.current?.stop();
      } catch {
        // Ignore
      }
      recognitionRef.current = null;
      setIsBrowserListening(false);
      return;
    }

    stopHumanSpeech();
    unlockSpeechAudio();
    setErrorMsg(null);
    isEndingCallRef.current = false;

    const recognizer = createBrowserSpeechRecognizer(speechLang);
    if (!recognizer) {
      setErrorMsg('Browser speech recognition is unavailable — use the 1-tap phrases or text input below.');
      return;
    }

    recognizer.lang = speechLang;
    recognizer.continuous = false;
    recognizer.interimResults = true;
    recognitionRef.current = recognizer;
    isCallActiveRef.current = true;
    setIsBrowserListening(true);

    let capturedTranscript = '';
    let handledLocally = false;

    recognizer.onresult = (event) => {
      if (isEndingCallRef.current || !isCallActiveRef.current) return;
      let combined = '';
      for (let i = 0; i < event.results.length; i += 1) {
        combined += event.results[i][0].transcript;
      }
      capturedTranscript = combined.trim();
      setQuickText(capturedTranscript);

      // Step B: If in AWAITING_PIN, intercept interim/final spoken PIN locally BEFORE Gemini
      if (
        callStageRef.current === 'AWAITING_PIN' &&
        activePinRef.current &&
        doesTranscriptMatchPin(capturedTranscript, activePinRef.current)
      ) {
        handledLocally = true;
        setQuickText('');
        stopBrowserRecognitionOnly();
        appendTranscript('user', capturedTranscript);
        triggerVerifiedOrderPlacement();
      }
    };

    recognizer.onerror = (event) => {
      setIsBrowserListening(false);
      recognitionRef.current = null;
      if (!isEndingCallRef.current && event.error !== 'aborted' && event.error !== 'no-speech') {
        setErrorMsg(`Mic error (${event.error}). Try tapping a quick phrase below.`);
      }
    };

    recognizer.onend = () => {
      setIsBrowserListening(false);
      recognitionRef.current = null;

      // Guard: NEVER auto-restart or process after call ends or local PIN already triggered
      if (
        handledLocally ||
        isEndingCallRef.current ||
        !isCallActiveRef.current ||
        isOrderConfirmedRef.current
      ) {
        return;
      }

      isCallActiveRef.current = false;
      const finalSpoken = capturedTranscript.trim();
      setQuickText('');
      if (finalSpoken) {
        void processUserUtterance(finalSpoken, true);
      }
    };

    try {
      recognizer.start();
    } catch {
      setIsBrowserListening(false);
      isCallActiveRef.current = false;
      recognitionRef.current = null;
      setErrorMsg('Could not start microphone. Use quick phrases or text input below.');
    }
  };

  const startLiveConversation = async () => {
    if (phase === 'connecting' || phase === 'connected') return;
    // Unmute by default on call start & unlock speechSynthesis synchronously inside user click
    mutedRef.current = false;
    setMuted(false);
    stopHumanSpeech();
    unlockSpeechAudio();
    setErrorMsg(null);
    setPhase('connecting');
    setTranscripts([]);
    isEndingCallRef.current = false;
    isOrderConfirmedRef.current = false;
    handsFreeCallRef.current = false;
    wsReadyRef.current = false;
    suppressWsMicRef.current = false;
    callStageRef.current = 'TAKING_ORDER';
    activePinRef.current = null;
    wrongPinAttemptsRef.current = 0;
    setCallState('TAKING_ORDER');
    setVerificationPin(null);
    setWrongPinAttempts(0);
    isCallActiveRef.current = true;
    liveUserBufferRef.current = '';
    liveOutputBufferRef.current = '';
    liveTurnAddedQtyRef.current = {};

    // Instant zero-error fallback when backend /api/live is unavailable (e.g. static Vercel SPA)
    // or when getUserMedia is restricted on mobile browsers.
    const isStaticVercelHost =
      typeof window !== 'undefined' &&
      (window.location.hostname.endsWith('.vercel.app') ||
        (serverStatusCheckedRef.current && !serverLiveAvailableRef.current));

    if (
      isStaticVercelHost ||
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      startHandsFreeFallbackCall();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      if (isEndingCallRef.current) {
        stream.getTracks().forEach((tr) => tr.stop());
        return;
      }
      streamRef.current = stream;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

      const inputCtx = new AudioCtx({ sampleRate: 16000 });
      const outputCtx = new AudioCtx({ sampleRate: 24000 });
      inputCtxRef.current = inputCtx;
      outputCtxRef.current = outputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;

      // Fast 2.4s fallback guard if /api/live doesn't send ready (e.g. serverless proxy or mobile restriction)
      wsConnectTimeoutRef.current = window.setTimeout(() => {
        if (!wsReadyRef.current && !isEndingCallRef.current && !handsFreeCallRef.current) {
          startHandsFreeFallbackCall();
        }
      }, 2400);

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const defaultStore = subscribedStores[0]?.name ?? 'PadosiMart Kirana';
      const wsUrl =
        `${protocol}//${window.location.host}/api/live` +
        `?role=${encodeURIComponent(role)}` +
        `&storeName=${encodeURIComponent(defaultStore)}` +
        `&voice=${encodeURIComponent(activeVoiceProfile.voiceName)}` +
        `&personaName=${encodeURIComponent(activeVoiceProfile.personaName)}` +
        `&lang=${encodeURIComponent(language)}`;

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (isEndingCallRef.current || !isCallActiveRef.current) {
          try {
            ws.close();
          } catch {
            // Ignore
          }
          return;
        }
        try {
          const source = inputCtx.createMediaStreamSource(stream);
          const processor = inputCtx.createScriptProcessor(4096, 1, 1);
          sourceNodeRef.current = source;
          processorRef.current = processor;

          processor.onaudioprocess = (event) => {
            if (isEndingCallRef.current || !isCallActiveRef.current) return;
            const currentWs = wsRef.current;
            if (!currentWs || currentWs.readyState !== WebSocket.OPEN) return;

            const inputData = event.inputBuffer.getChannelData(0);
            if (mutedRef.current || suppressWsMicRef.current) {
              setMicLevel(0);
              return;
            }

            let sumSq = 0;
            for (let i = 0; i < inputData.length; i++) {
              sumSq += inputData[i] * inputData[i];
            }
            const rms = Math.sqrt(sumSq / inputData.length);
            setMicLevel(Math.min(1, rms * 6));

            const base64Audio = float32ToPcm16Base64(inputData);
            currentWs.send(JSON.stringify({ audio: base64Audio }));
          };

          source.connect(processor);
          processor.connect(inputCtx.destination);
        } catch {
          // Ignore audio graph errors
        }
      };

      ws.onmessage = (event) => {
        if (isEndingCallRef.current || !isCallActiveRef.current) return;
        try {
          const msg = JSON.parse(String(event.data)) as {
            ready?: boolean;
            audio?: string;
            inputTranscript?: string;
            outputTranscript?: string;
            interrupted?: boolean;
            turnComplete?: boolean;
            error?: string;
            closed?: boolean;
          };

          if (msg.ready) {
            wsReadyRef.current = true;
            if (wsConnectTimeoutRef.current !== null) {
              window.clearTimeout(wsConnectTimeoutRef.current);
              wsConnectTimeoutRef.current = null;
            }
            setErrorMsg(null);
            setPhase('connected');
          }
          if (msg.audio && !isOrderConfirmedRef.current && callStageRef.current === 'TAKING_ORDER') {
            scheduleOutputAudioChunk(msg.audio);
          }
          if (msg.inputTranscript) {
            appendTranscript('user', msg.inputTranscript, true);
            liveUserBufferRef.current = `${liveUserBufferRef.current} ${msg.inputTranscript}`.trim();

            if (callStageRef.current === 'AWAITING_PIN') {
              const buffered = liveUserBufferRef.current;
              if (
                isCancelIntentPhrase(buffered) ||
                (activePinRef.current && doesTranscriptMatchPin(buffered, activePinRef.current))
              ) {
                liveUserBufferRef.current = '';
                handleVerificationTurn(buffered);
              }
            } else if (callStageRef.current === 'TAKING_ORDER' && role === 'customer') {
              // Parse accumulated turn buffer (handles streaming chunks like "2" + "Amul" + "doodh")
              // and apply only the delta above what was already added in this turn
              const parsedFromTurn = parseHinglishCartLocal(liveUserBufferRef.current).items;
              let newlyAddedCount = 0;

              if (parsedFromTurn.length > 0) {
                if (isRemoveItemIntentPhrase(liveUserBufferRef.current)) {
                  for (const item of parsedFromTurn) {
                    const prevApplied = liveTurnAddedQtyRef.current[item.productId] ?? 0;
                    const delta = item.quantity - prevApplied;
                    if (delta > 0) {
                      updateCartQty(item.productId, -delta);
                      liveTurnAddedQtyRef.current[item.productId] = item.quantity;
                    }
                  }
                } else {
                  const deltaItems: Array<{ productId: string; quantity: number }> = [];
                  for (const item of parsedFromTurn) {
                    const prevApplied = liveTurnAddedQtyRef.current[item.productId] ?? 0;
                    const delta = item.quantity - prevApplied;
                    if (delta > 0) {
                      deltaItems.push({ productId: item.productId, quantity: delta });
                      liveTurnAddedQtyRef.current[item.productId] = item.quantity;
                      newlyAddedCount += delta;
                    }
                  }
                  if (deltaItems.length > 0) {
                    addMultipleToCart(deltaItems);
                  }
                }
              }

              // Strict checkout intent -> ONLY enters Step A (AWAITING_PIN), never places directly
              if (
                !isOrderConfirmedRef.current &&
                isCheckoutIntentPhrase(liveUserBufferRef.current) &&
                (cartCountRef.current > 0 || newlyAddedCount > 0)
              ) {
                liveUserBufferRef.current = '';
                liveOutputBufferRef.current = '';
                liveTurnAddedQtyRef.current = {};
                stopAllPlayback();
                window.setTimeout(() => {
                  enterVerificationState();
                }, 140);
              }
            }
          }
          if (msg.outputTranscript && !isOrderConfirmedRef.current && callStageRef.current === 'TAKING_ORDER') {
            liveOutputBufferRef.current = `${liveOutputBufferRef.current} ${msg.outputTranscript}`.trim();

            // HARD SAFETY GUARD: If Gemini Live ever claims order is placed or mentions showing confirmation code
            // while still in TAKING_ORDER, intercept immediately and open Step A (2-digit PIN card)
            const liveClaimsPlacedOrCode =
              role === 'customer' &&
              cartCountRef.current > 0 &&
              /(?:order\s+(?:is\s+)?(?:placed|confirmed|booked)|order\s+place\s+ho\s+gaya|confirmation\s+code|confirm\s+code|2[\s-]digit|ऑर्डर\s+प्लेस\s+हो\s+गया|ऑर्डर\s+कन्फर्म\s+हो\s+गया|कन्फर्मेशन\s+कोड)/i.test(
                liveOutputBufferRef.current,
              );

            if (liveClaimsPlacedOrCode) {
              liveOutputBufferRef.current = '';
              liveUserBufferRef.current = '';
              liveTurnAddedQtyRef.current = {};
              stopAllPlayback();
              enterVerificationState();
            } else {
              appendTranscript('assistant', msg.outputTranscript, true);
            }
          }
          if (msg.turnComplete) {
            liveOutputBufferRef.current = '';
            liveTurnAddedQtyRef.current = {};
            if (
              callStageRef.current === 'AWAITING_PIN' &&
              liveUserBufferRef.current.trim().length > 0
            ) {
              const pendingSpoken = liveUserBufferRef.current.trim();
              liveUserBufferRef.current = '';
              handleVerificationTurn(pendingSpoken);
            } else {
              liveUserBufferRef.current = '';
            }
          }
          if (msg.interrupted) {
            stopAllPlayback();
          }
          if (msg.error) {
            // Silently switch to continuous hands-free voice mode instead of showing a red error banner
            startHandsFreeFallbackCall();
          }
        } catch {
          // Ignore non-JSON frames
        }
      };

      ws.onerror = () => {
        if (isEndingCallRef.current || handsFreeCallRef.current) return;
        startHandsFreeFallbackCall();
      };

      ws.onclose = () => {
        if (isEndingCallRef.current || handsFreeCallRef.current) return;
        if (!wsReadyRef.current) {
          startHandsFreeFallbackCall();
          return;
        }
        isCallActiveRef.current = false;
        setPhase('idle');
      };
    } catch {
      // Mobile Chrome AudioContext / getUserMedia fallback -> seamless hands-free mode, zero red error
      if (!isEndingCallRef.current) {
        startHandsFreeFallbackCall();
      }
    }
  };

  const handleToggleMute = () => {
    const nextMuted = !mutedRef.current;
    mutedRef.current = nextMuted;
    setMuted(nextMuted);

    if (handsFreeCallRef.current) {
      if (nextMuted) {
        stopBrowserRecognitionOnly();
      } else if (
        !isEndingCallRef.current &&
        !isOrderConfirmedRef.current &&
        !isModelSpeakingRef.current &&
        callStageRef.current === 'TAKING_ORDER'
      ) {
        startHandsFreeOrderListenerRef.current();
      }
    }
  };

  const handleSendQuickText = (e: React.FormEvent) => {
    e.preventDefault();
    unlockSpeechAudio();
    const text = quickText.trim();
    if (!text) return;
    setQuickText('');
    void processUserUtterance(text, true);
  };

  const handleQuickChipClick = (chipText: string) => {
    unlockSpeechAudio();
    void processUserUtterance(chipText, true);
  };

  if (!open) return null;

  const isCallActiveUI =
    phase === 'connected' || phase === 'connecting' || isBrowserListening || isPlacingOrder;
  const quickChips =
    role === 'merchant' ? t.assistant.merchantQuickChips : t.assistant.customerQuickChips;

  const stateSteps: Array<{ key: VoiceCallState; label: string }> = [
    { key: 'TAKING_ORDER', label: antiCancel.stateTakingOrder },
    { key: 'AWAITING_VERIFICATION', label: antiCancel.stateAwaitingVerification },
    { key: 'CONFIRMED_LOCKED', label: antiCancel.stateConfirmedLocked },
  ];
  const activeStepIdx =
    callState === 'TAKING_ORDER' ? 0 : callState === 'AWAITING_VERIFICATION' ? 1 : 2;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="live-voice-title"
    >
      <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden flex flex-col max-h-[94vh]">
        {/* Header */}
        <div className="px-5 py-4 padosi-hero-surface text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <AssistantAvatar
              voiceName={activeVoiceProfile.voiceName}
              personaName={activeVoiceProfile.personaName}
              size="md"
              isSpeaking={isModelSpeaking || isPreviewingVoice}
              isListening={
                isBrowserListening || (phase === 'connected' && !isModelSpeaking)
              }
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 id="live-voice-title" className="font-display font-bold text-base truncate">
                  {activeVoiceProfile.personaName} · {t.assistant.modalTitleSuffix}
                </h2>
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/15 text-[10px] font-semibold text-amber-200 shrink-0">
                  <Globe className="w-2.5 h-2.5" />
                  {languageMeta.nativeLabel}
                </span>
              </div>
              <p className="text-[11px] text-teal-100 truncate">
                {role === 'merchant'
                  ? t.assistant.subtitleMerchant
                  : t.assistant.subtitleCustomer}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => endCall(true)}
            aria-label={t.assistant.endCall}
            className="w-8 h-8 rounded-lg text-teal-100 hover:text-white hover:bg-white/15 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 3-Step Fraud-Resistant Call State Machine Bar (Customer Mode) */}
        {role === 'customer' && (
          <div className="px-4 py-2 bg-slate-900 text-white grid grid-cols-3 gap-1.5 text-[10px] font-semibold">
            {stateSteps.map((step, idx) => {
              const isCurrent = idx === activeStepIdx;
              const isDone = idx < activeStepIdx;
              return (
                <div
                  key={step.key}
                  className={`px-2 py-1 rounded-md text-center truncate transition-colors ${
                    isCurrent
                      ? idx === 1
                        ? 'bg-[#F59E0B] text-slate-950 font-bold'
                        : 'bg-[#0F766E] text-white font-bold'
                      : isDone
                        ? 'bg-emerald-900/70 text-emerald-200'
                        : 'bg-white/5 text-slate-400'
                  }`}
                >
                  {step.label}
                </div>
              );
            })}
          </div>
        )}

        {/* Voice Persona Picker: Nayan, Meera, Vikram */}
        <div className="px-5 py-2.5 bg-white border-b border-slate-200 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-600">
              {t.assistant.chooseVoice}
            </span>
            <button
              type="button"
              disabled={isPreviewingVoice || phase === 'connected' || isPlacingOrder}
              onClick={() => void handlePreviewVoice(activeVoiceProfile.voiceName)}
              className="text-[11px] font-semibold text-[#0F766E] hover:text-[#115E59] disabled:opacity-50 inline-flex items-center gap-1 cursor-pointer"
            >
              {isPreviewingVoice ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Play className="w-3 h-3 fill-current" />
              )}
              <span>
                {isPreviewingVoice
                  ? t.assistant.playingSample
                  : `${t.assistant.hearVoice} (${activeVoiceProfile.personaName})`}
              </span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {ASSISTANT_VOICE_PROFILES.map((profile) => {
              const isSelected = profile.voiceName === activeVoiceProfile.voiceName;
              return (
                <button
                  key={profile.voiceName}
                  type="button"
                  disabled={phase === 'connected' || phase === 'connecting' || isPlacingOrder}
                  onClick={() => updateSettings({ assistantVoice: profile.voiceName })}
                  className={`px-2 py-2 rounded-xl border text-left transition-all disabled:opacity-60 cursor-pointer flex items-center gap-2 ${
                    isSelected
                      ? 'border-[#0F766E] bg-teal-50/90 text-slate-900 shadow-xs'
                      : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <AssistantAvatar
                    voiceName={profile.voiceName}
                    personaName={profile.personaName}
                    size="sm"
                    isSpeaking={isSelected && (isModelSpeaking || isPreviewingVoice)}
                    isListening={
                      isSelected &&
                      (isBrowserListening || (phase === 'connected' && !isModelSpeaking))
                    }
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{profile.personaName}</div>
                    <div className="text-[10px] text-slate-500 truncate">
                      {profile.toneLabel}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* High Cancel Risk Warning Banner (Disables Voice-Only Checkout) */}
        {role === 'customer' && isHighCancelRisk && (
          <div className="px-4 py-3 bg-rose-50 border-b border-rose-200 flex items-start gap-2.5 text-xs text-rose-900">
            <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <div className="font-bold">
                {antiCancel.highCancelRiskBadge} · AI Trust: {profileTrust.score}/100 ({profileTrust.cancellations} cancels)
              </div>
              <p className="text-[11px] text-rose-800 leading-snug">
                {antiCancel.voiceCheckoutBlockedMsg}
              </p>
            </div>
          </div>
        )}

        {/* STATE 2: FINAL ORDER CONFIRMATION CARD (AWAITING_VERIFICATION) */}
        {role === 'customer' && callState === 'AWAITING_VERIFICATION' && verificationPin && (
          <div className="p-4 bg-amber-50/80 border-b border-amber-200 space-y-3 overflow-y-auto max-h-[46vh]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#0F766E] shrink-0" />
                <h3 className="font-display font-bold text-sm text-slate-900">
                  {antiCancel.finalCardTitle}
                </h3>
              </div>
              <span className="font-mono text-[11px] font-bold text-amber-900 bg-amber-200/70 px-2 py-0.5 rounded">
                PIN: {verificationPin}
              </span>
            </div>

            {/* Highlighted 2-Digit Voice PIN Banner */}
            <div className="rounded-xl bg-slate-900 text-white px-4 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-amber-300">
                  {antiCancel.sayPinHintPrefix} {verificationPin}&quot;
                </div>
                <div className="text-[11px] text-slate-300 mt-0.5">
                  {wrongPinAttempts > 0
                    ? `Attempt ${wrongPinAttempts}/2 failed — say "${verificationPin}" clearly or tap Verify below`
                    : `${activeVoiceProfile.personaName} is waiting for your Voice PIN`}
                </div>
              </div>
              <div className="px-3.5 py-1.5 rounded-lg bg-[#F59E0B] text-slate-950 font-mono font-black text-2xl tracking-widest tabular-nums shrink-0">
                {verificationPin}
              </div>
            </div>

            {/* Exact Itemized List & Routed Kirana Stores */}
            <div className="rounded-xl bg-white border border-amber-200/80 p-3 space-y-2 text-xs">
              <div className="space-y-1 max-h-24 overflow-y-auto">
                {routedCartLines
                  .filter((l) => Boolean(l.assignedStore))
                  .map((line) => (
                    <div
                      key={line.product.id}
                      className="flex items-center justify-between gap-2 text-slate-800"
                    >
                      <span className="truncate">
                        <span className="font-mono font-bold text-[#0F766E]">
                          {line.quantity}×
                        </span>{' '}
                        {line.product.name}{' '}
                        <span className="text-[10px] text-slate-400">
                          ({line.assignedStore?.shortName})
                        </span>
                      </span>
                      <span className="font-mono font-semibold tabular-nums shrink-0">
                        ₹{line.lineTotal}
                      </span>
                    </div>
                  ))}
              </div>

              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-600">
                  <Store className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
                  <span className="truncate">
                    {shopRoutingGroups.map((g) => `${g.store.shortName} (${g.store.distanceMeters}m)`).join(' + ')}
                  </span>
                </div>
                <div className="font-mono font-bold text-sm text-[#0F766E] tabular-nums">
                  {t.customer.totalLabel}: ₹{cartSubtotal}
                </div>
              </div>

              {/* Payment Mode Switch inside Verification Card */}
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-slate-600">
                  {t.customer.paymentModeTitle}:
                </span>
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setVoicePaymentMethod('COD')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold border transition-colors cursor-pointer ${
                      voicePaymentRef.current === 'COD'
                        ? 'bg-[#0F766E] border-[#0F766E] text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    {t.customer.codTitle}
                  </button>
                  <button
                    type="button"
                    disabled={!canUseKhata}
                    onClick={() => {
                      if (canUseKhata) setVoicePaymentMethod('KHATA');
                    }}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold border inline-flex items-center gap-1 transition-colors ${
                      !canUseKhata
                        ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                        : voicePaymentRef.current === 'KHATA'
                          ? 'bg-[#0F766E] border-[#0F766E] text-white cursor-pointer'
                          : 'bg-slate-50 border-slate-200 text-slate-700 cursor-pointer'
                    }`}
                  >
                    {!canUseKhata && <Lock className="w-3 h-3" />}
                    <span>{t.customer.khataTitle}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Explicit Verify & Lock Button + Edit Items Cancel */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isPlacingOrder}
                onClick={() => triggerVerifiedOrderPlacement()}
                className="flex-1 h-10 px-3.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-[#F59E0B]" />
                <span>
                  {antiCancel.verifyLockBtnPrefix} {verificationPin})
                </span>
              </button>
              <button
                type="button"
                disabled={isPlacingOrder}
                onClick={() => cancelVerificationBackToOrder()}
                className="h-10 px-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
              >
                {antiCancel.cancelEditBtn}
              </button>
            </div>
          </div>
        )}

        {/* Live Status & Visualizer Stage */}
        <div className="p-3.5 bg-slate-50 border-b border-slate-200 flex flex-col items-center text-center gap-2">
          <div className="relative flex items-center justify-center">
            {(phase === 'connected' || isBrowserListening) && (
              <span
                className={`absolute w-16 h-16 rounded-full animate-ping opacity-25 ${
                  isModelSpeaking ? 'bg-[#F59E0B]' : 'bg-[#0F766E]'
                }`}
              />
            )}
            <div
              className={`relative w-12 h-12 rounded-full flex items-center justify-center transition-all shadow-md ${
                isPlacingOrder || callState === 'CONFIRMED_LOCKED'
                  ? 'bg-emerald-600 text-white'
                  : callState === 'AWAITING_VERIFICATION'
                    ? 'bg-[#F59E0B] text-slate-950'
                    : phase === 'connected' || isBrowserListening
                      ? isModelSpeaking
                        ? 'bg-[#F59E0B] text-slate-950 scale-105'
                        : muted
                          ? 'bg-slate-300 text-slate-700'
                          : 'bg-[#0F766E] text-white'
                      : phase === 'connecting' || isThinking
                        ? 'bg-teal-100 text-[#0F766E]'
                        : 'bg-white border-2 border-slate-200 text-slate-500'
              }`}
            >
              {isPlacingOrder || callState === 'CONFIRMED_LOCKED' ? (
                <CheckCircle2 className="w-5 h-5" />
              ) : isThinking || phase === 'connecting' ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : callState === 'AWAITING_VERIFICATION' ? (
                <ShieldCheck className="w-5 h-5" />
              ) : phase === 'connected' || isBrowserListening ? (
                isModelSpeaking ? (
                  <Volume2 className="w-5 h-5" />
                ) : muted ? (
                  <MicOff className="w-5 h-5" />
                ) : (
                  <Mic className="w-5 h-5" />
                )
              ) : (
                <Sparkles className="w-5 h-5 text-[#0F766E]" />
              )}
            </div>
          </div>

          {/* Live Mic Meter Bars */}
          <div className="flex items-end justify-center gap-1 h-3.5">
            {[0.35, 0.7, 1, 0.85, 0.5, 0.9, 0.4].map((scale, i) => {
              const activeLevel =
                phase === 'connected' || isBrowserListening || isModelSpeaking
                  ? isModelSpeaking
                    ? 0.45 + (i % 3) * 0.2
                    : Math.max(0.22, (isBrowserListening ? 0.6 : micLevel) * scale)
                  : 0.14;
              return (
                <span
                  key={i}
                  className={`w-1.5 rounded-full transition-all duration-100 ${
                    isModelSpeaking
                      ? 'bg-[#F59E0B]'
                      : phase === 'connected' || isBrowserListening
                        ? 'bg-[#0F766E]'
                        : 'bg-slate-300'
                  }`}
                  style={{ height: `${Math.round(activeLevel * 14)}px` }}
                />
              );
            })}
          </div>

          {/* Clean Single Status Indicator (Green Connected Pill when active — Zero duplicate/red stream errors) */}
          <div className="flex flex-col items-center gap-1 max-w-sm">
            {!isPlacingOrder && (phase === 'connected' || isBrowserListening) ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                <span
                  className={`w-2 h-2 rounded-full ${
                    muted
                      ? 'bg-amber-500'
                      : isModelSpeaking
                        ? 'bg-[#F59E0B] animate-pulse'
                        : 'bg-emerald-500 animate-pulse'
                  }`}
                />
                <span>
                  {callState === 'AWAITING_VERIFICATION' && verificationPin
                    ? `Connected • ${antiCancel.sayPinHintPrefix} ${verificationPin}"`
                    : isModelSpeaking
                      ? `Connected • ${activeVoiceProfile.personaName} Speaking...`
                      : muted
                        ? 'Connected • Muted'
                        : 'Connected • Listening...'}
                </span>
              </span>
            ) : (
              <div className="text-xs font-semibold text-slate-700">
                {isPlacingOrder && t.assistant.placingOrderHint}
                {!isPlacingOrder &&
                  callState === 'AWAITING_VERIFICATION' &&
                  verificationPin &&
                  `${antiCancel.sayPinHintPrefix} ${verificationPin}"`}
                {!isPlacingOrder &&
                  callState === 'TAKING_ORDER' &&
                  phase === 'idle' &&
                  !isBrowserListening &&
                  t.assistant.idleHint}
                {!isPlacingOrder &&
                  callState === 'TAKING_ORDER' &&
                  phase === 'connecting' &&
                  t.assistant.connectingHint}
              </div>
            )}
          </div>

          {errorMsg && isHighCancelRisk && (
            <div className="w-full rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-800 flex items-start gap-2 text-left">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Call Controls */}
          <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
            {!isCallActiveUI ? (
              <>
                <button
                  type="button"
                  onClick={() => void startLiveConversation()}
                  className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>{t.assistant.startLiveCall}</span>
                </button>
                <button
                  type="button"
                  onClick={toggleBrowserVoiceOrder}
                  className="px-4 py-2 rounded-xl bg-white hover:bg-teal-50 border border-teal-200 text-[#0F766E] text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Mic className="w-3.5 h-3.5" />
                  <span>
                    {callState === 'AWAITING_VERIFICATION' && verificationPin
                      ? `${antiCancel.sayPinHintPrefix} ${verificationPin}"`
                      : t.assistant.voiceOrderMic}
                  </span>
                </button>
              </>
            ) : (
              <>
                {phase === 'connected' && (
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    className={`px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                      muted
                        ? 'bg-amber-50 border-amber-300 text-amber-900'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {muted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                    <span>{muted ? t.assistant.unmuteMic : t.assistant.muteMic}</span>
                  </button>
                )}
                {isBrowserListening && phase !== 'connected' && (
                  <button
                    type="button"
                    onClick={toggleBrowserVoiceOrder}
                    className="px-3.5 py-2 rounded-xl bg-amber-100 border border-amber-300 text-amber-950 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <MicOff className="w-3.5 h-3.5" />
                    <span>{t.assistant.stopListening}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => endCall(true)}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <PhoneOff className="w-3.5 h-3.5" />
                  <span>{t.assistant.endCall}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Live Cart Banner (Step 1 only — transitions into Step 2 Verification Card, never bypasses PIN) */}
        {role === 'customer' &&
          cartItemCount > 0 &&
          callState === 'TAKING_ORDER' && (
            <div className="px-4 py-2.5 bg-amber-50/90 border-b border-amber-200 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <ShoppingBag className="w-4 h-4 text-[#0F766E] shrink-0" />
                <div className="min-w-0 text-xs">
                  <span className="font-semibold text-slate-800">
                    {t.assistant.cartReadyPrefix}{' '}
                  </span>
                  <span className="font-mono font-bold text-[#0F766E] tabular-nums">
                    {cartItemCount} · ₹{cartSubtotal}
                  </span>
                </div>
              </div>
              <button
                type="button"
                disabled={isPlacingOrder || isHighCancelRisk}
                onClick={() => {
                  unlockSpeechAudio();
                  enterVerificationState();
                }}
                className="px-3 py-1.5 rounded-lg bg-[#F59E0B] hover:bg-amber-500 disabled:bg-slate-200 disabled:text-slate-500 text-slate-950 text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors shrink-0 cursor-pointer disabled:cursor-not-allowed"
              >
                {isHighCancelRisk ? (
                  <Lock className="w-3.5 h-3.5" />
                ) : (
                  <ShieldCheck className="w-3.5 h-3.5" />
                )}
                <span>{antiCancel.proceedToVerifyBtn}</span>
              </button>
            </div>
          )}

        {/* Live Transcript Feed */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5 min-h-[110px] max-h-[190px] bg-white">
          {transcripts.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-2 space-y-2">
              <div className="text-xs font-semibold text-slate-600">
                {t.assistant.tryTalkingLabel}
              </div>
              <div className="flex flex-wrap justify-center gap-1.5">
                {quickChips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    disabled={isThinking || isPlacingOrder}
                    onClick={() => handleQuickChipClick(chip)}
                    className="px-2.5 py-1.5 rounded-lg bg-teal-50/90 hover:bg-teal-100 border border-teal-200/80 text-[11px] font-medium text-[#0F766E] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    “{chip}”
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {transcripts.map((entry) => (
                <div
                  key={entry.id}
                  className={`flex ${entry.speaker === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                      entry.speaker === 'user'
                        ? 'bg-[#0F766E] text-white rounded-br-sm'
                        : 'bg-slate-100 text-slate-800 rounded-bl-sm'
                    }`}
                  >
                    <div
                      className={`text-[10px] font-bold mb-0.5 ${
                        entry.speaker === 'user' ? 'text-teal-100' : 'text-[#0F766E]'
                      }`}
                    >
                      {entry.speaker === 'user'
                        ? t.assistant.youLabel
                        : activeVoiceProfile.personaName}
                    </div>
                    {entry.text}
                  </div>
                </div>
              ))}
              <div ref={transcriptEndRef} />
            </>
          )}
        </div>

        {/* Always-Available Quick Chips Row when in Verification or Conversation */}
        {transcripts.length > 0 && !isPlacingOrder && (
          <div className="px-3.5 py-1.5 bg-slate-50/80 border-t border-slate-100 flex items-center gap-1.5 overflow-x-auto">
            {callState === 'AWAITING_VERIFICATION' && verificationPin ? (
              <>
                <button
                  type="button"
                  onClick={() => handleQuickChipClick(`Confirm ${verificationPin}`)}
                  className="px-2.5 py-1 rounded-md bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[11px] font-bold text-[#0F766E] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  “Confirm {verificationPin}”
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickChipClick('Cancel')}
                  className="px-2.5 py-1 rounded-md bg-white hover:bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-600 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  “Cancel / Edit”
                </button>
              </>
            ) : (
              quickChips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={isThinking}
                  onClick={() => handleQuickChipClick(chip)}
                  className="px-2.5 py-1 rounded-md bg-white hover:bg-teal-50 border border-slate-200 text-[11px] font-medium text-slate-700 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  {chip}
                </button>
              ))
            )}
          </div>
        )}

        {/* Text / Voice Transcript Input */}
        <form
          onSubmit={handleSendQuickText}
          className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center gap-2"
        >
          <input
            type="text"
            value={quickText}
            onChange={(e) => setQuickText(e.target.value)}
            disabled={isPlacingOrder}
            placeholder={
              callState === 'AWAITING_VERIFICATION' && verificationPin
                ? `${antiCancel.sayPinHintPrefix} ${verificationPin}" ...`
                : t.assistant.inputPlaceholder
            }
            className="flex-1 h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0F766E] disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={!quickText.trim() || isThinking || isPlacingOrder}
            className="h-9 px-3.5 rounded-lg bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{t.assistant.sendBtn}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
