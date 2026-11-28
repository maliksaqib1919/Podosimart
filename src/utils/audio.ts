import { ASSISTANT_VOICE_PROFILES } from '../data/seed';
import type { AppLanguage, AssistantVoiceName, Order, ShopSplitOrder, SpeechLang } from '../types';
import { sanitizeTextForSpeech, synthesizeHumanSpeech } from './aiClient';

let activeHumanAudioEl: HTMLAudioElement | null = null;
let activeHumanAudioUrl: string | null = null;
let sharedAudioCtx: AudioContext | null = null;
let activePlaybackSource: AudioBufferSourceNode | null = null;
let activePlaybackFinishTimer: number | null = null;
let activeSpeechSpeakTimer: number | null = null;
let speechGenerationSeq = 0;
let unlockListenerBound = false;

interface WindowWithActiveUtterance extends Window {
  __activeUtterance?: SpeechSynthesisUtterance | null;
}

function getAudioContextCtor(): (typeof AudioContext) | null {
  if (typeof window === 'undefined') return null;
  return (
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext ||
    null
  );
}

/**
 * Returns a shared Web Audio AudioContext that stays unlocked across async fetches
 * (such as Gemini TTS generation) once any user gesture has occurred on the page.
 */
export function ensureUnlockedAudioContext(): AudioContext | null {
  const AudioCtx = getAudioContextCtor();
  if (!AudioCtx) return null;

  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    try {
      sharedAudioCtx = new AudioCtx();
    } catch {
      return null;
    }
  }

  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }

  return sharedAudioCtx;
}

/**
 * Unlocks both Web Audio and `window.speechSynthesis` synchronously inside a user
 * gesture (Start Live Call, Send, quick suggestion chips) so async API replies are
 * never silently blocked by Chrome/macOS/Safari autoplay policies.
 */
export function unlockSpeechAudio(): void {
  ensureUnlockedAudioContext();
  if (typeof window === 'undefined') return;
  if (
    typeof window.speechSynthesis === 'undefined' ||
    typeof SpeechSynthesisUtterance === 'undefined'
  ) {
    return;
  }

  try {
    window.speechSynthesis.resume();
    // Warm up Chrome/macOS asynchronous voice list early
    window.speechSynthesis.getVoices();
    const u = new SpeechSynthesisUtterance('');
    u.volume = 0;
    (window as WindowWithActiveUtterance).__activeUtterance = u;
    window.speechSynthesis.speak(u);
  } catch (err) {
    console.error('[PadosiMart] Failed to unlock speechSynthesis audio:', err);
  }
}

if (typeof window !== 'undefined' && !unlockListenerBound) {
  unlockListenerBound = true;
  const unlockOnce = () => {
    ensureUnlockedAudioContext();
    if (typeof window.speechSynthesis !== 'undefined') {
      try {
        window.speechSynthesis.resume();
        window.speechSynthesis.getVoices();
      } catch {
        // Ignore
      }
    }
  };
  window.addEventListener('pointerdown', unlockOnce, { passive: true });
  window.addEventListener('keydown', unlockOnce, { passive: true });
}

function appLanguageToSpeechLang(lang: AppLanguage = 'hi-Latn'): SpeechLang {
  switch (lang) {
    case 'en-IN':
      return 'en-IN';
    case 'bn-IN':
      return 'bn-IN';
    case 'mr-IN':
      return 'mr-IN';
    case 'hi-IN':
    case 'hi-Latn':
    default:
      return 'hi-IN';
  }
}

function revokeActiveAudioUrl(): void {
  if (activeHumanAudioUrl) {
    try {
      URL.revokeObjectURL(activeHumanAudioUrl);
    } catch {
      // Ignore revoke errors
    }
    activeHumanAudioUrl = null;
  }
}

