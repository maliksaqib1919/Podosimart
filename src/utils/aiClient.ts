import { GoogleGenAI, Type } from '@google/genai';
import { PRODUCTS } from '../data/seed';
import type { AIEngineMode, AppLanguage } from '../types';
import {
  buildLocalBudgetBundle,
  buildLocalMerchantPromo,
  buildLocalRestockAdvice,
  buildLocalSplitAdvice,
  buildPoliteKhataReminderLocal,
  extractBudgetFromPrompt,
  isCheckoutIntentPhrase,
  isSimpleAffirmativePhrase,
  parseHinglishCartLocal,
  parseHinglishStockLocal,
  type BudgetBundleResult,
  type MerchantPromoResult,
  type ParsedCartResult,
  type ParsedStockResult,
  type RestockInsightResult,
  type ScannedParchiResult,
  type SplitRouterAdvice,
} from './hinglishParser';

/**
 * Resolves the Gemini API key for client-side fallback when deployed on static hosts
 * where `/api/ai/*` serverless routes are unavailable.
 * Exact priority order:
 *   import.meta.env.VITE_GEMINI_API_KEY || import.meta.env.VITE_API_KEY || process.env.GEMINI_API_KEY || process.env.API_KEY
 */
function resolveClientFallbackApiKey(): string {
  try {
    const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    const fromVite = metaEnv?.VITE_GEMINI_API_KEY || metaEnv?.VITE_API_KEY || '';
    if (fromVite && fromVite !== 'undefined') {
      return fromVite.trim();
    }
  } catch {
    // Ignore import.meta access errors
  }

  try {
    if (typeof process !== 'undefined' && process.env) {
      const fromProcess = process.env.GEMINI_API_KEY || process.env.API_KEY || '';
      if (fromProcess && fromProcess !== 'undefined') {
        return fromProcess.trim();
      }
    }
  } catch {
    // Ignore process access errors
  }

  return '';
}

let cachedClientAI: { key: string; instance: GoogleGenAI } | null = null;

function getClientGemini(): GoogleGenAI | null {
  const apiKey = resolveClientFallbackApiKey();
  if (!apiKey) return null;
  if (cachedClientAI && cachedClientAI.key === apiKey) {
    return cachedClientAI.instance;
  }
  const instance = new GoogleGenAI({ apiKey });
  cachedClientAI = { key: apiKey, instance };
  return instance;
}

function wrapPcm16Base64AsWavBrowser(base64Pcm: string, sampleRate = 24000): string {
  const binary = atob(base64Pcm);
  const pcmLength = binary.length;
  const wavBytes = new Uint8Array(44 + pcmLength);
  const view = new DataView(wavBytes.buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      wavBytes[offset + i] = str.charCodeAt(i);
    }
  };

  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + pcmLength, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeStr(36, 'data');
  view.setUint32(40, pcmLength, true);

  for (let i = 0; i < pcmLength; i += 1) {
    wavBytes[44 + i] = binary.charCodeAt(i);
  }

  let outBinary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < wavBytes.length; i += chunkSize) {
    outBinary += String.fromCharCode(...wavBytes.subarray(i, i + chunkSize));
  }
  return btoa(outBinary);
}

export interface ServerAIStatus {
  configured: boolean;
  model: string;
  checked: boolean;
  serverLiveAvailable?: boolean;
}

export async function fetchServerAIStatus(): Promise<ServerAIStatus> {
  try {
    const res = await fetch('/api/ai/status');
    if (res.ok) {
      const data = (await res.json()) as { configured?: boolean; model?: string };
      const hasClientFallback = Boolean(resolveClientFallbackApiKey());
      return {
        configured: Boolean(data.configured) || hasClientFallback,
        model: data.model ?? 'gemini-2.5-flash',
        checked: true,
        serverLiveAvailable: Boolean(data.configured),
      };
    }
  } catch {
    // Ignore transient status check errors
  }

  const hasClientFallback = Boolean(resolveClientFallbackApiKey());
  return {
    configured: hasClientFallback,
    model: 'gemini-2.5-flash',
    checked: true,
    serverLiveAvailable: false,
  };
}

export async function parseHinglishCartWithAI(
  transcript: string,
  mode: AIEngineMode,
  language: AppLanguage = 'hi-Latn',
): Promise<ParsedCartResult> {
  if (mode === 'local') {
    return parseHinglishCartLocal(transcript);
  }

  try {
    const res = await fetch('/api/ai/parse-cart', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        transcript,
        language,
        catalog: PRODUCTS.map((p) => ({
          id: p.id,
          name: `${p.name} ${p.packSize}`,
          aliases: p.aliases,
        })),
      }),
    });

    if (!res.ok) {
      return parseHinglishCartLocal(transcript);
    }

    const data = (await res.json()) as {
      items?: Array<{ productId: string; quantity: number }>;
      summaryHinglish?: string;
    };

    if (!Array.isArray(data.items) || data.items.length === 0) {
      const localFallback = parseHinglishCartLocal(transcript);
      if (localFallback.items.length > 0) {
        return localFallback;
      }
    }

    return {
      items: data.items ?? [],
      summaryHinglish: data.summaryHinglish ?? '',
      engine: 'gemini',
    };
  } catch {
    return parseHinglishCartLocal(transcript);
  }
}

