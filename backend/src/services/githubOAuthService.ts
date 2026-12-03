import { randomBytes } from 'crypto';
import { and, eq, gt } from 'drizzle-orm';
import { db } from '../db/index.js';
import { oauthStates, users } from '../db/schema.js';
import { createOAuthState, verifyOAuthState, encryptSecret, hashToken } from '../utils/crypto.js';
import { requiredSecret, SecurityError } from '../utils/securityConfig.js';

function oauthConfig() {
  requiredSecret('ENCRYPTION_SECRET_KEY');
  requiredSecret('OAUTH_STATE_SECRET');
  const { GITHUB_CLIENT_ID: clientId, GITHUB_CLIENT_SECRET: clientSecret, BACKEND_URL, FRONTEND_URL } = process.env;
  if (!clientId || !clientSecret || !BACKEND_URL || !FRONTEND_URL) {
    throw new SecurityError('OAUTH_CONFIGURATION_REQUIRED', 'GitHub OAuth and application URLs must be configured.');
  }
  const urls = [new URL(BACKEND_URL), new URL(FRONTEND_URL)];
  for (const url of urls) {
    const local = ['localhost', '127.0.0.1'].includes(url.hostname) && process.env.NODE_ENV !== 'production';
    if (url.username || url.password || (url.protocol !== 'https:' && !(local && url.protocol === 'http:'))) {
      throw new SecurityError('OAUTH_CONFIGURATION_REQUIRED', 'OAuth URLs must use HTTPS (HTTP is allowed only for local development).');
    }
  }
  return { clientId, clientSecret, callbackUrl: `${urls[0].origin}/api/v1/github/callback`, frontendOrigin: urls[1].origin };
}

export const githubOAuthService = {
  async begin(userId: string) {
    const config = oauthConfig();
    const browserNonce = randomBytes(32).toString('hex');
    const state = createOAuthState(userId, browserNonce);
    await db.insert(users).values({ id: userId, email: `${userId}@clerk.user` }).onConflictDoNothing();
    await db.insert(oauthStates).values({ stateHash: hashToken(state), userId, expiresAt: new Date(Date.now() + 15 * 60_000) });
    const url = new URL('https://github.com/login/oauth/authorize');
    url.search = new URLSearchParams({ client_id: config.clientId, redirect_uri: config.callbackUrl, scope: 'read:user repo', state }).toString();
    return { url: url.href, browserNonce };
  },

  async complete(code: string, state: string, browserNonce: string) {
    const config = oauthConfig();
    const verified = verifyOAuthState(state, browserNonce);
    if (!verified) throw new SecurityError('INVALID_OAUTH_STATE', 'Invalid or expired GitHub authorization. Please reconnect.', 403);
    // Atomic consumption prevents replay across processes/serverless instances.
    const consumed = await db.delete(oauthStates).where(and(
      eq(oauthStates.stateHash, hashToken(state)), eq(oauthStates.userId, verified.userId), gt(oauthStates.expiresAt, new Date()),
    )).returning({ userId: oauthStates.userId });
    if (!consumed.length) throw new SecurityError('INVALID_OAUTH_STATE', 'GitHub authorization has expired or was already used.', 403);

    const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ client_id: config.clientId, client_secret: config.clientSecret, code, redirect_uri: config.callbackUrl }),
      signal: AbortSignal.timeout(15_000),
    });
    const tokenData = await tokenRes.json() as { access_token?: string; error?: string };
    if (!tokenRes.ok || tokenData.error || !tokenData.access_token) throw new SecurityError('GITHUB_AUTH_FAILED', 'GitHub authorization failed. Please reconnect.', 502);
    const profileRes = await fetch('https://api.github.com/user', {
      headers: { Authorization: `Bearer ${tokenData.access_token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'Portfolify-Studio-App' },
      signal: AbortSignal.timeout(15_000),
    });
    if (!profileRes.ok) throw new SecurityError('GITHUB_AUTH_FAILED', 'Could not verify the GitHub account.', 502);
    const profile = await profileRes.json() as { login?: string; avatar_url?: string };
    if (typeof profile.login !== 'string' || !profile.login) throw new SecurityError('GITHUB_AUTH_FAILED', 'Invalid GitHub account response.', 502);
    // The target identity comes solely from the authenticated, single-use flow.
    await db.update(users).set({
      githubUsername: profile.login, githubAvatarUrl: profile.avatar_url || '',
      githubAccessToken: encryptSecret(tokenData.access_token), updatedAt: new Date(),
    }).where(eq(users.id, verified.userId));
    return { frontendOrigin: config.frontendOrigin };
  },
};
