import type { AppLanguage, AssistantVoiceName, Order, ShopSplitOrder, SpeechLang } from '../types';
import { sanitizeTextForSpeech, synthesizeHumanSpeech } from './aiClient';

let sharedAudioCtx: AudioContext | null = null;
let sharedNeuralNextPlayTime = 0;
let activePlaybackFinishTimer: number | null = null;
let activeBufferSource: AudioBufferSourceNode | null = null;
const activeNeuralSources = new Set<AudioBufferSourceNode>();
let activeHtmlAudio: HTMLAudioElement | null = null;
let activeAudioObjectUrl: string | null = null;
let speechGenerationSeq = 0;
let unlockListenerBound = false;
let voicesListenerBound = false;
let cachedVoices: SpeechSynthesisVoice[] = [];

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
 * Returns a shared Web Audio AudioContext for lightweight shop-bell chimes.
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

function refreshBrowserVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || typeof window.speechSynthesis === 'undefined') {
    return [];
  }
  try {
    const list = window.speechSynthesis.getVoices();
    if (Array.isArray(list) && list.length > 0) {
      cachedVoices = list;
    }
  } catch {
    // Ignore browser voice enumeration errors
  }
  return cachedVoices;
}

function ensureVoicesLoaded(): void {
  if (typeof window === 'undefined' || typeof window.speechSynthesis === 'undefined') return;
  refreshBrowserVoices();
  if (voicesListenerBound) return;
  voicesListenerBound = true;

  const handleVoicesChanged = () => {
    refreshBrowserVoices();
  };

  try {
    if (typeof window.speechSynthesis.addEventListener === 'function') {
      window.speechSynthesis.addEventListener('voiceschanged', handleVoicesChanged);
    } else {
      window.speechSynthesis.onvoiceschanged = handleVoicesChanged;
    }
  } catch {
    window.speechSynthesis.onvoiceschanged = handleVoicesChanged;
  }
}

let activeSpeechDelayTimer: number | null = null;
let activeSpeechWatchdogTimer: number | null = null;
let activeSpeechKeepAliveInterval: number | null = null;
let speechUnlockedOnce = false;

/**
 * Unlocks both Web Audio (`AudioContext`) and `window.speechSynthesis` synchronously
 * inside a user gesture ("Start Live Call", "Send", quick suggestion chips, Unmute) so
 * async AI voice replies are NEVER silently blocked by Chrome/macOS/iOS/Android autoplay rules.
 */
export function unlockSpeechAudio(): void {
  const ctx = ensureUnlockedAudioContext();
  if (ctx) {
    try {
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      // Play a 1-sample silent buffer to firmly unlock Web Audio on iOS/Android/Chrome
      const silentBuf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = silentBuf;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      // Ignore silent unlock errors
    }
  }

  if (typeof window === 'undefined' || typeof window.speechSynthesis === 'undefined') return;

  ensureVoicesLoaded();
  try {
    window.speechSynthesis.resume();
    // Speak a 0-volume empty utterance once when idle to unlock async speechSynthesis on Chrome/Safari
    if (
      !speechUnlockedOnce &&
      !window.speechSynthesis.speaking &&
      !window.speechSynthesis.pending &&
      typeof SpeechSynthesisUtterance !== 'undefined'
    ) {
      speechUnlockedOnce = true;
      const u = new SpeechSynthesisUtterance('');
      u.volume = 0;
      u.rate = 1;
      window.speechSynthesis.speak(u);
    }
  } catch (err) {
    console.error('[PadosiMart] Failed to unlock speechSynthesis:', err);
  }
}

/**
 * Triggered synchronously inside the user's Unmute tap so mobile browsers (iOS Safari, Android Chrome)
 * immediately resume AudioContext and speechSynthesis cleanly.
 */
export function resumeAudioForMobileUnmute(): void {
  speechUnlockedOnce = false;
  unlockSpeechAudio();
}

