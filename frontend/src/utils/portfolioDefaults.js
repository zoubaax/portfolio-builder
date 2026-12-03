const defaults = {
  hero: { variant: 'split-portrait', data: { name: '', title: '', tagline: '', badge: '', avatar: '', socials: [] } },
  about: { variant: 'bento', data: { heading: 'About', bio: [], stats: [], location: '' } },
  projects: { variant: 'bento-grid', data: { heading: 'Projects', projects: [] } },
  skills: { variant: 'category-cards', data: { heading: 'Skills', categories: [] } },
  experience: { variant: 'timeline', data: { heading: 'Experience', items: [] } },
  contact: { variant: 'minimal-card', data: { heading: 'Contact', text: '', email: '', location: '', buttonText: 'Email' } },
};

export function createEmptySection(type, id = `sec-${type}`) {
  if (!defaults[type]) throw new Error(`Unsupported section type: ${type}`);
  return { id, type, visible: true, ...structuredClone(defaults[type]) };
}

export function createEmptyPortfolio(theme, name = '', avatar = '') {
  const sections = Object.keys(defaults).map(type => createEmptySection(type));
  sections[0].data.name = name;
  sections[0].data.avatar = avatar || '';
  return { meta: { title: name ? `${name} — Portfolio` : 'Portfolio', slug: `portfolio-${Date.now().toString(36)}`, description: '' }, theme: structuredClone(theme), sections };
}

export function applyPortfolioTemplate(portfolio, template, theme) {
  if (!template) return portfolio;
  return {
    ...portfolio, theme: structuredClone(theme || portfolio.theme),
    sections: portfolio.sections.map(section => ({ ...section, variant: template.sectionVariants?.[section.type] || section.variant })),
  };
}
