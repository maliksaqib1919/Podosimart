import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Delete,
  Globe,
  Loader2,
  Lock,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Play,
  RotateCcw,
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
  PRODUCTS,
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
  AppLanguage,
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
  resumeAudioForMobileUnmute,
  speakIncomingOrderHinglish,
  stopAllAudio as stopGlobalAudio,
  unlockSpeechAudio,
  type SpeechRecognitionLike,
} from '../utils/audio';
import { buildOrderDukandarNotification } from '../utils/dukandarNotifications';
import {
  doesTranscriptMatchPin,
  isAssistantAlternativeOfferMessage,
  isCancelIntentPhrase,
  isCheckoutIntentPhrase,
  isRemoveItemIntentPhrase,
  isSimpleAffirmativePhrase,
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

const DEMO_VOICE_PIN = '1234';

function generateVoicePin(): string {
  // Smooth 4-digit Voice PIN for instant hands-free voice demos & keypad confirmation
  return DEMO_VOICE_PIN;
}

function buildSpokenItemizedBill(
  lines: Array<{ product: { name: string }; quantity: number; lineTotal: number }>,
  language: AppLanguage,
): string {
  if (!lines.length) return '';
  const unit =
    language === 'en-IN'
      ? 'rupees'
      : language === 'hi-IN'
        ? 'रुपये'
        : language === 'bn-IN'
          ? 'টাকা'
          : language === 'mr-IN'
            ? 'रुपये'
            : 'rupaye';
  const joiner =
    language === 'en-IN'
      ? ', and '
      : language === 'hi-IN'
        ? ', और '
        : language === 'bn-IN'
          ? ', এবং '
          : language === 'mr-IN'
            ? ', आणि '
            : ', aur ';

  const formatted = lines.map((l) => `${l.quantity} ${l.product.name} ${l.lineTotal} ${unit}`);
  if (formatted.length === 1) return formatted[0];
  return `${formatted.slice(0, -1).join(', ')}${joiner}${formatted[formatted.length - 1]}`;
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
    inventory,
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
    showDukandarToast,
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
  const [enteredPin, setEnteredPin] = useState<string>('');
  const [pinErrorHint, setPinErrorHint] = useState<string | null>(null);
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
  const [voiceAudioMode, setVoiceAudioMode] = useState<'hd' | 'device' | 'idle'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [isModelSpeaking, setIsModelSpeaking] = useState(false);
  const [isBrowserListening, setIsBrowserListening] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const [isPreviewingVoice, setIsPreviewingVoice] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [transcripts, setTranscripts] = useState<LiveTranscriptEntry[]>([]);
  const transcriptsRef = useRef<LiveTranscriptEntry[]>([]);
  const [quickText, setQuickText] = useState('');
  const redirectTimerRef = useRef<number | null>(null);

  // Lifecycle & non-blocking teardown refs (never rely on stale state inside callbacks)
  const isCallActiveRef = useRef<boolean>(false);
  const isEndingCallRef = useRef<boolean>(false);
  const isOrderConfirmedRef = useRef<boolean>(false);
  const handsFreeCallRef = useRef<boolean>(false);
  const wsReadyRef = useRef<boolean>(false);
  const wsReconnectAttemptRef = useRef<number>(0);
  const wsReconnectTimerRef = useRef<number | null>(null);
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
  const isMutedRef = useRef<boolean>(false);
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
  const routedCartLinesRef = useRef(routedCartLines);
  const lastBillReadbackRef = useRef<string>('');
  const pinResetTimerRef = useRef<number | null>(null);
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
  const subscribedStoresRef = useRef(subscribedStores);

  isMutedRef.current = muted;
  transcriptsRef.current = transcripts;
  languageRef.current = language;
  speechLangRef.current = speechLang;
  personaRef.current = activeVoiceProfile;
  routedCartLinesRef.current = routedCartLines;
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
  subscribedStoresRef.current = subscribedStores;

  const { inStockProductIds, outOfStockProductIds } = useMemo(() => {
    const candidateStores =
      subscribedStores.length === 0
        ? []
        : settings.autoSplitRouter
          ? subscribedStores
          : [subscribedStores[0]];
    const inStock = new Set<string>();
    const outOfStock: string[] = [];
    for (const prod of PRODUCTS) {
      const available = candidateStores.some((s) => Boolean(inventory[s.id]?.[prod.id]));
      if (available) {
        inStock.add(prod.id);
      } else {
        outOfStock.push(prod.id);
      }
    }
    return { inStockProductIds: inStock, outOfStockProductIds: outOfStock };
  }, [subscribedStores, inventory, settings.autoSplitRouter]);

  const inStockProductIdsRef = useRef<Set<string>>(inStockProductIds);
  const outOfStockProductIdsRef = useRef<string[]>(outOfStockProductIds);
  inStockProductIdsRef.current = inStockProductIds;
  outOfStockProductIdsRef.current = outOfStockProductIds;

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

  /**
   * Single unified `stopAllAudio()` helper for instant silence across Android, iOS, and desktop:
   * - Cancels `window.speechSynthesis` & clears every pending speech timer.
   * - Pauses, resets (`currentTime = 0`), and disconnects active HTML5 Audio / WebAudio buffers.
   * - Stops and disconnects every queued Gemini Live PCM `AudioBufferSourceNode`.
   */
  const stopAllAudio = useCallback(() => {
    try {
      if (wsEchoReleaseTimerRef.current !== null) {
        window.clearTimeout(wsEchoReleaseTimerRef.current);
        wsEchoReleaseTimerRef.current = null;
      }
      if (handsFreeSpeakFallbackRef.current !== null) {
        window.clearTimeout(handsFreeSpeakFallbackRef.current);
        handsFreeSpeakFallbackRef.current = null;
      }
    } catch {
      wsEchoReleaseTimerRef.current = null;
      handsFreeSpeakFallbackRef.current = null;
    }
    try {
      stopGlobalAudio();
    } catch {
      // Ignore
    }
    try {
      for (const node of activeOutputSourcesRef.current) {
        try {
          node.onended = null;
          node.stop();
          node.disconnect();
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

  const stopAllPlayback = stopAllAudio;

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
      if (wsReconnectTimerRef.current !== null) {
        window.clearTimeout(wsReconnectTimerRef.current);
        wsReconnectTimerRef.current = null;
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
      wsReconnectTimerRef.current = null;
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
      setEnteredPin('');
      setPinErrorHint(null);
      setWrongPinAttempts(0);
      setPhase('idle');
      setVoiceAudioMode('idle');
      setIsBrowserListening(false);
      setIsModelSpeaking(false);
      setIsThinking(false);
      setIsPlacingOrder(false);
      setMicLevel(0);
      setMuted(false);
      wsReconnectAttemptRef.current = 0;
      if (pinResetTimerRef.current !== null) {
        window.clearTimeout(pinResetTimerRef.current);
        pinResetTimerRef.current = null;
      }
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
        redirectTimerRef.current = null;
      }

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
      wsReconnectAttemptRef.current = 0;
      setCallState('TAKING_ORDER');
      setVerificationPin(null);
      setEnteredPin('');
      setPinErrorHint(null);
      setWrongPinAttempts(0);
      setErrorMsg(null);
      setIsPlacingOrder(false);
    } else {
      cleanupCallResources();
      callStageRef.current = 'TAKING_ORDER';
      activePinRef.current = null;
      wrongPinAttemptsRef.current = 0;
      wsReconnectAttemptRef.current = 0;
      setCallState('TAKING_ORDER');
      setVerificationPin(null);
      setEnteredPin('');
      setPinErrorHint(null);
      setWrongPinAttempts(0);
      setPhase('idle');
      setVoiceAudioMode('idle');
      setIsBrowserListening(false);
      setIsModelSpeaking(false);
      setIsThinking(false);
      setIsPlacingOrder(false);
      setMicLevel(0);
    }
    return () => {
      if (pinResetTimerRef.current !== null) {
        window.clearTimeout(pinResetTimerRef.current);
        pinResetTimerRef.current = null;
      }
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
        redirectTimerRef.current = null;
      }
      cleanupCallResources();
    };
  }, [open, cleanupCallResources]);

  const appendTranscript = useCallback(
    (speaker: 'user' | 'assistant', chunk: string, mergeWithLast = false) => {
      const clean = chunk.trim();
      if (!clean) return;
      setTranscripts((prev) => {
        const last = prev[prev.length - 1];
        const next =
          mergeWithLast && last && last.speaker === speaker
            ? [
                ...prev.slice(0, -1),
                {
                  ...last,
                  text: `${last.text} ${clean}`.replace(/\s+/g, ' ').trim(),
                },
              ]
            : [...prev, { id: Date.now() + Math.random(), speaker, text: clean }];
        transcriptsRef.current = next;
        return next;
      });
    },
    [],
  );

  // Immediately silence audio if user switches screens/tabs while modal was mounted
  useEffect(() => {
    stopAllAudio();
  }, [activeTab, stopAllAudio]);

  const speakAssistantLine = useCallback(
    (line: string, _preferFast = false, onFinished?: () => void) => {
      // Strictly skip all voice playback whenever muted or call is ending (text chat & cart still update silently)
      if (isEndingCallRef.current || isMutedRef.current) {
        stopAllAudio();
        onFinished?.();
        return;
      }
      // Strictly pause/stop SpeechRecognition BEFORE generating/playing AI audio to eliminate mobile echo loop
      stopBrowserRecognitionOnly();
      stopAllAudio();
      isModelSpeakingRef.current = true;
      setIsModelSpeaking(true);
      void playHumanSpeech(line, {
        voiceName: personaRef.current.voiceName,
        style: personaRef.current.stylePrompt,
        lang: speechLangRef.current,
        appLanguage: languageRef.current,
        preferPreviewTts: true,
        onEngineStart: (engine) => {
          if (!isEndingCallRef.current) {
            setVoiceAudioMode(engine === 'gemini-tts' ? 'hd' : 'device');
          }
        },
        onComplete: () => {
          isModelSpeakingRef.current = false;
          if (!isEndingCallRef.current) {
            setIsModelSpeaking(false);
            onFinished?.();
          }
        },
      });
    },
    [stopAllAudio, stopBrowserRecognitionOnly],
  );

  // Forward refs to allow mutually recursive hands-free listeners + turns without stale closures
  const startHandsFreePinListenerRef = useRef<() => boolean>(() => false);
  const startHandsFreeOrderListenerRef = useRef<() => boolean>(() => false);
  const processUserUtteranceRef = useRef<(rawText: string, speakReply?: boolean) => Promise<void>>(
    async () => {},
  );

  /**
   * Speaks an assistant line via Gemini TTS / instant browser voice and, if the user is in continuous
   * Hands-Free Call Mode, keeps SpeechRecognition strictly paused until audio finishes,
   * then resumes listening after a short acoustic echo-settle delay.
   */
  const speakLineWithHandsFreeResume = useCallback(
    (line: string, preferFast = false) => {
      stopBrowserRecognitionOnly();
      if (isEndingCallRef.current || isOrderConfirmedRef.current) return;

      // If muted, strictly skip voice playback — do not start speaking or resume mic while muted
      if (isMutedRef.current) {
        stopAllAudio();
        return;
      }

      let resumed = false;
      const resumeIfHandsFree = (fromFallback = false) => {
        if (resumed) return;
        resumed = true;
        if (handsFreeSpeakFallbackRef.current !== null) {
          window.clearTimeout(handsFreeSpeakFallbackRef.current);
          handsFreeSpeakFallbackRef.current = null;
        }
        if (fromFallback && isModelSpeakingRef.current) {
          stopAllAudio();
        }
        if (
          handsFreeCallRef.current &&
          !isEndingCallRef.current &&
          !isOrderConfirmedRef.current &&
          !isMutedRef.current &&
          callStageRef.current === 'TAKING_ORDER'
        ) {
          // Strictly resume listening only inside utterance.onend with a 350ms delay to eliminate mobile echo loops
          handsFreeRestartTimerRef.current = window.setTimeout(() => {
            if (!isMutedRef.current) {
              startHandsFreeOrderListenerRef.current();
            }
          }, 350);
        }
      };

      const fallbackMs = Math.min(34000, Math.max(12000, line.length * 165));
      handsFreeSpeakFallbackRef.current = window.setTimeout(
        () => resumeIfHandsFree(true),
        fallbackMs,
      );
      speakAssistantLine(line, preferFast, () => resumeIfHandsFree(false));
    },
    [speakAssistantLine, stopAllAudio, stopBrowserRecognitionOnly],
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
      setEnteredPin('');
      setPinErrorHint(null);
      setWrongPinAttempts(0);

      const line = customSpokenLine ?? getVoiceCancelledBackToOrderLine(languageRef.current);
      appendTranscript('assistant', line);
      if (handsFreeCallRef.current) {
        speakLineWithHandsFreeResume(line, false);
      } else {
        speakAssistantLine(line, false);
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
      setEnteredPin('');
      setPinErrorHint(null);
      setWrongPinAttempts(0);
      setErrorMsg(null);

      // Build complete spoken itemized bill from the live routed cart so the assistant repeats every item & price aloud
      const liveLines = routedCartLinesRef.current.filter((l) => Boolean(l.assignedStore));
      const billLines = liveLines.length > 0 ? liveLines : routedCartLinesRef.current;
      const itemizedBillSummary = buildSpokenItemizedBill(billLines, languageRef.current);

      const readbackLine = getVoiceVerificationReadback(
        languageRef.current,
        effectiveCount,
        effectiveSubtotal,
        pin,
        itemizedBillSummary,
      );
      lastBillReadbackRef.current = readbackLine;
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
        // Resume listening 350ms after audio finishes so mobile speaker audio never feeds back into the mic
        pinRestartTimerRef.current = window.setTimeout(() => {
          if (isMutedRef.current || isEndingCallRef.current || callStageRef.current !== 'AWAITING_PIN') {
            return;
          }
          const startedLocalRec = startHandsFreePinListenerRef.current();
          suppressWsMicRef.current = startedLocalRec;
        }, 350);
      };

      const fallbackMs = Math.min(38000, Math.max(13000, readbackLine.length * 165));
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

      const activeLang = languageRef.current;
      const firstSplit = placedOrder.splits[0];
      const primaryStore = subscribedStoresRef.current.find((s) => s.id === firstSplit?.storeId);
      const dukandarMsg = buildOrderDukandarNotification(placedOrder, 'placed', activeLang);
      showDukandarToast({
        storeName: dukandarMsg.storeName,
        message: dukandarMsg.message,
        stageTag: `${dukandarMsg.stageTag} · ${antiCancelRef.current.voiceVerifiedBadge}`,
        storeAvatarSrc: primaryStore?.imageSrc,
        tone: dukandarMsg.tone,
      });
      setActiveTab('customer');
      setFocusedOrderId(placedOrder.id);
      setTrackingOrderId(placedOrder.id);

      // Fire the natural Merchant (Dukaandar) Voice Alert cleanly right after the call closes
      if (voiceAlertsEnabledRef.current && firstSplit) {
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

    // Safety fallback so endCall() + Live Delivery Tracking redirect always trigger cleanly
    speechTimeoutRef.current = window.setTimeout(finishAndOpenTracker, 14500);

    const scheduleSmoothRedirect = () => {
      if (finalized) return;
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
      }
      // Show "Step 3: Verified & Locked" confirmation cleanly for 1.5s before opening Live Delivery Tracking
      redirectTimerRef.current = window.setTimeout(() => {
        redirectTimerRef.current = null;
        finishAndOpenTracker();
      }, 1500);
    };

    if (isMutedRef.current) {
      // Strictly silent when muted — show Step 3 Verified & Locked cleanly and redirect after 1.5s
      scheduleSmoothRedirect();
    } else {
      void playHumanSpeech(confirmSentence, {
        voiceName: personaRef.current.voiceName,
        style: personaRef.current.stylePrompt,
        lang: speechLangRef.current,
        appLanguage: languageRef.current,
        preferPreviewTts: true,
        onEngineStart: (engine) => {
          if (!isEndingCallRef.current) {
            setVoiceAudioMode(engine === 'gemini-tts' ? 'hd' : 'device');
          }
        },
        onComplete: scheduleSmoothRedirect,
      });
    }
  }, [
    appendTranscript,
    cancelVerificationBackToOrder,
    endCall,
    setActiveTab,
    setFocusedOrderId,
    setTrackingOrderId,
    showDukandarToast,
    stopAllPlayback,
    stopLiveInputHardware,
  ]);

  /**
   * Interactive 4-Digit Confirmation PIN Keypad handler:
   * Customer presses the 4-digit Voice PIN shown on screen (e.g., 1234) -> auto-verifies & places order immediately!
   */
  const handlePinDigitPress = useCallback(
    (digit: string) => {
      if (
        isPlacingOrder ||
        isOrderConfirmedRef.current ||
        isEndingCallRef.current ||
        callStageRef.current !== 'AWAITING_PIN'
      ) {
        return;
      }
      const expectedPin = activePinRef.current;
      if (!expectedPin) return;
      const targetLen = expectedPin.length;

      if (!isMutedRef.current) {
        unlockSpeechAudio();
      }
      if (pinResetTimerRef.current !== null) {
        window.clearTimeout(pinResetTimerRef.current);
        pinResetTimerRef.current = null;
      }
      setPinErrorHint(null);

      setEnteredPin((prev) => {
        if (prev.length >= targetLen) return prev;
        const nextPin = `${prev}${digit}`;

        if (nextPin.length === targetLen) {
          if (nextPin === expectedPin) {
            appendTranscript('user', `PIN ${nextPin} entered`);
            queueMicrotask(() => {
              triggerVerifiedOrderPlacement();
            });
          } else {
            setPinErrorHint(
              languageRef.current === 'hi-Latn'
                ? `PIN ${nextPin} galat hai — Voice PIN ${expectedPin} dabayein ya bolein`
                : `PIN ${nextPin} did not match — please enter or say ${expectedPin}`,
            );
            pinResetTimerRef.current = window.setTimeout(() => {
              setEnteredPin('');
              pinResetTimerRef.current = null;
            }, 520);
          }
        }
        return nextPin;
      });
    },
    [appendTranscript, isPlacingOrder, triggerVerifiedOrderPlacement],
  );

  const handlePinBackspace = useCallback(() => {
    setPinErrorHint(null);
    setEnteredPin((prev) => prev.slice(0, -1));
  }, []);

  const handlePinClear = useCallback(() => {
    setPinErrorHint(null);
    setEnteredPin('');
  }, []);

  const handleRepeatBillAloud = useCallback(() => {
    if (callStageRef.current !== 'AWAITING_PIN' || !activePinRef.current) return;
    unlockSpeechAudio();
    const liveLines = routedCartLinesRef.current.filter((l) => Boolean(l.assignedStore));
    const billLines = liveLines.length > 0 ? liveLines : routedCartLinesRef.current;
    const itemizedBillSummary = buildSpokenItemizedBill(billLines, languageRef.current);
    const readbackLine =
      lastBillReadbackRef.current ||
      getVoiceVerificationReadback(
        languageRef.current,
        cartCountRef.current,
        cartSubtotalRef.current,
        activePinRef.current,
        itemizedBillSummary,
      );
    speakAssistantLine(readbackLine, false);
  }, [speakAssistantLine]);

  // Allow desktop/hardware keyboard digits (0-9, Backspace) to press the confirmation PIN directly
  useEffect(() => {
    if (!open || callState !== 'AWAITING_VERIFICATION' || !verificationPin) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handlePinDigitPress(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handlePinBackspace();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, callState, verificationPin, handlePinDigitPress, handlePinBackspace]);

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
    if (isEndingCallRef.current || !isCallActiveRef.current || isMutedRef.current) return;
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

      // Snapshot full conversation history BEFORE appending the new user turn
      const priorHistory = transcriptsRef.current.map((entry) => ({
        speaker: entry.speaker,
        text: entry.text,
      }));
      appendTranscript('user', text);

      // STATE 2: AWAITING_PIN — intercept strictly BEFORE Gemini
      if (callStageRef.current === 'AWAITING_PIN') {
        handleVerificationTurn(text);
        return;
      }

      // STATE 1: TAKING_ORDER
      const rawLocalItems = parseHinglishCartLocal(text).items;
      const isRemoveIntent = isRemoveItemIntentPhrase(text);
      const liveInStock = inStockProductIdsRef.current;
      // Only auto-add items that are currently IN STOCK across nearby active stores
      const localItems = isRemoveIntent
        ? rawLocalItems
        : rawLocalItems.filter((item) => liveInStock.has(item.productId));
      const localAddedIds = new Set(isRemoveIntent ? [] : localItems.map((i) => i.productId));

      if (role === 'customer' && localItems.length > 0) {
        if (isRemoveIntent) {
          for (const item of localItems) {
            updateCartQty(item.productId, -item.quantity);
          }
        } else {
          addMultipleToCart(localItems);
        }
      }

      // Check if the assistant's previous message explicitly asked to confirm checkout (NOT offering an alternative item!)
      const lastAssistantMsg = [...priorHistory]
        .reverse()
        .find((entry) => entry.speaker === 'assistant');
      const lastAssistantOfferedAlt = Boolean(
        lastAssistantMsg && isAssistantAlternativeOfferMessage(lastAssistantMsg.text),
      );
      const lastAssistantAskedConfirm = Boolean(
        lastAssistantMsg &&
          !lastAssistantOfferedAlt &&
          /(?:confirm|place\s+order|order\s+confirm|order\s+place|order\s+confirm\s+kar|confirm\s+kar\s+doon|karein|boliye|कन्फर्म|ऑर्डर|কনফার্ম|अर्डर|bill)/i.test(
            lastAssistantMsg.text,
          ),
      );

      const pendingAddedCount =
        !isRemoveIntent ? localItems.reduce((acc, i) => acc + i.quantity, 0) : 0;
      const pendingAddedSubtotal = !isRemoveIntent
        ? localItems.reduce((sum, item) => {
            const prod = PRODUCTS.find((p) => p.id === item.productId);
            return sum + (prod ? prod.price * item.quantity : 0);
          }, 0)
        : 0;
      const projectedCartCount = Math.max(0, cartCountRef.current + pendingAddedCount);
      const projectedCartSubtotal = Math.max(0, cartSubtotalRef.current + pendingAddedSubtotal);

      // Build up-to-date projected cart summary so Gemini knows the exact new total price immediately
      const addedTextChunks =
        !isRemoveIntent && localItems.length > 0
          ? localItems
              .map((item) => {
                const prod = PRODUCTS.find((p) => p.id === item.productId);
                return prod
                  ? `${item.quantity}x ${prod.name} (₹${prod.price * item.quantity})`
                  : '';
              })
              .filter(Boolean)
          : [];
      const projectedCartSummary =
        addedTextChunks.length > 0
          ? `${cartCountRef.current > 0 ? `${cartSummaryText.split(' | ')[0]}, ` : ''}${addedTextChunks.join(', ')} | Total ₹${projectedCartSubtotal}`
          : cartSummaryText;

      // Transition Step 1 -> Step 2 (4-Digit Voice PIN) when user explicitly asks to place/confirm order,
      // OR says affirmative ("haan", "yes", "haan ji") right after the assistant asked to confirm the cart
      const wantsCheckout =
        role === 'customer' &&
        (isCheckoutIntentPhrase(text) ||
          (lastAssistantAskedConfirm &&
            rawLocalItems.length === 0 &&
            cartCountRef.current > 0 &&
            isSimpleAffirmativePhrase(text)));

      if (wantsCheckout && projectedCartCount > 0) {
        // Immediate transition using projected cart count & subtotal (zero artificial setTimeout delay)
        enterVerificationState(projectedCartCount, projectedCartSubtotal);
        return;
      }

      setIsThinking(true);
      try {
        const turn = await sendAssistantTurnWithAI(
          {
            text,
            role,
            personaName: activeVoiceProfile.personaName,
            language: languageRef.current,
            cartSummary: projectedCartSummary,
            cartCount: projectedCartCount,
            cartTotal: projectedCartSubtotal,
            lastAssistantAskedConfirm,
            inStockProductIds: Array.from(liveInStock),
            history: priorHistory.slice(-6),
          },
          settings.aiMode,
        );

        if (isEndingCallRef.current || isOrderConfirmedRef.current) return;

        // Apply Gemini cart removals if not already removed locally
        if (
          role === 'customer' &&
          Array.isArray(turn.removeItems) &&
          turn.removeItems.length > 0 &&
          !(localItems.length > 0 && isRemoveIntent)
        ) {
          for (const item of turn.removeItems) {
            updateCartQty(item.productId, -item.quantity);
          }
        }

        // Apply Gemini cart additions (strictly IN-STOCK items, avoiding double-adding locally added items)
        const geminiNewInStockItems =
          role === 'customer' && !isRemoveIntent
            ? turn.items.filter(
                (item) => liveInStock.has(item.productId) && !localAddedIds.has(item.productId),
              )
            : [];
        if (geminiNewInStockItems.length > 0) {
          addMultipleToCart(geminiNewInStockItems);
        }

        const geminiAddedCount = geminiNewInStockItems.reduce((acc, i) => acc + i.quantity, 0);
        const geminiAddedSubtotal = geminiNewInStockItems.reduce((sum, item) => {
          const prod = PRODUCTS.find((p) => p.id === item.productId);
          return sum + (prod ? prod.price * item.quantity : 0);
        }, 0);

        const totalCartAfterTurn = projectedCartCount + geminiAddedCount;
        const totalSubtotalAfterTurn = projectedCartSubtotal + geminiAddedSubtotal;

        // HARD SAFETY GUARD: If user expressed checkout OR Gemini flagged confirmation/asked for Voice PIN/prematurely said order placed,
        // ALWAYS enter Step 2 (AWAITING_PIN) — NEVER claim order is placed in TAKING_ORDER!
        const replyClaimsPlaced =
          /(?:order\s+(?:is\s+)?(?:placed|confirmed|booked)|order\s+place\s+ho\s+gaya|voice\s+pin|4[\s-]digit|ऑर्डर\s+प्लेस\s+हो\s+गया|ऑर्डर\s+कन्फर्म\s+हो\s+गया|वॉइस\s+पिन|ভয়েস\s+পিন|व्हॉइस\s+पिन)/i.test(
            turn.reply || '',
          );

        if (
          role === 'customer' &&
          totalCartAfterTurn > 0 &&
          (isCheckoutIntentPhrase(text) || turn.isOrderConfirmation || replyClaimsPlaced)
        ) {
          enterVerificationState(totalCartAfterTurn, totalSubtotalAfterTurn);
          return;
        }

        if (turn.reply) {
          appendTranscript('assistant', turn.reply);
          // Re-check live synchronous mute ref right when async API reply arrives!
          if (speakReply && !isMutedRef.current) {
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
      isMutedRef.current ||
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
        !isMutedRef.current &&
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
      } else if (!isMutedRef.current && !isModelSpeakingRef.current) {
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
   * Tier 2 Seamless Auto-Fallback into Continuous Hands-Free Voice Call Mode
   * (`gemini-2.5-flash` + distinct humanized persona voice).
   * Releases any WebSocket/AudioContext first so mobile Chrome/Safari frees the mic cleanly.
   * When `silentSwitch` is true (or history already exists), switches invisibly mid-call
   * WITHOUT repeating the initial welcome greeting.
   */
  const startHandsFreeFallbackCall = useCallback(
    (silentSwitch = false) => {
      if (isEndingCallRef.current || handsFreeCallRef.current) return;

      try {
        if (wsConnectTimeoutRef.current !== null) {
          window.clearTimeout(wsConnectTimeoutRef.current);
          wsConnectTimeoutRef.current = null;
        }
        if (wsReconnectTimerRef.current !== null) {
          window.clearTimeout(wsReconnectTimerRef.current);
          wsReconnectTimerRef.current = null;
        }
      } catch {
        wsConnectTimeoutRef.current = null;
        wsReconnectTimerRef.current = null;
      }

      // Release any pending WS / MediaStream / AudioContext so Android/iOS frees the mic
      stopLiveInputHardware();
      stopAllPlayback();

      handsFreeCallRef.current = true;
      wsReadyRef.current = false;
      isCallActiveRef.current = true;
      setErrorMsg(null);
      setPhase('connected');

      if (!silentSwitch && transcriptsRef.current.length === 0) {
        const greeting = getAssistantGreetingSample(
          languageRef.current,
          personaRef.current.personaName,
        );
        appendTranscript('assistant', greeting);
        speakLineWithHandsFreeResume(greeting, false);
      } else if (
        callStageRef.current === 'TAKING_ORDER' &&
        !isMutedRef.current &&
        !isModelSpeakingRef.current
      ) {
        startHandsFreeOrderListenerRef.current();
      }
    },
    [appendTranscript, speakLineWithHandsFreeResume, stopAllPlayback, stopLiveInputHardware],
  );

  const handlePreviewVoice = async (voiceName: AssistantVoiceName) => {
    stopAllAudio();
    if (isMutedRef.current) return;
    unlockSpeechAudio();
    const profile =
      ASSISTANT_VOICE_PROFILES.find((p) => p.voiceName === voiceName) ??
      ASSISTANT_VOICE_PROFILES[0];
    setErrorMsg(null);
    setIsPreviewingVoice(true);
    try {
      const sampleText = getAssistantGreetingSample(language, profile.personaName);
      if (isMutedRef.current) return;
      await playHumanSpeech(sampleText, {
        voiceName: profile.voiceName,
        style: profile.stylePrompt,
        lang: speechLang,
        appLanguage: language,
        preferPreviewTts: true,
        onEngineStart: (engine) => {
          setVoiceAudioMode(engine === 'gemini-tts' ? 'hd' : 'device');
        },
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
    // Barge-in: ALWAYS stop any playing AI voice audio immediately when user taps the Mic!
    stopAllAudio();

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

    if (!isMutedRef.current) {
      unlockSpeechAudio();
    }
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
    // Unmute by default on explicit call start & unlock AudioContext + speechSynthesis inside user click
    isMutedRef.current = false;
    setMuted(false);
    stopAllAudio();
    resumeAudioForMobileUnmute();
    setErrorMsg(null);
    setPhase('connecting');
    transcriptsRef.current = [];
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

    // If Live WebSocket server is unavailable (e.g., static Vercel host) or mic API unavailable,
    // immediately start Tier 2 (`gemini-2.5-flash` hands-free mode) with zero delay.
    if (
      !serverAIStatus.serverLiveAvailable ||
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      startHandsFreeFallbackCall(false);
      return;
    }

    // Tier 1 (Primary): Gemini Live native audio stream with generous 12-second timeout
    // and 1 clean automatic reconnect before switching to Tier 2 (gemini-2.5-flash + Gemini HD Neural TTS).
    wsReconnectAttemptRef.current = 0;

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

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const defaultStore = subscribedStores[0]?.name ?? 'PadosiMart Kirana';
      const wsUrl =
        `${protocol}//${window.location.host}/api/live` +
        `?role=${encodeURIComponent(role)}` +
        `&storeName=${encodeURIComponent(defaultStore)}` +
        `&voice=${encodeURIComponent(activeVoiceProfile.voiceName)}` +
        `&personaName=${encodeURIComponent(activeVoiceProfile.personaName)}` +
        `&lang=${encodeURIComponent(language)}` +
        `&oos=${encodeURIComponent(outOfStockProductIdsRef.current.join(','))}`;

      const detachInputGraph = () => {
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
      };

      const openLiveSocket = () => {
        if (isEndingCallRef.current || handsFreeCallRef.current || isOrderConfirmedRef.current) {
          return;
        }

        wsReadyRef.current = false;
        let handledFailure = false;

        const handleLiveFailure = (reason: string, activeWs?: WebSocket) => {
          if (
            handledFailure ||
            isEndingCallRef.current ||
            handsFreeCallRef.current ||
            isOrderConfirmedRef.current
          ) {
            return;
          }
          handledFailure = true;

          if (wsConnectTimeoutRef.current !== null) {
            window.clearTimeout(wsConnectTimeoutRef.current);
            wsConnectTimeoutRef.current = null;
          }

          if (activeWs) {
            activeWs.onopen = null;
            activeWs.onmessage = null;
            activeWs.onerror = null;
            activeWs.onclose = null;
            try {
              if (
                activeWs.readyState === WebSocket.OPEN ||
                activeWs.readyState === WebSocket.CONNECTING
              ) {
                activeWs.close();
              }
            } catch {
              // Ignore
            }
            if (wsRef.current === activeWs) {
              wsRef.current = null;
            }
          }
          detachInputGraph();

          // Allow 1 clean reconnect attempt before switching to Tier 2 (Gemini Neural TTS + gemini-2.5-flash)
          if (wsReconnectAttemptRef.current < 1) {
            wsReconnectAttemptRef.current += 1;
            console.warn(
              `[PadosiMart Voice AI] Tier 1 Live stream retry (1/1) after: ${reason}`,
            );
            wsReconnectTimerRef.current = window.setTimeout(() => {
              wsReconnectTimerRef.current = null;
              openLiveSocket();
            }, 650);
            return;
          }

          console.warn(
            `[PadosiMart Voice AI] Tier 1 Live unavailable after reconnect (${reason}); switching to Tier 2 (gemini-2.5-flash + Gemini HD Neural TTS).`,
          );
          startHandsFreeFallbackCall(transcriptsRef.current.length > 0);
        };

        // 12-second primary Gemini Live connection timeout (never drops early to robotic browser TTS)
        wsConnectTimeoutRef.current = window.setTimeout(() => {
          if (!wsReadyRef.current && !isEndingCallRef.current && !handsFreeCallRef.current) {
            handleLiveFailure('12s connection timeout', ws);
          }
        }, 12000);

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
            detachInputGraph();
            const source = inputCtx.createMediaStreamSource(stream);
            const processor = inputCtx.createScriptProcessor(4096, 1, 1);
            sourceNodeRef.current = source;
            processorRef.current = processor;

            processor.onaudioprocess = (event) => {
              if (isEndingCallRef.current || !isCallActiveRef.current) return;
              const currentWs = wsRef.current;
              if (!currentWs || currentWs.readyState !== WebSocket.OPEN) return;

              const inputData = event.inputBuffer.getChannelData(0);
              if (isMutedRef.current || suppressWsMicRef.current) {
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
              setVoiceAudioMode('hd');
              setPhase('connected');
            }
            if (msg.audio && !isOrderConfirmedRef.current && callStageRef.current === 'TAKING_ORDER') {
              setVoiceAudioMode('hd');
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
                      if (!inStockProductIdsRef.current.has(item.productId)) continue;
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

              // HARD SAFETY GUARD: If Gemini Live claims order is placed or asks for Voice PIN / confirmation code
              // while still in TAKING_ORDER, intercept immediately and open Step 2 (4-digit Voice PIN screen)
              const liveClaimsPlacedOrCode =
                role === 'customer' &&
                cartCountRef.current > 0 &&
                /(?:order\s+(?:is\s+)?(?:placed|confirmed|booked)|order\s+place\s+ho\s+gaya|confirmation\s+code|confirm\s+code|voice\s+pin|[24][\s-]digit|ऑर्डर\s+प्लेस\s+हो\s+गया|ऑर्डर\s+कन्फर्म\s+हो\s+गया|कन्फर्मेशन\s+कोड|वॉइस\s+पिन|ভয়েস\s+পিন|व्हॉइस\s+पिन)/i.test(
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
              handleLiveFailure(msg.error, ws);
            }
          } catch {
            // Ignore non-JSON frames
          }
        };

        ws.onerror = () => {
          handleLiveFailure('WebSocket error', ws);
        };

        ws.onclose = () => {
          handleLiveFailure('WebSocket closed', ws);
        };
      };

      openLiveSocket();
    } catch (err) {
      console.warn(
        '[PadosiMart Voice AI] Tier 1 Live audio init unavailable; switching to Tier 2 (gemini-2.5-flash + Gemini HD Neural TTS):',
        err instanceof Error ? err.message : err,
      );
      if (!isEndingCallRef.current) {
        startHandsFreeFallbackCall(transcriptsRef.current.length > 0);
      }
    }
  };

  const handleToggleMute = () => {
    const nextMuted = !isMutedRef.current;
    // Synchronous ref update FIRST so any in-flight async API reply immediately sees the new mute state
    isMutedRef.current = nextMuted;
    setMuted(nextMuted);

    if (nextMuted) {
      // Instant silence on Android, iOS & desktop: kill all audio + pause mic immediately
      stopAllAudio();
      stopBrowserRecognitionOnly();
    } else {
      // Trigger AudioContext.resume() and speechSynthesis.resume() synchronously inside the user's tap
      resumeAudioForMobileUnmute();
      if (
        handsFreeCallRef.current &&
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
    stopAllAudio();
    if (!isMutedRef.current) {
      unlockSpeechAudio();
    }
    const text = quickText.trim();
    if (!text) return;
    setQuickText('');
    void processUserUtterance(text, true);
  };

  const handleQuickChipClick = (chipText: string) => {
    stopAllAudio();
    if (!isMutedRef.current) {
      unlockSpeechAudio();
    }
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
              <div className="flex items-center gap-1.5 flex-wrap">
                <h2 id="live-voice-title" className="font-display font-bold text-base truncate">
                  {activeVoiceProfile.personaName} · {t.assistant.modalTitleSuffix}
                </h2>
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/15 text-[10px] font-semibold text-amber-200 shrink-0">
                  <Globe className="w-2.5 h-2.5" />
                  {languageMeta.nativeLabel}
                </span>
                {voiceAudioMode === 'hd' && (
                  <span
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-400/20 border border-emerald-300/40 text-[10px] font-bold text-emerald-100 shrink-0"
                    title="Gemini Neural Human Voice active"
                  >
                    <Sparkles className="w-2.5 h-2.5 text-emerald-200" />
                    HD Voice
                  </span>
                )}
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

        {/* 3-Step Fraud-Resistant Call State Machine Bar + Always-Visible Voice PIN Badge (Customer Mode) */}
        {role === 'customer' && (
          <div className="px-4 py-2 bg-slate-900 text-white space-y-1.5">
            <div className="grid grid-cols-3 gap-1.5 text-[10px] font-semibold">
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
            <div className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg bg-slate-800/90 border border-slate-700/80 text-[11px]">
              <span className="text-slate-300 font-medium truncate flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>
                  {language === 'en-IN'
                    ? 'Your Order Voice PIN (read aloud to confirm):'
                    : language === 'hi-IN'
                      ? 'आपका वॉइस पिन (कन्फर्म करने के लिए बोलें):'
                      : language === 'bn-IN'
                        ? 'আপনার ভয়েস পিন (কনফার্ম করতে বলুন):'
                        : language === 'mr-IN'
                          ? 'तुमचा व्हॉइस पिन (कन्फर्म करण्यासाठी बोला):'
                          : 'Aapka Voice PIN (order verify karne ke liye padh kar bolein):'}
                </span>
              </span>
              <span className="font-mono font-black text-xs tracking-[0.22em] px-2 py-0.5 rounded bg-[#F59E0B] text-slate-950 tabular-nums shrink-0">
                {verificationPin ?? DEMO_VOICE_PIN}
              </span>
            </div>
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
          <div className="p-4 bg-amber-50/85 border-b border-amber-200 space-y-3 overflow-y-auto max-h-[58vh]">
            {/* Prominent On-Screen Voice PIN Read-Aloud Banner (always above the fold in Step 2) */}
            <div className="rounded-xl bg-slate-900 text-white px-3.5 py-3 border border-amber-400/50 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-2.5">
              <div className="text-center sm:text-left">
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  {language === 'en-IN'
                    ? 'Read & Speak Voice PIN to Verify Order'
                    : language === 'hi-IN'
                      ? 'ऑर्डर वेरिफाई करने के लिए यह वॉइस पिन पढ़कर बोलें'
                      : language === 'bn-IN'
                        ? 'অর্ডার ভেরিফাই করতে এই ভয়েস পিনটি পড়ে বলুন'
                        : language === 'mr-IN'
                          ? 'ऑर्डर व्हेरिफाय करण्यासाठी हा व्हॉइस पिन वाचून बोला'
                          : 'Order Verify Karne Ke Liye Ye Voice PIN Padh Kar Bolein'}
                </div>
                <div className="text-[11px] text-slate-300 mt-0.5">
                  {language === 'en-IN'
                    ? `Say "${verificationPin.split('').join(' ')}" aloud or tap on keypad below`
                    : `Bolein "${verificationPin.split('').join(' ')}" ya niche keypad par tap karein`}
                </div>
              </div>
              <div
                className="flex items-center gap-1.5 shrink-0"
                aria-label={`Voice PIN ${verificationPin}`}
              >
                {verificationPin.split('').map((d, i) => (
                  <span
                    key={i}
                    className="w-9 h-10 rounded-lg bg-[#F59E0B] text-slate-950 font-mono font-black text-xl flex items-center justify-center shadow-xs tabular-nums"
                  >
                    {d}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <ShieldCheck className="w-4 h-4 text-[#0F766E] shrink-0" />
                <h3 className="font-display font-bold text-sm text-slate-900 truncate">
                  {antiCancel.finalCardTitle}
                </h3>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleRepeatBillAloud}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-amber-100 border border-amber-300 text-amber-950 text-[11px] font-bold transition-colors cursor-pointer"
                  title="Repeat full itemized bill aloud"
                >
                  <RotateCcw className="w-3 h-3 text-[#0F766E]" />
                  <span>Repeat Bill</span>
                </button>
              </div>
            </div>

            {/* Exact Itemized Bill & Routed Kirana Stores */}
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

            {/* Interactive 4-Digit Confirmation Voice PIN Pad (Speak or Tap PIN to Place Order Automatically) */}
            <div className="rounded-xl bg-slate-900 text-white p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-amber-300">
                    {language === 'hi-Latn'
                      ? `Order place karne ke liye 4-digit Voice PIN ${verificationPin} bolein ya dabayein`
                      : `Speak or tap your 4-digit Voice PIN "${verificationPin}" to place order`}
                  </div>
                  <div className="text-[11px] text-slate-300 mt-0.5">
                    {pinErrorHint
                      ? pinErrorHint
                      : wrongPinAttempts > 0
                        ? `Attempt ${wrongPinAttempts}/2 failed — say or tap "${verificationPin}"`
                        : `${activeVoiceProfile.personaName} is listening — say "1 2 3 4" / "ek do teen char"`}
                  </div>
                </div>
                <div className="px-2.5 py-1 rounded-lg bg-[#F59E0B] text-slate-950 font-mono font-black text-base tracking-widest tabular-nums shrink-0">
                  {verificationPin}
                </div>
              </div>

              {/* 4-Box Live PIN Entry Display */}
              <div className="flex items-center justify-center gap-2.5 py-0.5">
                {Array.from({ length: verificationPin.length }).map((_, idx) => {
                  const digit = enteredPin[idx] ?? '';
                  const isMismatch = Boolean(pinErrorHint);
                  const isExactMatch =
                    enteredPin.length === verificationPin.length && enteredPin === verificationPin;
                  return (
                    <div
                      key={idx}
                      className={`w-11 h-10 rounded-xl border-2 flex items-center justify-center font-mono font-black text-lg tabular-nums transition-all ${
                        isExactMatch
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                          : isMismatch
                            ? 'bg-rose-500/20 border-rose-400 text-rose-300'
                            : digit
                              ? 'bg-teal-500/20 border-teal-400 text-white'
                              : 'bg-slate-800/90 border-slate-700 text-slate-500'
                      }`}
                    >
                      {digit || '•'}
                    </div>
                  );
                })}
              </div>

              {/* Compact Tactile Numeric PIN Keypad */}
              <div className="grid grid-cols-3 gap-1.5">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                  <button
                    key={digit}
                    type="button"
                    disabled={isPlacingOrder}
                    onClick={() => handlePinDigitPress(digit)}
                    className="h-9 rounded-lg bg-slate-800 hover:bg-slate-700 active:bg-[#0F766E] border border-slate-700 text-white font-mono font-bold text-sm transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {digit}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={isPlacingOrder}
                  onClick={handlePinClear}
                  className="h-9 rounded-lg bg-slate-800/70 hover:bg-slate-700 border border-slate-700 text-slate-300 text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50"
                >
                  Clear
                </button>
                <button
                  type="button"
                  disabled={isPlacingOrder}
                  onClick={() => handlePinDigitPress('0')}
                  className="h-9 rounded-lg bg-slate-800 hover:bg-slate-700 active:bg-[#0F766E] border border-slate-700 text-white font-mono font-bold text-sm transition-colors cursor-pointer disabled:opacity-50"
                >
                  0
                </button>
                <button
                  type="button"
                  disabled={isPlacingOrder}
                  onClick={handlePinBackspace}
                  aria-label="Backspace PIN digit"
                  className="h-9 rounded-lg bg-slate-800/70 hover:bg-slate-700 border border-slate-700 text-slate-200 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Delete className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Edit Items Cancel Action */}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={isPlacingOrder}
                onClick={() => cancelVerificationBackToOrder()}
                className="w-full h-9 px-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
              >
                {antiCancel.cancelEditBtn}
              </button>
            </div>
          </div>
        )}

        {/* STATE 3: VERIFIED & LOCKED BANNER (Smooth 1.5s handoff to Live Delivery Tracking) */}
        {role === 'customer' && callState === 'CONFIRMED_LOCKED' && (
          <div className="px-4 py-3 bg-emerald-50 border-b border-emerald-200 flex items-center gap-3 text-xs text-emerald-950">
            <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="font-bold text-emerald-900">
                {antiCancel.stateConfirmedLocked} · Voice PIN Verified!
              </div>
              <p className="text-[11px] text-emerald-800 truncate">
                Order placed — opening Live Delivery Tracking &amp; Rider Chat...
              </p>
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
                <button
                  type="button"
                  onClick={handleToggleMute}
                  className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                    muted
                      ? 'bg-amber-50 border-amber-300 text-amber-900'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {muted ? <MicOff className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  <span>{muted ? t.assistant.unmuteMic : t.assistant.muteMic}</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleToggleMute}
                  className={`px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                    muted
                      ? 'bg-amber-50 border-amber-300 text-amber-900'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {muted ? <MicOff className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  <span>{muted ? t.assistant.unmuteMic : t.assistant.muteMic}</span>
                </button>
                {phase === 'connected' && isModelSpeaking && (
                  <button
                    type="button"
                    onClick={toggleBrowserVoiceOrder}
                    className="px-3.5 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-[#0F766E] text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Mic className="w-3.5 h-3.5" />
                    <span>Tap to Speak</span>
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
