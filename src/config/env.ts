import dotenv from 'dotenv';

dotenv.config();

export interface AppConfig {
  port: number;
  mongoUri: string;
  familyPin: string;
  corsOrigin: string;
}

export function loadConfig(): AppConfig {
  const port = Number(process.env.PORT ?? 4000);
  const mongoUri = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/reshamkhata';
  const familyPin = process.env.FAMILY_PIN ?? '1234';
  const corsOrigin = process.env.CORS_ORIGIN ?? '*';

  return {
    port: Number.isFinite(port) && port > 0 ? port : 4000,
    mongoUri,
    familyPin,
    corsOrigin,
  };
}
