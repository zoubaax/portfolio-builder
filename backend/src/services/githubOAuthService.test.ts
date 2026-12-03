import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { PgDialect } from 'drizzle-orm/pg-core';
import { githubOAuthService } from './githubOAuthService.js';
import { createOAuthState, decryptSecret } from '../utils/crypto.js';

const mocks = vi.hoisted(() => {
  const query: any = {};
  for (const name of ['values', 'onConflictDoNothing', 'where', 'set']) query[name] = vi.fn(() => query);
  query.returning = vi.fn();
  return { query, db: { insert: vi.fn(() => query), delete: vi.fn(() => query), update: vi.fn(() => query) } };
});
vi.mock('../db/index.js', () => ({ db: mocks.db }));

describe('GitHub OAuth service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    for (const [key, value] of Object.entries({ ENCRYPTION_SECRET_KEY: 'test-encryption-secret-at-least-32-chars', OAUTH_STATE_SECRET: 'test-oauth-secret-at-least-32-characters', GITHUB_CLIENT_ID: 'test-client', GITHUB_CLIENT_SECRET: 'test-client-secret', BACKEND_URL: 'https://api.example.com', FRONTEND_URL: 'https://example.com' })) vi.stubEnv(key, value);
    vi.stubGlobal('fetch', vi.fn());
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it('creates a signed state bound to the initiating browser and identity', async () => {
    const result = await githubOAuthService.begin('verified-owner');
    expect(result.browserNonce).toMatch(/^[a-f0-9]{64}$/);
    expect(new URL(result.url).origin).toBe('https://github.com');
    expect(mocks.query.values).toHaveBeenLastCalledWith(expect.objectContaining({ userId: 'verified-owner', stateHash: expect.any(String) }));
    expect(JSON.stringify(mocks.query.values.mock.calls)).not.toContain(new URL(result.url).searchParams.get('state'));
  });

  it('rejects callbacks from another browser before accessing the database or GitHub', async () => {
    const state = createOAuthState('owner', 'original-browser');
    await expect(githubOAuthService.complete('code', state, 'other-browser')).rejects.toMatchObject({ status: 403 });
    expect(mocks.db.delete).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('rejects replayed state before exchanging the code', async () => {
    mocks.query.returning.mockResolvedValueOnce([]);
    await expect(githubOAuthService.complete('code', createOAuthState('owner', 'browser'), 'browser')).rejects.toMatchObject({ status: 403 });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('consumes state once, scopes writes to its verified owner, and encrypts tokens', async () => {
    mocks.query.returning.mockResolvedValueOnce([{ userId: 'owner' }]);
    vi.mocked(fetch).mockResolvedValueOnce({ ok: true, json: async () => ({ access_token: 'private-github-token' }) } as Response)
      .mockResolvedValueOnce({ ok: true, json: async () => ({ login: 'octocat', avatar_url: 'https://github.com/avatar.png' }) } as Response);
    const result = await githubOAuthService.complete('code', createOAuthState('owner', 'browser'), 'browser');
    const write = mocks.query.set.mock.calls[0][0];
    expect(write.githubAccessToken).toMatch(/^enc:/);
    expect(decryptSecret(write.githubAccessToken)).toBe('private-github-token');
    expect(JSON.stringify(result)).not.toContain('private-github-token');
    const dialect = new PgDialect();
    const conditions = mocks.query.where.mock.calls.map(([condition]: any[]) => dialect.sqlToQuery(condition));
    expect(conditions[0].params).toContain('owner');
    expect(conditions[0].sql).toContain('expires_at');
    expect(conditions[1].params).toEqual(['owner']);
  });

  it('does not report success when storing the connection fails', async () => {
    mocks.query.returning.mockResolvedValueOnce([{ userId: 'owner' }]);
    vi.mocked(fetch).mockResolvedValueOnce({ ok: true, json: async () => ({ access_token: 'token' }) } as Response)
      .mockResolvedValueOnce({ ok: true, json: async () => ({ login: 'octocat' }) } as Response);
    mocks.query.where.mockImplementationOnce(() => mocks.query).mockRejectedValueOnce(new Error('database unavailable'));
    await expect(githubOAuthService.complete('code', createOAuthState('owner', 'browser'), 'browser')).rejects.toThrow('database unavailable');
  });

  it('fails closed when configuration is missing', async () => {
    vi.stubEnv('ENCRYPTION_SECRET_KEY', '');
    await expect(githubOAuthService.begin('owner')).rejects.toMatchObject({ status: 503 });
    expect(mocks.db.insert).not.toHaveBeenCalled();
  });
});