if (typeof window !== 'undefined' && !unlockListenerBound) {
  unlockListenerBound = true;
  ensureVoicesLoaded();
  const resumeOnGesture = () => {
    ensureUnlockedAudioContext();
    if (typeof window.speechSynthesis !== 'undefined') {
      try {
        window.speechSynthesis.resume();
        refreshBrowserVoices();
      } catch {
        // Ignore
      }
    }
  };
  window.addEventListener('pointerdown', resumeOnGesture, { passive: true });
  window.addEventListener('keydown', resumeOnGesture, { passive: true });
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

function cleanupActiveNeuralAudio(): void {
  sharedNeuralNextPlayTime = 0;
  for (const node of activeNeuralSources) {
    try {
      node.onended = null;
      node.stop();
      node.disconnect();
    } catch {
      // Already stopped
    }
  }
  activeNeuralSources.clear();

  if (activeBufferSource) {
    try {
      activeBufferSource.onended = null;
      activeBufferSource.stop();
      activeBufferSource.disconnect();
    } catch {
      // Already stopped
    }
    activeBufferSource = null;
  }

  if (activeHtmlAudio) {
    try {
      activeHtmlAudio.onended = null;
      activeHtmlAudio.onerror = null;
      activeHtmlAudio.pause();
      try {
        activeHtmlAudio.currentTime = 0;
      } catch {
        // Ignore seek reset on uninitialized media
      }
      activeHtmlAudio.removeAttribute('src');
      activeHtmlAudio.load();
    } catch {
      // Ignore pause/reset errors
    }
    activeHtmlAudio = null;
  }

  if (activeAudioObjectUrl) {
    try {
      URL.revokeObjectURL(activeAudioObjectUrl);
    } catch {
      // Ignore revoke errors
    }
    activeAudioObjectUrl = null;
  }
}

/**
 * Single unified audio-kill helper for instant silence on Android, iOS, and desktop:
 * 1) Cancels `window.speechSynthesis` and clears every pending speech/watchdog/keep-alive timer.
 * 2) Pauses, resets (`currentTime = 0`), and disconnects any active HTML5 `Audio` or `AudioBufferSourceNode`.
 * 3) Bumps the generation sequence so any in-flight async TTS fetch aborts before playing.
 */
export function stopAllAudio(): void {
  speechGenerationSeq += 1;

  if (activePlaybackFinishTimer !== null) {
    window.clearTimeout(activePlaybackFinishTimer);
    activePlaybackFinishTimer = null;
  }
  if (activeSpeechDelayTimer !== null) {
    window.clearTimeout(activeSpeechDelayTimer);
    activeSpeechDelayTimer = null;
  }
  if (activeSpeechWatchdogTimer !== null) {
    window.clearTimeout(activeSpeechWatchdogTimer);
    activeSpeechWatchdogTimer = null;
  }
  if (activeSpeechKeepAliveInterval !== null) {
    window.clearInterval(activeSpeechKeepAliveInterval);
    activeSpeechKeepAliveInterval = null;
  }

  cleanupActiveNeuralAudio();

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

/**
 * Backwards-compatible alias for `stopAllAudio()`.
 */
export function stopHumanSpeech(): void {
  stopAllAudio();
}

export function playSoftNotificationBell(): void {
  if (typeof window === 'undefined') return;
  try {
    const ctx = ensureUnlockedAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const notes = [880, 1174.66];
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
    // Ignore autoplay restrictions cleanly
  }
}

/**
 * Gentle, warm neighborhood kirana chime for floating Dukandar notification cards
 * (soft sine double-note with low gain — never a harsh beep).
 */
export function playSoftDukandarChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const ctx = ensureUnlockedAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime + 0.01;
    const notes = [
      { freq: 587.33, offset: 0, dur: 0.28, peak: 0.065 }, // D5 warm tone
      { freq: 880.0, offset: 0.12, dur: 0.36, peak: 0.075 }, // A5 gentle lift
    ];

    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.offset);

      gain.gain.setValueAtTime(0.0005, now + n.offset);
      gain.gain.linearRampToValueAtTime(n.peak, now + n.offset + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + n.offset + n.dur);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.offset);
      osc.stop(now + n.offset + n.dur + 0.02);
    }
  } catch {
    // Ignore autoplay restrictions cleanly
  }
}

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

      window.setTimeout(resolve, 360);
    } catch {
      resolve();
    }
  });
}