export function stopHumanSpeech(): void {
  speechGenerationSeq += 1;

  if (activePlaybackFinishTimer !== null) {
    window.clearTimeout(activePlaybackFinishTimer);
    activePlaybackFinishTimer = null;
  }
  if (activeSpeechSpeakTimer !== null) {
    window.clearTimeout(activeSpeechSpeakTimer);
    activeSpeechSpeakTimer = null;
  }
  if (activeHumanAudioEl) {
    try {
      activeHumanAudioEl.onended = null;
      activeHumanAudioEl.onerror = null;
      activeHumanAudioEl.pause();
      activeHumanAudioEl.currentTime = 0;
    } catch {
      // Ignore stop errors
    }
    activeHumanAudioEl = null;
  }
  revokeActiveAudioUrl();

  if (activePlaybackSource) {
    try {
      activePlaybackSource.onended = null;
      activePlaybackSource.stop();
      activePlaybackSource.disconnect();
    } catch {
      // Ignore already stopped source
    }
    activePlaybackSource = null;
  }

  if (typeof window !== 'undefined') {
    (window as WindowWithActiveUtterance).__activeUtterance = null;
    if (typeof window.speechSynthesis !== 'undefined') {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cancel errors
      }
    }
  }
}

export function playSoftNotificationBell(): void {
  if (typeof window === 'undefined') return;
  try {
    const ctx = ensureUnlockedAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const notes = [880, 1174.66]; // Warm pleasant A5 -> D6 Kirana counter chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);

      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.16, now + idx * 0.14 + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.42);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.45);
    });
  } catch {
    // Ignore autoplay restriction errors cleanly
  }
}

/**
 * Pleasant soft shop-bell "ding-dong" chime synthesized gently via Web Audio API
 * right before announcing a new Kirana order aloud.
 */
export function playSoftShopBellDingDong(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  return new Promise((resolve) => {
    try {
      const ctx = ensureUnlockedAudioContext();
      if (!ctx) {
        resolve();
        return;
      }
      const now = ctx.currentTime;

      // Soft warm E6 ("ding") -> C6 ("dong") doorbell chime
      const tones = [
        { freq: 1318.51, offset: 0, duration: 0.36, peak: 0.14 },
        { freq: 1046.5, offset: 0.18, duration: 0.48, peak: 0.13 },
      ];

      for (const tone of tones) {
        const osc = ctx.createOscillator();
        const harmonic = ctx.createOscillator();
        const gain = ctx.createGain();
        const harmonicGain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(tone.freq, now + tone.offset);
        harmonic.type = 'triangle';
        harmonic.frequency.setValueAtTime(tone.freq * 2, now + tone.offset);

        gain.gain.setValueAtTime(0.001, now + tone.offset);
        gain.gain.exponentialRampToValueAtTime(tone.peak, now + tone.offset + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + tone.offset + tone.duration);

        harmonicGain.gain.setValueAtTime(0.001, now + tone.offset);
        harmonicGain.gain.exponentialRampToValueAtTime(tone.peak * 0.18, now + tone.offset + 0.012);
        harmonicGain.gain.exponentialRampToValueAtTime(0.0008, now + tone.offset + tone.duration * 0.6);

        osc.connect(gain);
        harmonic.connect(harmonicGain);
        gain.connect(ctx.destination);
        harmonicGain.connect(ctx.destination);

        osc.start(now + tone.offset);
        harmonic.start(now + tone.offset);
        osc.stop(now + tone.offset + tone.duration + 0.02);
        harmonic.stop(now + tone.offset + tone.duration * 0.65);
      }

      // Pause briefly so the ding-dong finishes cleanly before human speech begins
      window.setTimeout(resolve, 360);
    } catch {
      resolve();
    }
  });
}

/**
 * Distinct, bright 3-note Kirana counter ping chime played in real time
 * whenever a new order enters the Merchant Dashboard queue.
 */
export function playMerchantOrderPing(): void {
  if (typeof window === 'undefined') return;
  try {
    const ctx = ensureUnlockedAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Bright ascending A5 -> D6 -> G6 shop counter bell triad
    const triad = [
      { freq: 880, offset: 0, peak: 0.2 },
      { freq: 1174.66, offset: 0.11, peak: 0.22 },
      { freq: 1567.98, offset: 0.22, peak: 0.24 },
    ];

    triad.forEach(({ freq, offset, peak }) => {
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const gain = ctx.createGain();
      const overtoneGain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + offset);

      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 2, now + offset);

      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.exponentialRampToValueAtTime(peak, now + offset + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.48);

      overtoneGain.gain.setValueAtTime(0.001, now + offset);
      overtoneGain.gain.exponentialRampToValueAtTime(peak * 0.28, now + offset + 0.015);
      overtoneGain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.3);

      osc.connect(gain);
      overtone.connect(overtoneGain);
      gain.connect(ctx.destination);
      overtoneGain.connect(ctx.destination);

      osc.start(now + offset);
      overtone.start(now + offset);
      osc.stop(now + offset + 0.5);
      overtone.stop(now + offset + 0.35);
    });
  } catch {
    // Ignore autoplay restrictions cleanly
  }
}

