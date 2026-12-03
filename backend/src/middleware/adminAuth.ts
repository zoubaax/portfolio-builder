import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { sendError } from '../utils/response.js';

export const adminAuthMiddleware = (req: Request, res: Response, next: NextFunction) => {
  // Only accept admin credentials via HTTP headers (prevent proxy/log leakage of query params)
  const authHeader = req.headers.authorization;
  const bearerKey = typeof authHeader === 'string' && authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  const explicitKey = req.headers['x-admin-key'];
  const adminKey = typeof explicitKey === 'string' ? explicitKey : bearerKey;
  const configuredSecret = process.env.ADMIN_SECRET_KEY;

  if (!configuredSecret || !adminKey) {
    return sendError(
      res,
      'UNAUTHORIZED_ADMIN',
      'Accès refusé. Clé secrète administrateur invalide ou non configurée.',
      401
    );
  }

  // Compare fixed-size digests so key length is not revealed before comparison.
  const keyDigest = crypto.createHash('sha256').update(adminKey.trim()).digest();
  const secretDigest = crypto.createHash('sha256').update(configuredSecret.trim()).digest();

  if (!crypto.timingSafeEqual(keyDigest, secretDigest)) {
    return sendError(
      res,
      'UNAUTHORIZED_ADMIN',
      'Accès refusé. Clé secrète administrateur invalide ou non configurée.',
      401
    );
  }

  next();
};
