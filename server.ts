import 'dotenv/config';
import http from 'http';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import {
  GoogleGenAI,
  Modality,
  ThinkingLevel,
  Type,
  type LiveServerMessage,
} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';
const COMMERCE_MODEL = 'gemini-2.5-flash';
const TRANSCRIBE_MODEL = 'gemini-3.5-transcribe';
const LIVE_MODEL = 'gemini-3.8-live';
const TTS_MODEL = 'gemini-3.8-flash-tts';
const TTS_LITE_MODEL = 'gemini-3.8-flash-lite-tts';
const TTS_PREVIEW_MODEL = 'gemini-2.5-flash-preview-tts';
const VALID_VOICES = new Set(['Kore', 'Aoede', 'Puck', 'Zephyr', 'Charon', 'Fenrir']);

function getGeminiClient(apiVersion?: 'v1' | 'v1beta'): GoogleGenAI | null {
  const apiKey =
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.VITE_GEMINI_API_KEY?.trim() ||
    process.env.API_KEY?.trim();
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

interface CatalogSummaryItem {
  id: string;
  name: string;
  category?: string;
  price?: number;
  aliases: string[];
}

function getLanguageDirective(rawLang?: unknown): {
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/ai/status', (_req, res) => {
    const configured = getGeminiClient() !== null;
    res.json({
      configured,
      model: COMMERCE_MODEL,
      transcribeModel: TRANSCRIBE_MODEL,
      liveModel: LIVE_MODEL,
      ttsModel: TTS_MODEL,
    });
  });

  app.get('/api/maps/key', (_req, res) => {
    const rawKey =
      process.env.VITE_GOOGLE_MAPS_API_KEY?.trim() ||
      process.env.GOOGLE_MAPS_API_KEY?.trim() ||
      '';
    const apiKey = rawKey && rawKey !== 'MY_GOOGLE_MAPS_API_KEY' ? rawKey : '';
    res.json({ apiKey });
  });

  // 1. AI Hinglish Voice-to-Cart Parser
  app.post('/api/ai/parse-cart', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server.',
        code: 'NO_API_KEY',
      });
      return;
    }

    const transcript = typeof req.body?.transcript === 'string' ? req.body.transcript.trim() : '';
    const catalog = Array.isArray(req.body?.catalog) ? (req.body.catalog as CatalogSummaryItem[]) : [];
    const langInfo = getLanguageDirective(req.body?.language);

    if (!transcript || catalog.length === 0) {
      res.status(400).json({ error: 'Transcript and catalog are required.' });
      return;
    }

    try {
      const catalogText = catalog
        .map((item) => `- itemId: "${item.id}" | name: "${item.name}" | synonyms: ${item.aliases.join(', ')}`)
        .join('\n');

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Shopper request (${langInfo.label}): "${transcript}"\n\nAvailable neighborhood Kirana catalog:\n${catalogText}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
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
        model: MODEL_NAME,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gemini parsing failed';
      res.status(502).json({ error: message, code: 'GEMINI_ERROR' });
    }
  });

  // 2. AI Smart Split-Router & Substitute Advisor
  app.post('/api/ai/split-advisor', async (req, res) => {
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

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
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
        model: MODEL_NAME,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gemini split-router advisor failed';
      res.status(502).json({ error: message, code: 'GEMINI_ERROR' });
    }
  });

  // 3. Merchant AI Voice Stock Sync
  app.post('/api/ai/parse-stock', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server.',
        code: 'NO_API_KEY',
      });
      return;
    }

    const transcript = typeof req.body?.transcript === 'string' ? req.body.transcript.trim() : '';
    const catalog = Array.isArray(req.body?.catalog) ? (req.body.catalog as CatalogSummaryItem[]) : [];
    const langInfo = getLanguageDirective(req.body?.language);

    if (!transcript || catalog.length === 0) {
      res.status(400).json({ error: 'Transcript and catalog are required.' });
      return;
    }

    try {
      const catalogText = catalog
        .map((item) => `- itemId: "${item.id}" | name: "${item.name}" | synonyms: ${item.aliases.join(', ')}`)
        .join('\n');

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Shopkeeper inventory command (${langInfo.label}): "${transcript}"\n\nCatalog:\n${catalogText}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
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
        model: MODEL_NAME,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gemini stock parsing failed';
      res.status(502).json({ error: message, code: 'GEMINI_ERROR' });
    }
  });

  // 4. AI Smart Khata WhatsApp Reminder Writer
  app.post('/api/ai/khata-reminder', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server.',
        code: 'NO_API_KEY',
      });
      return;
    }

    const customerName = typeof req.body?.customerName === 'string' ? req.body.customerName.trim() : '';
    const storeName = typeof req.body?.storeName === 'string' ? req.body.storeName.trim() : 'Sharma Kirana Store';
    const lastItems = typeof req.body?.lastItems === 'string' ? req.body.lastItems.trim() : '';
    const amount = Number(req.body?.amount ?? 0);
    const langInfo = getLanguageDirective(req.body?.language);

    if (!customerName || !Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Valid customerName and amount are required.' });
      return;
    }

    try {
      const itemContext = lastItems ? ` (recent items: ${lastItems})` : '';
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Write a short, warm, culturally polite WhatsApp Smart Khata payment reminder in ${langInfo.label} from ${storeName} to trusted verified neighbor ${customerName} for pending balance ₹${amount}${itemContext}. Keep it under 40 words, greet politely with 🙏, mention UPI or paying at the shop whenever convenient, and sign off with ${storeName} (via PadosiMart).`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction: `Output only the plain WhatsApp message text without markdown formatting, quotation marks, or extra notes. ${langInfo.instruction}`,
        },
      });

      const message = (response.text ?? '').trim();
      res.json({ message, engine: 'gemini', model: MODEL_NAME });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gemini reminder generation failed';
      res.status(502).json({ error: message, code: 'GEMINI_ERROR' });
    }
  });

  // 5. Audio Transcription via gemini-3.5-transcribe
  app.post('/api/ai/transcribe', async (req, res) => {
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

    // Normalize codec suffixes (e.g., "audio/webm;codecs=opus" -> "audio/webm")
    const cleanMimeType = rawMime.split(';')[0].trim() || 'audio/webm';

    try {
      const promptHint =
        context === 'merchant'
          ? `Transcribe this Indian Kirana shopkeeper voice note in ${langInfo.label} into clean plain text. Output only the transcription text.`
          : `Transcribe this Indian grocery shopper voice request in ${langInfo.label} into clean plain text. Output only the transcription text.`;

      const response = await ai.models.generateContent({
        model: TRANSCRIBE_MODEL,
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
        model: TRANSCRIBE_MODEL,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Audio transcription failed';
      res.status(502).json({ error: message, code: 'GEMINI_TRANSCRIBE_ERROR' });
    }
  });

  // Helper: Strip markdown symbols (*, #, _, `, ~, >), HTML/SSML tags, and emojis before TTS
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

  // Helper: Wrap raw 16-bit LE PCM from Gemini TTS in a 44-byte RIFF/WAVE header so it plays cleanly everywhere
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
    header.writeUInt32LE(16, 16); // Subchunk1Size for PCM
    header.writeUInt16LE(1, 20); // AudioFormat = 1 (PCM)
    header.writeUInt16LE(numChannels, 22);
    header.writeUInt32LE(sampleRate, 24);
    header.writeUInt32LE(byteRate, 28);
    header.writeUInt16LE(blockAlign, 32);
    header.writeUInt16LE(bitsPerSample, 34);
    header.write('data', 36, 'ascii');
    header.writeUInt32LE(pcmBuffer.length, 40);
    return Buffer.concat([header, pcmBuffer]);
  }

  // 6. Real-Human Speech Generation via Gemini Native TTS (gemini-2.5-flash-preview-tts primary, WAV output)
  app.post('/api/ai/tts', async (req, res) => {
    const ai = getGeminiClient('v1beta');
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server.',
        code: 'NO_API_KEY',
      });
      return;
    }

    const rawText = typeof req.body?.text === 'string' ? req.body.text : '';
    const cleanPlainText = sanitizeTextForSpeech(rawText);
    const requestedVoice =
      typeof req.body?.voiceName === 'string' && VALID_VOICES.has(req.body.voiceName)
        ? req.body.voiceName
        : 'Puck';
    const langInfo = getLanguageDirective(req.body?.language);
    const baseStyle =
      typeof req.body?.style === 'string' && req.body.style.trim().length > 0
        ? req.body.style.trim()
        : 'Warm, natural, real-human Indian speaker with gentle smile, soft natural pacing, and zero robotic tone.';
    const style = `${baseStyle} Speak clearly in natural ${langInfo.label}.`;

    if (!cleanPlainText) {
      res.status(400).json({ error: 'Text is required for speech generation.' });
      return;
    }

    const trySynthesize = async (modelId: string) => {
      const isPreviewModel = modelId === TTS_PREVIEW_MODEL;
      const contents = isPreviewModel
        ? `Say warmly and naturally in ${langInfo.label} with a friendly, clear human Indian voice (read only the spoken message, no stage directions): ${cleanPlainText}`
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
      const inlineData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      const base64Audio = inlineData?.data;
      if (!base64Audio) {
        throw new Error(`No audio returned from ${modelId}`);
      }

      const rawMime =
        inlineData?.mimeType || (isPreviewModel ? 'audio/L16;codec=pcm;rate=24000' : 'audio/wav');
      const rawBuffer: Buffer = Buffer.from(base64Audio, 'base64');
      const lowerMime = rawMime.toLowerCase();
      const isMp3OrOgg = lowerMime.includes('mpeg') || lowerMime.includes('mp3') || lowerMime.includes('ogg');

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
      // Prioritize gemini-2.5-flash-preview-tts first for consistent natural voices across all devices
      const modelOrder = [TTS_PREVIEW_MODEL, TTS_LITE_MODEL, TTS_MODEL];

      let result: {
        audioBuffer: Buffer;
        base64Audio: string;
        mimeType: string;
        modelId: string;
      } | null = null;
      let lastErr: unknown = null;
      for (const modelId of modelOrder) {
        try {
          result = await trySynthesize(modelId);
          break;
        } catch (err) {
          lastErr = err;
        }
      }

      if (!result) {
        throw lastErr ?? new Error('Human speech synthesis failed');
      }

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
      res.status(502).json({ error: message, code: 'GEMINI_TTS_ERROR' });
    }
  });

  // Helper: call gemini-2.5-flash (v1beta) first, gracefully fall back to gemini-4-hydrogen with retry on transient 503
  async function generateCommerceJSON(
    ai: GoogleGenAI,
    params: Omit<Parameters<GoogleGenAI['models']['generateContent']>[0], 'model'>,
  ) {
    const betaAi = getGeminiClient('v1beta') ?? ai;
    const attempts: Array<{
      client: GoogleGenAI;
      model: string;
      withLowThinking: boolean;
    }> = [
      { client: betaAi, model: COMMERCE_MODEL, withLowThinking: false },
      { client: ai, model: MODEL_NAME, withLowThinking: true },
      { client: ai, model: MODEL_NAME, withLowThinking: true },
    ];

    let lastErr: unknown = null;
    for (let i = 0; i < attempts.length; i += 1) {
      const { client, model, withLowThinking } = attempts[i];
      try {
        const config = withLowThinking
          ? {
              ...(params.config ?? {}),
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            }
          : params.config;
        const response = await client.models.generateContent({
          ...params,
          model,
          config,
        });
        return { response, modelUsed: model };
      } catch (err) {
        lastErr = err;
        if (i < attempts.length - 1) {
          await new Promise((r) => setTimeout(r, 350));
        }
      }
    }
    throw lastErr ?? new Error('Gemini generation failed');
  }

  // 7. AI "Parchi" Scanner (Photo-to-Cart multimodal extraction)
  app.post('/api/ai/scan-parchi', async (req, res) => {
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
      ? (req.body.catalog as CatalogSummaryItem[])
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
  app.post('/api/ai/budget-bundle', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server.',
        code: 'NO_API_KEY',
      });
      return;
    }

    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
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
        }>)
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
  app.post('/api/ai/merchant-promo', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server.',
        code: 'NO_API_KEY',
      });
      return;
    }

    const storeName = typeof req.body?.storeName === 'string' ? req.body.storeName.trim() : 'Sharma Kirana Store';
    const ownerName = typeof req.body?.ownerName === 'string' ? req.body.ownerName.trim() : 'Sharma ji';
    const trigger = typeof req.body?.trigger === 'string' ? req.body.trigger.trim() : '';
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
  app.post('/api/ai/restock-insight', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server.',
        code: 'NO_API_KEY',
      });
      return;
    }

    const storeName = typeof req.body?.storeName === 'string' ? req.body.storeName.trim() : 'Sharma Kirana Store';
    const langInfo = getLanguageDirective(req.body?.language);
    const outOfStockItems = Array.isArray(req.body?.outOfStockItems)
      ? (req.body.outOfStockItems as Array<{ name: string; price: number }>)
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
  app.post('/api/ai/assistant-turn', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server.',
        code: 'NO_API_KEY',
      });
      return;
    }

    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const role = req.body?.role === 'merchant' ? 'merchant' : 'customer';
    const personaName =
      typeof req.body?.personaName === 'string' && req.body.personaName.trim()
        ? req.body.personaName.trim()
        : 'Nayan';
    const cartSummary =
      typeof req.body?.cartSummary === 'string' ? req.body.cartSummary.trim() : 'Cart is empty';
    const catalog = Array.isArray(req.body?.catalog)
      ? (req.body.catalog as CatalogSummaryItem[])
      : [];
    const langInfo = getLanguageDirective(req.body?.language);

    if (!text) {
      res.status(400).json({ error: 'User message text is required.' });
      return;
    }

    try {
      const catalogText = catalog
        .map((item) => {
          const synonyms = Array.isArray(item.aliases) ? item.aliases.slice(0, 12).join(', ') : '';
          return `- itemId: "${item.id}" | name: "${item.name}" | ₹${item.price ?? 0}${synonyms ? ` | aliases: ${synonyms}` : ''}`;
        })
        .join('\n');

      const { response, modelUsed } = await generateCommerceJSON(ai, {
        contents: `User said (${langInfo.label}): "${text}"\nCurrent cart: ${cartSummary}\n\nKirana catalog:\n${catalogText}`,
        config: {
          systemInstruction: `You are ${personaName}, the warm, real-human neighborhood voice assistant on PadosiMart (${role} mode, 500m free walk delivery, ₹0 handling/delivery/surge fee).
${langInfo.instruction}
HARD 2-STEP ORDER SAFETY RULE: You are currently in TAKING_ORDER stage. You MUST NEVER say "your order is placed", "order confirmed", "order lock ho gaya", or "arriving in 10 minutes". You CANNOT place orders directly — the app requires a 2-digit Voice PIN verification step first.
1. Extract any grocery items requested in the user's message strictly as valid catalog itemIds with integer quantities (default 1).
2. Set isOrderConfirmation=true ONLY if the user explicitly asks to place/checkout/finish their order (e.g., "place order", "place kar do", "order place karo", "confirm order", "checkout", "bas itna hi", "ऑर्डर प्लेस करो", "অর্ডার প্লেস করুন", "ऑर्डर करा"). Casual words like "okay", "haan", "yes", "theek hai" MUST keep isOrderConfirmation=false.
3. Write a natural, warm 1–2 sentence spoken reply strictly in ${langInfo.label} (native script when applicable). If items were added, ask if they want anything else or to say "place order" to get their confirmation code. Never say the order is placed. Never use bullet points or markdown.`,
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
              isOrderConfirmation: { type: Type.BOOLEAN },
            },
            required: ['reply', 'items', 'isOrderConfirmation'],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as {
        reply?: string;
        items?: Array<{ itemId?: string; quantity: number }>;
        isOrderConfirmation?: boolean;
      };

      const validIds = new Set(catalog.map((c) => c.id));
      const cleanItems = (parsed.items ?? [])
        .map((i) => ({
          productId: i.itemId ?? '',
          quantity: Math.min(20, Math.max(1, Math.round(Number(i.quantity) || 1))),
        }))
        .filter((i) => validIds.has(i.productId));

      res.json({
        reply: parsed.reply?.trim() ?? '',
        items: cleanItems,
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
  app.post('/api/ai/delivery-chat', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server.',
        code: 'NO_API_KEY',
      });
      return;
    }

    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const partnerName =
      typeof req.body?.partnerName === 'string' && req.body.partnerName.trim()
        ? req.body.partnerName.trim()
        : 'Raju';
    const storeName =
      typeof req.body?.storeName === 'string' && req.body.storeName.trim()
        ? req.body.storeName.trim()
        : 'Sharma Kirana Store';
    const itemsSummary =
      typeof req.body?.itemsSummary === 'string' ? req.body.itemsSummary.trim() : 'your grocery items';
    const stageLabel =
      typeof req.body?.stageLabel === 'string' ? req.body.stageLabel.trim() : 'Out for Delivery';
    const etaMinutes = Number.isFinite(Number(req.body?.etaMinutes))
      ? Math.max(0, Math.round(Number(req.body.etaMinutes)))
      : 4;
    const remainingMeters = Number.isFinite(Number(req.body?.remainingMeters))
      ? Math.max(0, Math.round(Number(req.body.remainingMeters)))
      : 220;
    const customerAddress =
      typeof req.body?.customerAddress === 'string' ? req.body.customerAddress.trim() : 'your doorstep';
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
      const { response, modelUsed } = await generateCommerceJSON(ai, {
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
          systemInstruction: `You are ${partnerName}, a warm, polite, trustworthy local neighborhood delivery helper from ${storeName} delivering a PadosiMart order on foot/scooter within 500m.
${langInfo.instruction}
Rules:
1. Reply in 1–2 short, natural, friendly sentences (under 32 words) like a real Indian Kirana delivery partner ("Ji bilkul", "Sure ji", etc. matching the active language).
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
      });

      const rawText = (response.text ?? '{}').trim();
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

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // Create HTTP server + WebSocket bridge for Gemini 3.8 Live API (/api/live)
  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const reqUrl = new URL(request.url ?? '/', `http://${request.headers.host ?? 'localhost'}`);
    if (reqUrl.pathname === '/api/live') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  wss.on('connection', async (clientWs, request) => {
    const ai = getGeminiClient('v1beta');
    if (!ai) {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(
          JSON.stringify({
            error: 'Gemini API key is not configured on the server. Check Settings > Secrets.',
          }),
        );
      }
      clientWs.close();
      return;
    }

    const reqUrl = new URL(request.url ?? '/api/live', `http://${request.headers.host ?? 'localhost'}`);
    const role = reqUrl.searchParams.get('role') === 'merchant' ? 'merchant' : 'customer';
    const storeName = reqUrl.searchParams.get('storeName')?.trim() || 'Sharma Kirana Store';
    const requestedVoice = reqUrl.searchParams.get('voice')?.trim() || 'Puck';
    const voiceName = VALID_VOICES.has(requestedVoice) ? requestedVoice : 'Puck';
    const personaName = reqUrl.searchParams.get('personaName')?.trim() || 'Nayan';
    const langInfo = getLanguageDirective(reqUrl.searchParams.get('lang'));

    const humanVoiceCoaching = `CRITICAL VOICE & LANGUAGE STYLE: ${langInfo.instruction} Speak strictly like a real, warm, living Indian human neighbor on a friendly phone call—never like a robot or IVR. Keep every reply short (1–2 natural spoken sentences), never read bullet points or symbols aloud, and never say "As an AI". HARD SAFETY RULE: While in TAKING_ORDER stage, NEVER say "your order is placed", "order confirmed", or "arriving in 10 minutes" — you cannot place an order without the 2-digit Voice Confirmation PIN step. When the shopper asks to place/confirm/checkout their order, tell them you are showing the 2-digit confirmation code so they can speak it to confirm.`;

    const systemInstruction =
      role === 'merchant'
        ? `You are ${personaName}, the warm, trusted neighborhood voice sahayak for the Indian Kirana shopkeeper at ${storeName} on PadosiMart. ${humanVoiceCoaching} Help the shopkeeper naturally with incoming 500m walking orders, daily revenue history, Smart Khata polite credit reminders, fast-moving 24h restocks (Amul Milk, Harvest Gold Bread, Eggs, Atta), and store helpers (Raju, Sonu, Chotu).`
        : `You are ${personaName}, the friendly real-human neighborhood shopping helper on PadosiMart (500m free walk delivery from Sharma Kirana 180m, Gupta General Store 310m, and Patel Daily Needs 440m with ₹0 handling, ₹0 delivery, and ₹0 surge fees). ${humanVoiceCoaching} Help shoppers add daily groceries to their cart, highlight the ₹60 savings vs dark-store apps, and explain AI Split-Routing and Verified Smart Khata like a helpful neighbor. Never claim an order is placed before PIN verification.`;

    let sessionClosed = false;
    let liveSession: Awaited<ReturnType<typeof ai.live.connect>> | null = null;

    const safeSend = (payload: Record<string, unknown>) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    const sessionPromise = ai.live
      .connect({
        model: LIVE_MODEL,
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction,
        },
        callbacks: {
          onopen: () => {
            safeSend({ ready: true, model: LIVE_MODEL });
          },
          onmessage: (message: LiveServerMessage) => {
            const content = message.serverContent;
            if (content?.inputTranscription?.text) {
              safeSend({ inputTranscript: content.inputTranscription.text });
            }
            if (content?.outputTranscription?.text) {
              safeSend({ outputTranscript: content.outputTranscription.text });
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                safeSend({ audio: part.inlineData.data });
              }
            }
            if (content?.interrupted) {
              safeSend({ interrupted: true });
            }
            if (content?.turnComplete) {
              safeSend({ turnComplete: true });
            }
          },
          onerror: (err: unknown) => {
            const message =
              err instanceof Error
                ? err.message
                : typeof err === 'object' && err !== null && 'message' in err
                  ? String((err as { message: unknown }).message)
                  : 'Gemini Live session error';
            safeSend({ error: message });
          },
          onclose: () => {
            sessionClosed = true;
            if (clientWs.readyState === WebSocket.OPEN) {
              safeSend({ closed: true });
              clientWs.close();
            }
          },
        },
      })
      .then((session) => {
        liveSession = session;
        return session;
      })
      .catch((err: unknown) => {
        const message = err instanceof Error ? err.message : 'Failed to connect to Gemini Live API';
        safeSend({ error: message });
        clientWs.close();
        return null;
      });

    clientWs.on('message', (raw) => {
      if (sessionClosed) return;
      try {
        const msg = JSON.parse(raw.toString()) as { audio?: string; text?: string };
        void sessionPromise.then((session) => {
          if (!session || sessionClosed) return;
          if (typeof msg.audio === 'string' && msg.audio.length > 0) {
            session.sendRealtimeInput({
              audio: { data: msg.audio, mimeType: 'audio/pcm;rate=16000' },
            });
          } else if (typeof msg.text === 'string' && msg.text.trim().length > 0) {
            session.sendRealtimeInput({ text: msg.text.trim() });
          }
        });
      } catch {
        // Ignore malformed client frames
      }
    });

    clientWs.on('close', () => {
      sessionClosed = true;
      if (liveSession) {
        try {
          liveSession.close();
        } catch {
          // Ignore close errors
        }
      } else {
        void sessionPromise.then((session) => {
          try {
            session?.close();
          } catch {
            // Ignore close errors
          }
        });
      }
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`PadosiMart server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start PadosiMart server:', err);
  process.exit(1);
});