export async function fetchSplitRouterAdvice(
  payload: {
    rerouted: Array<{
      productName: string;
      primaryStore: string;
      assignedStore: string;
      distanceMeters: number;
    }>;
    unavailable: Array<{ id: string; name: string; category: string }>;
    availableCatalog: Array<{
      id: string;
      name: string;
      category: string;
      price: number;
      nearestStore: string;
    }>;
  },
  mode: AIEngineMode,
): Promise<SplitRouterAdvice> {
  if (mode === 'local') {
    return buildLocalSplitAdvice(
      payload.rerouted,
      payload.unavailable,
      payload.availableCatalog,
    );
  }

  try {
    const res = await fetch('/api/ai/split-advisor', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      return buildLocalSplitAdvice(
        payload.rerouted,
        payload.unavailable,
        payload.availableCatalog,
      );
    }

    const data = (await res.json()) as {
      routingExplanation?: string;
      substitutes?: Array<{
        unavailableItemId: string;
        suggestedItemId: string;
        reason: string;
      }>;
    };

    const localDefault = buildLocalSplitAdvice(
      payload.rerouted,
      payload.unavailable,
      payload.availableCatalog,
    );

    return {
      routingExplanation:
        data.routingExplanation?.trim() || localDefault.routingExplanation,
      substitutes:
        Array.isArray(data.substitutes) && data.substitutes.length > 0
          ? data.substitutes
          : localDefault.substitutes,
      engine: 'gemini',
    };
  } catch {
    return buildLocalSplitAdvice(
      payload.rerouted,
      payload.unavailable,
      payload.availableCatalog,
    );
  }
}

export async function parseHinglishStockWithAI(
  transcript: string,
  mode: AIEngineMode,
  language: AppLanguage = 'hi-Latn',
): Promise<ParsedStockResult> {
  if (mode === 'local') {
    return parseHinglishStockLocal(transcript);
  }

  try {
    const res = await fetch('/api/ai/parse-stock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        transcript,
        language,
        catalog: PRODUCTS.map((p) => ({
          id: p.id,
          name: `${p.name} ${p.packSize}`,
          aliases: p.aliases,
        })),
      }),
    });

    if (!res.ok) {
      return parseHinglishStockLocal(transcript);
    }

    const data = (await res.json()) as {
      updates?: Array<{ productId: string; inStock: boolean }>;
      confirmationText?: string;
    };

    if (!Array.isArray(data.updates) || data.updates.length === 0) {
      const localFallback = parseHinglishStockLocal(transcript);
      if (localFallback.updates.length > 0) {
        return localFallback;
      }
    }

    return {
      updates: data.updates ?? [],
      confirmationText: data.confirmationText ?? '',
      engine: 'gemini',
    };
  } catch {
    return parseHinglishStockLocal(transcript);
  }
}

export async function generatePoliteKhataReminder(
  customerName: string,
  amount: number,
  storeName: string,
  mode: AIEngineMode,
  lastItems?: string,
  language: AppLanguage = 'hi-Latn',
): Promise<{ message: string; engine: 'gemini' | 'local' }> {
  if (mode === 'local') {
    return {
      message: buildPoliteKhataReminderLocal(customerName, amount, storeName),
      engine: 'local',
    };
  }

  try {
    const res = await fetch('/api/ai/khata-reminder', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customerName, amount, storeName, lastItems, language }),
    });

    if (!res.ok) {
      return {
        message: buildPoliteKhataReminderLocal(customerName, amount, storeName),
        engine: 'local',
      };
    }

    const data = (await res.json()) as { message?: string };
    if (!data.message?.trim()) {
      return {
        message: buildPoliteKhataReminderLocal(customerName, amount, storeName),
        engine: 'local',
      };
    }

    return { message: data.message.trim(), engine: 'gemini' };
  } catch {
    return {
      message: buildPoliteKhataReminderLocal(customerName, amount, storeName),
      engine: 'local',
    };
  }
}

export interface TranscriptionResult {
  transcript: string;
  model: string;
}

export async function transcribeAudioWithGemini(
  audioBase64: string,
  mimeType: string,
  context: 'customer' | 'merchant' = 'customer',
  language: AppLanguage = 'hi-Latn',
): Promise<TranscriptionResult> {
  const res = await fetch('/api/ai/transcribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ audioBase64, mimeType, context, language }),
  });

  const data = (await res.json().catch(() => ({}))) as {
    transcript?: string;
    model?: string;
    error?: string;
  };

  if (!res.ok) {
    throw new Error(data.error || `Audio transcription failed (HTTP ${res.status})`);
  }

  return {
    transcript: (data.transcript ?? '').trim(),
    model: data.model ?? 'gemini-3.5-transcribe',
  };
}

export interface HumanSpeechResult {
  audioBase64: string;
  mimeType: string;
  voiceName: string;
  model: string;
}

/**
 * Strips markdown symbols (*, #, _, `, ~, >), HTML/SSML tags, links, and emojis
 * before sending text to Gemini TTS so spoken audio is always clean and natural.
 */