/** Convert 16kHz Float32 mic samples to 16-bit signed LE PCM base64 for Gemini Live API. */
export function float32ToPcm16Base64(float32: Float32Array): string {
  const buffer = new ArrayBuffer(float32.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < float32.length; i++) {
    const clamped = Math.max(-1, Math.min(1, float32[i]));
    view.setInt16(i * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

/** Decode 24kHz 16-bit signed LE PCM base64 from Gemini Live/TTS API into Float32 samples. */
export function pcm16Base64ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const sampleCount = Math.floor(bytes.byteLength / 2);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const float32 = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    float32[i] = view.getInt16(i * 2, true) / 32768;
  }
  return float32;
}

/**
 * Wraps raw 16-bit LE PCM bytes in a standard 44-byte RIFF/WAVE header if they do not
 * already carry a RIFF/MP3/OGG container, ensuring identical crisp playback via both
 * AudioContext and HTML5 Audio across Android, iPhone, Windows, and Mac.
 */
function ensurePlayableAudioContainer(
  bytes: Uint8Array,
  mimeType: string,
): { bytes: Uint8Array; mimeType: string } {
  const hasRiffHeader =
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46;

  const lowerMime = mimeType.toLowerCase();
  const isCompressed =
    lowerMime.includes('mpeg') || lowerMime.includes('mp3') || lowerMime.includes('ogg');

  if (hasRiffHeader || isCompressed) {
    return { bytes, mimeType: hasRiffHeader ? 'audio/wav' : mimeType };
  }

  const rateMatch = mimeType.match(/rate=(\d+)/i);
  const sampleRate = rateMatch
    ? Math.max(8000, Math.min(48000, parseInt(rateMatch[1], 10)))
    : 24000;
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;

  const wavBuffer = new ArrayBuffer(44 + bytes.byteLength);
  const view = new DataView(wavBuffer);
  const out = new Uint8Array(wavBuffer);

  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + bytes.byteLength, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeAscii(36, 'data');
  view.setUint32(40, bytes.byteLength, true);
  out.set(bytes, 44);

  return { bytes: out, mimeType: 'audio/wav' };
}

/**
 * Plays a playable WAV/MP3 Blob via standard HTML5 Audio element.
 */
async function playAudioBytesViaHtmlAudio(
  bytes: Uint8Array,
  mimeType: string,
  expectedSeq: number,
  onComplete?: () => void,
): Promise<void> {
  if (speechGenerationSeq !== expectedSeq) {
    onComplete?.();
    return;
  }

  const blob = new Blob([bytes as unknown as BlobPart], { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);
  revokeActiveAudioUrl();
  activeHumanAudioUrl = objectUrl;

  const audio = new Audio(objectUrl);
  audio.preload = 'auto';
  activeHumanAudioEl = audio;

  await new Promise<void>((resolve, reject) => {
    let done = false;
    const finishOnce = () => {
      if (done) return;
      done = true;
      if (activePlaybackFinishTimer !== null) {
        window.clearTimeout(activePlaybackFinishTimer);
        activePlaybackFinishTimer = null;
      }
      if (activeHumanAudioEl === audio) {
        activeHumanAudioEl = null;
      }
      if (activeHumanAudioUrl === objectUrl) {
        revokeActiveAudioUrl();
      } else {
        try {
          URL.revokeObjectURL(objectUrl);
        } catch {
          // Ignore
        }
      }
      onComplete?.();
      resolve();
    };

    audio.onended = finishOnce;
    audio.onerror = () => {
      if (done) return;
      done = true;
      if (activeHumanAudioEl === audio) activeHumanAudioEl = null;
      revokeActiveAudioUrl();
      reject(new Error('HTML5 Audio playback failed'));
    };

    void audio.play().catch((err) => {
      if (done) return;
      done = true;
      if (activeHumanAudioEl === audio) activeHumanAudioEl = null;
      revokeActiveAudioUrl();
      reject(err);
    });
  });
}

/**
 * Decodes and plays Gemini TTS audio via the gesture-unlocked AudioContext (primary,
 * best across iOS Safari, Android Chrome, Windows, and Mac) with automatic fallback
 * to standard HTML5 Audio Blob playback. Fires `onComplete` strictly on `onended`.
 */
async function playGeminiAudioBuffer(
  base64Audio: string,
  mimeType: string,
  expectedSeq: number,
  onComplete?: () => void,
): Promise<void> {
  if (speechGenerationSeq !== expectedSeq) {
    onComplete?.();
    return;
  }

  const binary = atob(base64Audio);
  const rawBytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    rawBytes[i] = binary.charCodeAt(i);
  }

  const { bytes: playableBytes, mimeType: playableMime } = ensurePlayableAudioContainer(
    rawBytes,
    mimeType,
  );

  const ctx = ensureUnlockedAudioContext();
  if (!ctx) {
    await playAudioBytesViaHtmlAudio(playableBytes, playableMime, expectedSeq, onComplete);
    return;
  }

  if (ctx.state === 'suspended') {
    await ctx.resume().catch(() => {});
  }

  let audioBuffer: AudioBuffer;
  try {
    const copy = new ArrayBuffer(playableBytes.byteLength);
    new Uint8Array(copy).set(playableBytes);
    audioBuffer = await ctx.decodeAudioData(copy);
  } catch {
    await playAudioBytesViaHtmlAudio(playableBytes, playableMime, expectedSeq, onComplete);
    return;
  }

  if (speechGenerationSeq !== expectedSeq) {
    onComplete?.();
    return;
  }

  await new Promise<void>((resolve) => {
    const src = ctx.createBufferSource();
    src.buffer = audioBuffer;
    src.connect(ctx.destination);
    activePlaybackSource = src;

    let done = false;
    const finishOnce = () => {
      if (done) return;
      done = true;
      if (activePlaybackFinishTimer !== null) {
        window.clearTimeout(activePlaybackFinishTimer);
        activePlaybackFinishTimer = null;
      }
      if (activePlaybackSource === src) {
        activePlaybackSource = null;
      }
      try {
        src.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      onComplete?.();
      resolve();
    };

    const maxWaitMs = Math.max(2500, Math.ceil(audioBuffer.duration * 1000) + 1500);
    activePlaybackFinishTimer = window.setTimeout(finishOnce, maxWaitMs);

    src.onended = finishOnce;
    src.start(0);
  });
}

/**
 * Selects a valid browser voice only when `getVoices()` returns a populated list.
 * Returns `null` when empty so `utterance.voice` remains unset and the OS default plays.
 */
function pickSafeBrowserVoice(
  targetLang: string,
  voiceName?: AssistantVoiceName,
): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || typeof window.speechSynthesis === 'undefined') {
    return null;
  }
  const voices = window.speechSynthesis.getVoices();
  if (!Array.isArray(voices) || voices.length === 0) {
    return null;
  }

  const normalizedLang = targetLang.toLowerCase();
  const langPrefix = normalizedLang.split('-')[0];
  const prefersFemale = voiceName === 'Kore' || voiceName === 'Aoede';

  const exactLangVoices = voices.filter(
    (v) => v && typeof v.lang === 'string' && v.lang.toLowerCase() === normalizedLang,
  );
  const enInVoices = voices.filter(
    (v) => v && typeof v.lang === 'string' && v.lang.toLowerCase() === 'en-in',
  );
  const prefixVoices = voices.filter(
    (v) => v && typeof v.lang === 'string' && v.lang.toLowerCase().startsWith(langPrefix),
  );
  const englishVoices = voices.filter(
    (v) => v && typeof v.lang === 'string' && v.lang.toLowerCase().startsWith('en'),
  );

  const pool =
    exactLangVoices.length > 0
      ? exactLangVoices
      : enInVoices.length > 0
        ? enInVoices
        : prefixVoices.length > 0
          ? prefixVoices
          : englishVoices.length > 0
            ? englishVoices
            : voices;

  if (prefersFemale) {
    const femaleMatch = pool.find((v) =>
      /female|samantha|veena|lekha|heera|priya|aditi|tessa|karen|moira|google.*female/i.test(
        v.name,
      ),
    );
    if (femaleMatch) return femaleMatch;
  } else {
    const maleMatch = pool.find((v) =>
      /male|rishi|daniel|alex|aaron|prabhat|neel|arthur|google.*male/i.test(v.name),
    );
    if (maleMatch) return maleMatch;
  }

  return pool.find((v) => v.localService) ?? pool[0] ?? null;
}

