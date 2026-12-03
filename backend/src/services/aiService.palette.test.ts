import { beforeEach, describe, expect, it, vi } from 'vitest';
import { suggestPalettesForPrompt } from './aiService.js';

const mocks = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock('openai', () => ({ default: class { chat = { completions: { create: mocks.create } }; } }));

describe('palette suggestions', () => {
  beforeEach(() => mocks.create.mockReset());

  it('does not infer a career or return preset colors when no provider is configured', async () => {
    await expect(suggestPalettesForPrompt('I am a student. Use only dark purple.', { provider: 'byok' }))
      .rejects.toThrow('Palette suggestions require a configured AI provider');
  });

  it('returns supplied palette colors without adding role or contrast claims', async () => {
    const option = { name: 'Violet text', textPrimary: '#ffffff', textSecondary: '#dddddd', accent: '#aa55ee', accentHover: '#9944dd', accentGlow: 'rgba(170,85,238,0.2)', border: 'rgba(255,255,255,0.2)', badge: 'Guaranteed AAA' };
    const palette = { name: 'Violet', bg: '#150020', surface: '#220030', isDark: true, subOptions: [option, { ...option, name: 'Second option' }] };
    mocks.create.mockResolvedValue({ choices: [{ message: { content: JSON.stringify({ detectedRole: 'Senior engineer', questionMessage: 'You are an engineer', palettes: [palette, palette, palette] }) } }] });
    const result = await suggestPalettesForPrompt('I am a student; purple only.', { provider: 'byok', byokKey: 'test-key' });
    expect(result.detectedRole).toBe('');
    expect(result.questionMessage).toBe('');
    expect(result.palettes[0].bg).toBe('#150020');
    expect(result.palettes[0].subOptions[0].badge).toBe('');
    expect(mocks.create.mock.calls[0][0].messages[1].content).toContain('I am a student; purple only.');
  });

  it('rejects incomplete AI palettes instead of inserting unrelated colors', async () => {
    mocks.create.mockResolvedValue({ choices: [{ message: { content: JSON.stringify({ palettes: [{ name: 'Missing colors' }, {}, {}] }) } }] });
    await expect(suggestPalettesForPrompt('Dark purple only', { provider: 'byok', byokKey: 'test-key' }))
      .rejects.toThrow('invalid response');
  });
});