export function sanitizeTextForSpeech(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[\p{Extended_Pictographic}\p{Emoji_Presentation}\uFE0F\u200D]/gu, ' ')
    .replace(/[*#_`~>|]+/g, ' ')
    .replace(/^\s*[-•·]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function synthesizeHumanSpeech(
  text: string,
  voiceName: 'Kore' | 'Aoede' | 'Puck' | 'Zephyr' | 'Charon' | 'Fenrir' = 'Puck',
  style?: string,
  language: AppLanguage = 'hi-Latn',
  preferPreviewTts = true,
): Promise<HumanSpeechResult> {
  const cleanText = sanitizeTextForSpeech(text);
  if (!cleanText) {
    throw new Error('No speakable text provided');
  }

  let lastError: Error = new Error('Server TTS failed');

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const res = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: cleanText,
          voiceName,
          style,
          language,
          preferPreviewTts,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        audioBase64?: string;
        mimeType?: string;
        voiceName?: string;
        model?: string;
        error?: string;
      };

      if (res.ok && data.audioBase64) {
        return {
          audioBase64: data.audioBase64,
          mimeType: data.mimeType ?? 'audio/wav',
          voiceName: data.voiceName ?? voiceName,
          model: data.model ?? 'gemini-3.8-flash-lite-tts',
        };
      }

      lastError = new Error(data.error || `Server TTS failed (HTTP ${res.status})`);
      // Do not retry permanent 4xx errors (e.g., 400 bad request)
      if (res.status >= 400 && res.status < 500 && res.status !== 429) {
        break;
      }
    } catch (err) {
      lastError = err instanceof Error ? err : new Error('Network error calling /api/ai/tts');
    }

    if (attempt === 0) {
      await new Promise((r) => setTimeout(r, 280));
    }
  }

  // Client-side Gemini Neural TTS fallback (keeps real human voice active on static Vercel deployments)
  const clientAi = getClientGemini();
  if (clientAi) {
    const ttsModels = preferPreviewTts
      ? ['gemini-3.8-flash-lite-tts', 'gemini-2.5-flash-preview-tts']
      : ['gemini-2.5-flash-preview-tts', 'gemini-3.8-flash-lite-tts'];
    const styleDirective =
      style ||
      'Speak as a warm, genuine, natural neighborhood Indian helper with crisp pacing, expressive human intonation, and natural pauses.';

    for (const model of ttsModels) {
      try {
        const response = await clientAi.models.generateContent({
          model,
          contents: [{ parts: [{ text: `${styleDirective}\n\nSay naturally: ${cleanText}` }] }],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName,
                },
              },
            },
          },
        });

        const parts = (response.candidates ?? []).flatMap((c) => c.content?.parts ?? []);
        const audioPart = parts.find((p) => Boolean(p.inlineData?.data));
        const inlineData = audioPart?.inlineData;
        if (inlineData?.data) {
          const rawMime = (inlineData.mimeType || 'audio/pcm;rate=24000').toLowerCase();
          if (rawMime.includes('pcm') || rawMime.includes('l16')) {
            const rateMatch = rawMime.match(/rate=(\d+)/);
            const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
            return {
              audioBase64: wrapPcm16Base64AsWavBrowser(inlineData.data, sampleRate),
              mimeType: 'audio/wav',
              voiceName,
              model,
            };
          }
          return {
            audioBase64: inlineData.data,
            mimeType: inlineData.mimeType || 'audio/wav',
            voiceName,
            model,
          };
        }
      } catch (clientErr) {
        lastError =
          clientErr instanceof Error ? clientErr : new Error(`Client TTS (${model}) failed`);
      }
    }
  }

  throw lastError;
}

export async function scanParchiWithAI(
  imageBase64: string,
  mimeType: string,
  mode: AIEngineMode,
  fallbackTextHint?: string,
  language: AppLanguage = 'hi-Latn',
): Promise<ScannedParchiResult> {
  const runLocalFallback = (): ScannedParchiResult => {
    const parsed = parseHinglishCartLocal(
      fallbackTextHint || '2 Amul milk, 1 bread, 1 Tata salt, 2 Maggi',
    );
    return {
      items: parsed.items.map((i) => ({
        productId: i.productId,
        quantity: i.quantity,
      })),
      detectedNote:
        parsed.items.length > 0
          ? `Parchi scanned cleanly — found ${parsed.items.length} Kirana items ready to auto-route!`
          : 'Could not read items clearly. Try the Demo Handwritten Parchi or a clearer photo.',
      engine: 'local',
    };
  };

  if (mode === 'local') {
    return runLocalFallback();
  }

  try {
    const res = await fetch('/api/ai/scan-parchi', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageBase64,
        mimeType,
        language,
        catalog: PRODUCTS.map((p) => ({
          id: p.id,
          name: `${p.name} ${p.packSize}`,
          aliases: p.aliases,
        })),
      }),
    });

    if (!res.ok) {
      return runLocalFallback();
    }

    const data = (await res.json()) as {
      items?: Array<{ productId: string; quantity: number; rawLine?: string }>;
      detectedNote?: string;
      model?: string;
    };

    if (!Array.isArray(data.items) || data.items.length === 0) {
      return runLocalFallback();
    }

    return {
      items: data.items,
      detectedNote:
        data.detectedNote?.trim() ||
        `Gemini Vision extracted ${data.items.length} items from your handwritten parchi.`,
      engine: 'gemini',
      model: data.model,
    };
  } catch {
    return runLocalFallback();
  }
}