/**
 * Chrome/macOS-safe `window.speechSynthesis` playback:
 * 1. Calls `cancel()` + `resume()`, then waits 60ms via `setTimeout` before `speak()`
 *    to eliminate Chrome's cancel/speak race condition.
 * 2. Anchors the utterance on `window.__activeUtterance` to prevent Chrome GC kill.
 * 3. Explicitly sets `volume = 1`, `rate = 1.0`, `lang = 'en-IN'` and leaves `voice`
 *    unset whenever `getVoices()` is empty so the system default voice always plays.
 * 4. Logs any `utterance.onerror` event to the console and reliably calls `onComplete`.
 */
export function speakWithBrowserSynthesis(
  text: string,
  expectedSeq: number,
  options?: {
    voiceName?: AssistantVoiceName;
    appLanguage?: AppLanguage;
    onComplete?: () => void;
  },
): Promise<boolean> {
  if (
    typeof window === 'undefined' ||
    typeof window.speechSynthesis === 'undefined' ||
    typeof SpeechSynthesisUtterance === 'undefined'
  ) {
    options?.onComplete?.();
    return Promise.resolve(false);
  }

  return new Promise<boolean>((resolve) => {
    let settled = false;
    const finishOnce = (played: boolean, utteranceRef?: SpeechSynthesisUtterance) => {
      if (settled) return;
      settled = true;
      if (activeSpeechSpeakTimer !== null) {
        window.clearTimeout(activeSpeechSpeakTimer);
        activeSpeechSpeakTimer = null;
      }
      if (activePlaybackFinishTimer !== null) {
        window.clearTimeout(activePlaybackFinishTimer);
        activePlaybackFinishTimer = null;
      }
      const win = window as WindowWithActiveUtterance;
      if (!utteranceRef || win.__activeUtterance === utteranceRef) {
        win.__activeUtterance = null;
      }
      options?.onComplete?.();
      resolve(played);
    };

    try {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.volume = 1;
      utterance.rate = 1.0;
      utterance.lang = 'en-IN';

      // Only assign a voice if getVoices() returns a valid voice; otherwise leave unset for system default
      const preferredLang =
        options?.appLanguage === 'hi-IN' ||
        options?.appLanguage === 'bn-IN' ||
        options?.appLanguage === 'mr-IN'
          ? options.appLanguage
          : 'en-IN';
      const chosenVoice = pickSafeBrowserVoice(preferredLang, options?.voiceName);
      if (chosenVoice) {
        utterance.voice = chosenVoice;
        if (preferredLang !== 'en-IN' && chosenVoice.lang.toLowerCase().startsWith(preferredLang.split('-')[0])) {
          utterance.lang = chosenVoice.lang;
        }
      }

      // Prevent Chrome garbage collection bug by anchoring the active utterance on window
      (window as WindowWithActiveUtterance).__activeUtterance = utterance;

      utterance.onend = () => {
        finishOnce(true, utterance);
      };

      utterance.onerror = (event) => {
        console.error('[PadosiMart] window.speechSynthesis error:', event.error, event);
        finishOnce(false, utterance);
      };

      // Safety timeout so UI/hands-free state never hangs if Chrome drops onend
      const safetyMs = Math.min(20000, Math.max(5000, text.length * 120));
      activePlaybackFinishTimer = window.setTimeout(() => {
        finishOnce(true, utterance);
      }, safetyMs);

      // Fix Chrome's cancel() + speak() race condition: cancel -> resume -> 60ms delay -> speak
      window.speechSynthesis.cancel();
      window.speechSynthesis.resume();

      activeSpeechSpeakTimer = window.setTimeout(() => {
        activeSpeechSpeakTimer = null;
        if (speechGenerationSeq !== expectedSeq || settled) {
          finishOnce(false, utterance);
          return;
        }
        try {
          window.speechSynthesis.resume();
          (window as WindowWithActiveUtterance).__activeUtterance = utterance;
          window.speechSynthesis.speak(utterance);
        } catch (speakErr) {
          console.error('[PadosiMart] window.speechSynthesis.speak threw:', speakErr);
          finishOnce(false, utterance);
        }
      }, 60);
    } catch (err) {
      console.error('[PadosiMart] Failed to initialize SpeechSynthesisUtterance:', err);
      finishOnce(false);
    }
  });
}

