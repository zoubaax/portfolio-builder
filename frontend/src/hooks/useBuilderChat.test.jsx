import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useBuilderChat } from './useBuilderChat';
import { createFreshPortfolio } from '../types/portfolio';

const mocks = vi.hoisted(() => ({ request: vi.fn(), generate: vi.fn() }));
vi.mock('../services/builderService', () => ({ requestBuilderEdit: mocks.request, requestBuilderGenerate: mocks.generate }));

function setup() {
  const args = { portfolio: createFreshPortfolio('Ana María'), chatMessagesRef: { current: [] }, getAuthHeaders: vi.fn(),
    pushState: vi.fn(), persistSession: vi.fn().mockResolvedValue(true) };
  for (const method of ['setChatMessages', 'setIsGenerating', 'setCurrentPrompt', 'setStreamingCode', 'setActiveTasks', 'setActiveTab', 'setHasGeneratedFirstPortfolio']) args[method] = vi.fn();
  return { args, ...renderHook(() => useBuilderChat(args)) };
}

describe('builder chat state transitions', () => {
  beforeEach(() => vi.clearAllMocks());

  it('preserves state and history on failure; never reports or persists invented success', async () => {
    mocks.request.mockRejectedValue(new Error('Provider unavailable'));
    const { result, args } = setup();
    const before = structuredClone(args.portfolio);
    await act(async () => { await result.current('I am a DevOps student'); });
    expect(args.pushState).not.toHaveBeenCalled();
    expect(args.persistSession).not.toHaveBeenCalled();
    expect(args.setHasGeneratedFirstPortfolio).not.toHaveBeenCalled();
    expect(args.portfolio).toEqual(before);
    expect(args.chatMessagesRef.current.at(-1)).toMatchObject({ isLoading: false, text: expect.stringContaining('was not changed') });
    expect(args.setIsGenerating).toHaveBeenLastCalledWith(false);
  });

  it('generates the first portfolio from the exact prompt without sending draft content', async () => {
    const { result, args, rerender } = setup();
    args.isFreshSession = true;
    rerender();
    const generated = createFreshPortfolio('María de la Cruz');
    mocks.generate.mockResolvedValue(generated);
    await act(async () => { await result.current('María de la Cruz, illustration student. No job history.'); });
    expect(mocks.generate).toHaveBeenCalledWith({ description: 'María de la Cruz, illustration student. No job history.', getAuthHeaders: args.getAuthHeaders });
    expect(mocks.request).not.toHaveBeenCalled();
    expect(args.pushState).toHaveBeenCalledWith(expect.objectContaining({
      meta: expect.objectContaining({ title: expect.stringContaining('María de la Cruz') }),
      sections: expect.arrayContaining([
        expect.objectContaining({ type: 'hero', data: expect.objectContaining({ name: 'María de la Cruz' }) }),
        expect.objectContaining({ type: 'about' }),
        expect.objectContaining({ type: 'projects' }),
        expect.objectContaining({ type: 'skills' }),
        expect.objectContaining({ type: 'experience' }),
        expect.objectContaining({ type: 'contact' }),
      ]),
    }));
  });

  it('applies the returned names and project removal without regex overrides or restoration', async () => {
    const { result, args } = setup();
    args.portfolio.sections.find(s => s.type === 'projects').data.projects = [{ title: 'Remove me' }];
    const updated = createFreshPortfolio('李 小雨');
    mocks.request.mockResolvedValue(updated);
    const prompt = 'I am a beginner. Set my name to 李 小雨 and remove all projects.';
    await act(async () => { await result.current(prompt); });
    expect(mocks.request).toHaveBeenCalledWith(expect.objectContaining({ prompt }));
    expect(args.pushState).toHaveBeenCalledWith(updated);
    expect(args.pushState.mock.calls[0][0].sections.find(s => s.type === 'projects').data.projects).toEqual([]);
    expect(args.persistSession).toHaveBeenCalledWith(updated, expect.any(Array), prompt);
  });

  it('does not claim an unchanged document was updated', async () => {
    const { result, args } = setup();
    mocks.request.mockResolvedValue(structuredClone(args.portfolio));
    await act(async () => { await result.current('Clarify'); });
    expect(args.pushState).not.toHaveBeenCalled();
    expect(args.persistSession).not.toHaveBeenCalled();
    expect(args.chatMessagesRef.current.at(-1).text).toContain('No changes');
  });

  it('distinguishes successful generation from a failed save', async () => {
    const { result, args } = setup();
    mocks.request.mockResolvedValue(createFreshPortfolio('Updated name'));
    args.persistSession.mockResolvedValue(false);
    await act(async () => { await result.current('Update name'); });
    expect(args.pushState).toHaveBeenCalledOnce();
    expect(args.chatMessagesRef.current.at(-1).text).toContain('saving failed');
  });

  it('does not fabricate task completion while a provider request is pending', async () => {
    let resolve;
    mocks.request.mockImplementation(() => new Promise(done => { resolve = done; }));
    const { result, args } = setup();
    let request;
    act(() => { request = result.current('Change background'); });
    expect(args.setActiveTasks).toHaveBeenCalledWith([{ id: 'generation', label: 'Processing your request', active: true, done: false }]);
    expect(args.pushState).not.toHaveBeenCalled();
    await act(async () => { resolve(args.portfolio); await request; });
  });

  it('does not overwrite a newer portfolio with an older in-flight generation', async () => {
    let resolve;
    mocks.request.mockImplementation(() => new Promise(done => { resolve = done; }));
    const { result, args, rerender } = setup();
    let request;
    act(() => { request = result.current('Change background'); });
    args.portfolio = createFreshPortfolio('Different session');
    rerender();
    await act(async () => { resolve(createFreshPortfolio('Old generated result')); await request; });
    expect(args.pushState).not.toHaveBeenCalled();
    expect(args.persistSession).not.toHaveBeenCalled();
    expect(args.chatMessagesRef.current.at(-1).text).toContain('portfolio changed');
  });
});
