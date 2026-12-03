import JSZip from 'jszip';
import { builderContext } from '../../../shared/portfolioSecurity';
import { hasPublicSectionContent } from '../utils/portfolioSections';

const supportedTypes = new Set(['hero', 'about', 'projects', 'skills', 'experience', 'contact']);

function escapeHtml(value = '') {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}

export function generateProjectFiles(portfolio) {
  const clean = builderContext(portfolio) || {};
  const meta = clean.meta || {};
  const theme = clean.theme || {};
  const sections = Array.isArray(clean.sections)
    ? clean.sections.filter(section => supportedTypes.has(section?.type) && hasPublicSectionContent(section))
    : [];
  const title = meta.title || 'Portfolio';
  const packageName = (meta.slug || 'my-portfolio').toLowerCase().replace(/[^a-z0-9-]/g, '-') || 'my-portfolio';
  const language = typeof meta.language === 'string' && /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(meta.language) ? meta.language : '';
  const files = {
    'package.json': JSON.stringify({
      name: packageName, private: true, version: '1.0.0', type: 'module',
      scripts: { dev: 'vite', build: 'vite build', preview: 'vite preview' },
      dependencies: { react: '^19.0.0', 'react-dom': '^19.0.0' },
      devDependencies: { '@vitejs/plugin-react': '^4.3.4', '@tailwindcss/vite': '^4.0.0', tailwindcss: '^4.0.0', vite: '^6.0.0' },
    }, null, 2),
    'vite.config.js': `import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
export default defineConfig({ plugins: [react(), tailwindcss()] });
`,
    'index.html': `<!doctype html>
<html${language ? ` lang="${escapeHtml(language)}"` : ''}>
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(title)}</title>
    ${meta.description ? `<meta name="description" content="${escapeHtml(meta.description)}" />` : ''}
  </head>
  <body><div id="root"></div><script type="module" src="/src/main.jsx"></script></body>
</html>
`,
    'src/portfolio.json': JSON.stringify({ meta, theme, template: clean.template || '', sections }, null, 2),
    'src/main.jsx': `import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';
ReactDOM.createRoot(document.getElementById('root')).render(<App />);
`,
    'src/index.css': `@import "tailwindcss";
:root { font-family: system-ui, sans-serif; }
body { margin: 0; background: var(--theme-bg); color: var(--theme-text); }
a { color: var(--theme-accent); overflow-wrap: anywhere; }
.page { min-height: 100vh; }
.nav { display: flex; flex-wrap: wrap; gap: 1rem; padding: 1rem max(1rem, calc((100vw - 72rem) / 2)); background: var(--theme-surface); }
.section { max-width: 72rem; margin: 0 auto; padding: 3rem 1rem; }
.hero { min-height: 20rem; display: flex; flex-direction: column; justify-content: center; }
.section h1 { font-size: clamp(2.5rem, 7vw, 5rem); font-weight: 800; }
.section h2 { font-size: clamp(1.8rem, 4vw, 3rem); font-weight: 700; margin-bottom: 1.5rem; }
.section h3 { font-size: 1.25rem; font-weight: 650; }
.section p { margin: 0.75rem 0; line-height: 1.65; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr)); gap: 1rem; }
.card { padding: 1.5rem; background: var(--theme-surface); border: 1px solid var(--theme-border); border-radius: 1rem; }
.avatar { width: 10rem; height: 10rem; object-fit: cover; border-radius: 1rem; }
.project-image { width: 100%; aspect-ratio: 16 / 9; object-fit: cover; border-radius: 0.5rem; }
.tags, .links { display: flex; flex-wrap: wrap; gap: 0.65rem; margin-top: 1rem; }
.tags span { border: 1px solid var(--theme-border); border-radius: 999px; padding: 0.2rem 0.7rem; }
.section[data-variant="minimal-centered"], .section[data-variant="modern-fullstack"], .section[data-variant="devops-architect"] { text-align: center; }
.section[data-variant="minimal-centered"] { max-width: 52rem; }
.hero[data-variant="split-portrait"] { display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: 3rem; align-content: center; }
.hero[data-variant="split-portrait"] .avatar { grid-column: 2; grid-row: 1 / span 5; width: min(30vw, 18rem); height: min(30vw, 18rem); }
.hero[data-variant="terminal-dev"] { border-left: 3px solid var(--theme-accent); font-family: var(--theme-mono-font); }
.hero[data-variant="minimal-centered"] { align-items: center; }
.section[data-variant="modern-fullstack"] .card { background: color-mix(in srgb, var(--theme-surface) 70%, transparent); }
.section[data-variant="galactic-noir"] .card { border-radius: 1.5rem; box-shadow: 0 0 2rem color-mix(in srgb, var(--theme-accent) 12%, transparent); }
.section[data-variant="midnight-code"] { max-width: 58rem; }
.section[data-variant="midnight-code"] .grid, .section[data-variant="minimal-list"] .grid { display: flex; flex-direction: column; }
.section[data-variant="devops-architect"] .card { border-radius: 0.5rem; border-left: 3px solid var(--theme-accent); text-align: left; }
.section[data-variant="bento-grid"] .grid { grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr)); }
.section[data-variant="pill-cloud"] .grid { display: flex; flex-wrap: wrap; }
.section[data-variant="pill-cloud"] .card { border-radius: 999px; padding: 0.75rem 1.25rem; }
.section[data-variant="clean-cards"] .card { border-radius: 0.5rem; }
@media (max-width: 640px) { .hero[data-variant="split-portrait"] { display: flex; } .hero[data-variant="split-portrait"] .avatar { width: 10rem; height: 10rem; } }
`,
    'src/components/safeHref.js': `export function safeHref(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  if (value.startsWith('#')) return value;
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) ? url.href : null;
  } catch { return null; }
}
`,
    'src/components/Hero.jsx': `import React from 'react';
import { safeHref } from './safeHref';

export function Hero({ data = {}, id, variant }) {
  const links = [data.primaryCta, data.secondaryCta].filter(link => link?.text && safeHref(link.link || link.url));
  const socialEntries = Array.isArray(data.socials) ? data.socials : Object.entries(data.socials || {}).map(([platform, url]) => ({ platform, url }));
  const socials = socialEntries.filter(social => safeHref(social?.url || social?.link));
  if (![data.name, data.title, data.tagline, data.avatar, data.badge].some(Boolean) && links.length === 0 && socials.length === 0) return null;
  return <section id={id} data-variant={variant} className="section hero">
    {data.avatar && <img className="avatar" src={data.avatar} alt={data.name || ''} />}
    {data.badge && <p>{data.badge}</p>}
    {data.name && <h1>{data.name}</h1>}
    {data.title && <p>{data.title}</p>}
    {data.tagline && <p>{data.tagline}</p>}
    {links.length > 0 && <div className="links">{links.map((link, index) =>
      <a key={index} href={safeHref(link.link || link.url)}>{link.text}</a>
    )}</div>}
    {socials.length > 0 && <div className="links">{socials.map((social, index) =>
      <a key={index} href={safeHref(social.url || social.link)}>{social.platform || social.name || social.url || social.link}</a>
    )}</div>}
  </section>;
}
`,
    'src/components/Section.jsx': `import React from 'react';
import { safeHref } from './safeHref';

export function Section({ section }) {
  const { type, data = {}, id } = section;
  const heading = data.heading && <h2>{data.heading}</h2>;
  let body = null;
  if (type === 'about') {
    const bio = Array.isArray(data.bio) ? data.bio : data.bio ? [data.bio] : [];
    body = <>{bio.map((text, index) => <p key={index}>{text}</p>)}
      {data.location && <p>{data.location}</p>}
      {Array.isArray(data.stats) && data.stats.length > 0 && <div className="grid">{data.stats.map((stat, index) =>
        <div className="card" key={index}><strong>{stat.value}</strong><p>{stat.label}</p></div>
      )}</div>}</>;
  } else if (type === 'projects') {
    body = <div className="grid">{(Array.isArray(data.projects) ? data.projects : (Array.isArray(data.items) ? data.items : [])).map((project, index) =>
      <article className="card" key={project.id || index}>
        {project.image && <img className="project-image" src={project.image} alt={project.title || ''} />}
        {project.title && <h3>{project.title}</h3>}
        {project.description && <p>{project.description}</p>}
        {Array.isArray(project.tags) && project.tags.length > 0 && <div className="tags">
          {project.tags.map((tag, tagIndex) => <span key={tagIndex}>{tag}</span>)}
        </div>}
        {project.metrics && <p>{project.metrics}</p>}
        <div className="links">
          {safeHref(project.link || project.demoUrl || project.liveUrl) && <a href={safeHref(project.link || project.demoUrl || project.liveUrl)}>{project.link || project.demoUrl || project.liveUrl}</a>}
          {safeHref(project.github || project.githubUrl) && <a href={safeHref(project.github || project.githubUrl)}>{project.github || project.githubUrl}</a>}
        </div>
      </article>
    )}</div>;
  } else if (type === 'skills') {
    body = <div className="grid">{(Array.isArray(data.categories) ? data.categories : []).map((category, index) =>
      <div className="card" key={index}>
        {category.name && <h3>{category.name}</h3>}
        {Array.isArray(category.skills) && <div className="tags">
          {category.skills.map((skill, skillIndex) => <span key={skillIndex}>{skill}</span>)}
        </div>}
      </div>
    )}</div>;
  } else if (type === 'experience') {
    const experience = Array.isArray(data.items) ? data.items : (Array.isArray(data.experience) ? data.experience : []);
    const education = Array.isArray(data.education) ? data.education.map(item => ({ ...item, role: item.title, company: item.subtitle, description: item.desc || item.description })) : [];
    body = <div className="grid">{[...education, ...experience].map((item, index) =>
      <article className="card" key={item.id || index}>
        {item.role && <h3>{item.role}</h3>}
        {item.company && <p>{item.company}</p>}
        {item.period && <p>{item.period}</p>}
        {item.description && <p>{item.description}</p>}
        {Array.isArray(item.technologies) && item.technologies.length > 0 && <div className="tags">
          {item.technologies.map((technology, techIndex) => <span key={techIndex}>{technology}</span>)}
        </div>}
      </article>
    )}</div>;
  } else if (type === 'contact') {
    body = <>{data.text && <p>{data.text}</p>}
      {data.location && <p>{data.location}</p>}
      {data.email && <a href={'mailto:' + encodeURIComponent(data.email)}>{data.email}</a>}
      {Array.isArray(data.socials) && <div className="links">{data.socials.map((social, index) =>
        safeHref(social.url || social.link) && <a key={index} href={safeHref(social.url || social.link)}>{social.platform || social.name || social.url || social.link}</a>
      )}</div>}</>;
  }
  return <section id={id} data-variant={section.variant} className="section">{heading}{body}</section>;
}
`,
  };

  files['src/App.jsx'] = `import React from 'react';
import portfolio from './portfolio.json';
import { Hero } from './components/Hero';
import { Section } from './components/Section';

const sections = Array.isArray(portfolio.sections) ? portfolio.sections.filter(section => section.visible !== false) : [];
const palette = portfolio.theme?.palette || {};
const style = {
  '--theme-bg': palette.bg || '#ffffff',
  '--theme-surface': palette.surface || '#f5f5f5',
  '--theme-text': palette.textPrimary || '#171717',
  '--theme-accent': palette.accent || '#2563eb',
  '--theme-border': palette.border || '#d4d4d4',
  fontFamily: portfolio.theme?.typography?.bodyFont || 'system-ui, sans-serif',
  '--theme-mono-font': portfolio.theme?.typography?.monoFont || 'monospace',
};

export default function App() {
  return <div className="page" data-template={portfolio.template || portfolio.theme?.id || ''} style={style}>
    <nav className="nav">{sections.filter(section => section.data?.heading).map(section =>
      <a key={section.id} href={'#' + section.id}>{section.data.heading}</a>
    )}</nav>
    <main>{sections.map(section => section.type === 'hero'
      ? <Hero key={section.id} id={section.id} data={section.data} variant={section.variant} />
      : <Section key={section.id} section={section} />
    )}</main>
  </div>;
}
`;
  files['README.md'] = `# ${title}

${meta.description || ''}

## Run locally

\`\`\`bash
npm install
npm run dev
\`\`\`

Portfolio content and section order are stored in \`src/portfolio.json\`.
`;
  return files;
}

export async function downloadProjectZip(portfolio) {
  const files = generateProjectFiles(portfolio);
  const zip = new JSZip();
  for (const [path, content] of Object.entries(files)) zip.file(path, content);
  const blob = await zip.generateAsync({ type: 'blob' });
  const filename = `${(portfolio?.meta?.slug || 'portfolio').toLowerCase().replace(/[^a-z0-9-]/g, '-')}-source.zip`;
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  return filename;
}
