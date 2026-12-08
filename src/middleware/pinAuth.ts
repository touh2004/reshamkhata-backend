import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

function hashValue(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

export function createPinAuthMiddleware(expectedPin: string) {
  return function pinAuthMiddleware(req: Request, res: Response, next: NextFunction): void {
    if (!expectedPin || !expectedPin.trim()) {
      res.status(503).json({
        error: 'Server FAMILY_PIN is not configured',
      });
      return;
    }

    const headerPin = req.header('x-family-pin');
    if (typeof headerPin !== 'string' || !headerPin.trim()) {
      res.status(401).json({
        error: 'Missing x-family-pin header',
      });
      return;
    }

    const providedHash = hashValue(headerPin.trim());
    const expectedHash = hashValue(expectedPin.trim());

    if (!crypto.timingSafeEqual(providedHash, expectedHash)) {
      res.status(401).json({
        error: 'Invalid family PIN',
      });
      return;
    }

    next();
  };
}
