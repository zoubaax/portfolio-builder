import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { PgDialect } from 'drizzle-orm/pg-core';
import { chatbotSettingsService } from './chatbotSettingsService.js';
import { decryptSecret } from '../utils/crypto.js';

const mocks = vi.hoisted(() => {
  const query: any = { limit: vi.fn(), onConflictDoUpdate: vi.fn() };
  for (const name of ['from', 'where', 'values']) query[name] = vi.fn(() => query);
  return { query, db: { select: vi.fn(() => query), insert: vi.fn(() => query) } };
});
vi.mock('../db/index.js', () => ({ db: mocks.db }));

describe('private chatbot settings', () => {
  const settings = { enabled: true, provider: 'openai' as const, model: 'gpt-4o-mini' };
  beforeEach(() => { vi.clearAllMocks(); vi.stubEnv('ENCRYPTION_SECRET_KEY', 'test-encryption-secret-at-least-32-chars'); });
  afterEach(() => vi.unstubAllEnvs());

  it('denies non-owners before reading or writing credentials', async () => {
    mocks.query.limit.mockResolvedValueOnce([]);
    await expect(chatbotSettingsService.save('portfolio-a', 'user-b', { ...settings, apiKey: 'secret' })).rejects.toMatchObject({ status: 404 });
    expect(mocks.db.insert).not.toHaveBeenCalled();
    const query = new PgDialect().sqlToQuery(mocks.query.where.mock.calls[0][0]);
    expect(query.params).toEqual(['portfolio-a', 'user-b']);
  });

  it('encrypts a new key and returns only safe metadata', async () => {
    mocks.query.limit.mockResolvedValueOnce([{ id: 'portfolio-a' }]).mockResolvedValueOnce([]);
    const result = await chatbotSettingsService.save('portfolio-a', 'owner', { ...settings, apiKey: 'private-api-key' });
    const stored = mocks.query.values.mock.calls[0][0];
    expect(stored).toMatchObject({ portfolioId: 'portfolio-a', userId: 'owner' });
    expect(decryptSecret(stored.encryptedApiKey)).toBe('private-api-key');
    expect(result).toEqual({ ...settings, hasApiKey: true });
    expect(JSON.stringify(result)).not.toContain('private-api-key');
    expect(new PgDialect().sqlToQuery(mocks.query.onConflictDoUpdate.mock.calls[0][0].setWhere).params).toEqual(['owner']);
  });

  it.each([
    [{}, 'encrypted-existing-key'],
    [{ removeApiKey: true }, null],
    [{ provider: 'groq', model: 'llama-3.3-70b-versatile' }, null],
  ])('handles key retention/removal/provider changes: %j', async (changes, expectedKey) => {
    mocks.query.limit.mockResolvedValueOnce([{ id: 'portfolio-a' }]).mockResolvedValueOnce([{ provider: 'openai', encryptedApiKey: 'encrypted-existing-key' }]);
    await chatbotSettingsService.save('portfolio-a', 'owner', { ...settings, ...changes } as any);
    expect(mocks.query.values.mock.calls[0][0].encryptedApiKey).toBe(expectedKey);
  });

  it('does not write plaintext if encryption is unconfigured', async () => {
    vi.stubEnv('ENCRYPTION_SECRET_KEY', '');
    mocks.query.limit.mockResolvedValueOnce([{ id: 'portfolio-a' }]).mockResolvedValueOnce([]);
    await expect(chatbotSettingsService.save('portfolio-a', 'owner', { ...settings, apiKey: 'private-key' })).rejects.toMatchObject({ status: 503 });
    expect(mocks.db.insert).not.toHaveBeenCalled();
  });
});
