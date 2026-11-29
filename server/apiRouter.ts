import express from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

export const MODEL_NAME = 'gemini-4-hydrogen';
export const COMMERCE_MODEL = 'gemini-2.5-flash';
export const TRANSCRIBE_MODEL = 'gemini-3.5-transcribe';
export const LIVE_MODEL = 'gemini-3.8-live';
export const TTS_MODEL = 'gemini-3.8-flash-tts';
export const TTS_LITE_MODEL = 'gemini-3.8-flash-lite-tts';
export const TTS_PREVIEW_MODEL = 'gemini-2.5-flash-preview-tts';
export const VALID_VOICES = new Set(['Kore', 'Aoede', 'Puck', 'Zephyr', 'Charon', 'Fenrir']);

// Per-process model health memory so a 404 or 429 model on a key never slows down subsequent turns
const unavailableModels = new Set<string>();
const modelQuotaCooldownUntil = new Map<string, number>();
let lastWorkingTtsModel: string | null = null;
const TTS_QUOTA_COOLDOWN_MS = 60 * 1000;

// Lightweight in-memory LRU cache for repeated TTS utterances (greetings, previews, "Repeat Bill")
const ttsCache = new Map<
  string,
  { audioBuffer: Buffer; base64Audio: string; mimeType: string; modelId: string }
>();
const TTS_CACHE_MAX = 40;

function rememberTtsCache(
  key: string,
  value: { audioBuffer: Buffer; base64Audio: string; mimeType: string; modelId: string },
) {
  if (ttsCache.has(key)) {
    ttsCache.delete(key);
  } else if (ttsCache.size >= TTS_CACHE_MAX) {
    const oldestKey = ttsCache.keys().next().value;
    if (oldestKey) ttsCache.delete(oldestKey);
  }
  ttsCache.set(key, value);
}

function isModelNotFoundError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /\b404\b|not_found|is not found|not supported for generateContent/i.test(msg);
}

function isQuotaExceededError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /\b429\b|resource_exhausted|quota|rate[- ]?limit/i.test(msg);
}

/**
 * Resolves the server-side Gemini API key from environment variables.
 * Supports AI Studio / Cloud Run (`GEMINI_API_KEY`) and common Vercel secret names
 * (`GEMINI_API_KEY`, `GOOGLE_API_KEY`, `API_KEY`) strictly on the server.
 */
