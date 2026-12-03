import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PgDialect } from 'drizzle-orm/pg-core';
import { githubCredentialService } from './githubCredentialService.js';
import { decryptSecret } from '../utils/crypto.js';

const mocks = vi.hoisted(() => {
  const query: any = { onConflictDoUpdate: vi.fn() };
  query.values = vi.fn(() => query);
  return { query, insert: vi.fn(() => query) };
});
vi.mock('../db/index.js', () => ({ db: { insert: mocks.insert } }));

describe('personal GitHub credential storage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('ENCRYPTION_SECRET_KEY', 'test-encryption-secret-at-least-32-chars');
    vi.stubGlobal('fetch', vi.fn());
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  it('fails closed before network access when encryption is unavailable', async () => {
    vi.stubEnv('ENCRYPTION_SECRET_KEY', '');
    await expect(githubCredentialService.savePersonalToken('owner', 'private-token')).rejects.toMatchObject({ status: 503 });
    expect(fetch).not.toHaveBeenCalled();
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it('does not store rejected credentials', async () => {
    vi.mocked(fetch).mockResolvedValueOnce({ ok: false } as Response);
    await expect(githubCredentialService.savePersonalToken('owner', 'private-token')).rejects.toMatchObject({ code: 'GITHUB_TOKEN_INVALID' });
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it('encrypts credentials and scopes the upsert to the verified owner', async () => {
    vi.mocked(fetch).mockResolvedValueOnce({ ok: true, json: async () => ({ login: 'octocat' }) } as Response);
    await githubCredentialService.savePersonalToken('verified-owner', 'private-token');
    const value = mocks.query.values.mock.calls[0][0];
    expect(value.id).toBe('verified-owner');
    expect(value.githubAccessToken).toMatch(/^enc:/);
    expect(decryptSecret(value.githubAccessToken)).toBe('private-token');
    const update = mocks.query.onConflictDoUpdate.mock.calls[0][0];
    expect(new PgDialect().sqlToQuery(update.setWhere).params).toEqual(['verified-owner']);
    expect(JSON.stringify(mocks.query.values.mock.calls)).not.toContain('private-token');
  });
});
