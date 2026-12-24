import { describe, expect, it } from 'vitest';
import {
  isClearlyActionablePrompt,
  detectLocalClarification,
  isCustomOtherOption,
  isPlaceholderOtherText,
} from './clarificationHelper';

describe('clarificationHelper', () => {
  it('treats specific prompts as actionable without extra clarification', () => {
    expect(isClearlyActionablePrompt('Make the background ivory')).toBe(true);
    expect(isClearlyActionablePrompt('I am a design student named 李 小雨. No work experience.')).toBe(true);
    expect(isClearlyActionablePrompt('A portfolio for a ceramic artist')).toBe(true);
    expect(isClearlyActionablePrompt('Change the hero title to Senior Designer')).toBe(true);
  });

  it('flags ambiguous prompts for clarification', () => {
    expect(isClearlyActionablePrompt('make it gray')).toBe(false);
    expect(isClearlyActionablePrompt('rends le gris')).toBe(false);
    expect(isClearlyActionablePrompt('change the color')).toBe(false);
    expect(isClearlyActionablePrompt('create a portfolio')).toBe(false);
    expect(isClearlyActionablePrompt('improve it')).toBe(false);
  });

  it('asks target options in French when prompt is in French', () => {
    const res = detectLocalClarification({ prompt: 'rends le gris', isFreshSession: false, conversationHistory: [] });
    expect(res.status).toBe('clarify');
    expect(res.stepType).toBe('target');
    expect(res.questionMessage).toContain('gris');
    expect(res.options.map(o => o.id)).toEqual(expect.arrayContaining(['bg', 'surface', 'text', 'accent', 'theme']));
  });

  it('asks shade options after target is selected for "make it gray"', () => {
    const res = detectLocalClarification({
      prompt: 'make it gray',
      isFreshSession: false,
      conversationHistory: [{ stepType: 'target', answer: 'Page Background (bg)', value: 'page background (theme.palette.bg)' }],
    });
    expect(res.status).toBe('clarify');
    expect(res.stepType).toBe('shade');
    expect(res.options.some(o => o.colorSwatch === '#f1f5f9')).toBe(true);
  });

  it('offers GitHub import and empty card when user says "add a project"', () => {
    const res = detectLocalClarification({ prompt: 'add a project', isFreshSession: false, conversationHistory: [] });
    expect(res.status).toBe('clarify');
    expect(res.offerGithubImport).toBe(true);
    expect(res.options.some(o => o.action === 'open_projects')).toBe(true);
    expect(res.options.some(o => o.id === 'describe-project' && o.isCustom === true)).toBe(true);
    expect(res.options.some(o => o.id === 'empty-project')).toBe(true);
  });

  it('handles incomplete experience and skills additions with inline input or empty section', () => {
    expect(isClearlyActionablePrompt('ajoute une expérience')).toBe(false);
    expect(isClearlyActionablePrompt('add skills')).toBe(false);

    const expRes = detectLocalClarification({ prompt: 'ajoute une expérience', isFreshSession: false, conversationHistory: [] });
    expect(expRes.status).toBe('clarify');
    expect(expRes.stepType).toBe('content');
    expect(expRes.options.some(o => o.isCustom === true)).toBe(true);
    expect(expRes.options.some(o => o.id === 'empty-experience')).toBe(true);

    const skillsRes = detectLocalClarification({ prompt: 'add skills', isFreshSession: false, conversationHistory: [] });
    expect(skillsRes.status).toBe('clarify');
    expect(skillsRes.stepType).toBe('content');
    expect(skillsRes.options.some(o => o.isCustom === true)).toBe(true);
    expect(skillsRes.options.some(o => o.id === 'empty-skills')).toBe(true);
  });

  it('skips role and identity for partially specified creation ("my name is amine im ai engineer and i want to build a portfolio")', () => {
    const prompt = 'my name is amine im ai engineer and i want to build a portfolio';
    expect(isClearlyActionablePrompt(prompt)).toBe(false);

    const step1 = detectLocalClarification({ prompt, isFreshSession: true, conversationHistory: [] });
    expect(step1.status).toBe('clarify');
    expect(step1.stepType).toBe('color');

    const step2 = detectLocalClarification({
      prompt,
      isFreshSession: true,
      conversationHistory: [{ stepType: 'color', answer: 'Pure Minimalist White', value: '#ffffff' }],
    });
    expect(step2.status).toBe('ready');
    expect(step2.refinedPrompt).toContain('ai engineer');
    expect(step2.refinedPrompt).toContain('hero, about, projects, skills, experience, contact');
  });

  it('offers optional identity step at the end of generic creation when name/bio are absent and locks language', () => {
    const frPrompt = 'je veux créer un portfolio';
    const identityStep = detectLocalClarification({
      prompt: frPrompt,
      isFreshSession: true,
      language: 'fr',
      conversationHistory: [
        { stepType: 'role', answer: 'Full-Stack Developer', value: 'Full-Stack Developer' },
        { stepType: 'color', answer: 'Blanc Pur', value: '#ffffff' },
        { stepType: 'focus', answer: 'Projects', value: 'projects' },
      ],
    });
    expect(identityStep.status).toBe('clarify');
    expect(identityStep.stepType).toBe('identity');
    expect(identityStep.questionMessage).toContain('Souhaitez-vous');
    expect(identityStep.options.some(o => o.isCustom === true)).toBe(true);
    expect(identityStep.options.some(o => o.id === 'proceed-structure')).toBe(true);
  });

  it('asks for color/palette after target when user says "change the color" without naming a color', () => {
    const res = detectLocalClarification({
      prompt: 'change the color',
      isFreshSession: false,
      conversationHistory: [{ stepType: 'target', answer: 'Page Background (bg)', value: 'page background (theme.palette.bg)' }],
    });
    expect(res.status).toBe('clarify');
    expect(res.stepType).toBe('color');
  });

  it('detects "Other"/"Autre"/"Custom" options and ignores them as final answers', () => {
    expect(isPlaceholderOtherText('Other')).toBe(true);
    expect(isPlaceholderOtherText('Autre...')).toBe(true);
    expect(isPlaceholderOtherText('Custom')).toBe(true);
    expect(isPlaceholderOtherText('Personnalisé')).toBe(true);
    expect(isPlaceholderOtherText('Robotics Engineer')).toBe(false);

    expect(isCustomOtherOption({ id: 'other', label: 'Other...' })).toBe(true);
    expect(isCustomOtherOption({ id: 'opt-5', label: 'Autre (préciser)' })).toBe(true);
    expect(isCustomOtherOption({ id: 'x', label: 'Something', isCustom: true })).toBe(true);
    expect(isCustomOtherOption({ id: 'custom-role', label: 'Robotics Engineer', isCustomValue: true })).toBe(false);

    expect(isClearlyActionablePrompt('Other')).toBe(false);
    expect(isClearlyActionablePrompt('Autre')).toBe(false);

    // Includes an "other" option in role/target/shade/focus/style in English for English prompts
    const roleStep = detectLocalClarification({ prompt: 'create a portfolio', isFreshSession: true, conversationHistory: [] });
    expect(roleStep.questionMessage).toContain('primary role');
    expect(roleStep.options.some(o => o.id === 'other' && o.label === 'Other...' && o.isCustom === true)).toBe(true);

    // Broad LLM-generated "Other" / "Autre" / "Custom" option variants
    expect(isCustomOtherOption({ id: 'opt-other', label: 'Other / Custom' })).toBe(true);
    expect(isCustomOtherOption({ id: 'other_shade', label: 'Autre nuance...' })).toBe(true);
    expect(isCustomOtherOption({ id: 'custom-color', label: 'Couleur personnalisée...' })).toBe(true);
    expect(isCustomOtherOption({ id: 'x', label: 'Other (please specify)' })).toBe(true);
    expect(isCustomOtherOption({ id: 'wp', label: 'Custom WordPress Themes', value: 'Custom WordPress Themes' })).toBe(false);

    // Ignores placeholder "Other" in conversationHistory and re-asks the role step
    const reasked = detectLocalClarification({
      prompt: 'create a portfolio',
      isFreshSession: true,
      conversationHistory: [{ stepType: 'role', answer: 'Other', value: 'Other' }],
    });
    expect(reasked.status).toBe('clarify');
    expect(reasked.stepType).toBe('role');
  });
});
