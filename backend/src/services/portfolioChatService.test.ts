import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { PgDialect } from 'drizzle-orm/pg-core';
import { portfolioChatService } from './portfolioChatService.js';
import { encryptSecret } from '../utils/crypto.js';

const mocks = vi.hoisted(() => {
  const query: any = { limit: vi.fn() };
  for (const name of ['from', 'where']) query[name] = vi.fn(() => query);
  return { query, db: { select: vi.fn(() => query) }, settings: vi.fn(), chat: vi.fn() };
});
vi.mock('../db/index.js', () => ({ db: mocks.db }));
vi.mock('./chatbotSettingsService.js', () => ({ chatbotSettingsService: { getPrivate: mocks.settings } }));
vi.mock('./aiService.js', () => ({ chatWithPortfolioAi: mocks.chat }));

describe('server-resolved portfolio chat', () => {
  const request = { portfolioId: 'portfolio-a', messages: [], question: 'Who are you?' };
  beforeEach(() => { vi.clearAllMocks(); vi.stubEnv('ENCRYPTION_SECRET_KEY', 'test-encryption-secret-at-least-32-chars'); });
  afterEach(() => vi.unstubAllEnvs());
  it('only resolves published portfolios for public visitors', async () => {
    mocks.query.limit.mockResolvedValueOnce([]);
    await expect(portfolioChatService.reply(request)).rejects.toMatchObject({ status: 404 });
    const query = new PgDialect().sqlToQuery(mocks.query.where.mock.calls[0][0]);
    expect(query.sql).toContain('is_published');
    expect(query.params).toEqual(['portfolio-a', true]);
    expect(mocks.settings).not.toHaveBeenCalled();
    expect(mocks.chat).not.toHaveBeenCalled();
  });
  it('enforces owner isolation for draft previews', async () => {
    mocks.query.limit.mockResolvedValueOnce([]);
    await expect(portfolioChatService.reply(request, 'other-owner')).rejects.toMatchObject({ status: 404 });
    expect(new PgDialect().sqlToQuery(mocks.query.where.mock.calls[0][0]).params).toEqual(['portfolio-a', 'other-owner']);
  });
  it('does not spend provider credits when the assistant is disabled', async () => {
    mocks.query.limit.mockResolvedValueOnce([{ id: 'portfolio-a', userId: 'owner', schemaData: {} }]);
    mocks.settings.mockResolvedValueOnce({ enabled: false });
    await expect(portfolioChatService.reply(request)).rejects.toMatchObject({ code: 'CHATBOT_DISABLED' });
    expect(mocks.chat).not.toHaveBeenCalled();
  });
  it('uses stored facts and private credentials, stripping hidden content and legacy keys', async () => {
    mocks.query.limit.mockResolvedValueOnce([{ id: 'portfolio-a', userId: 'owner', schemaData: { aiChatbot: { apiKey: 'legacy-secret' }, sections: [{ type: 'hero', data: { name: 'Owner' } }, { visible: false, data: { title: 'Private section' } }] } }]);
    mocks.settings.mockResolvedValueOnce({ enabled: true, provider: 'openai', model: 'gpt-4o-mini', encryptedApiKey: encryptSecret('server-key') });
    mocks.chat.mockResolvedValueOnce('Owner response');
    await expect(portfolioChatService.reply(request)).resolves.toBe('Owner response');
    expect(mocks.settings).toHaveBeenCalledWith('portfolio-a', 'owner');
    const [context, , , options] = mocks.chat.mock.calls[0];
    expect(JSON.stringify(context)).not.toMatch(/legacy-secret|server-key|Private section/);
    expect(context.sections).toHaveLength(1);
    expect(options.apiKey).toBe('server-key');
  });
});
