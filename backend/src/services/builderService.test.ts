import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { streamAiEdit, generatePortfolioFromPrompt, getAiClient, summarizeProjectWithAi } from './aiService.js';

const mocks = vi.hoisted(() => ({ create: vi.fn(), client: vi.fn() }));
vi.mock('openai', () => ({ default: class {
  chat = { completions: { create: mocks.create } };
  constructor(options: unknown) { mocks.client(options); }
} }));
vi.mock('dotenv', () => ({ default: { config: vi.fn() } }));

const fixture = () => ({
  meta: { title: 'أمينة بن علي', slug: 'amina', description: '' },
  theme: { id: 'custom', palette: { bg: '#fff', accent: '#123456' } },
  sections: [
    { id: 'hero', type: 'hero', variant: 'minimal-centered', visible: true, data: { name: 'أمينة بن علي', title: 'Étudiante en design', avatar: `data:image/png;base64,${'a'.repeat(600)}` } },
    { id: 'projects', type: 'projects', variant: 'card-grid', visible: true, data: { projects: [{ id: 'p', title: 'Community mural', description: 'Painted a mural', tags: [] }] } },
    { id: 'experience', type: 'experience', variant: 'timeline', visible: true, data: { items: [] } },
  ],
});
function stream(value: unknown) {
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  mocks.create.mockResolvedValueOnce((async function* () {
    for (let index = 0; index < text.length; index += 17) yield { choices: [{ delta: { content: text.slice(index, index + 17) } }] };
  })());
}
const edit = (portfolio: unknown, prompt: string, sectionId?: string) => streamAiEdit(portfolio, prompt, { provider: 'groq' }, vi.fn(), sectionId);

