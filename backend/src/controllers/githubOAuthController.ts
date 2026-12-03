import { randomBytes } from 'crypto';
import { Request, Response } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { githubOAuthService } from '../services/githubOAuthService.js';
import { SecurityError } from '../utils/securityConfig.js';
import { sendError, sendSuccess } from '../utils/response.js';

const cookieName = 'portfolify_oauth';
const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL) || process.env.BACKEND_URL?.startsWith('https:') === true,
  sameSite: 'lax' as const, path: '/api/v1/github/callback',
});
const callbackSchema = z.object({ code: z.string().min(1).max(1024), state: z.string().min(1).max(2048) });

function fail(res: Response, error: unknown) {
  return error instanceof SecurityError
    ? sendError(res, error.code, error.message, error.status)
    : sendError(res, 'GITHUB_AUTH_FAILED', 'GitHub connection could not be completed. Please retry.', 500);
}

export const githubOAuthController = {
  async authorize(req: AuthenticatedRequest, res: Response) {
    try {
      const result = await githubOAuthService.begin(req.auth!.userId);
      res.cookie(cookieName, result.browserNonce, { ...cookieOptions(), maxAge: 15 * 60_000 });
      res.setHeader('Cache-Control', 'no-store');
      return sendSuccess(res, { url: result.url });
    } catch (error) { return fail(res, error); }
  },

  async callback(req: Request, res: Response) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    const parsed = callbackSchema.safeParse(req.query);
    const browserNonce = req.headers.cookie?.split(';').map(c => c.trim()).find(c => c.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1) || '';
    res.clearCookie(cookieName, cookieOptions());
    if (!parsed.success || !/^[a-f0-9]{64}$/.test(browserNonce)) return sendError(res, 'INVALID_OAUTH_STATE', 'Invalid GitHub authorization. Please reconnect.', 403);
    try {
      const { frontendOrigin } = await githubOAuthService.complete(parsed.data.code, parsed.data.state, browserNonce);
      const nonce = randomBytes(24).toString('base64');
      res.setHeader('Content-Security-Policy', `default-src 'none'; script-src 'nonce-${nonce}'; frame-ancestors 'none'; base-uri 'none'`);
      res.setHeader('Cross-Origin-Opener-Policy', 'unsafe-none');
      const target = JSON.stringify(frontendOrigin).replace(/</g, '\\u003c');
      return res.type('html').send(`<!doctype html><html><head><title>GitHub connected</title></head><body><p>GitHub connected. You can close this window.</p><script nonce="${nonce}">if(window.opener){window.opener.postMessage({type:'GITHUB_OAUTH_SUCCESS'},${target});window.close();}</script></body></html>`);
    } catch (error) { return fail(res, error); }
  },
};
