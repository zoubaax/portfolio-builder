import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { requestBuilderEdit, requestBuilderGenerate } from './builderService';
import { createFreshPortfolio } from '../types/portfolio';

function response(chunks) {
  const encoder = new TextEncoder();
  return { ok: true, body: new ReadableStream({ start(controller) {
    chunks.forEach(chunk => controller.enqueue(encoder.encode(chunk)));
    controller.close();
  } }) };
}

describe('builder transport', () => {
  beforeEach(() => vi.stubGlobal('fetch', vi.fn()));
  afterEach(() => vi.unstubAllGlobals());

  it('sends only the exact first description to generation and rejects failed responses', async () => {
    const generated = createFreshPortfolio('María de la Cruz');
    fetch.mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, data: generated }) });
    const description = 'María de la Cruz, illustration student. No job history.';
    expect(await requestBuilderGenerate({ description, getAuthHeaders: async () => ({ Authorization: 'Bearer session' }) })).toEqual(generated);
    const [url, options] = fetch.mock.calls[0];
    expect(url).toContain('/api/v1/ai/generate');
    expect(JSON.parse(options.body)).toEqual({ description });
    fetch.mockResolvedValueOnce({ ok: false, json: async () => ({ success: false, error: { message: 'Provider unavailable' } }) });
    await expect(requestBuilderGenerate({ description, getAuthHeaders: async () => ({}) })).rejects.toThrow('Provider unavailable');
  });

  it('preserves the exact prompt and image data, excludes credentials, and does not force a provider', async () => {
    const portfolio = createFreshPortfolio('李 小雨', `data:image/png;base64,${'a'.repeat(300)}`);
    portfolio.aiChatbot = { enabled: true, apiKey: 'legacy-secret' };
    const updated = createFreshPortfolio('李 小雨');
    updated.sections[0].data.title = 'Design student';
    const event = `data: ${JSON.stringify({ done: true, updatedPortfolio: updated })}\n\n`;
    fetch.mockResolvedValue(response([event.slice(0, 15), event.slice(15)]));
    const prompt = 'I am a student, not an engineer. Keep my name 李 小雨 and my photo.';
    const result = await requestBuilderEdit({ portfolio, prompt, getAuthHeaders: async () => ({ Authorization: 'Bearer session' }) });
    const body = JSON.parse(fetch.mock.calls[0][1].body);
    expect(body.prompt).toBe(prompt);
    expect(body).not.toHaveProperty('provider');
    expect(body.portfolio.sections[0].data.avatar).toBe(portfolio.sections[0].data.avatar);
    expect(body.portfolio).not.toHaveProperty('aiChatbot');
    expect(JSON.stringify(body)).not.toContain('legacy-secret');
    expect(result.sections[0].data.name).toBe('李 小雨');
    expect(result.sections[0].data.title).toBe('Design student');
  });

  it.each([
    'data: {"error":"Provider unavailable"}\n\n',
    'data: {"chunk":"["}\n\n',
    'data: not-json\n\n',
    'data: {"done":true,"updatedPortfolio":{}}\n\n',
  ])('rejects failed, malformed, or incomplete streams without a fake result: %s', async data => {
    fetch.mockResolvedValue(response([data]));
    const portfolio = createFreshPortfolio();
    const before = structuredClone(portfolio);
    await expect(requestBuilderEdit({ portfolio, prompt: 'Change title', getAuthHeaders: async () => ({}) })).rejects.toThrow();
    expect(portfolio).toEqual(before);
  });

  it('passes a section identifier for actual AI refinement', async () => {
    const portfolio = createFreshPortfolio();
    fetch.mockResolvedValue(response([`data: ${JSON.stringify({ done: true, updatedPortfolio: portfolio })}`]));
    await requestBuilderEdit({ portfolio, prompt: 'Keep this in Arabic', sectionId: 'sec-about', getAuthHeaders: async () => ({}) });
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toMatchObject({ sectionId: 'sec-about', prompt: 'Keep this in Arabic' });
  });
});