/**
 * Plays natural speech via Gemini Native TTS (`gemini-2.5-flash-preview-tts` on `/api/ai/tts`)
 * with an automatic, Chrome/macOS-hardened `window.speechSynthesis` fallback whenever
 * Gemini TTS is unavailable or blocked, ensuring replies are never silent.
 */
export async function playHumanSpeech(
  text: string,
  options?: {
    voiceName?: AssistantVoiceName;
    style?: string;
    lang?: SpeechLang;
    appLanguage?: AppLanguage;
    onComplete?: () => void;
    preferBrowserFast?: boolean;
    preferPreviewTts?: boolean;
  },
): Promise<{ played: boolean; engine: 'gemini-tts' | 'speech-synthesis'; error?: string }> {
  if (typeof window === 'undefined') {
    options?.onComplete?.();
    return { played: false, engine: 'speech-synthesis' };
  }

  const cleanedText = sanitizeTextForSpeech(text);
  if (!cleanedText) {
    options?.onComplete?.();
    return { played: false, engine: 'speech-synthesis' };
  }

  const rawVoice = options?.voiceName ?? 'Puck';
  // Migrate any legacy 'Zephyr' selection to Meera's 'Kore' voice cleanly
  const voiceName: AssistantVoiceName = rawVoice === 'Zephyr' ? 'Kore' : rawVoice;
  const profile =
    ASSISTANT_VOICE_PROFILES.find((p) => p.voiceName === voiceName) ??
    ASSISTANT_VOICE_PROFILES[0];
  const style = options?.style ?? profile.stylePrompt;

  stopHumanSpeech();
  const currentSeq = speechGenerationSeq;

  try {
    const res = await synthesizeHumanSpeech(
      cleanedText,
      voiceName,
      style,
      options?.appLanguage ?? 'hi-Latn',
      true,
    );

    if (speechGenerationSeq !== currentSeq) {
      options?.onComplete?.();
      return { played: false, engine: 'gemini-tts' };
    }

    await playGeminiAudioBuffer(res.audioBase64, res.mimeType, currentSeq, options?.onComplete);
    return { played: true, engine: 'gemini-tts' };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gemini TTS unavailable';
    if (speechGenerationSeq !== currentSeq) {
      options?.onComplete?.();
      return { played: false, engine: 'speech-synthesis', error: message };
    }

    // Automatic Chrome/macOS-safe browser speechSynthesis fallback so voice replies are never silent
    const played = await speakWithBrowserSynthesis(cleanedText, currentSeq, {
      voiceName,
      appLanguage: options?.appLanguage,
      onComplete: options?.onComplete,
    });
    return { played, engine: 'speech-synthesis', error: played ? undefined : message };
  }
}