export function playMerchantOrderPing(): void {
  if (typeof window === 'undefined') return;
  try {
    const ctx = ensureUnlockedAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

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

/** Convert 16kHz Float32 mic samples to 16-bit signed LE PCM base64. */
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

/** Decode 24kHz 16-bit signed LE PCM base64 into Float32 samples. */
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

type PersonaVoiceArchetype = 'meera' | 'nayan' | 'vikram';

function getPersonaVoiceArchetype(voiceName?: AssistantVoiceName): PersonaVoiceArchetype {
  if (voiceName === 'Kore' || voiceName === 'Aoede') return 'meera';
  if (voiceName === 'Charon' || voiceName === 'Fenrir') return 'vikram';
  return 'nayan';
}

function getPersonaSpeechTuning(voiceName?: AssistantVoiceName): { rate: number; pitch: number } {
  const archetype = getPersonaVoiceArchetype(voiceName);
  if (archetype === 'meera') {
    return { rate: 1.0, pitch: 1.05 }; // Warm, smooth female tone
  }
  if (archetype === 'vikram') {
    return { rate: 0.96, pitch: 0.88 }; // Deep, calm, steady anchor-like male tone
  }
  return { rate: 1.08, pitch: 1.0 }; // Crisp, energetic, upbeat tone for Nayan
}

/**
 * Selects the clearest natural voice matching `en-IN`, `hi-IN`, `en-GB`, or `en-US`
 * (preferring Google / Apple natural voices and distinct persona profiles for Meera, Nayan, Vikram).
 * Returns `null` if `getVoices()` is empty so the OS system default plays cleanly.
 */
function pickBestNaturalVoice(
  appLanguage: AppLanguage = 'hi-Latn',
  voiceName?: AssistantVoiceName,
): SpeechSynthesisVoice | null {
  ensureVoicesLoaded();
  const voices = refreshBrowserVoices();
  if (!Array.isArray(voices) || voices.length === 0) {
    return null;
  }

  const archetype = getPersonaVoiceArchetype(voiceName);

  // If the text is in native Hindi / Bengali / Marathi script, prefer a matching native voice if installed
  if (appLanguage === 'hi-IN' || appLanguage === 'bn-IN' || appLanguage === 'mr-IN') {
    const targetPrefix = appLanguage.split('-')[0];
    const nativeMatches = voices.filter((v) => {
      const lang = (v.lang || '').toLowerCase().replace('_', '-');
      return lang === appLanguage.toLowerCase() || lang.startsWith(`${targetPrefix}-`) || lang === targetPrefix;
    });
    if (nativeMatches.length > 0) {
      const rankedNative = rankVoices(nativeMatches, archetype);
      if (rankedNative) return rankedNative;
    }
  }

  // Primary priority order: en-IN -> en-GB -> en-US -> any en-*
  const buckets = ['en-in', 'en-gb', 'en-us'];
  for (const locale of buckets) {
    const matches = voices.filter(
      (v) => (v.lang || '').toLowerCase().replace('_', '-') === locale,
    );
    if (matches.length > 0) {
      const picked = rankVoices(matches, archetype);
      if (picked) return picked;
    }
  }

  const anyEnglish = voices.filter((v) =>
    (v.lang || '').toLowerCase().replace('_', '-').startsWith('en'),
  );
  if (anyEnglish.length > 0) {
    return rankVoices(anyEnglish, archetype);
  }

  return null;
}

function rankVoices(
  candidates: SpeechSynthesisVoice[],
  archetype: PersonaVoiceArchetype,
): SpeechSynthesisVoice | null {
  if (candidates.length === 0) return null;

  const scoreVoice = (v: SpeechSynthesisVoice): number => {
    const name = v.name || '';
    let score = 0;

    // Prefer reliable local natural voices (macOS Rishi/Veena/Samantha/Lekha, Windows/Android local)
    // because remote cloud voices often stall silently inside sandboxed iframes
    if (v.localService) score += 26;
    if (/natural|enhanced|premium|neural/i.test(name)) score += 30;
    if (/samantha|rishi|veena|lekha|isha|daniel|karen|moira|tessa|serena|alex|aaron|ava|allison|nicky|prabhat|neerja/i.test(name)) {
      score += 28;
    }
    if (/google/i.test(name)) score += 16;
    if (/compact|espeak|festival|whisper|zarvox|trinoids|boing|albert|bad news|bells|bubbles|cellos|fred|ralph|kathy|junior|bahh/i.test(name)) {
      score -= 90;
    }

    if (archetype === 'meera') {
      if (/female|veena|neerja|samantha|lekha|isha|heera|priya|aditi|tessa|karen|moira|serena|ava|allison|google.*uk.*female|google.*us/i.test(name)) {
        score += 24;
      }
    } else if (archetype === 'vikram') {
      // Deeper, steadier anchor-like male voice preference
      if (/daniel|alex|arthur|prabhat|ravi|male|rishi|google.*uk.*male/i.test(name)) {
        score += 24;
      }
      if (/daniel|alex|arthur|prabhat|ravi/i.test(name)) {
        score += 8;
      }
    } else {
      // Nayan: crisp, upbeat, youthful voice preference
      if (/rishi|aaron|neel|nicky|male|google.*uk.*male|google.*us/i.test(name)) {
        score += 22;
      }
      if (/rishi|aaron|neel/i.test(name)) {
        score += 8;
      }
    }

    if (v.default) score += 6;
    return score;
  };

  return [...candidates].sort((a, b) => scoreVoice(b) - scoreVoice(a))[0] ?? candidates[0];
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function hasRiffWavHeader(bytes: Uint8Array): boolean {
  return (
    bytes.byteLength >= 44 &&
    bytes[0] === 0x52 && // R
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x46 // F
  );
}

/**
 * Ensures Gemini TTS bytes are a valid playable WAV container:
 * - If already a complete WAV (e.g., gemini-3.8-flash-lite-tts), returns as-is without double-wrapping.
 * - If raw 16-bit signed LE PCM (e.g., gemini-2.5-flash-preview-tts audio/L16), wraps with a 44-byte RIFF header.
 */
function ensurePlayableWavBytes(
  rawBytes: Uint8Array,
  mimeType: string,
): { bytes: Uint8Array; mimeType: string } {
  const lowerMime = mimeType.toLowerCase();

  // Already a complete container (WAV / MP3 / OGG / WebM)
  if (
    hasRiffWavHeader(rawBytes) ||
    lowerMime.includes('mpeg') ||
    lowerMime.includes('mp3') ||
    lowerMime.includes('ogg') ||
    lowerMime.includes('webm')
  ) {
    return {
      bytes: rawBytes,
      mimeType: hasRiffWavHeader(rawBytes) ? 'audio/wav' : mimeType,
    };
  }

  // Extract sample rate from mimeType like "audio/L16;codec=pcm;rate=24000"
  const rateMatch = /rate=(\d+)/i.exec(mimeType);
  const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = rawBytes.byteLength;

  const wavBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(wavBuffer);
  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const outBytes = new Uint8Array(wavBuffer);
  outBytes.set(rawBytes, 44);
  return { bytes: outBytes, mimeType: 'audio/wav' };
}

/**
 * Parses a standard 16-bit PCM RIFF/WAV buffer directly into a Web Audio AudioBuffer.
 * Prevents intermittent browser `decodeAudioData` failures on mobile Chrome / iOS Safari
 * that would otherwise drop playback back to robotic `window.speechSynthesis`.
 */
function decodeWavToAudioBufferDirect(ctx: AudioContext, wavBytes: Uint8Array): AudioBuffer | null {
  try {
    if (!hasRiffWavHeader(wavBytes) || wavBytes.byteLength < 44) return null;
    const view = new DataView(wavBytes.buffer, wavBytes.byteOffset, wavBytes.byteLength);
    const numChannels = Math.max(1, Math.min(2, view.getUint16(22, true)));
    const sampleRate = view.getUint32(24, true) || 24000;
    const bitsPerSample = view.getUint16(34, true) || 16;
    if (bitsPerSample !== 16) return null;

    // Locate the 'data' subchunk safely (handles extended WAV headers too)
    let offset = 12;
    let dataOffset = 44;
    let dataSize = wavBytes.byteLength - 44;
    while (offset + 8 <= wavBytes.byteLength) {
      const id =
        String.fromCharCode(wavBytes[offset]) +
        String.fromCharCode(wavBytes[offset + 1]) +
        String.fromCharCode(wavBytes[offset + 2]) +
        String.fromCharCode(wavBytes[offset + 3]);
      const chunkSize = view.getUint32(offset + 4, true);
      if (id === 'data') {
        dataOffset = offset + 8;
        dataSize = Math.min(chunkSize, wavBytes.byteLength - dataOffset);
        break;
      }
      offset += 8 + chunkSize + (chunkSize % 2);
    }

    const totalSamples = Math.floor(dataSize / 2 / numChannels);
    if (totalSamples <= 0) return null;

    const audioBuffer = ctx.createBuffer(numChannels, totalSamples, sampleRate);
    for (let ch = 0; ch < numChannels; ch += 1) {
      const channelData = audioBuffer.getChannelData(ch);
      for (let i = 0; i < totalSamples; i += 1) {
        const byteIndex = dataOffset + (i * numChannels + ch) * 2;
        if (byteIndex + 1 < wavBytes.byteLength) {
          channelData[i] = view.getInt16(byteIndex, true) / 32768;
        }
      }
    }
    return audioBuffer;
  } catch {
    return null;
  }
}

/**
 * Plays real human neural audio bytes cleanly via gesture-unlocked AudioContext
 * (with direct PCM WAV decode fallback + HTML5 Audio fallback so human voice never drops to robotic TTS).
 */
async function playNeuralAudioBytes(
  audioBase64: string,
  mimeType: string,
  expectedSeq: number,
  onComplete?: () => void,
): Promise<boolean> {
  if (typeof window === 'undefined' || speechGenerationSeq !== expectedSeq) {
    return false;
  }

  const rawBytes = base64ToUint8Array(audioBase64);
  if (rawBytes.byteLength === 0) return false;
  const playable = ensurePlayableWavBytes(rawBytes, mimeType);

  // Attempt 1: Shared unlocked Web Audio API (crispest zero-gap playback on desktop & mobile)
  const ctx = ensureUnlockedAudioContext();
  if (ctx) {
    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      if (speechGenerationSeq !== expectedSeq) return false;

      let decoded: AudioBuffer | null = null;
      try {
        const arrayBufCopy = playable.bytes.slice().buffer;
        decoded = await ctx.decodeAudioData(arrayBufCopy);
      } catch {
        // Direct PCM WAV decode guarantees zero decode failures across Android/iOS/Chrome/Safari
        decoded = decodeWavToAudioBufferDirect(ctx, playable.bytes);
      }

      if (!decoded) {
        throw new Error('Could not decode neural WAV buffer');
      }
      if (speechGenerationSeq !== expectedSeq) return false;

      return await new Promise<boolean>((resolve) => {
        let settled = false;
        const done = (ok: boolean) => {
          if (settled) return;
          settled = true;
          if (activePlaybackFinishTimer !== null) {
            window.clearTimeout(activePlaybackFinishTimer);
            activePlaybackFinishTimer = null;
          }
          cleanupActiveNeuralAudio();
          onComplete?.();
          resolve(ok);
        };

        const src = ctx.createBufferSource();
        src.buffer = decoded;
        const gainNode = ctx.createGain();
        const now = ctx.currentTime;
        const startAt = Math.max(now + 0.02, sharedNeuralNextPlayTime);
        sharedNeuralNextPlayTime = startAt + decoded.duration;

        // Smooth 8ms fade-in prevents audio clicks/cracks on mobile & laptop speakers
        gainNode.gain.setValueAtTime(0.001, startAt);
        gainNode.gain.linearRampToValueAtTime(1.0, startAt + 0.008);

        src.connect(gainNode);
        gainNode.connect(ctx.destination);
        activeBufferSource = src;
        activeNeuralSources.add(src);

        src.onended = () => {
          activeNeuralSources.delete(src);
          done(true);
        };

        const safetyMs = Math.max(
          3500,
          Math.ceil((startAt - now + decoded.duration) * 1000) + 1800,
        );
        activePlaybackFinishTimer = window.setTimeout(() => done(true), safetyMs);

        src.start(startAt);
      });
    } catch {
      cleanupActiveNeuralAudio();
      // Fall through to HTML5 Audio element
    }
  }

  // Attempt 2: Standard HTML5 Audio element with Blob URL
  if (speechGenerationSeq !== expectedSeq) return false;
  return new Promise<boolean>((resolve) => {
    let settled = false;
    const done = (ok: boolean) => {
      if (settled) return;
      settled = true;
      if (activePlaybackFinishTimer !== null) {
        window.clearTimeout(activePlaybackFinishTimer);
        activePlaybackFinishTimer = null;
      }
      cleanupActiveNeuralAudio();
      if (ok) {
        onComplete?.();
      }
      resolve(ok);
    };

    try {
      const blob = new Blob([playable.bytes as unknown as BlobPart], { type: playable.mimeType });
      const url = URL.createObjectURL(blob);
      activeAudioObjectUrl = url;

      const audio = new Audio(url);
      audio.volume = 1.0;
      activeHtmlAudio = audio;

      audio.onended = () => done(true);
      audio.onerror = () => done(false);

      activePlaybackFinishTimer = window.setTimeout(() => done(true), 30000);
      void audio.play().catch(() => done(false));
    } catch {
      done(false);
    }
  });
}

function playBrowserSpeechFallback(
  cleanedText: string,
  appLanguage: AppLanguage,
  voiceName: AssistantVoiceName,
  currentSeq: number,
  onComplete?: () => void,
): Promise<{ played: boolean; engine: 'gemini-tts' | 'speech-synthesis'; error?: string }> {
  if (
    typeof window === 'undefined' ||
    typeof window.speechSynthesis === 'undefined' ||
    typeof SpeechSynthesisUtterance === 'undefined'
  ) {
    onComplete?.();
    return Promise.resolve({
      played: false,
      engine: 'speech-synthesis',
      error: 'speechSynthesis unavailable',
    });
  }

  return new Promise<{ played: boolean; engine: 'gemini-tts' | 'speech-synthesis'; error?: string }>(
    (resolve) => {
      let settled = false;
      const clearBrowserTimers = () => {
        if (activePlaybackFinishTimer !== null) {
          window.clearTimeout(activePlaybackFinishTimer);
          activePlaybackFinishTimer = null;
        }
        if (activeSpeechDelayTimer !== null) {
          window.clearTimeout(activeSpeechDelayTimer);
          activeSpeechDelayTimer = null;
        }
        if (activeSpeechWatchdogTimer !== null) {
          window.clearTimeout(activeSpeechWatchdogTimer);
          activeSpeechWatchdogTimer = null;
        }
        if (activeSpeechKeepAliveInterval !== null) {
          window.clearInterval(activeSpeechKeepAliveInterval);
          activeSpeechKeepAliveInterval = null;
        }
      };

      const finishOnce = (
        played: boolean,
        utteranceRef?: SpeechSynthesisUtterance,
        errorMsg?: string,
      ) => {
        if (settled) return;
        settled = true;
        clearBrowserTimers();
        const win = window as WindowWithActiveUtterance;
        if (!utteranceRef || win.__activeUtterance === utteranceRef) {
          win.__activeUtterance = null;
        }
        onComplete?.();
        resolve({ played, engine: 'speech-synthesis', error: errorMsg });
      };

      const speakAttempt = (useSystemDefaultVoice: boolean) => {
        if (settled || speechGenerationSeq !== currentSeq) {
          finishOnce(false);
          return;
        }

        try {
          const utterance = new SpeechSynthesisUtterance(cleanedText);
          const tuning = getPersonaSpeechTuning(voiceName);
          utterance.volume = 1;
          utterance.rate = tuning.rate;
          utterance.pitch = tuning.pitch;

          if (!useSystemDefaultVoice) {
            const chosenVoice = pickBestNaturalVoice(appLanguage, voiceName);
            if (chosenVoice) {
              utterance.voice = chosenVoice;
              utterance.lang = chosenVoice.lang || 'en-IN';
            } else {
              utterance.lang =
                appLanguage === 'hi-IN' || appLanguage === 'bn-IN' || appLanguage === 'mr-IN'
                  ? appLanguage
                  : 'en-IN';
            }
          } else {
            // System default voice fallback (leave utterance.voice unset so OS default always speaks)
            utterance.lang =
              appLanguage === 'hi-IN' || appLanguage === 'bn-IN' || appLanguage === 'mr-IN'
                ? appLanguage
                : 'en-IN';
          }

          (window as WindowWithActiveUtterance).__activeUtterance = utterance;
          let started = false;

          utterance.onstart = () => {
            started = true;
            if (activeSpeechWatchdogTimer !== null) {
              window.clearTimeout(activeSpeechWatchdogTimer);
              activeSpeechWatchdogTimer = null;
            }
            // Chrome long-speech bug keep-alive: resume every 4s while speaking
            if (activeSpeechKeepAliveInterval !== null) {
              window.clearInterval(activeSpeechKeepAliveInterval);
            }
            activeSpeechKeepAliveInterval = window.setInterval(() => {
              if (!settled && window.speechSynthesis.speaking) {
                try {
                  window.speechSynthesis.resume();
                } catch {
                  // Ignore
                }
              }
            }, 4000);
          };

          utterance.onend = () => {
            finishOnce(true, utterance);
          };

          utterance.onerror = (event) => {
            if (event.error !== 'canceled' && event.error !== 'interrupted') {
              console.error('[PadosiMart] window.speechSynthesis error:', event.error, event);
            }
            // If chosen voice errored before starting, retry once with OS system default voice
            if (!useSystemDefaultVoice && !started && event.error !== 'canceled') {
              speakAttempt(true);
              return;
            }
            finishOnce(false, utterance, event.error);
          };

          const safetyMs = Math.min(26000, Math.max(6500, cleanedText.length * 130));
          if (activePlaybackFinishTimer !== null) {
            window.clearTimeout(activePlaybackFinishTimer);
          }
          activePlaybackFinishTimer = window.setTimeout(() => {
            finishOnce(true, utterance);
          }, safetyMs);

          const launchSpeak = () => {
            if (settled || speechGenerationSeq !== currentSeq) {
              finishOnce(false, utterance);
              return;
            }
            try {
              window.speechSynthesis.resume();
              window.speechSynthesis.speak(utterance);

              // Watchdog: if remote/selected voice stalls silently for 1.1s without firing onstart,
              // automatically retry ONCE with the OS default voice so audio is NEVER silent!
              if (!useSystemDefaultVoice) {
                activeSpeechWatchdogTimer = window.setTimeout(() => {
                  activeSpeechWatchdogTimer = null;
                  if (!settled && !started && speechGenerationSeq === currentSeq) {
                    console.warn(
                      '[PadosiMart] Selected voice stalled before start; retrying with system default voice.',
                    );
                    speakAttempt(true);
                  }
                }, 1100);
              }
            } catch (err) {
              const msg = err instanceof Error ? err.message : 'speechSynthesis speak failed';
              console.error('[PadosiMart] speechSynthesis speak error:', err);
              finishOnce(false, utterance, msg);
            }
          };

          // Zero artificial delay when speechSynthesis is idle; only apply 60ms Chrome guard after an active cancel()
          const hadActiveSpeech =
            window.speechSynthesis.speaking || window.speechSynthesis.pending;
          if (hadActiveSpeech) {
            window.speechSynthesis.cancel();
            window.speechSynthesis.resume();
            activeSpeechDelayTimer = window.setTimeout(() => {
              activeSpeechDelayTimer = null;
              launchSpeak();
            }, 60);
          } else {
            launchSpeak();
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'speechSynthesis failed';
          console.error('[PadosiMart] speechSynthesis setup error:', err);
          finishOnce(false, undefined, msg);
        }
      };

      speakAttempt(false);
    },
  );
}

/**
 * Real-human neural voice speech engine:
 * 1. Primary: Gemini Neural TTS (`gemini-3.8-flash-lite-tts` / `gemini-2.5-flash-preview-tts`)
 *    played crisply via unlocked Web Audio API / HTML5 Audio so Nayan (Puck), Meera (Kore),
 *    and Vikram (Charon) sound like genuine humans across Android, iPhone, Windows, and Mac.
 * 2. Fallback: Hardened `window.speechSynthesis` ONLY if Gemini TTS is offline/unconfigured,
 *    guaranteeing audio is never silent.
 * 3. Strictly calls `onComplete` only after playback finishes so mobile mic echo never occurs.
 */
export async function playHumanSpeech(
  text: string,
  options?: {
    voiceName?: AssistantVoiceName;
    style?: string;
    lang?: SpeechLang;
    appLanguage?: AppLanguage;
    onComplete?: () => void;
    onEngineStart?: (engine: 'gemini-tts' | 'speech-synthesis') => void;
    preferBrowserFast?: boolean;
    preferPreviewTts?: boolean;
  },
): Promise<{ played: boolean; engine: 'gemini-tts' | 'speech-synthesis'; error?: string }> {
  if (typeof window === 'undefined') {
    options?.onComplete?.();
    return { played: false, engine: 'speech-synthesis', error: 'window unavailable' };
  }

  const cleanedText = sanitizeTextForSpeech(text);
  if (!cleanedText) {
    options?.onComplete?.();
    return { played: false, engine: 'speech-synthesis' };
  }

  const rawVoice = options?.voiceName ?? 'Puck';
  const voiceName: AssistantVoiceName = rawVoice === 'Zephyr' ? 'Kore' : rawVoice;
  const appLanguage = options?.appLanguage ?? 'hi-Latn';

  stopHumanSpeech();
  const currentSeq = speechGenerationSeq;

  // Primary: Real-Human Gemini Neural TTS (unless caller explicitly requested browser-only)
  if (!options?.preferBrowserFast) {
    try {
      const tts = await synthesizeHumanSpeech(
        cleanedText,
        voiceName,
        options?.style,
        appLanguage,
        options?.preferPreviewTts ?? true,
      );

      if (speechGenerationSeq !== currentSeq) {
        return { played: false, engine: 'gemini-tts' };
      }

      options?.onEngineStart?.('gemini-tts');

      const playedNeural = await playNeuralAudioBytes(
        tts.audioBase64,
        tts.mimeType,
        currentSeq,
        options?.onComplete,
      );

      if (playedNeural) {
        return { played: true, engine: 'gemini-tts' };
      }
    } catch (err) {
      if (speechGenerationSeq !== currentSeq) {
        return { played: false, engine: 'gemini-tts' };
      }
      console.warn(
        '[PadosiMart] Gemini Neural TTS unavailable, falling back to browser voice:',
        err instanceof Error ? err.message : err,
      );
    }
  }

  if (speechGenerationSeq !== currentSeq) {
    return { played: false, engine: 'speech-synthesis' };
  }

  options?.onEngineStart?.('speech-synthesis');

  // Resilient Fallback: Browser SpeechSynthesis ONLY if offline or Gemini TTS completely failed
  return playBrowserSpeechFallback(
    cleanedText,
    appLanguage,
    voiceName,
    currentSeq,
    options?.onComplete,
  );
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
 * Merchant (Dukaandar) Voice Alert: plays a gentle shop-bell ding-dong chime
 * followed by instant, clear speech output.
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
    onComplete: options?.onComplete,
  });
}

export function formatCloudOrderDukandarVoiceAlert(
  order: {
    storeName: string;
    customerName: string;
    items: Array<{ name: string; quantity: number }>;
    totalAmount: number;
  },
  language: AppLanguage = 'hi-Latn',
): string {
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

  const items = order.items ?? [];
  const formattedItems =
    items.length === 0
      ? language === 'en-IN'
        ? 'groceries'
        : 'kirana saman'
      : items.length === 1
        ? `${items[0].quantity} ${items[0].name}`
        : `${items
            .slice(0, -1)
            .map((i) => `${i.quantity} ${i.name}`)
            .join(', ')}${joiner}${items[items.length - 1].quantity} ${items[items.length - 1].name}`;

  switch (language) {
    case 'en-IN':
      return `Namaste! New order at ${order.storeName} from ${order.customerName}. ${formattedItems}, total ${order.totalAmount} rupees. Please pack it soon!`;
    case 'hi-IN':
      return `नमस्ते! ${order.storeName} पर ${order.customerName} का नया ऑर्डर आया है। ${formattedItems}, कुल ${order.totalAmount} रुपये। कृपया जल्दी पैक करें!`;
    case 'bn-IN':
      return `নমস্কার! ${order.storeName}-এ ${order.customerName}-এর নতুন অর্ডার এসেছে। ${formattedItems}, মোট ${order.totalAmount} টাকা। অনুগ্রহ করে দ্রুত প্যাক করুন!`;
    case 'mr-IN':
      return `नमस्कार! ${order.storeName} वर ${order.customerName} ची नवीन ऑर्डर आली आहे. ${formattedItems}, एकूण ${order.totalAmount} रुपये. कृपया लवकर पॅक करा!`;
    case 'hi-Latn':
    default:
      return `Namaste! ${order.storeName} par ${order.customerName} ka naya order aaya hai. ${formattedItems}, kul ${order.totalAmount} rupaye. Kripya jaldi pack karein!`;
  }
}

export async function speakDukandarCloudOrderAlert(
  order: {
    storeName: string;
    customerName: string;
    items: Array<{ name: string; quantity: number }>;
    totalAmount: number;
  },
  language: AppLanguage = 'hi-Latn',
  options?: {
    voiceName?: AssistantVoiceName;
    skipChime?: boolean;
    onEngineStart?: (engine: 'gemini-tts' | 'speech-synthesis') => void;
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

  const text = formatCloudOrderDukandarVoiceAlert(order, language);
  const speechLang = appLanguageToSpeechLang(language);
  const voiceName = options?.voiceName ?? 'Kore';

  return playHumanSpeech(text, {
    voiceName,
    lang: speechLang,
    appLanguage: language,
    preferPreviewTts: true,
    onEngineStart: options?.onEngineStart,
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
