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
    const request = fetch.mock.calls.find(([url]) => url.includes('/ai/generate'));
    expect(JSON.parse(request[1].body).description).toBe('I am a design student named 李 小雨. No work experience.');
    expect(fetch.mock.calls.some(([url]) => url.includes('/ai/stream-chat'))).toBe(false);
    expect(result.current.portfolio).toBe(before);
    expect(result.current.history).toBe(history);
    expect(result.current.chatMessages.at(-1).text).toContain('was not changed');
    expect(fetch.mock.calls.some(([url]) => url.includes('suggest-palettes'))).toBe(false);
  });

  it('edits a manually changed draft instead of replacing it with initial generation', async () => {
    const { result } = setup();
    act(() => result.current.updateSectionField('sec-hero', 'title', 'Student illustrator'));
    await act(async () => { await result.current.sendChatMessage('Make the background ivory'); });
    expect(fetch.mock.calls.some(([url]) => url.includes('/ai/stream-chat'))).toBe(true);
    expect(fetch.mock.calls.some(([url]) => url.includes('/ai/generate'))).toBe(false);
  });

  it('keeps an untouched new draft eligible for initial generation after reload', async () => {
    const first = setup();
    first.unmount();
    expect(localStorage.getItem('portfolify_draft_portfolio')).toBeTruthy();
    const { result } = setup();
    await act(async () => { await result.current.sendChatMessage('A portfolio for a ceramic artist'); });
    expect(fetch.mock.calls.some(([url]) => url.includes('/ai/generate'))).toBe(true);
  });

  it('loads the server version even when a cached draft has the same portfolio ID', async () => {
    const first = setup();
    first.unmount();
    localStorage.setItem('portfolify_active_portfolio_id', 'portfolio-123');
    fetch.mockImplementation(async (url) => ({
      ok: true,
      json: async () => url.endsWith('/api/v1/portfolios/portfolio-123')
        ? { success: true, data: { id: 'portfolio-123', schemaData: { ...JSON.parse(localStorage.getItem('portfolify_draft_portfolio')), meta: { title: 'Server title' } } } }
        : { success: true, data: [] },
    }));
    const { result } = setup();
    await act(async () => { await result.current.loadPortfolioSession('portfolio-123'); });
    expect(fetch.mock.calls.some(([url]) => url.endsWith('/api/v1/portfolios/portfolio-123'))).toBe(true);
    expect(result.current.portfolio.meta.title).toBe('Server title');
  });

  it('asks clarifying button options for ambiguous requests like "make it gray" before mutating the portfolio', async () => {
    const { result } = setup();
    const before = result.current.portfolio;
    await act(async () => { await result.current.sendChatMessage('make it gray'); });

    expect(fetch.mock.calls.some(([url]) => url.includes('/ai/stream-chat'))).toBe(false);
    expect(fetch.mock.calls.some(([url]) => url.includes('/ai/generate'))).toBe(false);
    expect(result.current.portfolio).toBe(before);

    const lastMsg = result.current.chatMessages.at(-1);
    expect(lastMsg.type).toBe('interactive_step');
    expect(lastMsg.stepType).toBe('target');
    expect(lastMsg.options.map(o => o.id)).toEqual(expect.arrayContaining(['bg', 'surface', 'text', 'accent', 'theme']));
  });

  it('walks through multi-step clarification (target -> shade) and executes once context is complete', async () => {
    const { result } = setup();
    act(() => result.current.updateSectionField('sec-hero', 'title', 'Developer'));

    await act(async () => { await result.current.sendChatMessage('make it gray'); });
    const targetMsg = result.current.chatMessages.at(-1);
    expect(targetMsg.stepType).toBe('target');

    const bgOption = targetMsg.options.find(o => o.id === 'bg');
    await act(async () => { await result.current.handleSelectStepOption(targetMsg.id, 1, bgOption); });

    const shadeMsg = result.current.chatMessages.at(-1);
    expect(shadeMsg.stepType).toBe('shade');
    expect(shadeMsg.options.some(o => o.colorSwatch === '#f1f5f9')).toBe(true);

    const softGray = shadeMsg.options.find(o => o.id === 'gray-soft');
    await act(async () => { await result.current.handleSelectStepOption(shadeMsg.id, 2, softGray); });

    const streamCall = fetch.mock.calls.find(([url]) => url.includes('/ai/stream-chat'));
    expect(streamCall).toBeTruthy();
    expect(JSON.parse(streamCall[1].body).prompt).toContain('theme.palette.bg');
    expect(JSON.parse(streamCall[1].body).prompt).toContain('#f1f5f9');
  });

  it('starts the multi-step wizard for a generic "create a portfolio" request', async () => {
    const { result } = setup();
    await act(async () => { await result.current.sendChatMessage('create a portfolio'); });

    const roleMsg = result.current.chatMessages.at(-1);
    expect(roleMsg.type).toBe('interactive_step');
    expect(roleMsg.stepType).toBe('role');
    expect(roleMsg.options.length).toBeGreaterThanOrEqual(4);

    await act(async () => { await result.current.handleSelectStepOption(roleMsg.id, 1, roleMsg.options[0]); });
    const colorMsg = result.current.chatMessages.at(-1);
    expect(colorMsg.stepType).toBe('color');

    await act(async () => {
      await result.current.handleSelectStepOption(colorMsg.id, 2, { baseName: 'Pure Minimalist White', bg: '#ffffff', surface: '#f8fafc', textPrimary: '#0f172a', textSecondary: '#475569', accent: '#2563eb' });
    });
    const identityMsg = result.current.chatMessages.at(-1);
    expect(identityMsg.stepType).toBe('identity');

    const proceedOpt = identityMsg.options.find(o => o.id === 'proceed-structure');
    await act(async () => { await result.current.handleSelectStepOption(identityMsg.id, 3, proceedOpt); });

    const genCall = fetch.mock.calls.find(([url]) => url.includes('/ai/generate'));
    expect(genCall).toBeTruthy();
    expect(JSON.parse(genCall[1].body).description).toContain('Full-Stack Developer');
  });

  it('skips role for partially-specified creation and locks language across steps', async () => {
    const { result } = setup();
    await act(async () => {
      await result.current.sendChatMessage('my name is amine im ai engineer and i want to build a portfolio');
    });

    const colorMsg = result.current.chatMessages.at(-1);
    expect(colorMsg.stepType).toBe('color');
    expect(colorMsg.language).toBe('en');

    await act(async () => {
      await result.current.handleSelectStepOption(colorMsg.id, 1, {
        baseName: 'Pure Minimalist White',
        bg: '#ffffff',
        surface: '#f8fafc',
        textPrimary: '#0f172a',
        textSecondary: '#475569',
        accent: '#2563eb',
      });
    });

    const genCall = fetch.mock.calls.find(([url]) => url.includes('/ai/generate'));
    expect(genCall).toBeTruthy();
    expect(JSON.parse(genCall[1].body).description).toContain('amine');
    expect(JSON.parse(genCall[1].body).description).toContain('hero, about, projects, skills, experience, contact');
  });

  it('locks French language across follow-up steps even when an option value is in English', async () => {
    const { result } = setup();
    await act(async () => { await result.current.sendChatMessage('je veux créer un portfolio'); });

    const roleMsg = result.current.chatMessages.at(-1);
    expect(roleMsg.stepType).toBe('role');
    expect(roleMsg.language).toBe('fr');

    await act(async () => {
      await result.current.handleSelectStepOption(roleMsg.id, 1, {
        id: 'custom-role',
        label: 'AI Engineer',
        value: 'AI Engineer',
        isCustomValue: true,
      });
    });

    const colorMsg = result.current.chatMessages.at(-1);
    expect(colorMsg.stepType).toBe('color');
    expect(colorMsg.language).toBe('fr');
    expect(colorMsg.questionMessage).toContain('palette');
  });

  it('handles incomplete content additions ("add a project", "add skills") on existing portfolios', async () => {
    const { result } = setup();
    act(() => result.current.updateSectionField('sec-hero', 'title', 'Developer'));

    await act(async () => { await result.current.sendChatMessage('add a project'); });
    const projectMsg = result.current.chatMessages.at(-1);
    expect(projectMsg.stepType).toBe('content');
    expect(projectMsg.options.map(o => o.id)).toEqual(expect.arrayContaining(['import-github', 'describe-project', 'empty-project']));

    await act(async () => { await result.current.sendChatMessage('cancel'); });
    await act(async () => { await result.current.sendChatMessage('add skills'); });
    const skillsMsg = result.current.chatMessages.at(-1);
    expect(skillsMsg.stepType).toBe('content');
    expect(skillsMsg.options.map(o => o.id)).toEqual(expect.arrayContaining(['enter-skills', 'empty-skills']));
  });

  it('preserves already-answered clarification steps when user clicks Apply as-is (skip) on a later step, and allows cancelling via chat', async () => {
    const { result } = setup();
    act(() => result.current.updateSectionField('sec-hero', 'title', 'Developer'));

    await act(async () => { await result.current.sendChatMessage('make it gray'); });
    const targetMsg = result.current.chatMessages.at(-1);
    const bgOption = targetMsg.options.find(o => o.id === 'bg');
    await act(async () => { await result.current.handleSelectStepOption(targetMsg.id, 1, bgOption); });

    const shadeMsg = result.current.chatMessages.at(-1);
    expect(shadeMsg.stepType).toBe('shade');

    // Double-click guard: clicking resolved targetMsg again should be a no-op
    await act(async () => { await result.current.handleSelectStepOption(targetMsg.id, 1, bgOption); });

    await act(async () => { await result.current.handleSkipPalette(shadeMsg.id, shadeMsg.originalPrompt); });
    const streamCall = fetch.mock.calls.find(([url]) => url.includes('/ai/stream-chat'));
    expect(streamCall).toBeTruthy();
    expect(JSON.parse(streamCall[1].body).prompt).toContain('theme.palette.bg');

    // Cancelling a pending clarification card via chat
    await act(async () => { await result.current.sendChatMessage('make it blue'); });
    const blueTargetMsg = result.current.chatMessages.at(-1);
    expect(blueTargetMsg.isResolved).toBe(false);
    await act(async () => { await result.current.sendChatMessage('cancel'); });
    expect(result.current.chatMessages.find(m => m.id === blueTargetMsg.id).isResolved).toBe(true);
  });

  it('enforces the interactive wizard for "i want to build a portfolio" even if /ai/clarify returns ready', async () => {
    fetch.mockImplementation(async (url) => ({
      ok: true,
      json: async () => url.includes('/ai/clarify')
        ? { success: true, data: { status: 'ready', refinedPrompt: 'i want to build a portfolio' } }
        : { success: false },
    }));

    const { result } = setup();
    await act(async () => { await result.current.sendChatMessage('i want to build a portfolio'); });
    const roleMsg = result.current.chatMessages.at(-1);
    expect(roleMsg.type).toBe('interactive_step');
    expect(roleMsg.stepType).toBe('role');
  });

  it('never resolves a clarification card with placeholder "Other" and accepts custom user text instead', async () => {
    const { result } = setup();
    await act(async () => { await result.current.sendChatMessage('create a portfolio'); });
    const roleMsg = result.current.chatMessages.at(-1);
    expect(roleMsg.stepType).toBe('role');

    const otherOpt = roleMsg.options.find(o => o.id === 'other');
    expect(otherOpt).toBeTruthy();

    // Selecting raw "Other" option or typing "Other" in chat must NOT resolve the card
    await act(async () => { await result.current.handleSelectStepOption(roleMsg.id, 1, otherOpt); });
    expect(result.current.chatMessages.find(m => m.id === roleMsg.id).isResolved).toBe(false);

    await act(async () => { await result.current.sendChatMessage('Other'); });
    expect(result.current.chatMessages.find(m => m.id === roleMsg.id).isResolved).toBe(false);

    // Submitting a concrete custom answer resolves the card and advances to the color step
    await act(async () => {
      await result.current.handleSelectStepOption(roleMsg.id, 1, {
        id: 'custom-role',
        label: 'Robotics Engineer',
        value: 'Robotics Engineer',
        isCustomValue: true,
      });
    });

    const resolvedRole = result.current.chatMessages.find(m => m.id === roleMsg.id);
    expect(resolvedRole.isResolved).toBe(true);
    expect(resolvedRole.selectedOption).toBe('Robotics Engineer');
    expect(result.current.chatMessages.at(-1).stepType).toBe('color');
  });

  it('forwards locked language to /ai/clarify and prevents backend from re-asking role or repeating answered steps', async () => {
    let clarifyCallCount = 0;
    fetch.mockImplementation(async (url) => {
      if (url.includes('/api/v1/ai/clarify')) {
        clarifyCallCount += 1;
        if (clarifyCallCount === 1) {
          // Backend mistakenly tries to ask role even though prompt already specifies "ai engineer"
          return {
            ok: true,
            json: async () => ({
              success: true,
              data: {
                status: 'clarify',
                stepType: 'role',
                questionMessage: 'What is your role?',
                options: [{ id: 'ai', label: 'AI Engineer', value: 'AI Engineer' }],
              },
            }),
          };
        }
        // Backend mistakenly repeats already-answered "color" step
        return {
          ok: true,
          json: async () => ({
            success: true,
            data: {
              status: 'clarify',
              stepType: 'color',
              questionMessage: 'Which color?',
              options: [{ id: 'light', label: 'Light', value: 'light' }],
            },
          }),
        };
      }
      return { ok: false, json: async () => ({ success: false }) };
    });

    const { result } = setup();
    await act(async () => {
      await result.current.sendChatMessage('my name is amine im ai engineer and i want to build a portfolio');
    });

    const firstClarify = fetch.mock.calls.find(([url]) => url.includes('/api/v1/ai/clarify'));
    expect(JSON.parse(firstClarify[1].body).language).toBe('en');

    // Should have skipped role and asked color instead
    const colorMsg = result.current.chatMessages.at(-1);
    expect(colorMsg.stepType).toBe('color');

    await act(async () => {
      await result.current.handleSelectStepOption(colorMsg.id, 1, {
        baseName: 'Pure Minimalist White',
        bg: '#ffffff',
        surface: '#f8fafc',
        textPrimary: '#0f172a',
        textSecondary: '#475569',
        accent: '#2563eb',
      });
    });

    // Should NOT repeat color; should proceed directly to generation with all mandatory sections
    const genCall = fetch.mock.calls.find(([url]) => url.includes('/ai/generate'));
    expect(genCall).toBeTruthy();
    expect(JSON.parse(genCall[1].body).description).toContain('hero, about, projects, skills, experience, contact');
  });

  it('switches viewMode to projects when clicking Import from GitHub on add-project clarification', async () => {
    const { result } = setup();
    act(() => result.current.updateSectionField('sec-hero', 'title', 'Developer'));

    await act(async () => { await result.current.sendChatMessage('add a project'); });
    const projectMsg = result.current.chatMessages.at(-1);
    const importOpt = projectMsg.options.find(o => o.id === 'import-github');

    await act(async () => { await result.current.handleSelectStepOption(projectMsg.id, 1, importOpt); });
    expect(result.current.viewMode).toBe('projects');
    expect(result.current.chatMessages.find(m => m.id === projectMsg.id).isResolved).toBe(true);
  });

  it('normalizes generated initial portfolio with split-portrait photo slot, non-empty CTA buttons, and all 6 sections', async () => {
    fetch.mockImplementation(async (url) => {
      if (url.includes('/api/v1/ai/generate')) {
        return {
          ok: true,
          json: async () => ({
            success: true,
            data: {
              meta: { title: 'Portfolio', slug: 'dev', description: '' },
              theme: { id: 'custom', palette: { bg: '#ffffff', surface: '#f8fafc', accent: '#2563eb', textPrimary: '#0f172a', textSecondary: '#475569' } },
              sections: [
                { id: 'hero', type: 'hero', variant: 'minimal-centered', visible: true, data: { name: '', title: 'Developer', primaryCta: { text: '', link: '#projects' } } },
              ],
            },
          }),
        };
      }
      return { ok: false, json: async () => ({ success: false }) };
    });

    const { result } = setup();
    await act(async () => { await result.current.sendChatMessage('A portfolio for a Developer', { skipClarify: true }); });

    const types = result.current.portfolio.sections.map(s => s.type);
    expect(types).toEqual(['hero', 'about', 'projects', 'skills', 'experience', 'contact']);
    const hero = result.current.portfolio.sections[0];
    expect(hero.variant).toBe('split-portrait');
    expect(hero.data.primaryCta.text).toBe('View Projects');
    expect(hero.data.secondaryCta.text).toBe('Contact Me');
  });
});
