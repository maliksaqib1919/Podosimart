import 'dotenv/config';
import http from 'http';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { Modality, type LiveServerMessage } from '@google/genai';
import {
  createApiRouter,
  getGeminiClient,
  getLanguageDirective,
  LIVE_MODEL,
  VALID_VOICES,
} from './server/apiRouter.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  // Mount all shared server-side Gemini & Maps API routes under /api
  app.use('/api', createApiRouter());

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

    const reqUrl = new URL(
      request.url ?? '/api/live',
      `http://${request.headers.host ?? 'localhost'}`,
    );
    const role = reqUrl.searchParams.get('role') === 'merchant' ? 'merchant' : 'customer';
    const storeName = reqUrl.searchParams.get('storeName')?.trim() || 'Sharma Kirana Store';
    const requestedVoice = reqUrl.searchParams.get('voice')?.trim() || 'Puck';
    const voiceName = VALID_VOICES.has(requestedVoice) ? requestedVoice : 'Puck';
    const personaName = reqUrl.searchParams.get('personaName')?.trim() || 'Nayan';
    const langInfo = getLanguageDirective(reqUrl.searchParams.get('lang'));
    const oosSet = new Set(
      (reqUrl.searchParams.get('oos') ?? '')
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean),
    );

    const liveCatalog = [
      { id: 'amul-milk', label: 'Amul Taaza Milk 500ml (₹28)' },
      { id: 'harvest-bread', label: 'Harvest Gold Bread 400g (₹45)' },
      { id: 'aashirvaad-atta', label: 'Aashirvaad Atta 5kg (₹240)' },
      { id: 'tata-salt', label: 'Tata Salt 1kg (₹28)' },
      { id: 'maggi-4pack', label: 'Maggi 4-Pack (₹56)' },
      { id: 'fortune-oil', label: 'Fortune Mustard Oil 1L (₹155)' },
      { id: 'amul-butter', label: 'Amul Butter 100g (₹58)' },
      { id: 'tata-tea', label: 'Tata Tea Gold 250g (₹130)' },
      { id: 'parle-g', label: 'Parle-G Family Pack (₹25)' },
      { id: 'toor-dal', label: 'Toor Dal 1kg (₹165)' },
      { id: 'farm-eggs', label: 'Farm Fresh Eggs 6pc (₹48)' },
      { id: 'surf-excel', label: 'Surf Excel Detergent 500g (₹95)' },
      { id: 'kurkure-masala', label: 'Kurkure Masala Munch 75g (₹20)' },
      { id: 'basmati-rice', label: 'Basmati Rice 1kg (₹115)' },
    ];
    const inStockList = liveCatalog
      .filter((item) => !oosSet.has(item.id))
      .map((item) => item.label)
      .join(', ');
    const outOfStockList =
      liveCatalog
        .filter((item) => oosSet.has(item.id))
        .map((item) => item.label)
        .join(', ') || 'None';

    const personaVoiceVibe =
      personaName === 'Meera'
        ? 'Warm, smooth, caring, and reassuring neighborhood helper.'
        : personaName === 'Vikram'
          ? 'Deep, calm, confident, and anchor-steady neighborhood helper.'
          : 'Energetic, friendly, upbeat, and youthful neighborhood helper.';

    const humanVoiceCoaching = `CRITICAL VOICE & LANGUAGE STYLE: Auto-detect the shopper's spoken language (Hinglish, Hindi, Bengali, Marathi, English, Tamil) and reply seamlessly in THAT SAME native language (default: ${langInfo.label}). ${langInfo.instruction} Persona vibe: ${personaVoiceVibe} Speak strictly like a real, warm, living Indian neighbor on a friendly phone call—never robotic, never formal, never read symbols, and never say "As an AI". Keep every reply super crisp and short (1–2 short spoken sentences max). HARD SAFETY RULE: While in TAKING_ORDER stage, NEVER say "your order is placed" or "order confirmed" — orders require the 4-digit Voice PIN step. When the shopper confirms/places their order, warmly ask them to speak or tap their 4-digit Voice PIN.`;

    const liveStockCoaching = `LIVE INVENTORY & UNAVAILABLE ITEM RULE: PadosiMart ONLY has these IN-STOCK items right now: ${inStockList}. Currently OUT OF STOCK: ${outOfStockList}. If the shopper asks for ANY item that is out of stock OR not in the IN-STOCK list above (such as paneer, dahi/curd, sugar/chini, coffee, ghee, cold drink, chips brands, vegetables, soap, etc.), NEVER pretend to add it! Warmly tell them in their own language that this item is not available right now (e.g. "Sorry ji, Paneer abhi available nahi hai") AND immediately suggest 1–2 closest IN-STOCK alternatives from the list above with their ₹ price (e.g. "iske badle Amul Butter ₹58 ya Amul Taaza Milk ₹28 available hai, kya woh add kar doon?").`;

    const systemInstruction =
      role === 'merchant'
        ? `You are ${personaName}, the warm, trusted neighborhood voice sahayak for the Indian Kirana shopkeeper at ${storeName} on PadosiMart. ${humanVoiceCoaching} Help the shopkeeper naturally with incoming 500m walking orders, daily revenue history, Smart Khata polite credit reminders, fast-moving 24h restocks (Amul Milk, Harvest Gold Bread, Eggs, Atta), and store helpers (Raju, Sonu, Chotu).`
        : `You are ${personaName}, the friendly real-human neighborhood shopping helper on PadosiMart (500m free walk delivery from Sharma Kirana 180m, Gupta General Store 310m, and Patel Daily Needs 440m with ₹0 handling, ₹0 delivery, and ₹0 surge fees). ${humanVoiceCoaching} ${liveStockCoaching} Help shoppers add ONLY IN-STOCK daily groceries to their cart, state the updated total price, and ask if they want to confirm the order. Never claim an order is placed before 4-digit Voice PIN verification.`;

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