/**
 * Formats an incoming Kirana order into warm, natural, conversational spoken phrasing
 * with gentle comma pauses for the Dukaandar alert.
 */
export function formatMerchantOrderAlertText(
  order: Order,
  split: ShopSplitOrder,
  language: AppLanguage = 'hi-Latn',
): string {
  const verifiedTag = order.isVerifiedOrder ? 'voice-verified ' : '';
  const items = split.items;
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

  const formattedItems =
    items.length <= 1
      ? items.map((i) => `${i.quantity} ${i.name}`).join('')
      : `${items
          .slice(0, -1)
          .map((i) => `${i.quantity} ${i.name}`)
          .join(', ')}${joiner}${items[items.length - 1].quantity} ${items[items.length - 1].name}`;

  const paymentLabel = order.paymentMethod === 'KHATA' ? 'Smart Khata' : 'Cash on Delivery';

  switch (language) {
    case 'en-IN':
      return `Namaste! A new ${verifiedTag}order has arrived for ${split.storeName}. ${formattedItems} — total ${split.subtotal} rupees, via ${paymentLabel}. Please confirm soon.`;
    case 'hi-IN':
      return `नमस्ते! नया ${order.isVerifiedOrder ? 'वॉइस-वेरिफाइड ' : ''}ऑर्डर आया है। ${formattedItems} — कुल ${split.subtotal} रुपये, ${paymentLabel} पर। कृपया जल्दी कन्फर्म करें।`;
    case 'bn-IN':
      return `নমস্কার! ${split.storeName}-এ নতুন ${order.isVerifiedOrder ? 'ভয়েস-ভেরিফাইড ' : ''}অর্ডার এসেছে। ${formattedItems} — মোট ${split.subtotal} টাকা, ${paymentLabel}-এ। অনুগ্রহ করে দ্রুত কনফার্ম করুন।`;
    case 'mr-IN':
      return `नमस्कार! ${split.storeName} साठी नवीन ${order.isVerifiedOrder ? 'व्हॉइस-व्हेरिफाइड ' : ''}ऑर्डर आली आहे. ${formattedItems} — एकूण ${split.subtotal} रुपये, ${paymentLabel} वर. कृपया लवकर कन्फर्म करा.`;
    case 'hi-Latn':
    default:
      return `Namaste! Naya ${verifiedTag}order aaya hai. ${formattedItems} — kul ${split.subtotal} rupaye, ${paymentLabel} par. Kripya jaldi confirm karein.`;
  }
}

