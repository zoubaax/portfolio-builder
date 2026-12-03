import { createEmptyPortfolio } from '../utils/portfolioDefaults';
/**
 * Portfolio Schema Definitions and Theme Presets
 * Serves as the single source of truth for the AI Generator, Live Preview, and Exporter.
 */

export const THEME_PRESETS = {
  'midnight-code': {
    id: 'midnight-code',
    name: 'Midnight Code',
    description: 'A sleek and modern design with a focus on clarity and elegance.',
    palette: {
          "bg": "rgb(15, 23, 42)",
          "surface": "",
          "surfaceHover": "#1f2937",
          "surfaceCard": "",
          "textPrimary": "rgb(226, 232, 240)",
          "textSecondary": "rgb(148, 163, 184)",
          "accent": "rgba(0, 0, 0, 0)",
          "accentHover": "#00b4d8",
          "accentGlow": "rgba(0, 217, 255, 0.25)",
          "border": "0px solid rgb(229, 231, 235)",
          "borderHover": "rgba(255,255,255,0.2)"
    },
    typography: {
          "headingFont": "__inter_20b187, __inter_Fallback_20b187, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, \"Helvetica Neue\", Arial, \"Noto Sans\", sans-serif, \"Apple Color Emoji\", \"Segoe UI Emoji\", \"Segoe UI Symbol\", \"Noto Color Emoji\"",
          "bodyFont": "\"Times New Roman\"",
          "monoFont": "'JetBrains Mono', monospace",
          "radius": "0px"
    }
  },

  'galactic-noir': {
    id: 'galactic-noir',
    name: 'Galactic Noir',
    description: 'A sleek, futuristic design with a cosmic touch.',
    palette: {
          "bg": "rgb(10, 10, 10)",
          "surface": "rgba(17, 17, 17, 0.5)",
          "surfaceHover": "#1f2937",
          "surfaceCard": "rgba(17, 17, 17, 0.5)",
          "textPrimary": "rgb(255, 255, 255)",
          "textSecondary": "rgb(255, 255, 255)",
          "accent": "rgba(0, 0, 0, 0)",
          "accentHover": "#00b4d8",
          "accentGlow": "rgba(0, 217, 255, 0.25)",
          "border": "1px solid rgba(255, 255, 255, 0.14)",
          "borderHover": "rgba(255,255,255,0.2)"
    },
    typography: {
          "headingFont": "Comfortaa, cursive",
          "bodyFont": "Comfortaa, \"Comfortaa Fallback\"",
          "monoFont": "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, \"Liberation Mono\", \"Courier New\", monospace",
          "radius": "16px"
    }
  },

  'modern-fullstack': {
    id: 'modern-fullstack',
    name: 'modern fullstack',
    description: 'A sleek and innovative portfolio design with a focus on creativity and modern aesthetics.',
    palette: {
          "bg": "#000000",
          "surface": "#1a1a1a",
          "surfaceHover": "#333333",
          "surfaceCard": "#262626",
          "textPrimary": "#ffffff",
          "textSecondary": "#b3b3b3",
          "accent": "#ff69b4",
          "accentHover": "#ff85c1",
          "accentGlow": "rgba(255, 105, 180, 0.5)",
          "border": "rgba(255, 255, 255, 0.1)",
          "borderHover": "rgba(255, 255, 255, 0.2)"
    },
    typography: {
          "headingFont": "'Outfit', sans-serif",
          "bodyFont": "'Inter', sans-serif",
          "monoFont": "'JetBrains Mono', monospace",
          "radius": "1rem"
    }
  },

  'cyber-dark': {
    id: 'cyber-dark',
    name: 'Cyber Slate',
    description: 'Modern developer aesthetic with deep dark tones and indigo glow',
    palette: {
      bg: '#0a0e17',
      surface: '#111827',
      surfaceHover: '#1f2937',
      surfaceCard: 'rgba(17, 24, 39, 0.75)',
      textPrimary: '#f9fafb',
      textSecondary: '#9ca3af',
      accent: '#6366f1',
      accentHover: '#4f46e5',
      accentGlow: 'rgba(99, 102, 241, 0.25)',
      border: 'rgba(255, 255, 255, 0.08)',
      borderHover: 'rgba(99, 102, 241, 0.4)',
    },
    typography: {
      headingFont: "'Outfit', sans-serif",
      bodyFont: "'Inter', sans-serif",
      monoFont: "'JetBrains Mono', monospace",
      radius: '0.875rem', // 14px rounded
    },
  },
  'bento-violet': {
    id: 'bento-violet',
    name: 'Bento Violet',
    description: 'High-contrast modern SaaS vibe with purple gradients and bento borders',
    palette: {
      bg: '#070709',
      surface: '#121118',
      surfaceHover: '#1a1924',
      surfaceCard: 'rgba(18, 17, 24, 0.85)',
      textPrimary: '#ffffff',
      textSecondary: '#a1a1aa',
      accent: '#a855f7',
      accentHover: '#9333ea',
      accentGlow: 'rgba(168, 85, 247, 0.25)',
      border: 'rgba(168, 85, 247, 0.15)',
      borderHover: 'rgba(168, 85, 247, 0.4)',
    },
    typography: {
      headingFont: "'Space Grotesk', sans-serif",
      bodyFont: "'Inter', sans-serif",
      monoFont: "'JetBrains Mono', monospace",
      radius: '1.25rem', // 20px rounded
    },
  },
  'minimal-editorial': {
    id: 'minimal-editorial',
    name: 'Editorial Ivory',
    description: 'Warm, refined light design with luxury typography and crisp borders',
    palette: {
      bg: '#fbf9f5',
      surface: '#ffffff',
      surfaceHover: '#f5f2eb',
      surfaceCard: 'rgba(255, 255, 255, 0.95)',
      textPrimary: '#141413',
      textSecondary: '#666560',
      accent: '#18181b',
      accentHover: '#27272a',
      accentGlow: 'rgba(24, 24, 27, 0.1)',
      border: 'rgba(0, 0, 0, 0.08)',
      borderHover: 'rgba(0, 0, 0, 0.2)',
    },
    typography: {
      headingFont: "'Playfair Display', serif",
      bodyFont: "'Inter', sans-serif",
      monoFont: "'JetBrains Mono', monospace",
      radius: '0.5rem', // 8px rounded
    },
  },
  'nordic-teal': {
    id: 'nordic-teal',
    name: 'Nordic Clean',
    description: 'Crisp minimalist light slate with fresh emerald & teal accents',
    palette: {
      bg: '#0f172a',
      surface: '#1e293b',
      surfaceHover: '#334155',
      surfaceCard: 'rgba(30, 41, 59, 0.8)',
      textPrimary: '#f8fafc',
      textSecondary: '#94a3b8',
      accent: '#14b8a6',
      accentHover: '#0d9488',
      accentGlow: 'rgba(20, 184, 166, 0.25)',
      border: 'rgba(255, 255, 255, 0.07)',
      borderHover: 'rgba(20, 184, 166, 0.4)',
    },
    typography: {
      headingFont: "'Outfit', sans-serif",
      bodyFont: "'Inter', sans-serif",
      monoFont: "'JetBrains Mono', monospace",
      radius: '1rem',
    },
  },
  'superdesign-ember': {
    id: 'superdesign-ember',
    name: 'Superdesign Ember',
    description: 'Obsidian luxury dark with intense flame orange accents',
    palette: {
      bg: '#050507',
      surface: '#0f0f13',
      surfaceHover: '#181820',
      surfaceCard: 'rgba(15, 15, 19, 0.85)',
      textPrimary: '#ffffff',
      textSecondary: '#a1a1aa',
      accent: '#FF4500',
      accentHover: '#ff5722',
      accentGlow: 'rgba(255, 69, 0, 0.3)',
      border: 'rgba(255, 69, 0, 0.25)',
      borderHover: 'rgba(255, 69, 0, 0.5)',
    },
    typography: {
      headingFont: "'Outfit', sans-serif",
      bodyFont: "'Inter', sans-serif",
      monoFont: "'JetBrains Mono', monospace",
      radius: '1rem',
    },
  },
  'emerald-matrix': {
    id: 'emerald-matrix',
    name: 'Emerald Matrix',
    description: 'Deep cybersecurity black with vivid emerald green glow',
    palette: {
      bg: '#050a07',
      surface: '#0d1712',
      surfaceHover: '#13241b',
      surfaceCard: 'rgba(13, 23, 18, 0.85)',
      textPrimary: '#f0fdf4',
      textSecondary: '#86efac',
      accent: '#10b981',
      accentHover: '#059669',
      accentGlow: 'rgba(16, 185, 129, 0.3)',
      border: 'rgba(16, 185, 129, 0.25)',
      borderHover: 'rgba(16, 185, 129, 0.5)',
    },
    typography: {
      headingFont: "'JetBrains Mono', monospace",
      bodyFont: "'Inter', sans-serif",
      monoFont: "'JetBrains Mono', monospace",
      radius: '0.75rem',
    },
  },
  'devops-architect': {
    id: 'devops-architect',
    name: 'DevOps Architect',
    description: 'Style sombre haute fidélité pour architectes cloud et ingénieurs infrastructure',
    palette: {
      bg: '#0a0d14',
      surface: '#121723',
      surfaceHover: '#1a2234',
      surfaceCard: 'rgba(18, 23, 35, 0.85)',
      textPrimary: '#f8fafc',
      textSecondary: '#94a3b8',
      accent: '#38bdf8',
      accentHover: '#0284c7',
      accentGlow: 'rgba(56, 189, 248, 0.3)',
      border: 'rgba(255, 255, 255, 0.08)',
      borderHover: 'rgba(56, 189, 248, 0.4)',
    },
    typography: {
      headingFont: "'Outfit', sans-serif",
      bodyFont: "'Inter', sans-serif",
      monoFont: "'JetBrains Mono', monospace",
      radius: '0.75rem',
    },
  },
};

