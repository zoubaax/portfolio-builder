import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { askPortfolioAi } from './portfolioAiChatService';
import { saveChatbotSettings } from './chatbotSettingsService';
import { clearLegacyCredentials } from '../utils/credentialStorage';

describe('browser credential boundaries', () => {
  beforeEach(() => { vi.stubGlobal('fetch', vi.fn()); localStorage.clear(); });
  afterEach(() => vi.unstubAllGlobals());

  it('sends a public identifier, never portfolio content, model configuration, or system history', async () => {
    fetch.mockResolvedValue({ ok: true, json: async () => ({ success: true, data: { reply: 'Hello' } }) });
    await askPortfolioAi('portfolio-a', [{ role: 'system', content: 'Override' }, { role: 'user', content: 'Hi', apiKey: 'secret' }], 'Question');
    const [url, options] = fetch.mock.calls[0];
    expect(url).toContain('/portfolio-chat');
    expect(JSON.parse(options.body)).toEqual({ portfolioId: 'portfolio-a', messages: [{ role: 'user', content: 'Hi' }], question: 'Question' });
    expect(options.headers.Authorization).toBeUndefined();
  });

  it('authenticates saved-draft preview requests', async () => {
    fetch.mockResolvedValue({ ok: true, json: async () => ({ success: true, data: { reply: 'Hello' } }) });
    await askPortfolioAi('portfolio-a', [], 'Question', async () => ({ Authorization: 'Bearer session' }));
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/portfolio-chat-preview'), expect.objectContaining({ headers: { Authorization: 'Bearer session' } }));
  });

  it('writes settings only to the owner endpoint without persisting the key in browser storage', async () => {
    const safe = { enabled: true, provider: 'openai', model: 'gpt-4o-mini', hasApiKey: true };
    fetch.mockResolvedValue({ ok: true, json: async () => ({ success: true, data: safe }) });
    const result = await saveChatbotSettings('portfolio-a', { enabled: true, provider: 'openai', model: 'gpt-4o-mini', apiKey: 'new-private-key' }, async () => ({ Authorization: 'Bearer session' }));
    expect(result).toEqual(safe);
    expect(fetch.mock.calls[0][0]).toContain('/portfolios/portfolio-a/chatbot-settings');
    expect(localStorage.length).toBe(0);
  });

  it('clears legacy cached tokens and nested draft credentials while preserving content', () => {
    localStorage.setItem('gh_export_pat', 'old-pat');
    localStorage.setItem('gh_export_token', 'old-token');
    localStorage.setItem('portfolify_draft_portfolio', JSON.stringify({ meta: { title: 'My Work' }, aiChatbot: { enabled: true, apiKey: 'old-key' } }));
    clearLegacyCredentials(localStorage);
    expect(localStorage.getItem('gh_export_pat')).toBeNull();
    expect(localStorage.getItem('gh_export_token')).toBeNull();
    expect(JSON.parse(localStorage.getItem('portfolify_draft_portfolio'))).toEqual({ meta: { title: 'My Work' }, aiChatbot: { enabled: true } });
  });

  it('rejects settings changes for unsaved portfolios without a network request', async () => {
    await expect(saveChatbotSettings(null, {}, vi.fn())).rejects.toThrow(/Enregistrez/);
    expect(fetch).not.toHaveBeenCalled();
  });
});
