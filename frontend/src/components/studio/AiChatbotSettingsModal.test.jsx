import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AiChatbotSettingsModal } from './AiChatbotSettingsModal';

const portfolio = { aiChatbot: { enabled: true, provider: 'openai', model: 'gpt-4o-mini', hasApiKey: true, apiKey: 'legacy-must-not-render' } };

describe('write-only chatbot credential form', () => {
  it('never fills credentials from portfolio data and preserves a stored key when blank', async () => {
    const save = vi.fn().mockResolvedValue({});
    render(<AiChatbotSettingsModal isOpen portfolio={portfolio} onSave={save} onClose={vi.fn()} />);
    expect(screen.getByLabelText('Clé API de l’assistant')).toHaveValue('');
    fireEvent.click(screen.getByText('Enregistrer la configuration'));
    await waitFor(() => expect(save).toHaveBeenCalledWith({ enabled: true, provider: 'openai', model: 'gpt-4o-mini', removeApiKey: false }));
  });

  it('shows a failed save and does not close or claim success', async () => {
    const close = vi.fn();
    render(<AiChatbotSettingsModal isOpen portfolio={portfolio} onSave={vi.fn().mockRejectedValue(new Error('Not authorized'))} onClose={close} />);
    fireEvent.change(screen.getByLabelText('Clé API de l’assistant'), { target: { value: 'new-key' } });
    fireEvent.click(screen.getByText('Enregistrer la configuration'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Not authorized');
    expect(close).not.toHaveBeenCalled();
    expect(screen.queryByText('Enregistré !')).not.toBeInTheDocument();
  });

  it('allows explicit removal without sending a replacement key', async () => {
    const save = vi.fn().mockResolvedValue({});
    render(<AiChatbotSettingsModal isOpen portfolio={portfolio} onSave={save} onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByText('Enregistrer la configuration'));
    await waitFor(() => expect(save).toHaveBeenCalledWith(expect.objectContaining({ removeApiKey: true })));
    expect(save.mock.calls[0][0]).not.toHaveProperty('apiKey');
  });
});