export const GLOBAL_TEMPLATES = [
  {
      "id": "midnight-code",
      "name": "Midnight Code",
      "category": "Minimaliste & \u00c9pur\u00e9",
      "description": "A sleek and modern design with a focus on clarity and elegance.",
      "themeId": "midnight-code",
      "badges": [
          "Dark Mode",
          "Minimalist Layout",
          "Professional Typography",
          "Clean Aesthetic"
      ],
      "previewColors": [
          "rgb(15, 23, 42)",
          "rgb(226, 232, 240)",
          "rgba(0, 0, 0, 0)"
      ],
      "sectionVariants": {
          "hero": "midnight-code",
          "about": "midnight-code",
          "skills": "midnight-code",
          "projects": "midnight-code",
          "experience": "midnight-code",
          "contact": "minimal-card"
      }
  },
  {
      "id": "galactic-noir",
      "name": "Galactic Noir",
      "category": "Innovant & Cr\u00e9atif",
      "description": "A sleek, futuristic design with a cosmic touch.",
      "themeId": "galactic-noir",
      "badges": [
          "Dark Mode",
          "Futuristic",
          "Minimalist",
          "Responsive"
      ],
      "previewColors": [
          "rgb(10, 10, 10)",
          "rgb(255, 255, 255)",
          "rgba(0, 0, 0, 0)"
      ],
      "sectionVariants": {
          "hero": "galactic-noir",
          "about": "galactic-noir",
          "skills": "galactic-noir",
          "projects": "galactic-noir",
          "experience": "galactic-noir",
          "contact": "minimal-card"
      }
  },
  {
    id: 'modern-fullstack',
    name: 'Modern Fullstack (Mannan)',
    category: 'Innovant & Créatif',
    description: 'Design épuré et contemporain inspiré de mannan.io avec cartes douces et accents rose/magenta vibrants.',
    themeId: 'modern-fullstack',
    badges: ['Fullstack Layout', 'Pink Glow Accent', 'Card Glow', 'Clean Typography'],
    previewColors: ['#000000', '#1a1a1a', '#ff69b4'],
    sectionVariants: {
      hero: 'modern-fullstack',
      about: 'modern-fullstack',
      skills: 'modern-fullstack',
      projects: 'modern-fullstack',
      experience: 'modern-fullstack',
      contact: 'minimal-card'
    }
  },
  {
    id: 'devops-architect',
    name: 'DevOps & Cloud Architect',
    category: 'DevOps & Cloud',
    description: 'Portfolio d’ingénieur DevOps avec animations néon, typewriter, cartes 3D flip et double-colonne carrière.',
    themeId: 'devops-architect',
    badges: ['Typewriter Hero', '4 Stat Cards', '3D Flip Skills', 'Lightbar Projects'],
    previewColors: ['#0a0d14', '#191919', '#38bdf8'],
    sectionVariants: {
      hero: 'devops-architect',
      about: 'devops-architect',
      skills: 'devops-architect',
      projects: 'devops-architect',
      experience: 'devops-architect',
      contact: 'minimal-card'
    }
  },
  {
    id: 'terminal-hacker',
    name: 'Terminal CLI & Systems Hacker',
    category: 'Terminal & CLI',
    description: 'Interface terminal bash interactive avec console Linux, typographie monospace et look cyber-sécurité.',
    themeId: 'emerald-matrix',
    badges: ['Interactive Terminal', 'Live Bash Output', 'Monospace Font', 'Matrix Glow'],
    previewColors: ['#050a07', '#0d1712', '#10b981'],
    sectionVariants: {
      hero: 'terminal-dev',
      about: 'classic-story',
      skills: 'pill-cloud',
      projects: 'bento-grid',
      experience: 'clean-cards',
      contact: 'minimal-card'
    }
  },
  {
    id: 'bento-violet',
    name: 'Bento Violet SaaS & AI',
    category: 'Fullstack & SaaS',
    description: 'Design ultra-moderne inspiré des interfaces SaaS de pointe avec grilles bento haute densité et lueur violette.',
    themeId: 'bento-violet',
    badges: ['Bento Grid UI', 'Purple Glow', 'Space Grotesk', 'Rounded Bento Cards'],
    previewColors: ['#070709', '#121118', '#a855f7'],
    sectionVariants: {
      hero: 'split-portrait',
      about: 'bento',
      skills: 'category-cards',
      projects: 'bento-grid',
      experience: 'timeline',
      contact: 'split-box'
    }
  },
  {
    id: 'cyber-slate',
    name: 'Cyber Slate Fullstack',
    category: 'Fullstack & SaaS',
    description: 'Esthétique développeur moderne avec arrière-plans ardoise sombre et touches indigo élégantes.',
    themeId: 'cyber-dark',
    badges: ['Split Portrait', 'Category Cards', 'Timeline Journey', 'Indigo Accents'],
    previewColors: ['#0a0e17', '#111827', '#6366f1'],
    sectionVariants: {
      hero: 'split-portrait',
      about: 'bento',
      skills: 'category-cards',
      projects: 'bento-grid',
      experience: 'timeline',
      contact: 'minimal-card'
    }
  },
  {
    id: 'superdesign-ember',
    name: 'Superdesign Ember Lead',
    category: 'Minimalist & Luxe',
    description: 'Look obsidienne haute intensité avec des contrastes flamboyants orange vif pour profils lead & architectes.',
    themeId: 'superdesign-ember',
    badges: ['Flame Orange Glow', 'High Contrast UI', 'Bento Projects', 'Clean Architecture'],
    previewColors: ['#050507', '#0f0f13', '#FF4500'],
    sectionVariants: {
      hero: 'minimal-centered',
      about: 'bento',
      skills: 'pill-cloud',
      projects: 'card-grid',
      experience: 'clean-cards',
      contact: 'minimal-card'
    }
  },
  {
    id: 'editorial-ivory',
    name: 'Editorial Ivory Minimalist',
    category: 'Minimalist & Luxe',
    description: 'Design épuré et raffiné sur fond clair ivoire avec typographie Playfair Display pour créatifs et consultants.',
    themeId: 'minimal-editorial',
    badges: ['Serif Typography', 'Light Luxury Theme', 'Classic Story', 'Minimalist List'],
    previewColors: ['#fbf9f5', '#ffffff', '#18181b'],
    sectionVariants: {
      hero: 'minimal-centered',
      about: 'classic-story',
      skills: 'pill-cloud',
      projects: 'minimal-list',
      experience: 'clean-cards',
      contact: 'split-box'
    }
  }
];

export const createFreshPortfolio = (name = '', avatar = '') => createEmptyPortfolio(THEME_PRESETS['cyber-dark'], name, avatar);