/**
 * Natural, human-like Merchant (Dukaandar) Voice Alert utility:
 * 1. Plays a gentle, pleasant shop-bell ding-dong chime via Web Audio API.
 * 2. Calls Gemini Native Neural TTS (`gemini-2.5-flash-preview-tts` with warm Kore/Aoede voice,
 *    played cleanly via AudioContext / HTML5 Audio).
 */
export async function speakNaturalMerchantAlert(
  text: string,
  language: AppLanguage = 'hi-Latn',
  options?: {
    voiceName?: AssistantVoiceName;
    skipChime?: boolean;
    onComplete?: () => void;
  },
): Promise<{ played: boolean; engine: 'gemini-tts' | 'speech-synthesis'; error?: string }> {
  if (typeof window === 'undefined') {
    options?.onComplete?.();
    return { played: false, engine: 'speech-synthesis' };
  }

  stopHumanSpeech();

  if (!options?.skipChime) {
    await playSoftShopBellDingDong();
  }

  const speechLang = appLanguageToSpeechLang(language);
  const voiceName = options?.voiceName ?? 'Kore';

  return playHumanSpeech(text, {
    voiceName,
    lang: speechLang,
    appLanguage: language,
    preferPreviewTts: true,
    style:
      'Warm, realistic, friendly human Indian neighborhood shop assistant announcing a new Kirana order with natural breathing pauses, gentle warmth, and clear Indian accent.',
    onComplete: options?.onComplete,
  });
}

export function speakIncomingOrderHinglish(
  order: Order,
  split: ShopSplitOrder,
  lang: SpeechLang = 'hi-IN',
  voiceName: AssistantVoiceName = 'Kore',
  appLanguage?: AppLanguage,
): void {
  if (typeof window === 'undefined') return;

  const resolvedAppLang: AppLanguage =
    appLanguage ??
    (lang === 'en-IN'
      ? 'en-IN'
      : lang === 'bn-IN'
        ? 'bn-IN'
        : lang === 'mr-IN'
          ? 'mr-IN'
          : 'hi-Latn');

  const text = formatMerchantOrderAlertText(order, split, resolvedAppLang);

  void speakNaturalMerchantAlert(text, resolvedAppLang, {
    voiceName: voiceName === 'Puck' || voiceName === 'Kore' ? voiceName : 'Kore',
  });
}

export interface SpeechRecognitionEventLike {
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      0: { transcript: string };
    };
  };
}

export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort?: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

export function createBrowserSpeechRecognizer(
  lang: SpeechLang,
): SpeechRecognitionLike | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
  if (!Ctor) return null;

  const recognizer = new Ctor();
  recognizer.lang = lang;
  recognizer.continuous = false;
  recognizer.interimResults = true;
  return recognizer;
}
