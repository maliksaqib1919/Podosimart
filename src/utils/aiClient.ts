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

export interface ServerAIStatus {
  configured: boolean;
  model: string;
  checked: boolean;
  serverLiveAvailable?: boolean;
}

const CLIENT_KEY_STORAGE_KEYS = [
  'padosimart_gemini_api_key',
  'gemini_api_key',
  'GEMINI_API_KEY',
];

/**
 * Resolves a client-side Gemini API key for static deployments (e.g. Vercel SPA)
 * when the Express /api/* backend is not running.
 * Priority:
 *  1) User-saved key in localStorage
 *  2) import.meta.env.VITE_GEMINI_API_KEY
 */
export function resolveClientGeminiApiKey(): string | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      for (const storageKey of CLIENT_KEY_STORAGE_KEYS) {
        const stored = window.localStorage.getItem(storageKey)?.trim();
        if (stored && stored !== 'MY_GEMINI_API_KEY' && stored.length > 10) {
          return stored;
        }
      }
    }
  } catch {
    // Ignore storage access errors in restricted iframes
  }

  try {
    const envObj = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    const viteKey = envObj?.VITE_GEMINI_API_KEY?.trim();
    if (viteKey && viteKey !== 'MY_GEMINI_API_KEY' && viteKey.length > 10) {
      return viteKey;
    }
  } catch {
    // Ignore env access errors
  }

  return null;
}

async function callDirectGeminiJson<T>(prompt: string): Promise<T | null> {
  const apiKey = resolveClientGeminiApiKey();
  if (!apiKey) return null;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.25,
            responseMimeType: 'application/json',
          },
        }),
      },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!rawText) return null;
    return JSON.parse(rawText) as T;
  } catch {
    return null;
  }
}

export async function fetchServerAIStatus(): Promise<ServerAIStatus> {
  try {
    const res = await fetch('/api/ai/status');
    if (res.ok) {
      const data = (await res.json()) as { configured?: boolean; model?: string };
      const serverConfigured = Boolean(data.configured);
      if (serverConfigured) {
        return {
          configured: true,
          model: data.model ?? 'gemini-2.5-flash',
          checked: true,
          serverLiveAvailable: true,
        };
      }
    }
  } catch {
    // Fall through to client-key check for static deployments (e.g. Vercel)
  }

  const clientKey = resolveClientGeminiApiKey();
  return {
    configured: Boolean(clientKey),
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

  // Primary: Backend /api/ai/tts route using server GEMINI_API_KEY via @google/genai (returns WAV)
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

    if (res.ok) {
      const data = (await res.json().catch(() => ({}))) as {
        audioBase64?: string;
        mimeType?: string;
        voiceName?: string;
        model?: string;
      };
      if (data.audioBase64) {
        return {
          audioBase64: data.audioBase64,
          mimeType: data.mimeType ?? 'audio/wav',
          voiceName: data.voiceName ?? voiceName,
          model: data.model ?? 'gemini-2.5-flash-preview-tts',
        };
      }
    }
  } catch {
    // Fall through to direct Gemini REST TTS if running as static SPA with client key
  }

  // Secondary (static SPA deployment fallback): Direct Gemini 2.5 Flash Preview TTS REST call
  const clientKey = resolveClientGeminiApiKey();
  if (clientKey) {
    const langLabel =
      language === 'en-IN'
        ? 'Indian English'
        : language === 'hi-IN'
          ? 'Hindi'
          : language === 'bn-IN'
            ? 'Bengali'
            : language === 'mr-IN'
              ? 'Marathi'
              : 'Hinglish';

    const directRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${encodeURIComponent(clientKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `Say warmly and naturally in ${langLabel} with a friendly, clear human Indian voice (read only the spoken message): ${cleanText}`,
                },
              ],
            },
          ],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName },
              },
            },
          },
        }),
      },
    );

    if (directRes.ok) {
      const directData = (await directRes.json().catch(() => ({}))) as {
        candidates?: Array<{
          content?: {
            parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }>;
          };
        }>;
      };
      const inlineData = directData.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      if (inlineData?.data) {
        return {
          audioBase64: inlineData.data,
          mimeType: inlineData.mimeType ?? 'audio/L16;codec=pcm;rate=24000',
          voiceName,
          model: 'gemini-2.5-flash-preview-tts',
        };
      }
    }
  }

  throw new Error('Gemini TTS audio unavailable');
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
  isOrderConfirmation: boolean;
  engine: 'gemini' | 'local';
  model?: string;
}

