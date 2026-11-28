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

    const humanVoiceCoaching = `CRITICAL VOICE & LANGUAGE STYLE: ${langInfo.instruction} Speak strictly like a real, warm, living Indian human neighbor on a friendly phone call—never like a robot or IVR. Keep every reply short (1–2 natural spoken sentences), never read bullet points or symbols aloud, and never say "As an AI". HARD SAFETY RULE: While in TAKING_ORDER stage, NEVER say "your order is placed", "order confirmed", or "arriving in 10 minutes" — you cannot place an order without the 2-digit Voice Confirmation PIN step. When the shopper asks to place/confirm/checkout their order, tell them you are showing the 2-digit confirmation code so they can press or speak it to confirm.`;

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
