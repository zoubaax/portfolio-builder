import { describe, expect, it } from 'vitest';
import { createEmptySection, applyPortfolioTemplate } from './portfolioDefaults';
import { createFreshPortfolio, GLOBAL_TEMPLATES, THEME_PRESETS } from '../types/portfolio';

describe('content-free section and template creation', () => {
  it('adds empty sections instead of sample jobs, projects, skills or contacts', () => {
    expect(createEmptySection('projects').data.projects).toEqual([]);
    expect(createEmptySection('experience').data.items).toEqual([]);
    expect(createEmptySection('skills').data.categories).toEqual([]);
    expect(createEmptySection('about').data).toMatchObject({ bio: [], stats: [], location: '' });
    expect(createEmptySection('contact').data.email).toBe('');
  });
  it.each(GLOBAL_TEMPLATES.map(template => [template.id, template]))('preserves user facts when applying %s', (_, template) => {
    const original = createFreshPortfolio('María de la Cruz', 'https://example.test/my-photo.jpg');
    original.sections[0].data.title = 'Student';
    original.sections[2].data.projects = [{ title: 'My sculpture', description: 'Handmade in clay', tags: [] }];
    const before = structuredClone(original);
    const result = applyPortfolioTemplate(original, template, THEME_PRESETS[template.themeId]);
    expect(result.sections.map(s => s.data)).toEqual(original.sections.map(s => s.data));
    expect(result.meta).toEqual(original.meta);
    expect(original).toEqual(before);
  });
});
