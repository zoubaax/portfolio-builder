import React from 'react';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ColorPaletteCard } from './ColorPaletteCard';

describe('ColorPaletteCard inline custom input', () => {
  afterEach(() => {
    cleanup();
  });

  it('opens an auto-focused inline input when clicking an "Other" option instead of resolving immediately', () => {
    const onSelectOption = vi.fn();
    render(
      <ColorPaletteCard
        stepType="role"
        originalPrompt="create a portfolio"
        questionMessage="What is your primary role?"
        options={[
          { id: 'fullstack', label: 'Full-Stack Developer', value: 'Full-Stack Developer', iconKey: 'fullstack' },
          { id: 'other', label: 'Other...', value: 'other', isCustom: true, iconKey: 'custom' },
        ]}
        onSelectOption={onSelectOption}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Other/i }));
    expect(onSelectOption).not.toHaveBeenCalled();

    const input = screen.getByLabelText('Custom answer');
    expect(input).toBeInTheDocument();
    expect(document.activeElement).toBe(input);
    expect(input.getAttribute('placeholder')).toContain('Robotics Engineer');
  });

  it('validates empty, whitespace-only, and placeholder "Other"/"Autre" inputs before submitting', () => {
    const onSelectOption = vi.fn();
    render(
      <ColorPaletteCard
        stepType="target"
        originalPrompt="make it gray"
        questionMessage="What would you like to make gray?"
        options={[
          { id: 'bg', label: 'Page Background', value: 'bg' },
          { id: 'opt-other', label: 'Other', value: 'Other' },
        ]}
        onSelectOption={onSelectOption}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Other' }));
    const input = screen.getByLabelText('Custom answer');
    const confirmBtn = screen.getByRole('button', { name: /Confirm/i });

    // Empty / whitespace
    fireEvent.change(input, { target: { value: '   ' } });
    fireEvent.click(confirmBtn);
    expect(onSelectOption).not.toHaveBeenCalled();
    expect(screen.getByText(/Please enter a specific answer/i)).toBeInTheDocument();

    // Literal "Other"
    fireEvent.change(input, { target: { value: 'Other' } });
    fireEvent.click(confirmBtn);
    expect(onSelectOption).not.toHaveBeenCalled();

    // Valid custom text
    fireEvent.change(input, { target: { value: 'Navigation bar and footer' } });
    fireEvent.click(confirmBtn);
    expect(onSelectOption).toHaveBeenCalledTimes(1);
    expect(onSelectOption).toHaveBeenCalledWith({
      id: 'custom-target',
      label: 'Navigation bar and footer',
      value: 'Navigation bar and footer',
      isCustomValue: true,
    });
  });

  it('supports returning to option chips via Back button or Escape key', () => {
    const onSelectOption = vi.fn();
    render(
      <ColorPaletteCard
        stepType="focus"
        originalPrompt="crée un portfolio"
        questionMessage="Que souhaitez-vous mettre en avant ?"
        options={[
          { id: 'projects', label: 'Projets & GitHub', value: 'projects' },
          { id: 'autre', label: 'Autre...', value: 'autre' },
        ]}
        onSelectOption={onSelectOption}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Autre/i }));
    const input = screen.getByLabelText('Réponse personnalisée');
    expect(input).toBeInTheDocument();

    fireEvent.keyDown(input, { key: 'Escape' });
    expect(screen.queryByLabelText('Réponse personnalisée')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Projets & GitHub/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Autre/i }));
    fireEvent.click(screen.getByRole('button', { name: /Retour/i }));
    expect(screen.queryByLabelText('Réponse personnalisée')).not.toBeInTheDocument();
    expect(onSelectOption).not.toHaveBeenCalled();
  });

  it('supports custom color/hex input on the color palette step', () => {
    const onSelectOption = vi.fn();
    render(
      <ColorPaletteCard
        stepType="color"
        originalPrompt="create a portfolio"
        questionMessage="Which visual style?"
        onSelectOption={onSelectOption}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Other \/ Custom color/i }));
    const input = screen.getByLabelText('Custom answer');
    expect(screen.getByLabelText('Pick custom color')).toBeInTheDocument();

    fireEvent.change(input, { target: { value: 'Deep navy #0f172a with coral #f97316' } });
    fireEvent.submit(input.closest('form'));

    expect(onSelectOption).toHaveBeenCalledWith({
      id: 'custom-color',
      label: 'Deep navy #0f172a with coral #f97316',
      value: 'Deep navy #0f172a with coral #f97316',
      isCustomValue: true,
    });
  });

  it('always renders a universal Other/Autre option on button steps and respects locked language', () => {
    const onSelectOption = vi.fn();
    render(
      <ColorPaletteCard
        stepType="identity"
        originalPrompt=""
        language="fr"
        questionMessage="Souhaitez-vous renseigner votre nom ?"
        options={[
          { id: 'proceed-structure', label: 'Générer la structure', value: 'proceed' },
        ]}
        onSelectOption={onSelectOption}
      />
    );

    const autreBtn = screen.getByRole('button', { name: /Autre\.\.\./i });
    expect(autreBtn).toBeInTheDocument();
    fireEvent.click(autreBtn);

    const input = screen.getByLabelText('Réponse personnalisée');
    expect(input.getAttribute('placeholder')).toContain('Amine');
  });

  it('allows selecting multiple sections before confirming instead of skipping after the first click', () => {
    const onSelectOption = vi.fn();
    render(
      <ColorPaletteCard
        stepType="focus"
        multiSelect
        originalPrompt="i want to build a portfolio"
        language="en"
        questionMessage="Which sections would you like to include?"
        options={[
          { id: 'projects', label: 'Projects', value: 'Projects section' },
          { id: 'skills', label: 'Skills', value: 'Skills section' },
          { id: 'contact', label: 'Contact', value: 'Contact section' },
        ]}
        onSelectOption={onSelectOption}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Projects' }));
    expect(onSelectOption).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Skills' }));
    expect(onSelectOption).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Confirm \(2\)/i }));
    expect(onSelectOption).toHaveBeenCalledTimes(1);
    expect(onSelectOption).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'multi-sections',
        label: 'Projects, Skills',
      })
    );
  });

  it('previews and lets the user edit individual palette colors before clicking Finish/Terminer', () => {
    const onSelectOption = vi.fn();
    render(
      <ColorPaletteCard
        stepType="color"
        originalPrompt="je veux créer un portfolio"
        language="fr"
        questionMessage="Quelle palette préférez-vous ?"
        onSelectOption={onSelectOption}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Blanc Pur & Minimaliste/i }));
    expect(onSelectOption).not.toHaveBeenCalled();

    const bgPicker = screen.getByLabelText('Arrière-plan (BG)');
    fireEvent.change(bgPicker, { target: { value: '#1e293b' } });

    fireEvent.click(screen.getByRole('button', { name: /Terminer/i }));
    expect(onSelectOption).toHaveBeenCalledTimes(1);
    expect(onSelectOption).toHaveBeenCalledWith(
      expect.objectContaining({
        bg: '#1e293b',
        baseName: 'Blanc Pur & Minimaliste',
      })
    );
  });
});
