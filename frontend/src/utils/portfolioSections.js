const hasItems = value => Array.isArray(value) && value.length > 0;

export function safePortfolioHref(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch { return null; }
}

export function hasPublicSectionContent(section) {
  if (!section || section.visible === false) return false;
  const data = section.data || {};
  switch (section.type) {
    case 'hero':
      return Boolean(data.name || data.title || data.tagline || data.avatar || data.badge || hasItems(data.socials)
        || (data.socials && typeof data.socials === 'object' && Object.keys(data.socials).length > 0)
        || data.primaryCta?.text || data.secondaryCta?.text);
    case 'about':
      return Boolean((Array.isArray(data.bio) ? data.bio.length : data.bio) || data.text || data.description || hasItems(data.stats) || data.location);
    case 'projects':
      return hasItems(Array.isArray(data.projects) ? data.projects : data.items);
    case 'skills':
      return hasItems(data.categories);
    case 'experience':
      return hasItems(Array.isArray(data.items) ? data.items : data.experience) || hasItems(data.education);
    case 'contact':
      return Boolean(data.email || data.text || data.location || hasItems(data.socials));
    default:
      return false;
  }
}
