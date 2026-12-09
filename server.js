const os = require('node:os');
const app = require('./src/app');
const { loadConfig } = require('./src/config/env');
const { connectToMongo } = require('./src/db/mongo');

function getLanIpv4Addresses() {
  const nets = os.networkInterfaces();
  const addresses = [];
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

function connectWithRetry(mongoUri) {
  connectToMongo(mongoUri)
    .then(() => {
      console.log('MongoDB connected (database: reshamkhata)');
    })
    .catch((err) => {
      console.error('MongoDB connection warning (will retry on request/timer):', err.message);
      setTimeout(() => connectWithRetry(mongoUri), 15000).unref();
    });
}

if (!process.env.VERCEL) {
  const config = loadConfig();
  app.listen(config.port, '0.0.0.0', () => {
    console.log(`ReshamKhata API listening on http://0.0.0.0:${config.port}`);
    console.log(`Emulator Sync URL: http://10.0.2.2:${config.port}`);
    for (const ip of getLanIpv4Addresses()) {
      console.log(`Phone Wi-Fi Sync URL: http://${ip}:${config.port}`);
    }
  });
  connectWithRetry(config.mongoUri);
}

module.exports = app;
