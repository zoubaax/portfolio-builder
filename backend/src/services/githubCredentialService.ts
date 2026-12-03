import { eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { users } from '../db/schema.js';
import { encryptSecret } from '../utils/crypto.js';
import { SecurityError } from '../utils/securityConfig.js';

export const githubCredentialService = {
  async savePersonalToken(userId: string, token: string) {
    // Validate encryption configuration before sending credentials externally.
    const encryptedToken = encryptSecret(token);
    const response = await fetch('https://api.github.com/user', {
      headers: { Authorization: `Bearer ${token}`, 'User-Agent': 'Portfolify-Studio-App', Accept: 'application/vnd.github+json' },
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) throw new SecurityError('GITHUB_TOKEN_INVALID', 'The GitHub token could not be verified.', 400);
    const profile = await response.json() as { login?: string; avatar_url?: string };
    if (typeof profile.login !== 'string' || !profile.login) throw new SecurityError('GITHUB_TOKEN_INVALID', 'Invalid GitHub account response.', 502);
    const connection = { githubUsername: profile.login, githubAvatarUrl: profile.avatar_url || '', githubAccessToken: encryptedToken };
    await db.insert(users).values({ id: userId, email: `${userId}@clerk.user`, ...connection })
      .onConflictDoUpdate({ target: users.id, set: { ...connection, updatedAt: new Date() }, setWhere: eq(users.id, userId) });
  },
};
