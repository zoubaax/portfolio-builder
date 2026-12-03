import { describe, expect, it } from 'vitest';
import { builderContext, stripPortfolioSecrets } from '../../../shared/portfolioSecurity.js';

describe('portfolio credential boundary', () => {
  it('strips nested credentials without mutating content', () => {
    const original = { sections: [{ data: { title: 'Work', api_key: 'nested-key', githubAccessToken: 'token' } }], aiChatbot: { enabled: true, apiKey: 'bot-key' }, byokGroqKey: 'key' };
    const clean = stripPortfolioSecrets(original);
    expect(JSON.stringify(clean)).not.toMatch(/nested-key|bot-key|token|byokGroqKey/);
    expect(clean.sections[0].data.title).toBe('Work');
    expect(original.aiChatbot.apiKey).toBe('bot-key');
    expect(builderContext(original)).not.toHaveProperty('aiChatbot');
  });
});
