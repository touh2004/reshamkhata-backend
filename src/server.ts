import type { IncomingMessage, ServerResponse } from 'node:http';
import os from 'node:os';
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { loadConfig } from './config/env.js';

function getLanIpv4Addresses(): string[] {
  const nets = os.networkInterfaces();
  const addresses: string[] = [];
  for (const entries of Object.values(nets)) {
    if (!entries) continue;
    for (const info of entries) {
      if (info.family === 'IPv4' && !info.internal) {
        addresses.push(info.address);
      }
    }
  }
  return addresses;
}

const config = loadConfig();
const app = createApp({
  familyPin: config.familyPin,
  corsOrigin: config.corsOrigin,
});

let mongoConnectPromise: Promise<typeof mongoose> | null = null;

async function connectToDatabase() {
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }
  if (!mongoConnectPromise) {
    mongoConnectPromise = mongoose
      .connect(config.mongoUri, {
        serverSelectionTimeoutMS: 10000,
      })
      .catch((err) => {
        mongoConnectPromise = null;
        throw err;
      });
  }
  return mongoConnectPromise;
}

// Vercel Serverless Handler
export default async function handler(
  req: IncomingMessage,
  res: ServerResponse
) {
  await connectToDatabase();
  return app(req as any, res as any);
}

// Local development / Render / non-Vercel server
if (!process.env.VERCEL) {
  connectToDatabase()
    .then(() => {
      app.listen(config.port, '0.0.0.0', () => {
        console.log(`ReshamKhata API listening on http://0.0.0.0:${config.port}`);
        console.log(`Emulator Sync URL: http://10.0.2.2:${config.port}`);
        for (const ip of getLanIpv4Addresses()) {
          console.log(`Phone Wi-Fi Sync URL: http://${ip}:${config.port}`);
        }
      });
    })
    .catch((err) => {
      console.error('Failed to start ReshamKhata API:', err);
      process.exit(1);
    });
}