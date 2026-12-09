const crypto = require('node:crypto');

function hashValue(value) {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

function createPinAuthMiddleware(expectedPin) {
  return function pinAuthMiddleware(req, res, next) {
    if (!expectedPin || !String(expectedPin).trim()) {
      res.status(503).json({ error: 'Server FAMILY_PIN is not configured' });
      return;
    }

    const headerPin = req.header('x-family-pin');
    if (typeof headerPin !== 'string' || !headerPin.trim()) {
      res.status(401).json({ error: 'Missing x-family-pin header' });
      return;
    }

    const providedHash = hashValue(headerPin.trim());
    const expectedHash = hashValue(String(expectedPin).trim());

    if (!crypto.timingSafeEqual(providedHash, expectedHash)) {
      res.status(401).json({ error: 'Invalid family PIN' });
      return;
    }

    next();
  };
}

module.exports = { createPinAuthMiddleware };