describe('P1 builder request fidelity and failure boundaries', () => {
  beforeEach(() => { vi.clearAllMocks(); vi.stubEnv('GROQ_API_KEY', 'test-provider-key'); });
  afterEach(() => vi.unstubAllEnvs());

  it('fails explicitly without a provider instead of inventing an initial portfolio or simulated edit', async () => {
    vi.stubEnv('GROQ_API_KEY', '');
    const onChunk = vi.fn();
    await expect(streamAiEdit(fixture(), 'Cloud student', { provider: 'groq' }, onChunk)).rejects.toMatchObject({ code: 'AI_CONFIGURATION_REQUIRED' });
    await expect(generatePortfolioFromPrompt('Cloud student', { provider: 'groq' })).rejects.toMatchObject({ code: 'AI_CONFIGURATION_REQUIRED' });
    expect(onChunk).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it('does not silently replace an explicitly selected unconfigured provider with Groq', () => {
    vi.stubEnv('MISTRAL_API_KEY', '');
    expect(getAiClient({ provider: 'mistral' })).toBeNull();
    expect(mocks.client).not.toHaveBeenCalled();
  });

  it('uses the current NVIDIA model when no model override is configured', () => {
    vi.stubEnv('NVIDIA_API_KEY', 'test-provider-key');
    vi.stubEnv('NVIDIA_MODEL', '');
    expect(getAiClient({ provider: 'nvidia' })?.model).toBe('nvidia/nemotron-3.5-bolt-e4b');
    expect(mocks.client).toHaveBeenCalledWith(expect.objectContaining({ baseURL: 'https://integrate.api.nvidia.com/v1' }));
  });

  it.each(['Je suis étudiante, pas ingénieure. Garde mon nom : أمينة بن علي.', 'I am a beginner learning Kubernetes. No employment or metrics.', 'Use only ivory and red. Keep my Spanish text.'])('passes the exact request without inferred roles or forced palettes: %s', async request => {
    stream([]);
    const before = fixture();
    expect(await edit(before, request)).toEqual(before);
    const messages = mocks.create.mock.calls[0][0].messages;
    const payload = JSON.parse(messages[1].content);
    expect(payload.request).toBe(request);
    expect(payload.portfolio.sections[0].data.name).toBe('أمينة بن علي');
    expect(messages[0].content).toContain('Missing facts stay empty');
    expect(messages[0].content).toContain('/sections/{sectionIndex}/data/projects/{projectIndex}');
    expect(payload.sectionPaths[1]).toEqual({ id: 'projects', type: 'projects', path: '/sections/1/data' });
    expect(messages[0].content).not.toMatch(/2-3 realistic career milestones|set hero title to|world.s premier/);
  });

  it('preserves biography, projects and full image data during a design-only patch', async () => {
    stream([{ op: 'replace', path: '/theme/palette/bg', value: '#ffff00' }]);
    const before = fixture();
    const after = await edit(before, 'Change the background to yellow only');
    expect(after.sections).toEqual(before.sections);
    expect(after.theme.palette.bg).toBe('#ffff00');
    expect(before.theme.palette.bg).toBe('#fff');
    expect(JSON.stringify(mocks.create.mock.calls)).not.toContain('a'.repeat(600));
  });

  it('can edit legacy list shapes without reviving an explicitly cleared list', async () => {
    const before: any = fixture();
    before.sections[1].data = { items: [{ title: 'Existing sculpture', tags: [] }] };
    stream([{ op: 'replace', path: '/theme/palette/bg', value: '#000' }]);
    const result = await edit(before, 'Use black');
    expect(result.sections[1].data.projects).toEqual([{ title: 'Existing sculpture', tags: [] }]);
    expect(result.sections[1].data).not.toHaveProperty('items');
    before.sections[1].data.projects = [];
    stream([]);
    expect((await edit(before, 'Keep current content')).sections[1].data.projects).toEqual([]);
  });

  it('allows explicit non-GitHub project additions, edits, and deletion without restoring old projects', async () => {
    const before = fixture();
    stream([{ op: 'add', path: '/sections/1/data/projects/-', value: { title: 'Library poster', tags: [], description: 'A poster for my local library' } }]);
    const added = await edit(before, 'Add my Library poster: a poster for my local library');
    expect((added.sections[1].data.projects as any[])[1].title).toBe('Library poster');
    stream([{ op: 'replace', path: '/sections/1/data/projects/0/title', value: 'Neighborhood mural' }]);
    const renamed = await edit(added, 'Rename Community mural to Neighborhood mural');
    expect((renamed.sections[1].data.projects as any[])[0].title).toBe('Neighborhood mural');
    stream([{ op: 'remove', path: '/sections/1/data/projects/0' }]);
    const removed = await edit(renamed, 'Remove Neighborhood mural');
    expect(removed.sections[1].data.projects).toHaveLength(1);
    expect(JSON.stringify(removed)).not.toContain('Neighborhood mural');
  });

  it.each(['not json', '{}', [{ op: 'replace', path: '/theme/palette/bg', value: '#000' }, { op: 'remove', path: '/missing' }], [{ op: 'replace', path: '/sections', value: 'wrong shape' }], [{ op: 'add', path: '/__proto__/polluted', value: true }]])('rejects malformed or partially invalid output atomically: %j', async output => {
    const before = fixture();
    const copy = structuredClone(before);
    stream(output);
    await expect(edit(before, 'Update')).rejects.toMatchObject({ code: 'INVALID_AI_OUTPUT' });
    expect(before).toEqual(copy);
    expect(({} as any).polluted).toBeUndefined();
  });

  it('allows only the selected section during refinement', async () => {
    stream([{ op: 'replace', path: '/sections/0/data/title', value: 'Étudiante en design graphique' }]);
    expect((await edit(fixture(), 'Clarify my title', 'hero')).sections[0].data.title).toBe('Étudiante en design graphique');
    stream([{ op: 'replace', path: '/theme/palette/bg', value: '#000' }]);
    await expect(edit(fixture(), 'Clarify my title', 'hero')).rejects.toMatchObject({ code: 'INVALID_AI_OUTPUT' });
  });

  it('rejects truncated asset references and incomplete streams without replacing the source', async () => {
    stream([{ op: 'replace', path: '/sections/0/data/avatar', value: '[ASSET_OMITTED]' }]);
    await expect(edit(fixture(), 'Change color')).rejects.toMatchObject({ code: 'INVALID_AI_OUTPUT' });
    mocks.create.mockResolvedValueOnce((async function* () { yield { choices: [{ delta: { content: '[{' } }] }; throw new Error('Connection lost'); })());
    await expect(edit(fixture(), 'Change color')).rejects.toThrow('Connection lost');
  });

  it('requests a document for initial generation, accepts empty facts, and never substitutes a mock on invalid output', async () => {
    const expected = fixture();
    mocks.create.mockResolvedValueOnce({ choices: [{ message: { content: JSON.stringify(expected) } }] });
    expect(await generatePortfolioFromPrompt('My exact profile', { provider: 'groq' })).toEqual(expected);
    expect(mocks.create.mock.calls[0][0].messages[0].content).toContain('Return one complete portfolio document');
    expect(mocks.create.mock.calls[0][0].messages[0].content).toContain('Never output [ASSET_OMITTED]');
    mocks.create.mockResolvedValueOnce({ choices: [{ message: { content: '[]' } }] });
    await expect(generatePortfolioFromPrompt('My exact profile', { provider: 'groq' })).rejects.toMatchObject({ code: 'INVALID_AI_OUTPUT' });
  });

  it('keeps unavailable repository summaries factual without fabricated certification or metrics', async () => {
    vi.stubEnv('GROQ_API_KEY', '');
    expect(await summarizeProjectWithAi({ name: 'my-project' }, { provider: 'groq' })).toMatchObject({ title: 'My Project', description: '', tags: [], metrics: '' });
  });

  it('prioritizes NVIDIA first when no provider is specified even if DEFAULT_AI_PROVIDER is groq', async () => {
    vi.stubEnv('DEFAULT_AI_PROVIDER', 'groq');
    vi.stubEnv('NVIDIA_API_KEY', 'nvapi-test');
    vi.stubEnv('MISTRAL_API_KEY', 'mistral-test');
    vi.stubEnv('GROQ_API_KEY', 'groq-test');
    vi.stubEnv('NVIDIA_MODEL', '');

    expect(getAiClient()?.provider).toBe('nvidia');
    expect(getAiClient()?.model).toBe('nvidia/nemotron-3.5-bolt-e4b');
  });

  it('automatically fails over from NVIDIA to Mistral and Groq when upstream providers fail', async () => {
    vi.stubEnv('DEFAULT_AI_PROVIDER', 'groq');
    vi.stubEnv('NVIDIA_API_KEY', 'nvapi-test');
    vi.stubEnv('MISTRAL_API_KEY', 'mistral-test');
    vi.stubEnv('GROQ_API_KEY', 'groq-test');

    const expected = fixture();
    mocks.create
      .mockRejectedValueOnce(new Error('404 NVIDIA model unavailable'))
      .mockRejectedValueOnce(new Error('429 Mistral rate limit'))
      .mockResolvedValueOnce({ choices: [{ message: { content: JSON.stringify(expected) } }] });

    const usedProviders: string[] = [];
    const result = await generatePortfolioFromPrompt('Build my portfolio', {
      onProviderSelected: ({ provider }) => usedProviders.push(provider),
    });

    expect(result).toEqual(expected);
    expect(usedProviders).toEqual(['nvidia', 'mistral', 'groq']);
    expect(mocks.create).toHaveBeenCalledTimes(3);
  });

  it('automatically fails over during streamAiEdit and succeeds on the first working provider', async () => {
    vi.stubEnv('NVIDIA_API_KEY', 'nvapi-test');
    vi.stubEnv('MISTRAL_API_KEY', 'mistral-test');
    vi.stubEnv('GROQ_API_KEY', '');

    mocks.create.mockRejectedValueOnce(new Error('NVIDIA timeout'));
    stream([{ op: 'replace', path: '/theme/palette/bg', value: '#111111' }]);

    const usedProviders: string[] = [];
    const result = await streamAiEdit(
      fixture(),
      'Darken background',
      { onProviderSelected: ({ provider }) => usedProviders.push(provider) },
      vi.fn()
    );

    expect(result.theme.palette.bg).toBe('#111111');
    expect(usedProviders).toEqual(['nvidia', 'mistral']);
  });
});
