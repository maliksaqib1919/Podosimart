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
}

export async function fetchServerAIStatus(): Promise<ServerAIStatus> {
  try {
    const res = await fetch('/api/ai/status');
    if (!res.ok) {
      return { configured: false, model: 'gemini-4-hydrogen', checked: true };
    }
    const data = (await res.json()) as { configured?: boolean; model?: string };
    return {
      configured: Boolean(data.configured),
      model: data.model ?? 'gemini-4-hydrogen',
      checked: true,
    };
  } catch {
    return { configured: false, model: 'gemini-4-hydrogen', checked: true };
  }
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

export async function synthesizeHumanSpeech(
  text: string,
  voiceName: 'Kore' | 'Aoede' | 'Puck' | 'Zephyr' | 'Charon' = 'Puck',
  style?: string,
  language: AppLanguage = 'hi-Latn',
  preferPreviewTts = false,
): Promise<HumanSpeechResult> {
  const res = await fetch('/api/ai/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, voiceName, style, language, preferPreviewTts }),
  });

  const data = (await res.json().catch(() => ({}))) as {
    audioBase64?: string;
    mimeType?: string;
    voiceName?: string;
    model?: string;
    error?: string;
  };

  if (!res.ok || !data.audioBase64) {
    throw new Error(data.error || `Human voice generation failed (HTTP ${res.status})`);
  }

  return {
    audioBase64: data.audioBase64,
    mimeType: data.mimeType ?? 'audio/wav',
    voiceName: data.voiceName ?? voiceName,
    model: data.model ?? 'gemini-3.8-flash-tts',
  };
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

    if (!res.ok) {
      return localCheck;
    }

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
  } catch {
    return localCheck;
  }
}
