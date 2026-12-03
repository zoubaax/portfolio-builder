import { beforeEach, describe, expect, it, vi } from 'vitest';
import { aiController } from './aiController.js';
import { SecurityError } from '../utils/securityConfig.js';

const mocks = vi.hoisted(() => ({ edit: vi.fn(), generate: vi.fn(), usage: vi.fn() }));
vi.mock('../services/aiService.js', () => ({ streamAiEdit: mocks.edit, generatePortfolioFromPrompt: mocks.generate, summarizeProjectWithAi: vi.fn(), suggestPalettesForPrompt: vi.fn() }));
vi.mock('../services/imageService.js', () => ({ imageService: {} }));
vi.mock('../services/aiUsageService.js', () => ({ aiUsageService: { recordUsage: mocks.usage }, estimateTokens: () => 1 }));

function response() {
  const res: any = { setHeader: vi.fn(), flushHeaders: vi.fn(), write: vi.fn(), end: vi.fn(), json: vi.fn() };
  res.status = vi.fn(() => res);
  return res;
}

describe('builder controller completion contract', () => {
  beforeEach(() => vi.clearAllMocks());
  it('emits an error without done/success when generation fails', async () => {
    mocks.edit.mockRejectedValue(new SecurityError('INVALID_AI_OUTPUT', 'Invalid update', 502));
    const res = response();
    await aiController.streamChat({ auth: { userId: 'owner' }, body: { portfolio: {}, prompt: 'Change title' } } as any, res);
    const stream = res.write.mock.calls.map(([text]: string[]) => text).join('');
    expect(stream).toContain('Invalid update');
    expect(stream).not.toMatch(/"done"|updatedPortfolio/);
    expect(mocks.usage).toHaveBeenCalledWith(expect.objectContaining({ status: 'error' }));
  });
  it('forwards the section constraint and completes only after a validated result', async () => {
    mocks.edit.mockResolvedValue({ meta: {}, sections: [] });
    const res = response();
    await aiController.streamChat({ auth: { userId: 'owner' }, body: { portfolio: {}, prompt: 'Arabic biography', sectionId: 'about' } } as any, res);
    expect(mocks.edit).toHaveBeenCalledWith({}, 'Arabic biography', expect.any(Object), expect.any(Function), 'about');
    expect(res.write).toHaveBeenCalledWith(expect.stringContaining('"done":true'));
  });
  it('does not return a mock portfolio when initial generation is unconfigured', async () => {
    mocks.generate.mockRejectedValue(new SecurityError('AI_CONFIGURATION_REQUIRED', 'Configure a provider'));
    const res = response();
    await aiController.generateInitial({ auth: { userId: 'owner' }, body: { description: 'My portfolio' } } as any, res);
    expect(res.status).toHaveBeenCalledWith(503);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: false, error: expect.objectContaining({ code: 'AI_CONFIGURATION_REQUIRED' }) }));
  });
});
