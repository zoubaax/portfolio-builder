import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PgDialect } from 'drizzle-orm/pg-core';
import { portfolioService } from './portfolioService.js';

const mocks = vi.hoisted(() => {
  const query: any = { limit: vi.fn(), returning: vi.fn(), orderBy: vi.fn() };
  for (const method of ['from', 'where', 'values', 'set', 'onConflictDoNothing']) query[method] = vi.fn(() => query);
  return { query, db: { select: vi.fn(() => query), insert: vi.fn(() => query), update: vi.fn(() => query) }, safe: vi.fn() };
});
vi.mock('../db/index.js', () => ({ db: mocks.db }));
vi.mock('./chatbotSettingsService.js', () => ({ chatbotSettingsService: { getSafe: mocks.safe } }));

const content = { meta: { title: 'Owner content' }, aiChatbot: { apiKey: 'legacy-secret', enabled: true }, sections: [{ data: { api_key: 'nested-secret', bio: 'Keep this biography' } }] };
const history = [{ role: 'user', content: 'Update biography', accessToken: 'history-secret' }];
const record = { id: 'p', userId: 'owner', schemaData: content, chatHistory: history, version: 1 };
const safeSettings = { enabled: false, provider: 'openai', model: 'gpt-4o-mini', hasApiKey: false };
const assertClean = (value: unknown) => expect(JSON.stringify(value)).not.toMatch(/legacy-secret|nested-secret|history-secret/);

describe('portfolio persistence credential boundary', () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.safe.mockResolvedValue(safeSettings); });

  it('sanitizes existing owner records and enforces the tenant query', async () => {
    mocks.query.limit.mockResolvedValueOnce([record]);
    const result = await portfolioService.getPortfolioById('p', 'owner');
    assertClean(result);
    expect(result?.schemaData.aiChatbot).toEqual(safeSettings);
    expect(new PgDialect().sqlToQuery(mocks.query.where.mock.calls[0][0]).params).toEqual(['p', 'owner']);
  });

  it('exposes only the enabled flag publicly and resolves only published records', async () => {
    mocks.query.limit.mockResolvedValueOnce([{ id: 'p', userId: 'owner', schemaData: content }]);
    const result = await portfolioService.getPublishedBySlug('public-slug');
    assertClean(result);
    expect(result).not.toHaveProperty('userId');
    expect(result?.schemaData.aiChatbot).toEqual({ enabled: false });
    expect(new PgDialect().sqlToQuery(mocks.query.where.mock.calls[0][0]).params).toEqual(['public-slug', true]);
  });

  it('removes embedded credentials before inserting the portfolio, history and initial snapshot', async () => {
    mocks.query.returning.mockResolvedValueOnce([{ ...record, chatHistory: [] }]);
    await portfolioService.createPortfolio('owner', { title: 'Title', subdomainSlug: 'slug', schemaData: content, chatHistory: history });
    const writes = mocks.query.values.mock.calls.map(([value]: any[]) => value);
    assertClean(writes);
    expect(writes[1].schemaData.sections[0].data.bio).toBe('Keep this biography');
    expect(writes[1].schemaData).not.toHaveProperty('aiChatbot');
    expect(writes[2].snapshotData).not.toHaveProperty('aiChatbot');
    expect(content.aiChatbot.apiKey).toBe('legacy-secret');
  });

  it('sanitizes updates and revision snapshots while retaining tenant isolation', async () => {
    mocks.query.limit.mockResolvedValueOnce([record]);
    mocks.query.returning.mockResolvedValueOnce([{ ...record, chatHistory: [] }]);
    const result = await portfolioService.updatePortfolio('p', 'owner', { schemaData: content, chatHistory: history });
    assertClean(mocks.query.set.mock.calls);
    assertClean(mocks.query.values.mock.calls);
    assertClean(result);
    for (const [condition] of mocks.query.where.mock.calls) expect(new PgDialect().sqlToQuery(condition).params).toEqual(['p', 'owner']);
  });

  it('rejects an inaccessible owner record before writing and binds rollback to its portfolio', async () => {
    mocks.query.limit.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
    expect(await portfolioService.updatePortfolio('p', 'other-owner', { schemaData: content })).toBeNull();
    expect(mocks.db.update).not.toHaveBeenCalled();
    expect(await portfolioService.rollbackVersion('p', 'owner', 'version-from-other-portfolio')).toBeNull();
    expect(new PgDialect().sqlToQuery(mocks.query.where.mock.calls[1][0]).params).toEqual(['version-from-other-portfolio', 'p', 'owner']);
  });

  it('strips credentials from historical snapshots before returning them', async () => {
    mocks.query.orderBy.mockResolvedValueOnce([{ id: 'version', snapshotData: content }]);
    const result = await portfolioService.getVersions('p', 'owner');
    assertClean(result);
    expect(result[0].snapshotData).not.toHaveProperty('aiChatbot');
    expect(new PgDialect().sqlToQuery(mocks.query.where.mock.calls[0][0]).params).toEqual(['p', 'owner']);
  });
});
