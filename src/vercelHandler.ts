import type { Request, Response } from 'express';
import { createApp } from './app.js';
import { loadConfig } from './config/env.js';
import { connectToMongo } from './db/mongo.js';

const config = loadConfig();

const app = createApp({
  familyPin: config.familyPin,
  corsOrigin: config.corsOrigin,
  ensureDb: () => connectToMongo(config.mongoUri),
});

export function normalizeVercelRequestUrl(rawUrl: string | undefined): string {
  const urlObj = new URL(rawUrl || '/', 'http://localhost');
  const vercelPath = urlObj.searchParams.get('__vercel_path');

  if (vercelPath !== null) {
    urlObj.searchParams.delete('__vercel_path');
    const cleanPath = vercelPath.startsWith('/') ? vercelPath : `/${vercelPath}`;
    const qs = urlObj.searchParams.toString();
    return qs ? `${cleanPath}?${qs}` : cleanPath;
  }

  return rawUrl || '/';
}

export default function vercelHandler(req: Request, res: Response) {
  req.url = normalizeVercelRequestUrl(req.url);
  return app(req, res);
}
