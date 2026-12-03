import { describe, it, expect } from 'vitest';
import {
  THEME_PRESETS,
  createFreshPortfolio,
  GLOBAL_TEMPLATES,
} from './portfolio';

describe('Portfolio Schema & Presets', () => {
  describe('THEME_PRESETS', () => {
    it('defines valid theme presets with required color palettes', () => {
      const presets = Object.values(THEME_PRESETS);
      expect(presets.length).toBeGreaterThanOrEqual(4);

      presets.forEach((preset) => {
        expect(preset.id).toBeDefined();
        expect(preset.name).toBeDefined();
        expect(preset.palette.bg).toBeDefined();
        expect(preset.palette.surface).toBeDefined();
        expect(preset.palette.accent).toBeDefined();
        expect(preset.palette.textPrimary).toBeDefined();
        expect(preset.typography.headingFont).toBeDefined();
      });
    });
  });

  describe('createFreshPortfolio', () => {
    it('generates a fresh portfolio initialized with user details', () => {
      const fresh = createFreshPortfolio('Sarah Conner', 'https://avatar.example/sarah.jpg');

      expect(fresh.meta).toBeDefined();
      expect(fresh.meta.title).toContain('Sarah Conner');
      expect(fresh.theme).toBeDefined();
      expect(Array.isArray(fresh.sections)).toBe(true);

      const hero = fresh.sections.find((s) => s.type === 'hero');
      expect(hero).toBeDefined();
      expect(hero.data.name).toBe('Sarah Conner');
      expect(hero.data.avatar).toBe('https://avatar.example/sarah.jpg');

      const projects = fresh.sections.find((s) => s.type === 'projects');
      expect(projects).toBeDefined();
      expect(projects.data.projects).toEqual([]);
    });

    it('falls back gracefully when user parameters are omitted', () => {
      const fresh = createFreshPortfolio();
      expect(fresh.meta.title).toBeDefined();
      const hero = fresh.sections.find((s) => s.type === 'hero');
      expect(hero.data.name).toBe('');
      expect(hero.data.title).toBe('');
      expect(hero.data.socials).toEqual([]);
    });
  });

  describe('Presentation presets', () => {
    it('keeps templates as presentation settings without personal content', () => {
      expect(GLOBAL_TEMPLATES.length).toBeGreaterThan(0);
      GLOBAL_TEMPLATES.forEach(template => expect(template).not.toHaveProperty('sections'));
    });
  });

  it('starts without invented skills, employment, metrics, contacts, or availability', () => {
    const fresh = createFreshPortfolio('أمينة بن علي');
    const data = Object.fromEntries(fresh.sections.map(section => [section.type, section.data]));
    expect(data.hero.name).toBe('أمينة بن علي');
    expect(data.hero.badge).toBe('');
    expect(data.about).toMatchObject({ bio: [], stats: [], location: '' });
    expect(data.skills.categories).toEqual([]);
    expect(data.experience.items).toEqual([]);
    expect(data.contact.email).toBe('');
    expect(data.contact.location).toBe('');
  });

  it('isolates the theme and content of independent drafts', () => {
    const one = createFreshPortfolio();
    const two = createFreshPortfolio();
    one.theme.palette.bg = 'changed';
    one.sections[0].data.name = 'changed';
    expect(two.theme.palette.bg).not.toBe('changed');
    expect(THEME_PRESETS['cyber-dark'].palette.bg).not.toBe('changed');
    expect(two.sections[0].data.name).toBe('');
  });
});
