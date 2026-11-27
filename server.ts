import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/ai/status', (_req, res) => {
    const configured = getGeminiClient() !== null;
    res.json({
      configured,
      model: MODEL_NAME,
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
        contents: `Shopper Hinglish/Hindi/English request: "${transcript}"\n\nAvailable neighborhood Kirana catalog:\n${catalogText}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'You are PadosiMart AI, an expert Indian Hinglish/Hindi/English grocery parser. Map the shopper request strictly to valid itemIds from the provided catalog with integer quantities (default 1 if unspecified; handle Hindi numbers like ek=1, do=2, teen=3, char=4, paanch=5). Always resolve common Indian Kirana synonyms accurately: "doodh" -> amul-milk, "aata" -> aashirvaad-atta, "namak" -> tata-salt, "tel/sarson" -> fortune-oil, "anda/eggs" -> farm-eggs, "chai patti" -> tata-tea, "makkhan" -> amul-butter, "chawal" -> basmati-rice. Also generate a warm, friendly 1-line Hinglish confirmation (e.g., "Bilkul ji! 2 Amul milk, 1 bread aur 1 aata cart mein add kar diya hai.").',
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
        contents: `Shopkeeper Hinglish inventory command: "${transcript}"\n\nCatalog:\n${catalogText}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'You are PadosiMart Dukaandar Inventory AI. Parse the shopkeeper voice/text command in Hindi/Hinglish/English (e.g., "Aaj doodh khatam ho gaya", "Atta wapas aa gaya") to return strict itemId + inStock boolean updates. Treat "khatam", "nahi hai", "out of stock", "band", "over", "empty" as inStock=false; treat "wapas aa gaya", "aa gaya", "stock mein hai", "available", "restock", "chalu" as inStock=true. Include a short Hinglish confirmationText.',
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

    if (!customerName || !Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Valid customerName and amount are required.' });
      return;
    }

    try {
      const itemContext = lastItems ? ` (recent items: ${lastItems})` : '';
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Write a short, warm, culturally polite Hinglish WhatsApp Smart Khata payment reminder from ${storeName} to trusted verified neighbor ${customerName} for pending balance ₹${amount}${itemContext}. Keep it under 40 words, start with "Namaste ${customerName} ji 🙏", mention UPI or paying at the shop whenever convenient, and sign off with "Dhanyawad — ${storeName} (via PadosiMart)".`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'Output only the plain WhatsApp message text without markdown formatting, quotation marks, or extra notes. Tone must be respectful, warm Indian neighborhood Hinglish.',
        },
      });

      const message = (response.text ?? '').trim();
      res.json({ message, engine: 'gemini', model: MODEL_NAME });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gemini reminder generation failed';
      res.status(502).json({ error: message, code: 'GEMINI_ERROR' });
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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PadosiMart server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start PadosiMart server:', err);
  process.exit(1);
});