function buildLocalAssistantReply(
  text: string,
  language: AppLanguage,
  personaName: string,
  cartCount: number,
): AssistantTurnResult {
  const parsed = parseHinglishCartLocal(text);
  const wantsCheckout = isCheckoutIntentPhrase(text);

  if (parsed.items.length > 0) {
    const itemSummary = parsed.items
      .map((item) => {
        const prod = PRODUCTS.find((p) => p.id === item.productId);
        return prod ? `${item.quantity} ${prod.name}` : '';
      })
      .filter(Boolean)
      .join(', ');

    const replyByLang: Record<AppLanguage, string> = {
      'en-IN': `Added ${itemSummary} to your cart with ₹0 delivery fee. Say "place order" whenever you are ready for your 2-digit confirmation code.`,
      'hi-Latn': `Bilkul ji! ${itemSummary} cart mein add kar diya hai. Order pakka karne ke liye bas "place order" boliye, main confirmation code dikha doonga.`,
      'hi-IN': `बिल्कुल जी! ${itemSummary} कार्ट में जोड़ दिया है। ऑर्डर पक्का करने के लिए "ऑर्डर प्लेस करो" बोलिए, मैं कन्फर्मेशन कोड दिखा दूँगा।`,
      'bn-IN': `নিশ্চয়ই! ${itemSummary} আপনার কার্টে যোগ করা হয়েছে। অর্ডার পাকা করতে "অর্ডার প্লেস করুন" বলুন, আমি কনফার্মেশন কোড দেখাব।`,
      'mr-IN': `नक्कीच! ${itemSummary} तुमच्या कार्टमध्ये जोडले आहे. ऑर्डर पक्की करण्यासाठी "ऑर्डर प्लेस करा" म्हणा, मी कन्फर्मेशन कोड दाखवतो.`,
    };

    return {
      reply: replyByLang[language],
      items: parsed.items,
      isOrderConfirmation: wantsCheckout,
      engine: 'local',
    };
  }

  if (wantsCheckout && cartCount > 0) {
    const verifyPromptByLang: Record<AppLanguage, string> = {
      'en-IN': 'Opening your 2-digit confirmation code right now so you can confirm by voice.',
      'hi-Latn': 'Ji bilkul! Main screen par aapka 2-digit confirmation code dikha raha hoon.',
      'hi-IN': 'जी बिल्कुल! मैं स्क्रीन पर आपका 2-डिजिट कन्फर्मेशन कोड दिखा रहा हूँ।',
      'bn-IN': 'নিশ্চয়ই! আমি স্ক্রিনে আপনার ২-সংখ্যার কনফার্মেশন কোড দেখাচ্ছি।',
      'mr-IN': 'नक्कीच! मी स्क्रीनवर तुमचा २-अंकी कन्फर्मेशन कोड दाखवत आहे.',
    };
    return {
      reply: verifyPromptByLang[language],
      items: [],
      isOrderConfirmation: true,
      engine: 'local',
    };
  }

  const fallbackByLang: Record<AppLanguage, string> = {
    'en-IN': `Hi! I'm ${personaName}. Tell me what groceries you need like "2 Amul milk and 1 bread" and I'll add them right away.`,
    'hi-Latn': `Namaste ji! Main ${personaName} hoon. Aap bas boliye kya mangwana hai, jaise "2 Amul doodh aur 1 bread", main turant add kar doonga.`,
    'hi-IN': `नमस्ते जी! मैं ${personaName} हूँ। आप बताइए क्या मँगवाना है, जैसे "2 अमूल दूध और 1 ब्रेड", मैं तुरंत कार्ट में जोड़ दूँगा।`,
    'bn-IN': `নমস্কার! আমি ${personaName}। আপনার কী লাগবে বলুন, যেমন "২ প্যাকেট দুধ আর ১টা পাউরুটি", আমি এখনই কার্টে যোগ করছি।`,
    'mr-IN': `नमस्कार! मी ${personaName} आहे. तुम्हाला काय हवे ते सांगा, जसे "२ अमूल दूध आणि १ ब्रेड", मी लगेच कार्टमध्ये जोडतो.`,
  };

  return {
    reply: fallbackByLang[language],
    items: [],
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
  },
  mode: AIEngineMode,
): Promise<AssistantTurnResult> {
  const localCheck = buildLocalAssistantReply(
    payload.text,
    payload.language,
    payload.personaName,
    payload.cartCount,
  );

  if (mode === 'local') {
    return localCheck;
  }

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
        catalog: PRODUCTS.map((p) => ({
          id: p.id,
          name: `${p.name} ${p.packSize}`,
          price: p.price,
          aliases: p.aliases,
        })),
      }),
    });

    if (res.ok) {
      const data = (await res.json()) as {
        reply?: string;
        items?: Array<{ productId: string; quantity: number }>;
        isOrderConfirmation?: boolean;
        model?: string;
      };

      const items =
        Array.isArray(data.items) && data.items.length > 0 ? data.items : localCheck.items;

      return {
        reply: data.reply?.trim() || localCheck.reply,
        items,
        isOrderConfirmation: Boolean(data.isOrderConfirmation) || localCheck.isOrderConfirmation,
        engine: 'gemini',
        model: data.model,
      };
    }
  } catch {
    // Fall through to direct Gemini REST (if client key exists) or local multilingual engine
  }

  // Direct Gemini fallback for static deployments (e.g. Vercel SPA without Express /api/*)
  const catalogList = PRODUCTS.map((p) => `${p.id}: ${p.name} ${p.packSize} (₹${p.price})`).join('; ');
  const directPrompt =
    `You are ${payload.personaName}, a warm neighbourhood Indian grocery assistant on PadosiMart. ` +
    `Language code: ${payload.language}. Role: ${payload.role}. Current cart: ${payload.cartSummary}. ` +
    `Catalog: ${catalogList}. ` +
    `STRICT RULE: NEVER say "your order is placed" or "order confirmed" — if the user wants to checkout, set isOrderConfirmation: true and say you are showing their 2-digit confirmation code. ` +
    `Return ONLY valid JSON: {"reply":"1-2 short natural sentences in ${payload.language}","items":[{"productId":"id","quantity":1}],"isOrderConfirmation":false}. ` +
    `User said: "${payload.text.replace(/"/g, "'")}"`;

  const direct = await callDirectGeminiJson<{
    reply?: string;
    items?: Array<{ productId: string; quantity: number }>;
    isOrderConfirmation?: boolean;
  }>(directPrompt);

  if (direct && (direct.reply?.trim() || (Array.isArray(direct.items) && direct.items.length > 0))) {
    const validIds = new Set(PRODUCTS.map((p) => p.id));
    const cleanedItems = Array.isArray(direct.items)
      ? direct.items.filter(
          (i) => i && validIds.has(i.productId) && Number.isFinite(i.quantity) && i.quantity > 0,
        )
      : [];

    return {
      reply: direct.reply?.trim() || localCheck.reply,
      items: cleanedItems.length > 0 ? cleanedItems : localCheck.items,
      isOrderConfirmation: Boolean(direct.isOrderConfirmation) || localCheck.isOrderConfirmation,
      engine: 'gemini',
      model: 'gemini-2.5-flash',
    };
  }

  return localCheck;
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
    // Fall through to direct Gemini REST or local contextual fallback
  }

  // Direct Gemini fallback for static deployments (e.g., Vercel) when client key is present
  const directPrompt =
    `You are ${payload.partnerName}, a friendly local Indian Kirana delivery rider from ${payload.storeName}. ` +
    `Ordered items: ${payload.itemsSummary}. Current stage: ${payload.stageLabel}. ` +
    `ETA: ${payload.etaMinutes <= 0 ? 'Arriving right now' : `${payload.etaMinutes} mins`}. ` +
    `Remaining distance: ${payload.remainingMeters}m. Address: ${payload.customerAddress}. ` +
    `Language: ${payload.language}. ` +
    `Reply warmly in 1-2 short natural plain-text sentences (no markdown). ` +
    `Return ONLY valid JSON: {"reply":"..."}. Customer message: "${payload.message.replace(/"/g, "'")}"`;

  const direct = await callDirectGeminiJson<{ reply?: string }>(directPrompt);
  if (direct?.reply?.trim()) {
    return {
      reply: direct.reply.trim(),
      engine: 'gemini',
      model: 'gemini-2.5-flash',
    };
  }

  return localReply;
}
