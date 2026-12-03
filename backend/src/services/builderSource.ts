import { builderContext } from '../../../shared/portfolioSecurity.js';

// Older documents used aliases for these lists. Normalize only their shape;
// an explicitly empty canonical list always wins over a stale alias.
export function prepareBuilderSource(document: any) {
  const clean = builderContext(document);
  if (!Array.isArray(clean?.sections)) return clean;
  clean.sections = clean.sections.map((section: any) => {
    if (!section.data || typeof section.data !== 'object') return section;
    const data = { ...section.data };
    if (section.type === 'projects') {
      if (!Object.hasOwn(data, 'projects')) data.projects = data.items ?? [];
      delete data.items;
    }
    if (section.type === 'experience') {
      if (!Object.hasOwn(data, 'items')) data.items = data.experience ?? [];
      delete data.experience;
      if (Array.isArray(data.items)) data.items = data.items.map((item: any) => ({ ...item, role: item.role ?? item.title ?? '' }));
    }
    if (section.type === 'skills' && !Object.hasOwn(data, 'categories')) {
      data.categories = Array.isArray(data.skills) && data.skills.length ? [{ name: 'Skills', skills: data.skills }] : [];
      delete data.skills;
    }
    return { ...section, data };
  });
  return clean;
}
