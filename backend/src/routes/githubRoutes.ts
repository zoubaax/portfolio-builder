import { githubCredentialService } from '../services/githubCredentialService.js';
import { SecurityError } from '../utils/securityConfig.js';
import { Router, Request, Response } from 'express';
import { getAuth } from '@clerk/express';
import { requireVerifiedAuth, AuthenticatedRequest } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { db } from '../db/index.js';
import { users } from '../db/schema.js';
import { eq } from 'drizzle-orm';
import { sendSuccess, sendError } from '../utils/response.js';
import {
  decryptSecret,
} from '../utils/crypto.js';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { githubOAuthController } from '../controllers/githubOAuthController.js';

const router = Router();
const oauthLimiter = rateLimit({
  windowMs: 15 * 60_000, max: 30, standardHeaders: true, legacyHeaders: false,
  message: { success: false, error: { code: 'RATE_LIMIT_EXCEEDED', message: 'Too many GitHub authorization attempts. Please retry later.' } },
});

const exportRepoSchema = z.object({
  repoName: z.string().min(1).max(100).regex(/^[a-zA-Z0-9._-]+$/, 'Nom de dépôt invalide'),
  description: z.string().max(500).optional(),
  isPrivate: z.boolean().optional(),
  files: z.record(z.string().min(1).max(300), z.string()),
  personalAccessToken: z.string().max(256).optional(),
});

router.post('/authorize', requireVerifiedAuth, oauthLimiter, validateBody(z.object({}).strict()), githubOAuthController.authorize);
router.get('/callback', oauthLimiter, githubOAuthController.callback);

/**
 * 3. GET /api/v1/github/status
 * Returns current authenticated user's linked GitHub account status from Neon DB
 */
router.get('/status', requireVerifiedAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.auth!.userId;

    const [userRecord] = await db.select().from(users).where(eq(users.id, userId)).limit(1);

    if (userRecord?.githubAccessToken && decryptSecret(userRecord.githubAccessToken)) {
      return sendSuccess(res, {
        connected: true,
        username: userRecord.githubUsername || null,
        avatarUrl: userRecord.githubAvatarUrl || '',
      });
    }

    return sendSuccess(res, {
      connected: false,
      username: null,
      avatarUrl: null,
    });
  } catch (err: any) {
    return sendError(res, 'STATUS_CHECK_FAILED', err.message || 'Failed to check GitHub status', 500);
  }
});

/**
 * 4. POST /api/v1/github/disconnect
 * Disconnects linked GitHub account with tenant isolation
 */
router.post('/disconnect', requireVerifiedAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.auth!.userId;

    await db
      .update(users)
      .set({
        githubUsername: null,
        githubAccessToken: null,
        githubAvatarUrl: null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));

    return sendSuccess(res, { disconnected: true });
  } catch (err: any) {
    return sendError(res, 'DISCONNECT_FAILED', err.message || 'Failed to disconnect GitHub', 500);
  }
});

/**
 * 5. GET /api/v1/github/repos
 * Returns repositories for the authenticated user (using decrypted accessToken if linked, or public API)
 */
router.get('/repos', async (req: Request, res: Response) => {
  try {
    // Attempt verified session extraction
    let userId: string | null = null;
    try {
      const auth = getAuth(req);
      if (auth?.userId) userId = auth.userId;
    } catch (e) {}

    const targetUsername = (req.query.username as string) || '';

    let accessToken: string | null = null;
    let username = targetUsername;

    if (userId) {
      const [userRecord] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
      if (userRecord?.githubAccessToken) {
        accessToken = decryptSecret(userRecord.githubAccessToken);
        if (!username) username = userRecord.githubUsername || '';
      }
    }

    if (!username && !accessToken) {
      return sendError(res, 'BAD_REQUEST', 'Username or connected account required', 400);
    }

    const headers: Record<string, string> = {
      Accept: 'application/vnd.github.v3+json',
      'User-Agent': 'Portfolify-Studio-App',
    };
    if (accessToken) {
      headers['Authorization'] = `Bearer ${accessToken}`;
    }

    const url = accessToken
      ? 'https://api.github.com/user/repos?sort=updated&per_page=100&affiliation=owner,collaborator'
      : `https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=100`;

    const githubRes = await fetch(url, { headers });
    if (!githubRes.ok) {
      return sendError(
        res,
        'GITHUB_API_ERROR',
        `GitHub API returned ${githubRes.status}: ${githubRes.statusText}`,
        githubRes.status
      );
    }

    const rawRepos = (await githubRes.json()) as any[];
    const repos = rawRepos
      .filter((r: any) => !r.fork)
      .concat(rawRepos.filter((r: any) => r.fork))
      .slice(0, 50)
      .map((r: any) => ({
        id: r.id,
        name: r.name,
        fullName: r.full_name,
        owner: r.owner?.login,
        description: r.description || 'Projet open-source sans description.',
        language: r.language || 'Code',
        stars: r.stargazers_count || 0,
        forks: r.forks_count || 0,
        url: r.html_url,
        homepage: r.homepage || '',
        topics: r.topics || [],
        updatedAt: r.updated_at,
        isPrivate: r.private || false,
      }));

    return sendSuccess(res, repos);
  } catch (err: any) {
    return sendError(res, 'REPOS_FETCH_FAILED', err.message || 'Failed to fetch repos', 500);
  }
});