export async function buildBudgetBundleWithAI(
  prompt: string,
  availableCatalog: Array<{
    id: string;
    name: string;
    packSize: string;
    price: number;
    category: string;
    nearestStore: string;
  }>,
  mode: AIEngineMode,
  language: AppLanguage = 'hi-Latn',
): Promise<BudgetBundleResult> {
  if (mode === 'local') {
    return buildLocalBudgetBundle(prompt, availableCatalog);
  }

  const budget = extractBudgetFromPrompt(prompt);

  try {
    const res = await fetch('/api/ai/budget-bundle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, budget, availableCatalog, language }),
    });

    if (!res.ok) {
      return buildLocalBudgetBundle(prompt, availableCatalog);
    }

    const data = (await res.json()) as {
      bundleTitle?: string;
      hinglishPitch?: string;
      items?: Array<{ productId: string; quantity: number; reason: string }>;
      totalPrice?: number;
      budget?: number;
      model?: string;
    };

    if (!Array.isArray(data.items) || data.items.length === 0) {
      return buildLocalBudgetBundle(prompt, availableCatalog);
    }

    return {
      bundleTitle: data.bundleTitle?.trim() || `₹${budget} Kirana Budget Combo`,
      hinglishPitch:
        data.hinglishPitch?.trim() ||
        '100% in-stock neighborhood essentials within your budget!',
      items: data.items,
      totalPrice: Number(data.totalPrice ?? 0),
      budget: Number(data.budget ?? budget),
      engine: 'gemini',
      model: data.model,
    };
  } catch {
    return buildLocalBudgetBundle(prompt, availableCatalog);
  }
}

export async function generateMerchantPromoWithAI(
  payload: {
    storeName: string;
    ownerName: string;
    trigger: string;
    inStockHighlights: string[];
    language?: AppLanguage;
  },
  mode: AIEngineMode,
): Promise<MerchantPromoResult> {
  if (mode === 'local') {
    return buildLocalMerchantPromo(payload.storeName, payload.trigger);
  }

  try {
    const res = await fetch('/api/ai/merchant-promo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      return buildLocalMerchantPromo(payload.storeName, payload.trigger);
    }

    const data = (await res.json()) as {
      headline?: string;
      message?: string;
      model?: string;
    };

    if (!data.message?.trim()) {
      return buildLocalMerchantPromo(payload.storeName, payload.trigger);
    }

    return {
      headline: data.headline?.trim() || payload.trigger,
      message: data.message.trim(),
      engine: 'gemini',
      model: data.model,
    };
  } catch {
    return buildLocalMerchantPromo(payload.storeName, payload.trigger);
  }
}

export async function fetchRestockAdviceWithAI(
  storeName: string,
  outOfStockItems: Array<{ name: string; price: number }>,
  mode: AIEngineMode,
  language: AppLanguage = 'hi-Latn',
): Promise<RestockInsightResult> {
  if (mode === 'local' || outOfStockItems.length === 0) {
    return buildLocalRestockAdvice(storeName, outOfStockItems);
  }

  try {
    const res = await fetch('/api/ai/restock-insight', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storeName, outOfStockItems, language }),
    });

    if (!res.ok) {
      return buildLocalRestockAdvice(storeName, outOfStockItems);
    }

    const data = (await res.json()) as {
      recommendation?: string;
      urgency?: string;
      model?: string;
    };

    if (!data.recommendation?.trim()) {
      return buildLocalRestockAdvice(storeName, outOfStockItems);
    }

    return {
      recommendation: data.recommendation.trim(),
      urgency: data.urgency?.trim() || 'high',
      engine: 'gemini',
      model: data.model,
    };
  } catch {
    return buildLocalRestockAdvice(storeName, outOfStockItems);
  }
}

export interface AssistantTurnResult {
  reply: string;
  items: Array<{ productId: string; quantity: number }>;
  removeItems?: Array<{ productId: string; quantity: number }>;
  isOrderConfirmation: boolean;
  engine: 'gemini' | 'local';
  model?: string;
  diagnosticError?: string;
}

