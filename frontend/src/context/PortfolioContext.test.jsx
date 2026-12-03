import React from 'react';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PortfolioProvider, usePortfolio } from './PortfolioContext';

const mocks = vi.hoisted(() => ({ navigate: vi.fn(), getToken: vi.fn().mockResolvedValue(null) }));
vi.mock('react-router-dom', () => ({ useNavigate: () => mocks.navigate }));
vi.mock('@clerk/react', () => ({ useAuth: () => ({ getToken: mocks.getToken, userId: null, isSignedIn: false }), useUser: () => ({ user: null }) }));

describe('P1 studio integration', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, json: async () => ({ success: false }) }));
  });
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
  const setup = () => renderHook(() => usePortfolio(), { wrapper: ({ children }) => <PortfolioProvider>{children}</PortfolioProvider> });

  it('starts and adds sections without fabricated personal content', () => {
    const { result } = setup();
    expect(result.current.portfolio.sections.find(s => s.type === 'hero').data.title).toBe('');
    act(() => result.current.addSection('experience'));
    expect(result.current.portfolio.sections.at(-1).data.items).toEqual([]);
    act(() => result.current.addSection('projects'));
    expect(result.current.portfolio.sections.at(-1).data.projects).toEqual([]);
    expect(JSON.stringify(result.current.portfolio)).not.toMatch(/Quantum Ledger|Vanguard|contact@example.com|Alex Vance/);
  });

  it('preserves facts when changing templates or selecting a preset', () => {
    const { result } = setup();
    act(() => result.current.updateSectionField('sec-hero', 'title', 'Étudiante en architecture'));
    const before = result.current.portfolio.sections.map(s => s.data);
    act(() => result.current.applyGlobalTemplate('devops-architect'));
    expect(result.current.portfolio.sections.map(s => s.data)).toEqual(before);
    act(() => result.current.loadPresetPortfolio('designer'));
    expect(result.current.portfolio.sections.map(s => s.data)).toEqual(before);
  });

  it('passes a colorless request directly to the builder and keeps document/undo history unchanged on failure', async () => {
    const { result } = setup();
    const before = result.current.portfolio;
    const history = result.current.history;
    await act(async () => { await result.current.sendChatMessage('I am a design student named 李 小雨. No work experience.'); });
    const request = fetch.mock.calls.find(([url]) => url.includes('/ai/stream-chat'));
    expect(JSON.parse(request[1].body).prompt).toBe('I am a design student named 李 小雨. No work experience.');
    expect(result.current.portfolio).toBe(before);
    expect(result.current.history).toBe(history);
    expect(result.current.chatMessages.at(-1).text).toContain('was not changed');
    expect(fetch.mock.calls.some(([url]) => url.includes('suggest-palettes'))).toBe(false);
  });
});