/**
 * 6. POST /api/v1/github/export-repo
 * Creates a brand new GitHub repository on the user's connected account with tenant verification
 */
router.post('/export-repo', requireVerifiedAuth, validateBody(exportRepoSchema), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.auth!.userId;
    const { repoName, description, isPrivate, files, personalAccessToken } = req.body;

    // Path traversal defense: disallow relative directory escapes and root paths
    for (const filePath of Object.keys(files)) {
      if (
        filePath.includes('..') ||
        filePath.startsWith('/') ||
        filePath.startsWith('\\') ||
        /^[a-zA-Z]:/.test(filePath)
      ) {
        return sendError(res, 'VALIDATION_ERROR', `Chemin de fichier invalide ou interdit: ${filePath}`, 400);
      }
    }

    let token = personalAccessToken ? String(personalAccessToken).trim() : null;

    if (!token) {
      const [userRecord] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
      if (userRecord?.githubAccessToken) {
        token = decryptSecret(userRecord.githubAccessToken);
      }
    }

    if (!token) {
      return sendError(
        res,
        'GITHUB_NOT_CONNECTED',
        'Veuillez connecter votre compte GitHub via OAuth ou fournir un Personal Access Token (PAT).',
        400
      );
    }

    if (personalAccessToken) await githubCredentialService.savePersonalToken(userId, token);

    const cleanRepoName = repoName.trim().replace(/[^a-zA-Z0-9._-]/g, '-');

    const headers = {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github.v3+json',
      'User-Agent': 'Portfolify-Studio-App',
      'Content-Type': 'application/json',
    };

    // 1. Create GitHub repository
    const createRes = await fetch('https://api.github.com/user/repos', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        name: cleanRepoName,
        description: description || 'Personal developer portfolio generated with Portfolify Studio',
        private: Boolean(isPrivate),
        auto_init: true,
      }),
    });

    if (!createRes.ok) {
      const errJson = (await createRes.json().catch(() => ({}))) as any;
      const errMsg = errJson.message || `GitHub error: ${createRes.statusText}`;
      if (errJson.errors && Array.isArray(errJson.errors)) {
        const detail = errJson.errors.map((e: any) => e.message).join(', ');
        return sendError(res, 'REPO_CREATION_FAILED', `${errMsg} (${detail})`, 400);
      }
      return sendError(res, 'REPO_CREATION_FAILED', errMsg, createRes.status);
    }

    const repoData = (await createRes.json()) as any;
    const owner = repoData.owner.login;
    const repo = repoData.name;

    // Small delay to ensure git ref is ready after auto_init
    await new Promise((resolve) => setTimeout(resolve, 1500));

    // 2. Commit files sequentially
    const fileEntries = Object.entries(files) as [string, string][];

    for (const [filePath, content] of fileEntries) {
      try {
        const base64Content = Buffer.from(content, 'utf-8').toString('base64');
        const url = `https://api.github.com/repos/${owner}/${repo}/contents/${filePath}`;

        let fileSha: string | undefined;
        try {
          const checkRes = await fetch(url, { headers });
          if (checkRes.ok) {
            const checkJson = (await checkRes.json()) as any;
            fileSha = checkJson.sha;
          }
        } catch (_) {}

        await fetch(url, {
          method: 'PUT',
          headers,
          body: JSON.stringify({
            message: `Add ${filePath} from Portfolify Studio`,
            content: base64Content,
            ...(fileSha ? { sha: fileSha } : {}),
          }),
        });
      } catch (fileErr: any) {
        console.warn(`[GitHub Export] Warning while creating ${filePath}:`, fileErr.message);
      }
    }

    return sendSuccess(res, {
      repoUrl: repoData.html_url,
      repoName: repoData.name,
      fullName: repoData.full_name,
      isPrivate: repoData.private,
      owner,
    });
  } catch (err: any) {
    return err instanceof SecurityError ? sendError(res, err.code, err.message, err.status)
      : sendError(res, 'EXPORT_FAILED', 'Failed to export repository to GitHub', 500);
  }
});

export default router;
