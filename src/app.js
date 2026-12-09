const cors = require('cors');
const express = require('express');
const helmet = require('helmet');
const mongoose = require('mongoose');
const { loadConfig } = require('./config/env');
const { connectToMongo } = require('./db/mongo');
const { createPinAuthMiddleware } = require('./middleware/pinAuth');
const { createSyncRouter } = require('./routes/sync');

function createApp(options) {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin:
        options.corsOrigin && options.corsOrigin !== '*'
          ? options.corsOrigin.split(',')
          : '*',
    })
  );
  app.use(express.json({ limit: '10mb' }));

  app.get('/', (_req, res) => {
    res.json({
      ok: true,
      service: 'reshamkhata-api',
      endpoints: ['/api/health', '/api/sync'],
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/health', async (_req, res) => {
    let dbConnected = mongoose.connection.readyState === 1;
    let dbError;

    if (!dbConnected && options.ensureDb) {
      try {
        await options.ensureDb();
        dbConnected = mongoose.connection.readyState === 1;
      } catch (err) {
        dbError = err instanceof Error ? err.message : 'Database connection error';
      }
    }

    res.json({
      ok: true,
      service: 'reshamkhata-api',
      dbConnected,
      ...(dbError ? { dbError } : {}),
      timestamp: new Date().toISOString(),
    });
  });

  app.use(
    '/api',
    createPinAuthMiddleware(options.familyPin),
    async (_req, _res, next) => {
      try {
        if (options.ensureDb) {
          await options.ensureDb();
        }
        next();
      } catch (err) {
        next(err);
      }
    },
    createSyncRouter(options.models)
  );

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  app.use((err, _req, res, _next) => {
    const message = err instanceof Error ? err.message : 'Internal server error';
    res.status(500).json({ error: message });
  });

  return app;
}

const config = loadConfig();
const defaultApp = createApp({
  familyPin: config.familyPin,
  corsOrigin: config.corsOrigin,
  ensureDb: () => connectToMongo(config.mongoUri),
});

module.exports = defaultApp;
module.exports.createApp = createApp;