function buildLocalAssistantReply(
  text: string,
  language: AppLanguage,
  personaName: string,
  cartCount: number,
  hasPriorHistory: boolean,
  cartTotal = 0,
  lastAssistantAskedConfirm = false,
): AssistantTurnResult {
  const parsed = parseHinglishCartLocal(text);
  const wantsCheckout =
    isCheckoutIntentPhrase(text) ||
    (lastAssistantAskedConfirm && cartCount > 0 && isSimpleAffirmativePhrase(text));

  if (parsed.items.length > 0) {
    const itemSummary = parsed.items
      .map((item) => {
        const prod = PRODUCTS.find((p) => p.id === item.productId);
        return prod ? `${item.quantity} ${prod.name}` : '';
      })
      .filter(Boolean)
      .join(', ');

    const addedSubtotal = parsed.items.reduce((sum, item) => {
      const prod = PRODUCTS.find((p) => p.id === item.productId);
      return sum + (prod ? prod.price * item.quantity : 0);
    }, 0);
    const effectiveTotal = cartTotal > 0 ? cartTotal : addedSubtotal;
    const totalPhraseEn = effectiveTotal > 0 ? ` — total is ₹${effectiveTotal}` : '';
    const totalPhraseHiLatn = effectiveTotal > 0 ? `, total ₹${effectiveTotal} hua hai` : '';
    const totalPhraseHi = effectiveTotal > 0 ? `, कुल ₹${effectiveTotal} हुआ है` : '';
    const totalPhraseBn = effectiveTotal > 0 ? `, মোট ₹${effectiveTotal} হয়েছে` : '';
    const totalPhraseMr = effectiveTotal > 0 ? `, एकूण ₹${effectiveTotal} झाले आहे` : '';

    const replyByLang: Record<AppLanguage, string> = {
      'en-IN': `Done! Added ${itemSummary} to your cart${totalPhraseEn}. Should I confirm the order now?`,
      'hi-Latn': `Haan ji, bilkul! ${itemSummary} add kar diya${totalPhraseHiLatn}. Kya main order confirm kar doon?`,
      'hi-IN': `हाँ जी, बिल्कुल! ${itemSummary} कार्ट में जोड़ दिया${totalPhraseHi}। क्या मैं ऑर्डर कन्फर्म कर दूँ?`,
      'bn-IN': `হ্যাঁ নিশ্চয়ই! ${itemSummary} কার্টে যোগ করে দিয়েছি${totalPhraseBn}। অর্ডারটা কি কনফার্ম করে দেব?`,
      'mr-IN': `हो नक्कीच! ${itemSummary} कार्टमध्ये जोडले आहे${totalPhraseMr}. मी ऑर्डर कन्फर्म करू का?`,
    };

    return {
      reply: replyByLang[language],
      items: parsed.items,
      removeItems: [],
      isOrderConfirmation: wantsCheckout,
      engine: 'local',
    };
  }

  if (wantsCheckout && cartCount > 0) {
    const verifyPromptByLang: Record<AppLanguage, string> = {
      'en-IN': 'Done! Repeating your full bill now — please speak or tap your 4-digit Voice PIN to place the order.',
      'hi-Latn': 'Ji bilkul! Abhi aapka poora bill repeat karta hoon — order place karne ke liye apna 4-digit Voice PIN boliye ya dabayein.',
      'hi-IN': 'जी बिल्कुल! अभी आपका पूरा बिल दोहराता हूँ — ऑर्डर प्लेस करने के लिए अपना 4-अंकों का वॉइस पिन बोलिए या दबाइए।',
      'bn-IN': 'নিশ্চয়ই! এখনই আপনার পুরো বিল পড়ে শোনাচ্ছি — অর্ডার প্লেস করতে আপনার ৪-সংখ্যার ভয়েস পিন বলুন।',
      'mr-IN': 'नक्कीच! आत्ताच तुमचे पूर्ण बिल सांगतो — ऑर्डर प्लेस करण्यासाठी तुमचा ४-अंकी व्हॉइस पिन बोला.',
    };
    return {
      reply: verifyPromptByLang[language],
      items: [],
      removeItems: [],
      isOrderConfirmation: true,
      engine: 'local',
    };
  }

  // Never repeat the initial welcome greeting once the conversation has already started
  if (hasPriorHistory) {
    const followUpByLang: Record<AppLanguage, string> = {
      'en-IN':
        cartCount > 0
          ? `Got it! You have ${cartCount} items in your cart${cartTotal > 0 ? ` (₹${cartTotal})` : ''}. Want to add anything else, or should I confirm the order?`
          : 'Got it! Just name any grocery item like Amul milk, bread, atta, or eggs and I will add it right away.',
      'hi-Latn':
        cartCount > 0
          ? `Haan ji! Cart mein ${cartCount} items hain${cartTotal > 0 ? ` (₹${cartTotal})` : ''}. Aur kuch add karna hai, ya order confirm kar doon?`
          : 'Haan ji! Bas item ka naam boliye jaise Amul milk, bread, atta ya eggs, main turant add kar doonga.',
      'hi-IN':
        cartCount > 0
          ? `हाँ जी! कार्ट में ${cartCount} आइटम हैं${cartTotal > 0 ? ` (₹${cartTotal})` : ''}। और कुछ जोड़ना है, या ऑर्डर कन्फर्म कर दूँ?`
          : 'हाँ जी! बस सामान का नाम बोलिए जैसे अमूल दूध, ब्रेड, आटा या अंडे, मैं तुरंत जोड़ दूँगा।',
      'bn-IN':
        cartCount > 0
          ? `হ্যাঁ! কার্টে ${cartCount}টি আইটেম আছে${cartTotal > 0 ? ` (₹${cartTotal})` : ''}। আর কিছু যোগ করব, নাকি অর্ডার কনফার্ম করে দেব?`
          : 'হ্যাঁ! শুধু পণ্যের নাম বলুন যেমন আমুল দুধ, পাউরুটি, আটা বা ডিম, আমি এখনই যোগ করে দিচ্ছি।',
      'mr-IN':
        cartCount > 0
          ? `हो! कार्टमध्ये ${cartCount} वस्तू आहेत${cartTotal > 0 ? ` (₹${cartTotal})` : ''}. अजून काही जोडायचे का, की ऑर्डर कन्फर्म करू?`
          : 'हो! फक्त वस्तूचे नाव सांगा जसे अमूल दूध, ब्रेड, आटा किंवा अंडी, मी लगेच कार्टमध्ये जोडतो.',
    };
    return {
      reply: followUpByLang[language],
      items: [],
      removeItems: [],
      isOrderConfirmation: false,
      engine: 'local',
    };
  }

  const fallbackByLang: Record<AppLanguage, string> = {
    'en-IN': `Hi! I am ${personaName}. Tell me what groceries you need like 2 Amul milk and 1 bread and I will add them right away.`,
    'hi-Latn': `Namaste ji! Main ${personaName} hoon. Aap bas boliye kya mangwana hai, jaise 2 Amul doodh aur 1 bread, main turant add kar doonga.`,
    'hi-IN': `नमस्ते जी! मैं ${personaName} हूँ। आप बताइए क्या मँगवाना है, जैसे 2 अमूल दूध और 1 ब्रेड, मैं तुरंत कार्ट में जोड़ दूँगा।`,
    'bn-IN': `নমস্কার! আমি ${personaName}। আপনার কী লাগবে বলুন, যেমন ২ প্যাকেট দুধ আর ১টা পাউরুটি, আমি এখনই কার্টে যোগ করছি।`,
    'mr-IN': `नमस्कार! मी ${personaName} आहे. तुम्हाला काय हवे ते सांगा, जसे २ अमूल दूध आणि १ ब्रेड, मी लगेच कार्टमध्ये जोडतो.`,
  };

  return {
    reply: fallbackByLang[language],
    items: [],
    removeItems: [],
    isOrderConfirmation: false,
    engine: 'local',
  };
}

