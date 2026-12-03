import { describe, expect, it } from 'vitest';
import { hasPublicSectionContent, safePortfolioHref } from './portfolioSections';

describe('public section content', () => {
  it('omits an empty résumé but retains user supplied links', () => {
    expect(hasPublicSectionContent({ type: 'experience', data: { heading: 'Experience', items: [] } })).toBe(false);
    expect(hasPublicSectionContent({ type: 'projects', data: { projects: [], items: [{ title: 'Stale project' }] } })).toBe(false);
    expect(hasPublicSectionContent({ type: 'contact', data: { socials: [{ platform: 'Website', url: 'https://example.test' }] } })).toBe(true);
  });

  it('rejects unsafe social destinations', () => {
    expect(safePortfolioHref('javascript:alert(1)')).toBeNull();
    expect(safePortfolioHref('https://example.test')).toBe('https://example.test/');
  });
});
