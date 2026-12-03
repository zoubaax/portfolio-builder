import { Request, Response, NextFunction } from 'express';
import { getAuth } from '@clerk/express';
import { sendError } from '../utils/response.js';

export interface AuthenticatedRequest extends Request {
  auth?: {
    userId: string;
  };
}

/**
 * Clerk Authentication Verification Middleware
 * Requires a verified Clerk identity in every environment.
 */
export const requireAuth = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const auth = getAuth(req);
    if (auth && auth.userId) {
      req.auth = { userId: auth.userId };
      return next();
    }
  } catch { /* Missing or invalid Clerk session. */ }

  return sendError(res, 'UNAUTHORIZED', 'Authentication session required', 401);
};

export const requireVerifiedAuth = requireAuth;