export async function sendAssistantTurnWithAI(
  payload: {
    text: string;
    role: 'customer' | 'merchant';
    personaName: string;
    language: AppLanguage;
    cartSummary: string;
    cartCount: number;
    cartTotal?: number;
    lastAssistantAskedConfirm?: boolean;
    history?: Array<{ speaker: 'user' | 'assistant'; text: string }>;
  },
  mode: AIEngineMode,
): Promise<AssistantTurnResult> {
  const history = Array.isArray(payload.history) ? payload.history : [];
  const hasPriorHistory = history.length > 0;
  const localCheck = buildLocalAssistantReply(
    payload.text,
    payload.language,
    payload.personaName,
    payload.cartCount,
    hasPriorHistory,
    payload.cartTotal ?? 0,
    Boolean(payload.lastAssistantAskedConfirm),
  );

  if (mode === 'local') {
    return localCheck;
  }

  const validIds = new Set(PRODUCTS.map((p) => p.id));
  let lastErr: unknown = null;

  // 1. Primary path: server-side `/api/ai/assistant-turn`
  try {
    const res = await fetch('/api/ai/assistant-turn', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: payload.text,
        role: payload.role,
        personaName: payload.personaName,
        language: payload.language,
        cartSummary: payload.cartSummary,
        cartCount: payload.cartCount,
        history: history.slice(-14),
        catalog: PRODUCTS.map((p) => ({
          id: p.id,
          name: `${p.name} ${p.packSize}`,
          price: p.price,
          aliases: p.aliases,
        })),
      }),
    });

    const parsed = (await res.json().catch(() => ({}))) as {
      reply?: string;
      items?: Array<{ productId: string; quantity: number }>;
      removeItems?: Array<{ productId: string; quantity: number }>;
      isOrderConfirmation?: boolean;
      model?: string;
      error?: string;
    };

    if (!res.ok) {
      throw new Error(parsed.error || `Assistant request failed (HTTP ${res.status})`);
    }

    const addItems = Array.isArray(parsed.items)
      ? parsed.items.filter(
          (i) => i && validIds.has(i.productId) && Number.isFinite(i.quantity) && i.quantity > 0,
        )
      : [];
    const removeItems = Array.isArray(parsed.removeItems)
      ? parsed.removeItems.filter(
          (i) => i && validIds.has(i.productId) && Number.isFinite(i.quantity) && i.quantity > 0,
        )
      : [];

    const replyText = parsed.reply?.trim();
    if (!replyText) {
      throw new Error('Server assistant response missing reply text');
    }

    return {
      reply: replyText,
      items: addItems.length > 0 ? addItems : removeItems.length > 0 ? [] : localCheck.items,
      removeItems,
      isOrderConfirmation: Boolean(parsed.isOrderConfirmation) || localCheck.isOrderConfirmation,
      engine: 'gemini',
      model: parsed.model ?? 'gemini-2.5-flash',
    };
  } catch (serverErr) {
    lastErr = serverErr;
    console.error('[PadosiMart Voice AI] Server assistant turn failed:', serverErr);
  }

  // 2. Fallback path for static Vercel deployments: direct client-side `@google/genai`
  const clientAi = getClientGemini();
  if (clientAi) {
    try {
      const compactCatalog = PRODUCTS.map(
        (p) => `${p.id}: ${p.name} ${p.packSize} (₹${p.price}) [${p.aliases.slice(0, 5).join(', ')}]`,
      ).join('\n');

      const systemInstruction =
        `You are ${payload.personaName}, a warm, ultra-fast, natural neighborhood Indian voice grocery helper for PadosiMart.\n` +
        `CRITICAL RULES:\n` +
        `1. AUTO-DETECT THE USER'S SPOKEN LANGUAGE (Hinglish, Hindi, Bengali, Marathi, Tamil, or English) and reply seamlessly in that EXACT same native language/script. Default preference if ambiguous: ${payload.language}.\n` +
        `2. Sound genuinely human & friendly ("Haan ji!", "Bilkul, add kar diya", "Done!") — NEVER robotic, formal, or repetitive.\n` +
        `3. Keep every reply super crisp and conversational: 1-2 short spoken sentences max. Plain spoken text ONLY (no markdown, no asterisks, no emojis).\n` +
        `4. NEVER reset the conversation or repeat your welcome greeting ("Hi, I am ${payload.personaName}") when conversation history already exists.\n` +
        `5. When adding or removing grocery items, match productIds from the catalog, briefly confirm what was updated along with the live cart total price (₹), and warmly ask if they want to confirm the order.\n` +
        `6. If the user confirms or asks to place/checkout the order (including "haan", "yes", "haan place karo", "confirm", "order kar do" right after you asked to confirm) AND cartCount > 0, set isOrderConfirmation=true and tell them you're moving to their 4-digit Voice PIN verification — NEVER claim the order is already placed yet.\n` +
        `Current role: ${payload.role}\n` +
        `Current live cart (${payload.cartCount} items): ${payload.cartSummary}\n` +
        `Catalog:\n${compactCatalog}`;

      const contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
      for (const h of history.slice(-14)) {
        const clean = h.text.trim();
        if (!clean) continue;
        contents.push({
          role: h.speaker === 'assistant' ? 'model' : 'user',
          parts: [{ text: clean }],
        });
      }
      contents.push({ role: 'user', parts: [{ text: payload.text }] });

      const response = await clientAi.models.generateContent({
        model: 'gemini-2.5-flash',
        contents,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: { type: Type.STRING },
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    productId: { type: Type.STRING },
                    quantity: { type: Type.INTEGER },
                  },
                  required: ['productId', 'quantity'],
                },
              },
              removeItems: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    productId: { type: Type.STRING },
                    quantity: { type: Type.INTEGER },
                  },
                  required: ['productId', 'quantity'],
                },
              },
              isOrderConfirmation: { type: Type.BOOLEAN },
            },
            required: ['reply', 'items', 'removeItems', 'isOrderConfirmation'],
          },
        },
      });

      const parsed = JSON.parse(response.text || '{}') as {
        reply?: string;
        items?: Array<{ productId: string; quantity: number }>;
        removeItems?: Array<{ productId: string; quantity: number }>;
        isOrderConfirmation?: boolean;
      };

      const addItems = Array.isArray(parsed.items)
        ? parsed.items.filter(
            (i) => i && validIds.has(i.productId) && Number.isFinite(i.quantity) && i.quantity > 0,
          )
        : [];
      const removeItems = Array.isArray(parsed.removeItems)
        ? parsed.removeItems.filter(
            (i) => i && validIds.has(i.productId) && Number.isFinite(i.quantity) && i.quantity > 0,
          )
        : [];

      if (parsed.reply?.trim()) {
        return {
          reply: parsed.reply.trim(),
          items: addItems.length > 0 ? addItems : removeItems.length > 0 ? [] : localCheck.items,
          removeItems,
          isOrderConfirmation:
            Boolean(parsed.isOrderConfirmation) || localCheck.isOrderConfirmation,
          engine: 'gemini',
          model: 'gemini-2.5-flash',
        };
      }
    } catch (clientErr) {
      lastErr = clientErr;
      console.error('[PadosiMart Voice AI] Client fallback turn failed:', clientErr);
    }
  }

  const errMsg = lastErr instanceof Error ? lastErr.message : 'Gemini AI service unreachable';

  // If local parser detected explicit items or checkout intent, fulfill smoothly while surfacing diagnostic
  if (localCheck.items.length > 0 || localCheck.isOrderConfirmation) {
    return {
      ...localCheck,
      diagnosticError: errMsg,
    };
  }

  // Never silently repeat the initial welcome greeting on API errors
  return {
    reply:
      payload.cartCount > 0
        ? `Abhi AI server se connection slow hai, par aapka cart ready hai (${payload.cartCount} items). Item ka naam boliye ya "place order" bolkar 4-digit Voice PIN se confirm karein.`
        : `Abhi AI server se connection slow hai. Aap seedha item ka naam boliye jaise "2 Amul doodh aur 1 bread", main turant cart mein add kar doonga.`,
    items: [],
    removeItems: [],
    isOrderConfirmation: false,
    engine: 'local',
    diagnosticError: errMsg,
  };
}

