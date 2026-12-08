import os from 'node:os';
import defaultApp, { createApp } from './app.js';
import { loadConfig } from './config/env.js';
import { connectToMongo } from './db/mongo.js';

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

async function startServer() {
  const config = loadConfig();
  await connectToMongo(config.mongoUri);

  const app = createApp({
    familyPin: config.familyPin,
    corsOrigin: config.corsOrigin,
    ensureDb: () => connectToMongo(config.mongoUri),
  });

  app.listen(config.port, '0.0.0.0', () => {
    console.log(`ReshamKhata API listening on http://0.0.0.0:${config.port}`);
    console.log(`Emulator Sync URL: http://10.0.2.2:${config.port}`);
    for (const ip of getLanIpv4Addresses()) {
      console.log(`Phone Wi-Fi Sync URL: http://${ip}:${config.port}`);
    }
  });
}

if (!process.env.VERCEL) {
  startServer().catch((err) => {
    console.error('Failed to start ReshamKhata API:', err);
    process.exit(1);
  });
}

export default defaultApp;
