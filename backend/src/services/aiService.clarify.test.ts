import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clarifyBuilderRequest } from './aiService.js';

const mocks = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock('openai', () => ({ default: class { chat = { completions: { create: mocks.create } }; } }));

describe('clarifyBuilderRequest', () => {
  beforeEach(() => mocks.create.mockReset());

  it('throws when no provider is configured', async () => {
    await expect(clarifyBuilderRequest({ prompt: 'make it gray' }, { provider: 'byok' }))
      .rejects.toThrow('Clarification requires a configured AI provider');
  });

  it('returns clarifying options for an ambiguous request like "make it gray"', async () => {
    mocks.create.mockResolvedValue({
      choices: [{
        message: {
          content: JSON.stringify({
            status: 'clarify',
            questionMessage: 'What would you like to make gray?',
            stepType: 'target',
            offerGithubImport: false,
            options: [
              { id: 'bg', label: 'Page Background', value: 'page background (theme.palette.bg)', iconKey: 'bg' },
              { id: 'text', label: 'Text Color', value: 'text color (textPrimary / textSecondary)', iconKey: 'text' },
              { id: 'surface', label: 'Cards & Surface', value: 'cards and surface (theme.palette.surface)', iconKey: 'surface' },
              { id: 'theme', label: 'Entire Theme', value: 'entire monochrome gray theme', iconKey: 'theme' },
            ],
          }),
        },
      }],
    });

    const result = await clarifyBuilderRequest(
      { prompt: 'make it gray', isFreshSession: false },
      { provider: 'byok', byokKey: 'test-key' }
    );

    expect(result.status).toBe('clarify');
    expect(result.questionMessage).toBe('What would you like to make gray?');
    expect(result.stepType).toBe('target');
    expect(result.options).toHaveLength(4);
    expect(result.options?.[0]?.id).toBe('bg');
  });

  it('returns ready with refinedPrompt when request is unambiguous', async () => {
    mocks.create.mockResolvedValue({
      choices: [{
        message: {
          content: JSON.stringify({
            status: 'ready',
            refinedPrompt: 'Change the page background (theme.palette.bg) to ivory (#fffff0).',
          }),
        },
      }],
    });

    const result = await clarifyBuilderRequest(
      { prompt: 'Make the background ivory', isFreshSession: false },
      { provider: 'byok', byokKey: 'test-key' }
    );

    expect(result.status).toBe('ready');
    expect(result.refinedPrompt).toContain('ivory');
  });

  it('rejects invalid clarification responses', async () => {
    mocks.create.mockResolvedValue({
      choices: [{ message: { content: JSON.stringify({ status: 'clarify', options: [] }) } }],
    });

    await expect(
      clarifyBuilderRequest({ prompt: 'make it gray' }, { provider: 'byok', byokKey: 'test-key' })
    ).rejects.toThrow('incomplete options');
  });

  it('strips placeholder "Other"/"Autre" answers from conversationHistory and marks "Other" options with isCustom', async () => {
    mocks.create.mockResolvedValue({
      choices: [{
        message: {
          content: JSON.stringify({
            status: 'clarify',
            questionMessage: 'What is your role?',
            stepType: 'role',
            options: [
              { id: 'fullstack', label: 'Full-Stack Developer', value: 'Full-Stack Developer', iconKey: 'fullstack' },
              { id: 'other', label: 'Other...', value: 'other', iconKey: 'custom' },
              { id: 'other_shade', label: 'Autre nuance...', value: 'autre_nuance' },
              { id: 'opt-custom', label: 'Other (please specify)', value: 'custom' },
            ],
          }),
        },
      }],
    });

    const result = await clarifyBuilderRequest(
      {
        prompt: 'create a portfolio',
        isFreshSession: true,
        conversationHistory: [
          { question: 'What is your role?', answer: 'Other' },
          { question: 'Which style?', answer: 'Autre...' },
        ],
      },
      { provider: 'byok', byokKey: 'test-key' }
    );

    const sentPayload = JSON.parse(mocks.create.mock.calls[0][0].messages[1].content);
    expect(sentPayload.conversationHistory).toEqual([]);
    expect(result.options?.find(o => o.id === 'other')?.isCustom).toBe(true);
    expect(result.options?.find(o => o.id === 'other_shade')?.isCustom).toBe(true);
    expect(result.options?.find(o => o.id === 'opt-custom')?.isCustom).toBe(true);
    expect(result.options?.find(o => o.id === 'fullstack')?.isCustom).toBeUndefined();
  });

  it('locks language in the payload sent to the LLM across follow-up steps', async () => {
    mocks.create.mockResolvedValue({
      choices: [{
        message: {
          content: JSON.stringify({
            status: 'clarify',
            questionMessage: 'Quelle palette souhaitez-vous ?',
            stepType: 'color',
            options: [
              { id: 'light', label: 'Blanc Pur', value: 'Blanc Pur' },
              { id: 'other', label: 'Autre...', value: 'other', isCustom: true },
            ],
          }),
        },
      }],
    });

    await clarifyBuilderRequest(
      {
        prompt: 'je veux créer un portfolio',
        isFreshSession: true,
        conversationHistory: [{ question: 'Quel est votre profil ?', answer: 'AI Engineer' }],
      },
      { provider: 'byok', byokKey: 'test-key' }
    );

    const systemMsg = mocks.create.mock.calls[0][0].messages[0].content;
    const sentPayload = JSON.parse(mocks.create.mock.calls[0][0].messages[1].content);
    expect(sentPayload.lockedLanguage).toBe('fr');
    expect(systemMsg).toContain('SKIP role');
    expect(systemMsg).toContain('French');
  });
});