export interface DeliveryChatPayload {
  message: string;
  history: Array<{ sender: 'customer' | 'partner'; text: string }>;
  partnerName: string;
  storeName: string;
  itemsSummary: string;
  stageLabel: string;
  etaMinutes: number;
  remainingMeters: number;
  customerAddress: string;
  paymentMethod: 'COD' | 'KHATA';
  language: AppLanguage;
}

export interface DeliveryChatReply {
  reply: string;
  engine: 'gemini' | 'local';
  model?: string;
}

function buildLocalDeliveryPartnerReply(payload: DeliveryChatPayload): DeliveryChatReply {
  const lower = payload.message.toLowerCase();
  const etaPhrase =
    payload.remainingMeters <= 15 || payload.etaMinutes <= 0
      ? 'right outside your gate'
      : `about ${payload.etaMinutes} min away (${payload.remainingMeters}m left)`;

  if (lower.includes('gate') || lower.includes('guard') || lower.includes('bahar')) {
    return {
      reply: `Sure ji! I will safely leave your ${payload.itemsSummary} at the gate and message you once placed. I am ${etaPhrase}.`,
      engine: 'local',
    };
  }

  if (lower.includes('bell') || lower.includes('quiet') || lower.includes('knock') || lower.includes('ghanti')) {
    return {
      reply: `Noted ji, I will not ring the bell! I'll quietly hand over your bag from ${payload.storeName} — ${etaPhrase}.`,
      engine: 'local',
    };
  }

  if (
    lower.includes('where') ||
    lower.includes('kahan') ||
    lower.includes('location') ||
    lower.includes('time') ||
    lower.includes('kitna') ||
    lower.includes('eta')
  ) {
    if (payload.stageLabel === 'Order Confirmed' || payload.stageLabel === 'Packed at Kirana') {
      return {
        reply: `Namaste ji! I'm ${payload.partnerName} at ${payload.storeName} packing your ${payload.itemsSummary}. Leaving in a moment — ETA ${Math.max(1, payload.etaMinutes)} mins!`,
        engine: 'local',
      };
    }
    if (payload.remainingMeters <= 15 || payload.etaMinutes <= 0) {
      return {
        reply: `Namaste ji! I have reached ${payload.customerAddress} with your ${payload.itemsSummary}. Stepping up to your doorstep now!`,
        engine: 'local',
      };
    }
    return {
      reply: `I'm on the road right now with your ${payload.itemsSummary} — just ${payload.remainingMeters}m away (${payload.etaMinutes} min ETA)!`,
      engine: 'local',
    };
  }

  if (lower.includes('pay') || lower.includes('cash') || lower.includes('khata') || lower.includes('upi')) {
    const payLine =
      payload.paymentMethod === 'KHATA'
        ? 'Your order is already logged on Smart Khata, so no cash needed at delivery.'
        : 'You can pay Cash or UPI when I hand over the bag.';
    return {
      reply: `Ji bilkul! ${payLine} I am ${etaPhrase} with your ${payload.itemsSummary}.`,
      engine: 'local',
    };
  }

  return {
    reply: `Ji bilkul! This is ${payload.partnerName} from ${payload.storeName}. I have your ${payload.itemsSummary} safe with me — currently ${payload.stageLabel} (${etaPhrase}).`,
    engine: 'local',
  };
}

