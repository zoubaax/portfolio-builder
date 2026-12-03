import { describe, it, expect } from 'vitest';
import { generateProjectFiles } from './codeExportService';
import { transformWithOxc } from 'vite';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

describe('codeExportService: generateProjectFiles', () => {
  const mockPortfolio = {
    meta: {
      title: 'Alex Rivera Portfolio',
      slug: 'alex-rivera',
      description: 'Senior Full-Stack Engineer showcase',
    },
    theme: {
      palette: {
        primary: '#3b82f6',
        background: '#090d16',
      },
    },
    sections: [
      {
        id: 'hero-1',
        type: 'hero',
        data: {
          name: 'Alex Rivera',
          title: 'Full-Stack Engineer',
          tagline: 'Building intelligent cloud applications',
        },
      },
      {
        id: 'about-1',
        type: 'about',
        data: {
          bio: 'Passionate software craftsman.',
        },
      },
    ],
  };

  it('generates essential project files map', () => {
    const files = generateProjectFiles(mockPortfolio);

    expect(files).toBeDefined();
    expect(files['package.json']).toBeDefined();
    expect(files['vite.config.js']).toBeDefined();
    expect(files['index.html']).toBeDefined();
    expect(files['src/App.jsx']).toBeDefined();
    expect(files['src/main.jsx']).toBeDefined();
    expect(files['src/index.css']).toBeDefined();
  });

  it('correctly sets portfolio metadata in package.json and index.html', () => {
    const files = generateProjectFiles(mockPortfolio);

    const pkg = JSON.parse(files['package.json']);
    expect(pkg.name).toBe('alex-rivera');
    expect(pkg.dependencies.react).toBeDefined();

    expect(files['index.html']).toContain('Alex Rivera Portfolio');
    expect(files['index.html']).toContain('Senior Full-Stack Engineer showcase');
  });

  it('handles empty or missing portfolio safely with sensible fallbacks', () => {
    const files = generateProjectFiles(null);

    expect(files).toBeDefined();
    const pkg = JSON.parse(files['package.json']);
    expect(pkg.name).toBe('my-portfolio');
    expect(files['index.html']).toContain('<title>Portfolio</title>');
    expect(files['src/components/Hero.jsx']).not.toMatch(/Alex|Full-Stack Developer|Building high-performance|unsplash/);
  });

  it('exports only visible sections in schema order without adding career or contact copy', async () => {
    const portfolio = {
      meta: { title: 'María de la Cruz', slug: 'maria', language: 'es' },
      theme: { id: 'custom', palette: { bg: '#fff8e7', textPrimary: '#111111' } },
      template: 'galactic-noir',
      sections: [
        { id: 'projects', type: 'projects', variant: 'galactic-noir', visible: true, data: { heading: 'Proyectos', projects: [{ title: 'Library poster', description: 'Poster for a library', tags: [] }] } },
        { id: 'experience', type: 'experience', visible: false, data: { heading: 'Experiencia', items: [] } },
        { id: 'contact', type: 'contact', visible: true, data: { heading: 'Contacto', email: '' } },
        { id: 'hero', type: 'hero', visible: true, data: { name: 'María de la Cruz', title: 'Estudiante de ilustración' } },
      ],
      aiChatbot: { apiKey: 'never-export-this' },
    };
    const files = generateProjectFiles(portfolio);
    const exported = JSON.parse(files['src/portfolio.json']);
    expect(exported.sections.map(section => section.type)).toEqual(['projects', 'hero']);
    expect(exported.template).toBe('galactic-noir');
    expect(exported.sections[0].variant).toBe('galactic-noir');
    expect(files['src/components/Section.jsx']).toContain('data-variant={section.variant}');
    expect(files['src/index.css']).toContain('.section[data-variant="galactic-noir"]');
    expect(JSON.stringify(files)).not.toMatch(/Engineering Journey|Let's Build Something Great Together|Get in Touch|never-export-this/);
    expect(files['index.html']).toContain('<html lang="es">');
    for (const [path, source] of Object.entries(files)) {
      if (path.endsWith('.jsx')) await transformWithOxc(source, path);
    }
  });

  it('builds a standalone exported project with the selected section variant', () => {
    const folder = mkdtempSync(join(tmpdir(), 'portfolio-export-'));
    try {
      const files = generateProjectFiles({
        meta: { title: 'María — Ceramics', slug: 'maria-ceramics' },
        template: 'galactic-noir',
        theme: { palette: { bg: '#0a0a0a', textPrimary: '#ffffff' } },
        sections: [{ id: 'projects', type: 'projects', variant: 'galactic-noir', data: { heading: 'Obras', projects: [{ title: 'Vase', description: 'Clay work' }] } }],
      });
      for (const [name, content] of Object.entries(files)) {
        const destination = join(folder, name);
        mkdirSync(dirname(destination), { recursive: true });
        writeFileSync(destination, content);
      }
      symlinkSync(resolve('node_modules'), join(folder, 'node_modules'), 'dir');
      execFileSync(process.execPath, [resolve('node_modules/vite/bin/vite.js'), 'build'], { cwd: folder, stdio: 'pipe' });
      expect(readFileSync(join(folder, 'dist/index.html'), 'utf8')).toContain('María — Ceramics');
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });

  it('keeps education without adding work experience', () => {
    const files = generateProjectFiles({
      meta: { title: 'Student', slug: 'student' },
      theme: { palette: {} },
      sections: [{ id: 'study', type: 'experience', variant: 'devops-architect', visible: true, data: { heading: 'Études', items: [], education: [{ title: 'Design student', subtitle: 'Art school' }] } }],
    });
    const section = JSON.parse(files['src/portfolio.json']).sections[0];
    expect(section.data.education[0].title).toBe('Design student');
    expect(files['src/components/Section.jsx']).toContain('data.education.map');
    expect(JSON.stringify(files)).not.toContain('Lead Engineer');
  });
});
