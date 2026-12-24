import React from 'react';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { V0ChatPanel } from './V0ChatPanel';

const mocks = vi.hoisted(() => ({
  handleSelectStepOption: vi.fn(),
  sendChatMessage: vi.fn(),
  handleSkipPalette: vi.fn(),
}));

vi.mock('@clerk/react', () => ({
  useUser: () => ({ user: { firstName: 'Test' } }),
}));

vi.mock('../../context/PortfolioContext', () => ({
  usePortfolio: () => ({
    portfolio: { meta: { title: 'Test Portfolio' } },
    setPortfolio: vi.fn(),
    chatMessages: [
      {
        id: 'msg-clarify-1',
        role: 'assistant',
        type: 'interactive_step',
        step: 1,
        stepType: 'role',
        originalPrompt: 'create a portfolio',
        questionMessage: 'What is your primary role?',
        text: 'What is your primary role?',
        isResolved: false,
        options: [
          { id: 'fullstack', label: 'Full-Stack Developer', value: 'Full-Stack Developer', iconKey: 'fullstack' },
          { id: 'other', label: 'Other...', value: 'other', isCustom: true, iconKey: 'custom' },
        ],
      },
    ],
    sendChatMessage: mocks.sendChatMessage,
    handleConfirmPalette: vi.fn(),
    handleSelectStepOption: mocks.handleSelectStepOption,
    handleSkipPalette: mocks.handleSkipPalette,
    isGenerating: false,
    activeTasks: [],
    isChatCollapsed: false,
    setIsChatCollapsed: vi.fn(),
    setViewMode: vi.fn(),
    isHistoryOpen: false,
    setIsHistoryOpen: vi.fn(),
    createNewSession: vi.fn(),
    effectiveAvatar: null,
  }),
}));

describe('V0ChatPanel interactive "Other" clarification flow', () => {
  beforeEach(() => {
    mocks.handleSelectStepOption.mockReset();
    mocks.sendChatMessage.mockReset();
    mocks.handleSkipPalette.mockReset();
  });

  afterEach(() => {
    cleanup();
  });

  it('opens inline input when clicking "Other..." inside V0ChatPanel and submits custom text to handleSelectStepOption', () => {
    render(<V0ChatPanel />);

    fireEvent.click(screen.getByRole('button', { name: /Other\.\.\./i }));
    expect(mocks.handleSelectStepOption).not.toHaveBeenCalled();

    const input = screen.getByLabelText('Custom answer');
    expect(input).toBeInTheDocument();

    fireEvent.change(input, { target: { value: 'Embedded Systems Engineer' } });
    fireEvent.click(screen.getByRole('button', { name: /Confirm/i }));

    expect(mocks.handleSelectStepOption).toHaveBeenCalledTimes(1);
    expect(mocks.handleSelectStepOption).toHaveBeenCalledWith(
      'msg-clarify-1',
      1,
      {
        id: 'custom-role',
        label: 'Embedded Systems Engineer',
        value: 'Embedded Systems Engineer',
        isCustomValue: true,
      }
    );
  });
});