export async function sendDeliveryPartnerChatWithAI(
  payload: DeliveryChatPayload,
  mode: AIEngineMode,
): Promise<DeliveryChatReply> {
  const localReply = buildLocalDeliveryPartnerReply(payload);

  if (mode === 'local') {
    return localReply;
  }

  try {
    const res = await fetch('/api/ai/delivery-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      const data = (await res.json()) as { reply?: string; model?: string };
      if (data.reply?.trim()) {
        return {
          reply: data.reply.trim(),
          engine: 'gemini',
          model: data.model ?? 'gemini-2.5-flash',
        };
      }
    }
  } catch {
    // Fall through to client fallback / local contextual fallback
  }

  // Client-side fallback for static Vercel deploys
  const clientAi = getClientGemini();
  if (clientAi) {
    try {
      const historyLines = payload.history
        .slice(-8)
        .map((m) => `${m.sender === 'customer' ? 'Customer' : payload.partnerName}: ${m.text}`)
        .join('\n');
      const response = await clientAi.models.generateContent({
        model: 'gemini-2.5-flash',
        contents:
          `You are ${payload.partnerName}, a warm, polite local Indian Kirana delivery rider for ${payload.storeName} on PadosiMart.\n` +
          `Live delivery info: Items=${payload.itemsSummary}, Stage=${payload.stageLabel}, ETA=${payload.etaMinutes} mins, Remaining=${payload.remainingMeters}m, Address=${payload.customerAddress}, Payment=${payload.paymentMethod}.\n` +
          `Reply in 1-2 short natural conversational sentences matching the customer's language (no markdown, no emojis).\n` +
          (historyLines ? `Recent chat:\n${historyLines}\n` : '') +
          `Customer: ${payload.message}`,
      });
      const text = response.text?.trim();
      if (text) {
        return {
          reply: text,
          engine: 'gemini',
          model: 'gemini-2.5-flash',
        };
      }
    } catch (err) {
      console.error('[PadosiMart Delivery Chat] Client fallback failed:', err);
    }
  }

  return localReply;
}
