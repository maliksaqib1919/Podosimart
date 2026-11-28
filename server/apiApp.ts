import express from 'express';
import { createApiRouter } from './apiRouter.ts';

/**
 * Standalone Express application for serverless environments (e.g., Vercel `/api/index.ts`).
 * Mounts the shared Gemini API router on both `/api` and `/` so rewritten requests always match.
 */
export function createApiApp(): express.Express {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  const router = createApiRouter();
  app.use('/api', router);
  app.use('/', router);

  return app;
}
