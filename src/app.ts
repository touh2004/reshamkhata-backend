import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import { createPinAuthMiddleware } from './middleware/pinAuth.js';
import { createSyncRouter } from './routes/sync.js';
import type { SyncModels } from './services/syncService.js';

export interface CreateAppOptions {
  familyPin: string;
  corsOrigin?: string;
  models?: SyncModels;
}

export function createApp(options: CreateAppOptions) {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: options.corsOrigin && options.corsOrigin !== '*' ? options.corsOrigin.split(',') : '*',
    })
  );
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'reshamkhata-api',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api', createPinAuthMiddleware(options.familyPin), createSyncRouter(options.models));

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message = err instanceof Error ? err.message : 'Internal server error';
    res.status(500).json({ error: message });
  });

  return app;
}