export function getGeminiClient(apiVersion?: 'v1' | 'v1beta'): GoogleGenAI | null {
  const apiKey =
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.VITE_GEMINI_API_KEY?.trim() ||
    process.env.GOOGLE_API_KEY?.trim() ||
    process.env.API_KEY?.trim() ||
    process.env.VITE_API_KEY?.trim() ||
    '';

  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }

  return new GoogleGenAI({
    apiKey,
    ...(apiVersion ? { apiVersion } : {}),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export interface CatalogSummaryItem {
  id: string;
  name: string;
  category?: string;
  price?: number;
  inStock?: boolean;
  aliases: string[];
}

export function getLanguageDirective(rawLang?: unknown): {
  code: string;
  label: string;
  instruction: string;
} {
  const code = typeof rawLang === 'string' ? rawLang.trim() : 'hi-Latn';
  switch (code) {
    case 'en-IN':
      return {
        code: 'en-IN',
        label: 'Indian English',
        instruction:
          'Respond strictly in natural, warm Indian English using Latin script. Do not use Devanagari or Bengali scripts.',
      };
    case 'hi-IN':
      return {
        code: 'hi-IN',
        label: 'Hindi (Devanagari)',
        instruction:
          'Respond strictly in warm, conversational Hindi written in native Devanagari script (हिन्दी देवनागरी). Avoid Romanized Hinglish.',
      };
    case 'bn-IN':
      return {
        code: 'bn-IN',
        label: 'Bengali (Native Script)',
        instruction:
          'Respond strictly in warm, natural Bengali written in native Bengali script (বাংলা লিপি). Do not switch to Hindi or English sentences.',
      };
    case 'mr-IN':
      return {
        code: 'mr-IN',
        label: 'Marathi (Devanagari)',
        instruction:
          'Respond strictly in warm, polite Marathi written in native Devanagari script (मराठी देवनागरी). Do not switch to Hindi.',
      };
    case 'hi-Latn':
    default:
      return {
        code: 'hi-Latn',
        label: 'Hinglish',
        instruction:
          'Respond strictly in friendly, everyday conversational Indian Hinglish (Hindi words written cleanly in English/Latin script, e.g., "Bilkul ji! 2 Amul doodh add kar diya hai.").',
      };
  }
}

function sanitizeTextForSpeech(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[\p{Extended_Pictographic}\p{Emoji_Presentation}\uFE0F\u200D]/gu, ' ')
    .replace(/[*#_`~>|]+/g, ' ')
    .replace(/^\s*[-•·]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function wrapPcm16AsWav(pcmBuffer: Buffer, sampleRate = 24000, numChannels = 1): Buffer {
  if (
    pcmBuffer.length >= 12 &&
    pcmBuffer[0] === 0x52 && // R
    pcmBuffer[1] === 0x49 && // I
    pcmBuffer[2] === 0x46 && // F
    pcmBuffer[3] === 0x46 // F
  ) {
    return pcmBuffer;
  }
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + pcmBuffer.length, 4);
  header.write('WAVE', 8, 'ascii');
  header.write('fmt ', 12, 'ascii');
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(pcmBuffer.length, 40);
  return Buffer.concat([header, pcmBuffer]);
}

async function generateCommerceJSON(
  ai: GoogleGenAI,
  params: Omit<Parameters<GoogleGenAI['models']['generateContent']>[0], 'model'>,
  options?: { zeroThinking?: boolean; timeoutMs?: number },
) {
  const now = Date.now();
  const allCandidates: Array<{
    client: GoogleGenAI;
    model: string;
    thinkingMode: 'zero' | 'minimal' | 'low' | 'default';
  }> = [
    {
      client: ai,
      model: COMMERCE_MODEL,
      thinkingMode: options?.zeroThinking ? 'zero' : 'default',
    },
    {
      client: ai,
      model: 'gemini-2.5-flash-lite',
      thinkingMode: options?.zeroThinking ? 'zero' : 'default',
    },
    {
      client: ai,
      model: 'gemini-3.1-flash-lite',
      thinkingMode: options?.zeroThinking ? 'minimal' : 'default',
    },
    { client: ai, model: MODEL_NAME, thinkingMode: 'low' },
  ];
  const candidates = allCandidates.filter(
    (c) => !unavailableModels.has(c.model) && (modelQuotaCooldownUntil.get(c.model) ?? 0) <= now,
  );

  const attempts =
    candidates.length > 0
      ? candidates
      : [{ client: ai, model: COMMERCE_MODEL, thinkingMode: 'zero' as const }];

  const timeoutMs = options?.timeoutMs ?? 4000;
  let lastErr: unknown = null;
  for (let i = 0; i < attempts.length; i += 1) {
    const { client, model, thinkingMode } = attempts[i];
    let timer: ReturnType<typeof setTimeout> | null = null;
    try {
      const baseConfig = params.config ?? {};
      const config =
        thinkingMode === 'zero'
          ? { ...baseConfig, thinkingConfig: { thinkingBudget: 0 } }
          : thinkingMode === 'minimal'
            ? { ...baseConfig, thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL } }
            : thinkingMode === 'low'
              ? { ...baseConfig, thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : baseConfig;

      const response = await Promise.race([
        client.models.generateContent({
          ...params,
          model,
          config,
        }),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => {
            reject(new Error(`Gemini ${model} timed out after ${timeoutMs}ms`));
          }, timeoutMs);
        }),
      ]);
      if (timer) clearTimeout(timer);

      const textVal = (response.text || '').trim();
      if (!textVal) {
        throw new Error(`Gemini ${model} returned empty response`);
      }
      return { response, modelUsed: model };
    } catch (err) {
      if (timer) clearTimeout(timer);
      lastErr = err;
      if (isModelNotFoundError(err)) {
        unavailableModels.add(model);
      } else if (isQuotaExceededError(err)) {
        modelQuotaCooldownUntil.set(model, Date.now() + TTS_QUOTA_COOLDOWN_MS);
      }
    }
  }
  throw lastErr ?? new Error('Gemini generation failed');
}

/**
 * Express Router exposing all server-side Gemini & Maps helper routes.
 * Mounted at `/api` by `server.ts` (AI Studio / Cloud Run) and by `/api/index.ts` (Vercel Serverless).
 */
export function createApiRouter(): express.Router {
  const router = express.Router();

  router.get('/ai/status', (_req, res) => {
    const configured = getGeminiClient() !== null;
    res.json({
      configured,
      model: COMMERCE_MODEL,
      transcribeModel: TRANSCRIBE_MODEL,
      liveModel: LIVE_MODEL,
      ttsModel: lastWorkingTtsModel ?? TTS_LITE_MODEL,
    });
  });

  router.get('/maps/key', (_req, res) => {
    const rawKey =
      process.env.VITE_GOOGLE_MAPS_API_KEY?.trim() ||
      process.env.GOOGLE_MAPS_API_KEY?.trim() ||
      '';
    const apiKey = rawKey && rawKey !== 'MY_GOOGLE_MAPS_API_KEY' ? rawKey : '';
    res.json({ apiKey });
  });

  // 1. AI Hinglish Voice-to-Cart Parser
  router.post('/ai/parse-cart', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server.',
        code: 'NO_API_KEY',
      });
      return;
    }

    const transcript =
      typeof req.body?.transcript === 'string' ? req.body.transcript.trim().slice(0, 1000) : '';
    const catalog = Array.isArray(req.body?.catalog)
      ? (req.body.catalog as CatalogSummaryItem[]).slice(0, 100)
      : [];
    const langInfo = getLanguageDirective(req.body?.language);

    if (!transcript || catalog.length === 0) {
      res.status(400).json({ error: 'Transcript and catalog are required.' });
      return;
    }

    try {
      const catalogText = catalog
        .map((item) => `- itemId: "${item.id}" | name: "${item.name}" | synonyms: ${item.aliases.join(', ')}`)
        .join('\n');

      const { response, modelUsed } = await generateCommerceJSON(ai, {
        contents: `Shopper request (${langInfo.label}): "${transcript}"\n\nAvailable neighborhood Kirana catalog:\n${catalogText}`,
        config: {
          systemInstruction: `You are PadosiMart AI, an expert multilingual Indian grocery parser supporting English, Hinglish, Hindi (Devanagari), Bengali (বাংলা), and Marathi (मराठी). Map the shopper request strictly to valid itemIds from the provided catalog with integer quantities (default 1 if unspecified; handle numbers in English, Hindi, Bengali, and Marathi). Resolve synonyms accurately across all 5 languages (e.g. doodh/दूध/দুধ -> amul-milk, aata/आटा/আটা/पीठ -> aashirvaad-atta, namak/नमक/লবণ/मीठ -> tata-salt, tel/तेल/তেল -> fortune-oil, anda/अंडा/ডিম/अंडी -> farm-eggs, chai/चाय/চা/चहा -> tata-tea, chawal/चावल/চাল/तांदूळ -> basmati-rice, bread/पाव/পাউরুটি -> harvest-bread). For summaryHinglish, write a warm, friendly 1-line confirmation. ${langInfo.instruction}`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    itemId: { type: Type.STRING },
                    quantity: { type: Type.INTEGER },
                  },
                  required: ['itemId', 'quantity'],
                },
              },
              summaryHinglish: { type: Type.STRING },
            },
            required: ['items', 'summaryHinglish'],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as {
        items?: Array<{ itemId?: string; productId?: string; quantity: number }>;
        summaryHinglish?: string;
      };

      const validIds = new Set(catalog.map((c) => c.id));
      const cleanItems = (parsed.items ?? [])
        .map((i) => ({
          productId: i.itemId ?? i.productId ?? '',
          quantity: Math.min(20, Math.max(1, Math.round(Number(i.quantity) || 1))),
        }))
        .filter((i) => validIds.has(i.productId));

      res.json({
        items: cleanItems,
        summaryHinglish: parsed.summaryHinglish?.trim() ?? '',
        engine: 'gemini',
        model: modelUsed,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gemini parsing failed';
      res.status(502).json({ error: message, code: 'GEMINI_ERROR' });
    }
  });

  // 2. AI Smart Split-Router & Substitute Advisor
  router.post('/ai/split-advisor', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server.',
        code: 'NO_API_KEY',
      });
      return;
    }

    const rerouted = Array.isArray(req.body?.rerouted)
      ? (req.body.rerouted as Array<{
          productName: string;
          primaryStore: string;
          assignedStore: string;
          distanceMeters: number;
        }>)
      : [];

    const unavailable = Array.isArray(req.body?.unavailable)
      ? (req.body.unavailable as Array<{ id: string; name: string; category: string }>)
      : [];

    const availableCatalog = Array.isArray(req.body?.availableCatalog)
      ? (req.body.availableCatalog as Array<{
          id: string;
          name: string;
          category: string;
          price: number;
          nearestStore: string;
        }>)
      : [];

    if (rerouted.length === 0 && unavailable.length === 0) {
      res.status(400).json({ error: 'Rerouted or unavailable items are required.' });
      return;
    }

    try {
      const prompt = [
        rerouted.length > 0
          ? `Split-routed items:\n${rerouted
              .map(
                (r) =>
                  `- ${r.productName}: out of stock at ${r.primaryStore}, auto-routed to ${r.assignedStore} (${r.distanceMeters}m away)`,
              )
              .join('\n')}`
          : 'Split-routed items: None',
        unavailable.length > 0
          ? `Unavailable everywhere (all 3 shops out of stock):\n${unavailable
              .map((u) => `- id: "${u.id}", name: "${u.name}", category: "${u.category}"`)
              .join('\n')}`
          : 'Unavailable everywhere: None',
        availableCatalog.length > 0
          ? `Currently IN-STOCK neighborhood items for substitution:\n${availableCatalog
              .map(
                (c) =>
                  `- id: "${c.id}" | name: "${c.name}" | category: "${c.category}" | ₹${c.price} | at ${c.nearestStore}`,
              )
              .join('\n')}`
          : 'Available catalog: None',
      ].join('\n\n');

      const { response, modelUsed } = await generateCommerceJSON(ai, {
        contents: prompt,
        config: {
          systemInstruction:
            'You are PadosiMart Smart Split-Router & Substitute Advisor for an Indian neighborhood quick-commerce app. Write a crisp, reassuring 1-sentence routing explanation explaining how the basket is fulfilled across nearby Kirana stores with ₹0 extra delivery fee. For each item in "Unavailable everywhere", pick exactly 1 smart, practical local substitute strictly from the provided "Currently IN-STOCK neighborhood items" list and explain why in under 12 words.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              routingExplanation: { type: Type.STRING },
              substitutes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    unavailableItemId: { type: Type.STRING },
                    suggestedItemId: { type: Type.STRING },
                    reason: { type: Type.STRING },
                  },
                  required: ['unavailableItemId', 'suggestedItemId', 'reason'],
                },
              },
            },
            required: ['routingExplanation', 'substitutes'],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as {
        routingExplanation?: string;
        substitutes?: Array<{
          unavailableItemId: string;
          suggestedItemId: string;
          reason: string;
        }>;
      };

      const validAvailIds = new Set(availableCatalog.map((c) => c.id));
      const validUnavailIds = new Set(unavailable.map((u) => u.id));
      const cleanSubs = (parsed.substitutes ?? []).filter(
        (s) => validUnavailIds.has(s.unavailableItemId) && validAvailIds.has(s.suggestedItemId),
      );

      res.json({
        routingExplanation: parsed.routingExplanation?.trim() ?? '',
        substitutes: cleanSubs,
        engine: 'gemini',
        model: modelUsed,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gemini split-router advisor failed';
      res.status(502).json({ error: message, code: 'GEMINI_ERROR' });
    }
  });

  // 3. Merchant AI Voice Stock Sync
  router.post('/ai/parse-stock', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server.',
        code: 'NO_API_KEY',
      });
      return;
    }

    const transcript =
      typeof req.body?.transcript === 'string' ? req.body.transcript.trim().slice(0, 1000) : '';
    const catalog = Array.isArray(req.body?.catalog)
      ? (req.body.catalog as CatalogSummaryItem[]).slice(0, 100)
      : [];
    const langInfo = getLanguageDirective(req.body?.language);

    if (!transcript || catalog.length === 0) {
      res.status(400).json({ error: 'Transcript and catalog are required.' });
      return;
    }

    try {
      const catalogText = catalog
        .map((item) => `- itemId: "${item.id}" | name: "${item.name}" | synonyms: ${item.aliases.join(', ')}`)
        .join('\n');

      const { response, modelUsed } = await generateCommerceJSON(ai, {
        contents: `Shopkeeper inventory command (${langInfo.label}): "${transcript}"\n\nCatalog:\n${catalogText}`,
        config: {
          systemInstruction: `You are PadosiMart Dukaandar Inventory AI. Parse the shopkeeper voice/text command in English, Hinglish, Hindi, Bengali, or Marathi to return strict itemId + inStock boolean updates. Treat out-of-stock words (khatam, nahi hai, out of stock, खत्म, संपले, শেষ, নেই) as inStock=false; treat restocked words (wapas aa gaya, available, restock, आ गया, आला, এসেছে) as inStock=true. Include a short confirmationText. ${langInfo.instruction}`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              updates: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    itemId: { type: Type.STRING },
                    inStock: { type: Type.BOOLEAN },
                  },
                  required: ['itemId', 'inStock'],
                },
              },
              confirmationText: { type: Type.STRING },
            },
            required: ['updates', 'confirmationText'],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as {
        updates?: Array<{ itemId?: string; productId?: string; inStock: boolean }>;
        confirmationText?: string;
      };

      const validIds = new Set(catalog.map((c) => c.id));
      const cleanUpdates = (parsed.updates ?? [])
        .map((u) => ({
          productId: u.itemId ?? u.productId ?? '',
          inStock: Boolean(u.inStock),
        }))
        .filter((u) => validIds.has(u.productId));

      res.json({
        updates: cleanUpdates,
        confirmationText: parsed.confirmationText?.trim() ?? '',
        engine: 'gemini',
        model: modelUsed,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gemini stock parsing failed';
      res.status(502).json({ error: message, code: 'GEMINI_ERROR' });
    }
  });

  // 4. AI Smart Khata WhatsApp Reminder Writer
  router.post('/ai/khata-reminder', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server.',
        code: 'NO_API_KEY',
      });
      return;
    }

    const customerName =
      typeof req.body?.customerName === 'string' ? req.body.customerName.trim().slice(0, 80) : '';
    const storeName =
      typeof req.body?.storeName === 'string'
        ? req.body.storeName.trim().slice(0, 80)
        : 'Sharma Kirana Store';
    const lastItems =
      typeof req.body?.lastItems === 'string' ? req.body.lastItems.trim().slice(0, 200) : '';
    const amount = Number(req.body?.amount ?? 0);
    const langInfo = getLanguageDirective(req.body?.language);

    if (!customerName || !Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Valid customerName and amount are required.' });
      return;
    }

    try {
      const itemContext = lastItems ? ` (recent items: ${lastItems})` : '';
      const { response, modelUsed } = await generateCommerceJSON(ai, {
        contents: `Write a short, warm, culturally polite WhatsApp Smart Khata payment reminder in ${langInfo.label} from ${storeName} to trusted verified neighbor ${customerName} for pending balance ₹${amount}${itemContext}. Keep it under 40 words, greet politely with 🙏, mention UPI or paying at the shop whenever convenient, and sign off with ${storeName} (via PadosiMart).`,
        config: {
          systemInstruction: `Output only the plain WhatsApp message text without markdown formatting, quotation marks, or extra notes. ${langInfo.instruction}`,
        },
      });

      const message = (response.text ?? '').trim();
      res.json({ message, engine: 'gemini', model: modelUsed });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gemini reminder generation failed';
      res.status(502).json({ error: message, code: 'GEMINI_ERROR' });
    }
  });

  // 5. Audio Transcription via gemini-3.5-transcribe (with gemini-2.5-flash multimodal fallback)
  router.post('/ai/transcribe', async (req, res) => {
    const ai = getGeminiClient('v1beta');
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Check Settings > Secrets.',
        code: 'NO_API_KEY',
      });
      return;
    }

    const audioBase64 =
      typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64.trim() : '';
    const rawMime =
      typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim() : 'audio/webm';
    const context = req.body?.context === 'merchant' ? 'merchant' : 'customer';
    const langInfo = getLanguageDirective(req.body?.language);

    if (!audioBase64) {
      res.status(400).json({ error: 'Recorded audio data is required for transcription.' });
      return;
    }

    const cleanMimeType = rawMime.split(';')[0].trim() || 'audio/webm';
    const promptHint =
      context === 'merchant'
        ? `Transcribe this Indian Kirana shopkeeper voice note in ${langInfo.label} into clean plain text. Output only the transcription text.`
        : `Transcribe this Indian grocery shopper voice request in ${langInfo.label} into clean plain text. Output only the transcription text.`;

    const modelOrder = [TRANSCRIBE_MODEL, COMMERCE_MODEL].filter((m) => !unavailableModels.has(m));
    let lastErr: unknown = null;

    for (const modelId of modelOrder.length > 0 ? modelOrder : [COMMERCE_MODEL]) {
      try {
        const response = await ai.models.generateContent({
          model: modelId,
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: cleanMimeType,
                  data: audioBase64,
                },
              },
              { text: promptHint },
            ],
          },
        });

        const transcript = (response.text ?? '').trim();
        res.json({
          transcript,
          model: modelId,
        });
        return;
      } catch (err) {
        lastErr = err;
        if (isModelNotFoundError(err)) {
          unavailableModels.add(modelId);
        }
      }
    }

    const message = lastErr instanceof Error ? lastErr.message : 'Audio transcription failed';
    res.status(502).json({ error: message, code: 'GEMINI_TRANSCRIBE_ERROR' });
  });

  // 6. Real-Human Speech Generation via Gemini Native Neural TTS (consistent human WAV across every turn)
  router.post('/ai/tts', async (req, res) => {
    const ai = getGeminiClient('v1beta');
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server.',
        code: 'NO_API_KEY',
      });
      return;
    }

    const rawText = typeof req.body?.text === 'string' ? req.body.text : '';
    const cleanPlainText = sanitizeTextForSpeech(rawText).slice(0, 1200);
    const requestedVoice =
      typeof req.body?.voiceName === 'string' && VALID_VOICES.has(req.body.voiceName)
        ? req.body.voiceName
        : 'Puck';
    const langInfo = getLanguageDirective(req.body?.language);
    const baseStyle =
      typeof req.body?.style === 'string' && req.body.style.trim().length > 0
        ? req.body.style.trim().slice(0, 280)
        : 'Warm, natural, real-human Indian speaker with gentle smile, soft natural pacing, and zero robotic tone.';
    const style = `${baseStyle} Speak clearly in natural ${langInfo.label}.`;

    if (!cleanPlainText) {
      res.status(400).json({ error: 'Text is required for speech generation.' });
      return;
    }

    const cacheKey = `${requestedVoice}|${langInfo.code}|${cleanPlainText}`;
    const cached = ttsCache.get(cacheKey);
    if (cached) {
      if (req.query?.format === 'wav') {
        res.setHeader('Content-Type', cached.mimeType);
        res.setHeader('Cache-Control', 'no-store');
        res.send(cached.audioBuffer);
        return;
      }
      res.json({
        audioBase64: cached.base64Audio,
        mimeType: cached.mimeType,
        voiceName: requestedVoice,
        model: cached.modelId,
      });
      return;
    }

    const trySynthesize = async (modelId: string) => {
      const isPreviewModel = modelId === TTS_PREVIEW_MODEL;
      const contents = isPreviewModel
        ? [
            {
              role: 'user' as const,
              parts: [
                {
                  text: `Read the following spoken line warmly and naturally like a real Indian human voice in ${langInfo.label}. Output audio only:\n${cleanPlainText}`,
                },
              ],
            },
          ]
        : [
            {
              role: 'user' as const,
              parts: [
                {
                  text: cleanPlainText,
                  speechMetadata: { style },
                },
              ],
            },
          ];

      const response = await ai.models.generateContent({
        model: modelId,
        contents,
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: requestedVoice },
            },
          },
        },
      });

      // Scan ALL candidate parts (not just parts[0]) so audio is never missed if a metadata part precedes it
      const inlineData = response.candidates
        ?.flatMap((c) => c.content?.parts ?? [])
        .find((p) => Boolean(p.inlineData?.data))?.inlineData;

      const base64Audio = inlineData?.data;
      if (!base64Audio) {
        throw new Error(`No audio returned from ${modelId}`);
      }

      const rawMime =
        inlineData?.mimeType || (isPreviewModel ? 'audio/L16;codec=pcm;rate=24000' : 'audio/wav');
      const rawBuffer: Buffer = Buffer.from(base64Audio, 'base64');
      const lowerMime = rawMime.toLowerCase();
      const isMp3OrOgg =
        lowerMime.includes('mpeg') || lowerMime.includes('mp3') || lowerMime.includes('ogg');

      let finalBuffer: Buffer = rawBuffer;
      let finalMime = rawMime;

      if (!isMp3OrOgg) {
        const rateMatch = rawMime.match(/rate=(\d+)/i);
        const sampleRate = rateMatch
          ? Math.max(8000, Math.min(48000, parseInt(rateMatch[1], 10)))
          : 24000;
        finalBuffer = wrapPcm16AsWav(rawBuffer, sampleRate, 1);
        finalMime = 'audio/wav';
      }

      return {
        audioBuffer: finalBuffer,
        base64Audio: finalBuffer.toString('base64'),
        mimeType: finalMime,
        modelId,
      };
    };

    try {
      const now = Date.now();
      // Build priority order: prefer gemini-2.5-flash-preview-tts (human neural voices Kore/Aoede/Puck/Charon/Fenrir)
      // with gemini-3.8-flash-lite-tts as instant secondary neural backup
      const defaultOrder =
        req.body?.preferPreviewTts === false
          ? [TTS_LITE_MODEL, TTS_PREVIEW_MODEL]
          : [TTS_PREVIEW_MODEL, TTS_LITE_MODEL];
      const orderedModels: string[] = [];
      const isModelReady = (m: string) =>
        !unavailableModels.has(m) && (modelQuotaCooldownUntil.get(m) ?? 0) <= now;

      if (lastWorkingTtsModel && isModelReady(lastWorkingTtsModel)) {
        orderedModels.push(lastWorkingTtsModel);
      }
      for (const m of defaultOrder) {
        if (!orderedModels.includes(m) && isModelReady(m)) {
          orderedModels.push(m);
        }
      }

      if (orderedModels.length === 0) {
        res.status(429).json({
          error: 'Gemini TTS quota temporarily exceeded; using instant device voice.',
          code: 'GEMINI_TTS_QUOTA_EXCEEDED',
          quotaExceeded: true,
        });
        return;
      }

      let result: {
        audioBuffer: Buffer;
        base64Audio: string;
        mimeType: string;
        modelId: string;
      } | null = null;
      let lastErr: unknown = null;
      let hitQuota = false;

      for (const modelId of orderedModels) {
        // Retry once ONLY on transient errors (never retry 404 or 429 quota exceeded)
        for (let attempt = 0; attempt < 2; attempt += 1) {
          try {
            result = await trySynthesize(modelId);
            lastWorkingTtsModel = modelId;
            break;
          } catch (err) {
            lastErr = err;
            if (isModelNotFoundError(err)) {
              unavailableModels.add(modelId);
              break;
            }
            if (isQuotaExceededError(err)) {
              hitQuota = true;
              modelQuotaCooldownUntil.set(modelId, Date.now() + TTS_QUOTA_COOLDOWN_MS);
              break;
            }
            if (attempt === 0) {
              await new Promise((r) => setTimeout(r, 220));
            }
          }
        }
        if (result) break;
      }

      if (!result) {
        if (hitQuota) {
          res.status(429).json({
            error:
              lastErr instanceof Error
                ? lastErr.message
                : 'Gemini TTS daily free-tier quota exceeded.',
            code: 'GEMINI_TTS_QUOTA_EXCEEDED',
            quotaExceeded: true,
          });
          return;
        }
        throw lastErr ?? new Error('Human speech synthesis failed');
      }

      rememberTtsCache(cacheKey, result);

      if (req.query?.format === 'wav') {
        res.setHeader('Content-Type', result.mimeType);
        res.setHeader('Cache-Control', 'no-store');
        res.send(result.audioBuffer);
        return;
      }

      res.json({
        audioBase64: result.base64Audio,
        mimeType: result.mimeType,
        voiceName: requestedVoice,
        model: result.modelId,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Human speech synthesis failed';
      const status = isQuotaExceededError(err) ? 429 : 502;
      res.status(status).json({
        error: message,
        code: status === 429 ? 'GEMINI_TTS_QUOTA_EXCEEDED' : 'GEMINI_TTS_ERROR',
        quotaExceeded: status === 429,
      });
    }
  });

  // 7. AI "Parchi" Scanner (Photo-to-Cart multimodal extraction)
  router.post('/ai/scan-parchi', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server.',
        code: 'NO_API_KEY',
      });
      return;
    }

    const imageBase64 =
      typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64.trim() : '';
    const rawMime =
      typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim() : 'image/jpeg';
    const catalog = Array.isArray(req.body?.catalog)
      ? (req.body.catalog as CatalogSummaryItem[]).slice(0, 100)
      : [];
    const langInfo = getLanguageDirective(req.body?.language);

    if (!imageBase64 || catalog.length === 0) {
      res.status(400).json({ error: 'Image data and catalog are required.' });
      return;
    }

    try {
      const cleanMime = rawMime.split(';')[0].trim() || 'image/jpeg';
      const catalogText = catalog
        .map((item) => {
          const synonyms = Array.isArray(item.aliases) ? item.aliases.join(', ') : '';
          return `- itemId: "${item.id}" | name: "${item.name}"${synonyms ? ` | synonyms: ${synonyms}` : ''}`;
        })
        .join('\n');

      const { response, modelUsed } = await generateCommerceJSON(ai, {
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: cleanMime,
                data: imageBase64,
              },
            },
            {
              text: `Read this handwritten or printed Indian grocery list ("parchi") carefully and extract every grocery item + integer quantity mapped strictly to the provided Kirana catalog itemIds.\n\nCatalog:\n${catalogText}`,
            },
          ],
        },
        config: {
          systemInstruction: `You are PadosiMart AI Parchi Scanner. Read Hindi, Hinglish, English, Bengali, or Marathi handwritten grocery slips accurately. Resolve synonyms accurately across all 5 languages. Default quantity to 1 when unspecified. Include a warm 1-line detectedNote. ${langInfo.instruction}`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    itemId: { type: Type.STRING },
                    quantity: { type: Type.INTEGER },
                    rawLine: { type: Type.STRING },
                  },
                  required: ['itemId', 'quantity'],
                },
              },
              detectedNote: { type: Type.STRING },
            },
            required: ['items', 'detectedNote'],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as {
        items?: Array<{ itemId?: string; quantity: number; rawLine?: string }>;
        detectedNote?: string;
      };

      const validIds = new Set(catalog.map((c) => c.id));
      const cleanItems = (parsed.items ?? [])
        .map((i) => ({
          productId: i.itemId ?? '',
          quantity: Math.min(20, Math.max(1, Math.round(Number(i.quantity) || 1))),
          rawLine: i.rawLine?.trim(),
        }))
        .filter((i) => validIds.has(i.productId));

      res.json({
        items: cleanItems,
        detectedNote: parsed.detectedNote?.trim() ?? '',
        engine: 'gemini',
        model: modelUsed,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Parchi scan failed';
      res.status(502).json({ error: message, code: 'GEMINI_PARCHI_ERROR' });
    }
  });

  // 8. AI "Aaj Kya Banaye?" Budget Bundle Maker
  router.post('/ai/budget-bundle', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server.',
        code: 'NO_API_KEY',
      });
      return;
    }

    const prompt =
      typeof req.body?.prompt === 'string' ? req.body.prompt.trim().slice(0, 600) : '';
    const budget = Number(req.body?.budget ?? 300);
    const langInfo = getLanguageDirective(req.body?.language);
    const availableCatalog = Array.isArray(req.body?.availableCatalog)
      ? (req.body.availableCatalog as Array<{
          id: string;
          name: string;
          packSize: string;
          price: number;
          category: string;
          nearestStore: string;
        }>).slice(0, 100)
      : [];

    if (!prompt || availableCatalog.length === 0) {
      res.status(400).json({ error: 'Prompt and in-stock neighborhood catalog are required.' });
      return;
    }

    const safeBudget = Number.isFinite(budget) && budget >= 50 ? Math.min(5000, budget) : 300;
    const catalogLines = availableCatalog
      .map(
        (c) =>
          `- itemId: "${c.id}" | ${c.name} (${c.packSize}) | ₹${c.price} | ${c.category} | ${c.nearestStore}`,
      )
      .join('\n');

    try {
      const { response, modelUsed } = await generateCommerceJSON(ai, {
        contents: `Shopper request: "${prompt}"\nStrict maximum budget: ₹${safeBudget}\n\nCurrently IN-STOCK items across 3 nearby Kirana stores:\n${catalogLines}`,
        config: {
          systemInstruction: `You are PadosiMart AI "Aaj Kya Banaye?" Budget Combo Maker for Indian households. Select a thoughtful, practical combo STRICTLY from the provided IN-STOCK itemIds so that the sum of (price * quantity) is LESS THAN OR EQUAL TO the strict maximum budget. Never invent items. Give a catchy bundleTitle and a warm 1-line hinglishPitch explaining what can be made with these items. ${langInfo.instruction}`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              bundleTitle: { type: Type.STRING },
              hinglishPitch: { type: Type.STRING },
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    itemId: { type: Type.STRING },
                    quantity: { type: Type.INTEGER },
                    reason: { type: Type.STRING },
                  },
                  required: ['itemId', 'quantity', 'reason'],
                },
              },
            },
            required: ['bundleTitle', 'hinglishPitch', 'items'],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as {
        bundleTitle?: string;
        hinglishPitch?: string;
        items?: Array<{ itemId?: string; quantity: number; reason?: string }>;
      };

      const priceMap = new Map(availableCatalog.map((c) => [c.id, c.price]));
      let runningTotal = 0;
      const cleanItems: Array<{ productId: string; quantity: number; reason: string }> = [];

      for (const raw of parsed.items ?? []) {
        const id = raw.itemId ?? '';
        const unitPrice = priceMap.get(id);
        if (!unitPrice) continue;
        let qty = Math.min(5, Math.max(1, Math.round(Number(raw.quantity) || 1)));
        while (qty > 0 && runningTotal + unitPrice * qty > safeBudget) {
          qty -= 1;
        }
        if (qty > 0) {
          runningTotal += unitPrice * qty;
          cleanItems.push({
            productId: id,
            quantity: qty,
            reason: raw.reason?.trim() || 'In-stock neighborhood pick',
          });
        }
      }

      res.json({
        bundleTitle: parsed.bundleTitle?.trim() || 'Smart Kirana Budget Combo',
        hinglishPitch: parsed.hinglishPitch?.trim() || '',
        items: cleanItems,
        totalPrice: runningTotal,
        budget: safeBudget,
        engine: 'gemini',
        model: modelUsed,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Budget bundle generation failed';
      res.status(502).json({ error: message, code: 'GEMINI_BUNDLE_ERROR' });
    }
  });

  // 9. AI Local WhatsApp Promo Generator (Merchant Growth Toolkit)
  router.post('/ai/merchant-promo', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server.',
        code: 'NO_API_KEY',
      });
      return;
    }

    const storeName =
      typeof req.body?.storeName === 'string'
        ? req.body.storeName.trim().slice(0, 80)
        : 'Sharma Kirana Store';
    const ownerName =
      typeof req.body?.ownerName === 'string'
        ? req.body.ownerName.trim().slice(0, 80)
        : 'Sharma ji';
    const trigger =
      typeof req.body?.trigger === 'string' ? req.body.trigger.trim().slice(0, 300) : '';
    const langInfo = getLanguageDirective(req.body?.language);
    const inStockHighlights = Array.isArray(req.body?.inStockHighlights)
      ? (req.body.inStockHighlights as string[]).slice(0, 8)
      : [];

    if (!trigger) {
      res.status(400).json({ error: 'Offer theme or deal prompt is required.' });
      return;
    }

    try {
      const { response, modelUsed } = await generateCommerceJSON(ai, {
        contents: `Store: ${storeName} (Owner: ${ownerName})\nOffer trigger/idea: "${trigger}"\nCurrently in-stock highlights: ${inStockHighlights.join(', ') || 'Daily Indian Kirana essentials'}`,
        config: {
          systemInstruction: `You are PadosiMart Dukaandar Marketing AI. Write a catchy, warm, culturally polite WhatsApp neighborhood broadcast offer (40–65 words) from the local Kirana shop to nearby verified neighbors within 500m. Highlight brand-funded/local savings, ₹0 delivery fee, 500m free walk delivery, and end with a friendly call-to-action to order on PadosiMart. Output valid JSON with headline and message (plain text with tasteful emojis, no markdown asterisks). ${langInfo.instruction}`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              headline: { type: Type.STRING },
              message: { type: Type.STRING },
            },
            required: ['headline', 'message'],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as { headline?: string; message?: string };

      res.json({
        headline: parsed.headline?.trim() || trigger,
        message: parsed.message?.trim() ?? '',
        engine: 'gemini',
        model: modelUsed,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Promo generation failed';
      res.status(502).json({ error: message, code: 'GEMINI_PROMO_ERROR' });
    }
  });

  // 10. AI Smart Restock Alert Insight (Merchant Growth Toolkit)
  router.post('/ai/restock-insight', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server.',
        code: 'NO_API_KEY',
      });
      return;
    }

    const storeName =
      typeof req.body?.storeName === 'string'
        ? req.body.storeName.trim().slice(0, 80)
        : 'Sharma Kirana Store';
    const langInfo = getLanguageDirective(req.body?.language);
    const outOfStockItems = Array.isArray(req.body?.outOfStockItems)
      ? (req.body.outOfStockItems as Array<{ name: string; price: number }>).slice(0, 40)
      : [];

    if (outOfStockItems.length === 0) {
      res.json({
        recommendation: `All 14 neighborhood essentials are stocked at ${storeName}. Keep morning milk & bread buffer ready before 7:30 AM.`,
        urgency: 'healthy',
        engine: 'gemini',
        model: COMMERCE_MODEL,
      });
      return;
    }

    try {
      const { response, modelUsed } = await generateCommerceJSON(ai, {
        contents: `Kirana Store: ${storeName}\nCurrently OUT-OF-STOCK items: ${outOfStockItems
          .map((i) => `${i.name} (₹${i.price})`)
          .join(', ')}`,
        config: {
          systemInstruction: `You are PadosiMart Kirana Demand Advisor. Write 1 crisp, practical, high-impact restock alert sentence (under 28 words) naming the out-of-stock items and advising the shopkeeper to restock 20% extra from the morning distributor beat so nearby orders are not split-routed away. ${langInfo.instruction}`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              recommendation: { type: Type.STRING },
              urgency: { type: Type.STRING },
            },
            required: ['recommendation', 'urgency'],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as { recommendation?: string; urgency?: string };

      res.json({
        recommendation: parsed.recommendation?.trim() ?? '',
        urgency: parsed.urgency?.trim() || 'high',
        engine: 'gemini',
        model: modelUsed,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Restock insight failed';
      res.status(502).json({ error: message, code: 'GEMINI_RESTOCK_ERROR' });
    }
  });

  // 11. Multilingual AI Voice Assistant Conversational Turn (Nayan, Meera, Vikram)
  router.post('/ai/assistant-turn', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server.',
        code: 'NO_API_KEY',
      });
      return;
    }

    const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 1200) : '';
    const role = req.body?.role === 'merchant' ? 'merchant' : 'customer';
    const personaName =
      typeof req.body?.personaName === 'string' && req.body.personaName.trim()
        ? req.body.personaName.trim().slice(0, 40)
        : 'Nayan';
    const cartSummary =
      typeof req.body?.cartSummary === 'string'
        ? req.body.cartSummary.trim().slice(0, 1200)
        : 'Cart is currently empty';
    const cartCount = Number.isFinite(Number(req.body?.cartCount))
      ? Math.max(0, Math.min(200, Math.round(Number(req.body.cartCount))))
      : 0;
    const catalog = Array.isArray(req.body?.catalog)
      ? (req.body.catalog as CatalogSummaryItem[]).slice(0, 100)
      : [];
    const rawHistory = Array.isArray(req.body?.history)
      ? (req.body.history as Array<{ speaker?: unknown; text?: unknown }>).slice(-6)
      : [];
    const langInfo = getLanguageDirective(req.body?.language);

    if (!text) {
      res.status(400).json({ error: 'User message text is required.' });
      return;
    }

    try {
      const inStockCatalog = catalog.filter((item) => item.inStock !== false);
      const outOfStockCatalog = catalog.filter((item) => item.inStock === false);

      const catalogText = inStockCatalog
        .map((item) => {
          const synonyms = Array.isArray(item.aliases) ? item.aliases.slice(0, 4).join(',') : '';
          const cat = item.category ? `|${item.category}` : '';
          return `${item.id}|${item.name}|Rs${item.price ?? 0}${cat}${synonyms ? `|${synonyms}` : ''}`;
        })
        .join('\n');

      const outOfStockText =
        outOfStockCatalog.length > 0
          ? outOfStockCatalog.map((item) => `${item.name} (${item.id})`).join(', ')
          : 'None';

      const personaToneHint =
        personaName === 'Meera'
          ? 'Warm, smooth, caring, helpful tone.'
          : personaName === 'Vikram'
            ? 'Deep, calm, confident, trustworthy anchor-style tone.'
            : 'Energetic, friendly, upbeat, youthful tone.';

      const systemInstruction = [
        `You are ${personaName}, an ultra-fast PadosiMart Kirana voice helper (${role} mode, 10-min free 500m delivery). Vibe: ${personaToneHint}`,
        `LANGUAGE: Auto-detect the user's spoken language (Hinglish, Hindi, Bengali, English, Marathi, Tamil) and reply in THAT SAME native language (default ${langInfo.label}).`,
        `Cart (${cartCount} items): ${cartSummary}`,
        `IN-STOCK Catalog (itemId|name|price|category|aliases):\n${catalogText}`,
        `CURRENTLY OUT OF STOCK (DO NOT ADD): ${outOfStockText}`,
        `RULES:`,
        `1. Reply in 1–2 short, natural, warm spoken sentences. Plain text only, zero markdown/emojis.`,
        `2. NEVER repeat welcome greetings or re-introduce yourself when history has messages.`,
        `3. Match ONLY IN-STOCK groceries into "items" (exact itemId + integer quantity), removed groceries into "removeItems", state updated cart total price, and ask to confirm.`,
        `4. UNAVAILABLE / OUT-OF-STOCK ITEMS (STRICT): If the shopper asks for ANY item that is in CURRENTLY OUT OF STOCK or NOT in the IN-STOCK Catalog (like paneer, dahi/curd, sugar/chini, coffee, ghee, cold drink, vegetables, chips brands, etc.), NEVER add it to "items" and NEVER pretend you added it. Politely tell them in their language that this item is not available right now (e.g. "Sorry ji, Paneer abhi available nahi hai") AND immediately suggest 1–2 closest real IN-STOCK alternatives from the IN-STOCK Catalog with their ₹ price (e.g. "iske badle Amul Butter ₹58 ya Amul Taaza Milk ₹28 available hai, kya woh add kar doon?"). If the user says yes/haan to your suggested alternative in the next turn, add that suggested IN-STOCK item to "items" instead of confirming checkout.`,
        `5. If user confirms/places order ("haan place karo", "yes confirm", "order kar do", OR "haan"/"yes" right after you asked to confirm the cart — NOT after suggesting an alternative) and cartCount > 0, set isOrderConfirmation=true and say you're moving to the 4-digit Voice PIN — NEVER claim order is already placed.`,
      ].join('\n');

      const contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
      for (const entry of rawHistory) {
        const cleanEntry = typeof entry?.text === 'string' ? entry.text.trim().slice(0, 300) : '';
        if (!cleanEntry) continue;
        contents.push({
          role: entry.speaker === 'user' ? 'user' : 'model',
          parts: [{ text: cleanEntry }],
        });
      }
      contents.push({
        role: 'user',
        parts: [{ text }],
      });

      const { response, modelUsed } = await generateCommerceJSON(
        ai,
        {
          contents,
          config: {
            systemInstruction,
            maxOutputTokens: 200,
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
                      itemId: { type: Type.STRING },
                      quantity: { type: Type.INTEGER },
                    },
                    required: ['itemId', 'quantity'],
                  },
                },
                removeItems: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      itemId: { type: Type.STRING },
                      quantity: { type: Type.INTEGER },
                    },
                    required: ['itemId', 'quantity'],
                  },
                },
                isOrderConfirmation: { type: Type.BOOLEAN },
              },
              required: ['reply', 'items', 'removeItems', 'isOrderConfirmation'],
            },
          },
        },
        { zeroThinking: true, timeoutMs: 4000 },
      );

      const rawText = (response.text || '{}').trim() || '{}';
      const parsed = JSON.parse(rawText) as {
        reply?: string;
        items?: Array<{ itemId?: string; quantity: number }>;
        removeItems?: Array<{ itemId?: string; quantity: number }>;
        isOrderConfirmation?: boolean;
      };

      const validInStockIds = new Set(inStockCatalog.map((c) => c.id));
      const allValidIds = new Set(catalog.map((c) => c.id));
      const cleanItems = (parsed.items ?? [])
        .map((i) => ({
          productId: i.itemId ?? '',
          quantity: Math.min(20, Math.max(1, Math.round(Number(i.quantity) || 1))),
        }))
        .filter((i) => validInStockIds.has(i.productId));

      const cleanRemoveItems = (parsed.removeItems ?? [])
        .map((i) => ({
          productId: i.itemId ?? '',
          quantity: Math.min(20, Math.max(1, Math.round(Number(i.quantity) || 1))),
        }))
        .filter((i) => allValidIds.has(i.productId));

      res.json({
        reply: parsed.reply?.trim() ?? '',
        items: cleanItems,
        removeItems: cleanRemoveItems,
        isOrderConfirmation: Boolean(parsed.isOrderConfirmation),
        engine: 'gemini',
        model: modelUsed,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Assistant turn failed';
      res.status(502).json({ error: message, code: 'GEMINI_ASSISTANT_ERROR' });
    }
  });

  // 12. Live Delivery Partner Chat (Gemini-powered friendly local Kirana rider)
  router.post('/ai/delivery-chat', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server.',
        code: 'NO_API_KEY',
      });
      return;
    }

    const message =
      typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 600) : '';
    const partnerName =
      typeof req.body?.partnerName === 'string' && req.body.partnerName.trim()
        ? req.body.partnerName.trim().slice(0, 40)
        : 'Raju';
    const storeName =
      typeof req.body?.storeName === 'string' && req.body.storeName.trim()
        ? req.body.storeName.trim().slice(0, 80)
        : 'Sharma Kirana Store';
    const itemsSummary =
      typeof req.body?.itemsSummary === 'string'
        ? req.body.itemsSummary.trim().slice(0, 300)
        : 'your grocery items';
    const stageLabel =
      typeof req.body?.stageLabel === 'string'
        ? req.body.stageLabel.trim().slice(0, 60)
        : 'Out for Delivery';
    const etaMinutes = Number.isFinite(Number(req.body?.etaMinutes))
      ? Math.max(0, Math.round(Number(req.body.etaMinutes)))
      : 4;
    const remainingMeters = Number.isFinite(Number(req.body?.remainingMeters))
      ? Math.max(0, Math.round(Number(req.body.remainingMeters)))
      : 220;
    const customerAddress =
      typeof req.body?.customerAddress === 'string'
        ? req.body.customerAddress.trim().slice(0, 200)
        : 'your doorstep';
    const paymentMethod =
      req.body?.paymentMethod === 'KHATA' ? 'Smart Khata' : 'Cash on Delivery';
    const langInfo = getLanguageDirective(req.body?.language);
    const history = Array.isArray(req.body?.history)
      ? (req.body.history as Array<{ sender?: string; text?: string }>).slice(-6)
      : [];

    if (!message) {
      res.status(400).json({ error: 'Chat message is required.' });
      return;
    }

    const historyText =
      history.length > 0
        ? history
            .map((h) => `${h.sender === 'customer' ? 'Customer' : partnerName}: ${h.text ?? ''}`)
            .join('\n')
        : 'No previous messages.';

    try {
      const { response, modelUsed } = await generateCommerceJSON(
        ai,
        {
          contents: `Delivery context:
- Delivery Partner: ${partnerName} from ${storeName}
- Ordered Items: ${itemsSummary}
- Current Stage: ${stageLabel}
- Live ETA: ${etaMinutes <= 0 ? 'Arriving right now' : `${etaMinutes} min(s)`}
- Remaining Distance: ${remainingMeters} meters
- Delivery Address: ${customerAddress}
- Payment Mode: ${paymentMethod}

Recent chat:
${historyText}

Customer just sent: "${message}"`,
          config: {
            maxOutputTokens: 140,
            systemInstruction: `You are ${partnerName}, a warm, polite, trustworthy local neighborhood delivery helper from ${storeName} delivering a PadosiMart order on foot/scooter within 500m.
${langInfo.instruction}
Rules:
1. Reply in 1 short, natural, friendly sentence (under 24 words) like a real Indian Kirana delivery partner ("Ji bilkul", "Sure ji", etc. matching the active language).
2. Accurately reference the customer's exact ordered items, current stage (${stageLabel}), live ETA (${etaMinutes <= 0 ? 'arriving right now' : `${etaMinutes} min`}), and remaining distance (${remainingMeters}m) when helpful.
3. If the customer says "Leave at gate" or "Don't ring bell", reassure them politely that you will follow their exact instruction and drop their items safely.
4. Plain text only — NO markdown asterisks, bullet lists, or robotic phrasing.`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                reply: { type: Type.STRING },
              },
              required: ['reply'],
            },
          },
        },
        { zeroThinking: true, timeoutMs: 4000 },
      );

      const rawText = (response.text || '{}').trim() || '{}';
      const parsed = JSON.parse(rawText) as { reply?: string };
      res.json({
        reply: parsed.reply?.trim() ?? '',
        engine: 'gemini',
        model: modelUsed,
      });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Delivery chat failed';
      res.status(502).json({ error: errMsg, code: 'GEMINI_DELIVERY_CHAT_ERROR' });
    }
  });

  return router;
}
