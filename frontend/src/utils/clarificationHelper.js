/**
 * Logical ambiguity & multi-step wizard helper for the AI Portfolio Builder.
 * Ensures underspecified requests (e.g. "make it gray", "create a portfolio")
 * ask clarifying questions with clickable buttons before mutating the portfolio.
 */

const FRENCH_HINT_RE = /\b(je|j'ai|j'aimerais|mon|ma|mes|le|la|les|un|une|des|rends|mets|passe|fais|faire|ajoute[rz]?|ajouter|modifie[rz]?|am[eé]liore[rz]?|cr[eé]e[rz]?|g[eé]n[eè]re[rz]?|construi[st]|m'appelle|couleur|couleurs|fond|texte|carte|cartes|bouton|boutons|th[eè]me|gris|grise|bleu|bleue|vert|verte|rouge|noir|noire|blanc|blanche|sombre|clair|claire|comp[eé]tences|exp[eé]riences?|projets?|ça|tout|plus|pour|avec|quel|quelle|veuillez)\b/i;

export function isFrenchPrompt(text = '') {
  return FRENCH_HINT_RE.test(text);
}

export function resolveLanguage(prompt = '', lockedLanguage = null) {
  if (lockedLanguage === 'fr' || lockedLanguage === 'en') {
    return lockedLanguage;
  }
  return isFrenchPrompt(prompt) ? 'fr' : 'en';
}

const TARGET_KEYWORDS_RE = /\b(background|bg|fond|arri[eè]re-plan|text|texte|font|police|surface|card|cards|carte|cartes|accent|button|buttons|bouton|boutons|theme|th[eè]me|palette|hero|about|projects|projets|skills|comp[eé]tences|experience|exp[eé]rience|contact|header|footer|border|bordure|badge|title|titre|name|nom|bio|avatar|image)\b/i;

const COLOR_WORD_RE = /\b(gray|grey|gris|grise|blue|bleu|bleue|red|rouge|green|vert|verte|yellow|jaune|purple|violet|violette|pink|rose|orange|black|noir|noire|white|blanc|blanche|dark|sombre|light|clair|claire|ivory|ivoire|beige|slate|emerald|indigo|cyan|amber|teal|neutral|monochrome)\b/i;

const SHADE_SPECIFIED_RE = /(#[0-9a-f]{3,8}|\b(light|soft|pale|pastel|dark|deep|charcoal|slate|warm|cool|medium|clair|claire|doux|douce|fonc[eé]|sombre|anthracite|ardoise)\b)/i;

const GENERIC_CREATION_RE = /^(?:(?:je veux|j'aimerais|i want|i'd like|i would like|help me|can you|please)\s+(?:to\s+|de\s+|à\s+)?)?(?:create|build|make|generate|design|start|cr[eé]e[rz]?|fais|faire|g[eé]n[eè]re[rz]?|construi[st])?\s*(?:a|an|me a|my|un|mon|le)?\s*(?:new\s+|nouveau\s+)?(?:portfolio|site|website|page)\s*[!.]*$/i;

const CREATION_INTENT_RE = /\b(?:(?:je veux|j'aimerais|i want|i'd like|i would like|help me|can you|please)\s+(?:to\s+|de\s+|à\s+)?(?:create|build|make|generate|design|start|cr[eé]e[rz]?|fais|faire|g[eé]n[eè]re[rz]?|construi[st])|(?:create|build|make|generate|cr[eé]e[rz]?|g[eé]n[eè]re[rz]?|construi[st])\s+(?:a|an|me a|my|un|mon|le)?\s*(?:new\s+|nouveau\s+)?(?:portfolio|site|website|page)|(?:want|aimerais|veux)\s+(?:a|an|un)\s+(?:new\s+|nouveau\s+)?(?:portfolio|site|website))\b/i;

const ROLE_SPECIFIED_RE = /\b(developer|dev|d[eé]veloppeur|d[eé]veloppeuse|engineer|ing[eé]nieur|ing[eé]nieure|designer|architect|architecte|scientist|analyst|analyste|manager|consultant|consultante|freelance|student|[eé]tudiant|[eé]tudiante|artist|artiste|photographer|photographe|writer|r[eé]dacteur|full[\s-]?stack|front[\s-]?end|back[\s-]?end|devops|cloud|data|ai|ia|ml|machine learning|cybersecurity|mobile|ios|android|ux|ui|product|robotics|embedded|ceramic)\b/i;

const NAME_OR_BIO_SPECIFIED_RE = /\b(?:my name is|named|called|je m'appelle|mon nom est)\s+[a-z\u00C0-\u024F\u4e00-\u9fff]{2,}/i;

const STYLE_OR_COLOR_SPECIFIED_RE = /#[0-9a-f]{3,8}|\b(theme|th[eè]me|palette|minimal|minimalist|minimaliste|modern|moderne|editorial|[eé]ditorial|cyber|nordic|nordique|warm|chaleureux|clean|[eé]pur[eé]|luxury|brutalist)\b/i;

const FOCUS_SPECIFIED_RE = /\b(projects?|projets?|github|skills?|comp[eé]tences?|tech\s*stack|experience|exp[eé]riences?|career|parcours|balanced|[eé]quilibr[eé]e?|overview|all sections|toutes les sections|publications|testimonials)\b/i;

const VAGUE_IMPROVE_RE = /^(improve|fix|update|upgrade|enhance|polish|modernize|am[eé]liore[rz]?|corrige[rz]?|modernise[rz]?|rends|make)\s*(it|this|that|le|la|ça|mon portfolio|my portfolio|everything|tout)?\s*(better|nicer|cleaner|modern|pro|plus pro|mieux|plus beau|plus joli)?\s*[!.]*$/i;

const ADD_PROJECT_VAGUE_RE = /^(?:add|create|insert|import|ajoute[rz]?|cr[eé]e[rz]?|importe[rz]?)\s*(?:a|an|some|new|un|une|des|mon|mes)?\s*(?:project|projects|projet|projets)\s*[!.]*$/i;

const ADD_EXPERIENCE_VAGUE_RE = /^(?:add|create|insert|ajoute[rz]?|cr[eé]e[rz]?)\s*(?:a|an|some|new|un|une|des|mon|mes)?\s*(?:experience|experiences|work experience|job|career|exp[eé]rience|exp[eé]riences|poste)\s*[!.]*$/i;

const ADD_SKILLS_VAGUE_RE = /^(?:add|create|insert|ajoute[rz]?|cr[eé]e[rz]?)\s*(?:a|an|some|new|un|une|des|mon|mes)?\s*(?:skill|skills|tech stack|stack|comp[eé]tence|comp[eé]tences)\s*[!.]*$/i;

const CHANGE_COLOR_VAGUE_RE = /^(change|modify|update|switch|modifie[rz]?|change[rz]?)\s*(the\s+|la\s+|les\s+)?(color|colors|couleur|couleurs|style|look|theme|th[eè]me)\s*[!.]*$/i;

const AMBIGUOUS_PRONOUN_COLOR_RE = /^(make|turn|set|change|rends|mets|passe)\s*(it|this|that|le|la|ça|tout)?\s*(to\s+|in\s+|en\s+)?(gray|grey|gris|grise|blue|bleu|bleue|red|rouge|green|vert|verte|yellow|jaune|purple|violet|violette|pink|rose|orange|black|noir|noire|white|blanc|blanche|dark|sombre|light|clair|claire|darker|lighter|plus sombre|plus clair)\s*[!.]*$/i;

const OTHER_PLACEHOLDER_RE = /^(?:other|autre|custom|personnalis[eé])(?:\s*(?:\.\.\.|…|\(specify\)|\(pr[eé]ciser\)|\(custom\)|\(personnalis[eé]\)))?$/i;
const CUSTOM_OPTION_ID_RE = /^(?:(?:opt|option)[-_])?(?:other|autre|custom|personnalis[eé])(?:[-_].*)?$/i;
const CUSTOM_OPTION_LABEL_RE = /^(?:other|autre|custom|personnalis[eé])(?:\s*(?:\/|-|:|\.\.\.|…|\(|$|\s+(?:option|choice|color|couleur|shade|nuance|role|r[oô]le|target|[eé]l[eé]ment|focus|style|answer|r[eé]ponse|input|value|please|specify|pr[eé]ciser)))/i;
const CUSTOM_OPTION_SUFFIX_RE = /^(?:.*\s)?personnalis[eé]e?s?\s*(?:\.\.\.|…|\(pr[eé]ciser\))?$/i;

/**
 * Returns true if the given text is merely an "Other" / "Autre" / "Custom" placeholder
 * rather than a concrete user preference.
 */
export function isPlaceholderOtherText(text) {
  if (typeof text !== 'string') return false;
  const trimmed = text.trim();
  if (!trimmed) return false;
  return OTHER_PLACEHOLDER_RE.test(trimmed);
}

/**
 * Returns true if a clarification option is a trigger for inline custom text entry
 * ("Other", "Autre", "Custom", "Personnalisé", or explicitly flagged with isCustom/allowCustomInput).
 */
export function isCustomOtherOption(opt) {
  if (!opt) return false;
  if (typeof opt === 'string') {
    return isPlaceholderOtherText(opt) || CUSTOM_OPTION_LABEL_RE.test(opt.trim()) || CUSTOM_OPTION_SUFFIX_RE.test(opt.trim());
  }
  if (typeof opt === 'object') {
    if (opt.isCustomValue) return false;
    if (opt.isCustom === true || opt.allowCustomInput === true) return true;
    if (typeof opt.id === 'string' && CUSTOM_OPTION_ID_RE.test(opt.id.trim())) return true;
    if (isPlaceholderOtherText(opt.label) || isPlaceholderOtherText(opt.value)) return true;
    if (typeof opt.label === 'string') {
      const trimmedLabel = opt.label.trim();
      if (CUSTOM_OPTION_LABEL_RE.test(trimmedLabel) || CUSTOM_OPTION_SUFFIX_RE.test(trimmedLabel)) {
        return true;
      }
    }
  }
  return false;
}

function hasPortfolioIdentity(portfolio) {
  if (!portfolio || !Array.isArray(portfolio.sections)) return false;
  const hero = portfolio.sections.find((s) => s.type === 'hero')?.data;
  const about = portfolio.sections.find((s) => s.type === 'about')?.data;
  const hasName = typeof hero?.name === 'string' && hero.name.trim().length > 0;
  const hasBio = Array.isArray(about?.bio)
    ? about.bio.some((p) => typeof p === 'string' && p.trim().length > 0)
    : (typeof about?.bio === 'string' && about.bio.trim().length > 0);
  return hasName || hasBio;
}

/**
 * Returns true when the prompt already has clear, unambiguous intent & target
 * and should NOT be intercepted by clarification before calling the builder.
 */
export function isClearlyActionablePrompt(prompt = '') {
  const trimmed = prompt.trim();
  if (!trimmed) return false;
  if (isPlaceholderOtherText(trimmed)) return false;
  if (trimmed.includes('User-selected preference:') || trimmed.includes('User-selected palette:')) {
    return true;
  }
  if (GENERIC_CREATION_RE.test(trimmed)) return false;
  if (AMBIGUOUS_PRONOUN_COLOR_RE.test(trimmed)) return false;
  if (CHANGE_COLOR_VAGUE_RE.test(trimmed)) return false;
  if (VAGUE_IMPROVE_RE.test(trimmed)) return false;
  if (ADD_PROJECT_VAGUE_RE.test(trimmed)) return false;
  if (ADD_EXPERIENCE_VAGUE_RE.test(trimmed)) return false;
  if (ADD_SKILLS_VAGUE_RE.test(trimmed)) return false;

  // Partially specified creation intent (e.g. "my name is amine im ai engineer and i want to build a portfolio")
  // missing color/style or focus/sections should go through clarification wizard
  if (CREATION_INTENT_RE.test(trimmed)) {
    const hasColorOrStyle = COLOR_WORD_RE.test(trimmed) || STYLE_OR_COLOR_SPECIFIED_RE.test(trimmed);
    const hasFocus = FOCUS_SPECIFIED_RE.test(trimmed);
    if (!hasColorOrStyle || !hasFocus) {
      return false;
    }
  }

  // If it's very short (<= 4 words) and lacks a clear target keyword, treat as potentially ambiguous
  const wordCount = trimmed.split(/\s+/).length;
  if (wordCount <= 4 && !TARGET_KEYWORDS_RE.test(trimmed)) {
    return false;
  }

  return true;
}

/**
 * Deterministic logical clarification & multi-step wizard fallback.
 * Used when the backend /clarify endpoint is unavailable or as a fast local guard.
 */
export function detectLocalClarification({ prompt = '', isFreshSession = false, conversationHistory = [], portfolio = null, language = null }) {
  const trimmed = prompt.trim();
  const isFr = resolveLanguage(trimmed, language) === 'fr';
  const effectiveHistory = (conversationHistory || []).filter((item) => {
    if (!item) return false;
    const val = item.value ?? item.answer ?? '';
    return typeof val === 'string' && val.trim().length > 0 && !isPlaceholderOtherText(val);
  });
  const answeredKeys = new Set(effectiveHistory.map((item) => item.stepType).filter(Boolean));
  const lastAnswer = effectiveHistory[effectiveHistory.length - 1]?.answer || '';

  // 1. Fresh portfolio creation (generic or partially specified) -> ask ONLY missing info
  if (isFreshSession && (GENERIC_CREATION_RE.test(trimmed) || CREATION_INTENT_RE.test(trimmed))) {
    const hasRole = ROLE_SPECIFIED_RE.test(trimmed) || answeredKeys.has('role');
    const hasColor = COLOR_WORD_RE.test(trimmed) || STYLE_OR_COLOR_SPECIFIED_RE.test(trimmed) || answeredKeys.has('color');
    const hasFocus = FOCUS_SPECIFIED_RE.test(trimmed) || answeredKeys.has('focus');
    const hasIdentity = NAME_OR_BIO_SPECIFIED_RE.test(trimmed) || hasPortfolioIdentity(portfolio) || answeredKeys.has('identity');

    if (!hasRole) {
      return {
        status: 'clarify',
        stepType: 'role',
        questionMessage: isFr
          ? 'Avec plaisir ! Pour commencer, quel est votre profil ou spécialité ?'
          : 'Great! To tailor your portfolio, what is your primary role or discipline?',
        options: [
          { id: 'fullstack', label: isFr ? 'Développeur Full-Stack' : 'Full-Stack Developer', value: 'Full-Stack Developer', iconKey: 'fullstack' },
          { id: 'ai', label: isFr ? 'Ingénieur IA / Data' : 'AI / Data Engineer', value: 'AI / Data Engineer', iconKey: 'ai' },
          { id: 'frontend', label: isFr ? 'Développeur Frontend / UI' : 'Frontend / UI Developer', value: 'Frontend / UI Developer', iconKey: 'frontend' },
          { id: 'devops', label: isFr ? 'Ingénieur DevOps / Cloud' : 'DevOps / Cloud Engineer', value: 'DevOps / Cloud Engineer', iconKey: 'devops' },
          { id: 'designer', label: isFr ? 'Designer Produit / UX' : 'Product / UX Designer', value: 'Product / UX Designer', iconKey: 'designer' },
          { id: 'other', label: isFr ? 'Autre...' : 'Other...', value: 'other', isCustom: true, iconKey: 'custom' },
        ],
      };
    }

    if (!hasColor) {
      return {
        status: 'clarify',
        stepType: 'color',
        questionMessage: isFr
          ? 'Quelle ambiance visuelle et palette de couleurs préférez-vous ?'
          : 'Which visual style and color palette would you like?',
        options: [],
      };
    }

    if (!hasIdentity) {
      return {
        status: 'clarify',
        stepType: 'identity',
        offerGithubImport: true,
        questionMessage: isFr
          ? 'Souhaitez-vous renseigner votre nom et une courte bio, ou générer directement la structure complète prête à éditer ?'
          : 'Would you like to add your name and a short bio, or generate the complete portfolio structure ready to edit?',
        options: [
          { id: 'enter-identity', label: isFr ? 'Saisir nom & courte bio' : 'Enter name & short bio', value: 'other', isCustom: true, iconKey: 'identity' },
          { id: 'proceed-structure', label: isFr ? 'Générer la structure complète prête à éditer' : 'Generate complete structure ready to edit', value: 'Include ALL sections in order (hero, about, projects, skills, experience, contact) ready to edit without inventing personal details', iconKey: 'sparkles' },
        ],
      };
    }

    const summary = effectiveHistory.map((h) => `${h.stepType || 'detail'}: ${h.value || h.answer}`).join('; ');
    return {
      status: 'ready',
      offerGithubImport: true,
      refinedPrompt: `${trimmed}. ${summary ? `User preferences: ${summary}. ` : ''}Mandatory: include ALL sections in order (hero, about, projects, skills, experience, contact).`,
    };
  }

  // 2. Ambiguous color / style request like "make it gray", "rends le gris", "change the color"
  if (AMBIGUOUS_PRONOUN_COLOR_RE.test(trimmed) || CHANGE_COLOR_VAGUE_RE.test(trimmed) || (COLOR_WORD_RE.test(trimmed) && !TARGET_KEYWORDS_RE.test(trimmed))) {
    const colorMatch = trimmed.match(COLOR_WORD_RE);
    const requestedColor = colorMatch ? colorMatch[0] : '';

    if (!answeredKeys.has('target')) {
      return {
        status: 'clarify',
        stepType: 'target',
        questionMessage: isFr
          ? (requestedColor
              ? `De quel élément parlez-vous pour la couleur « ${requestedColor} » ?`
              : 'De quel élément souhaitez-vous modifier la couleur ?')
          : (requestedColor
              ? `What would you like to make ${requestedColor}? Please choose the target:`
              : 'What part of the portfolio would you like to recolor?'),
        options: [
          {
            id: 'bg',
            label: isFr ? 'Arrière-plan (Background)' : 'Page Background (bg)',
            value: 'page background (theme.palette.bg)',
            description: isFr ? 'Fond principal de la page' : 'Main page canvas color',
            iconKey: 'bg',
          },
          {
            id: 'surface',
            label: isFr ? 'Cartes & Surfaces' : 'Cards & Surface',
            value: 'cards and surface containers (theme.palette.surface)',
            description: isFr ? 'Fond des cartes projets et blocs' : 'Project cards & section boxes',
            iconKey: 'surface',
          },
          {
            id: 'text',
            label: isFr ? 'Texte (Titres & Paragraphes)' : 'Text Color',
            value: 'text colors (theme.palette.textPrimary and textSecondary)',
            description: isFr ? 'Couleur du texte principal et secondaire' : 'Headings & body copy',
            iconKey: 'text',
          },
          {
            id: 'accent',
            label: isFr ? 'Accent & Boutons' : 'Accent & Buttons',
            value: 'accent and buttons (theme.palette.accent)',
            description: isFr ? 'Liens, badges et boutons CTA' : 'Links, badges & CTA buttons',
            iconKey: 'accent',
          },
          {
            id: 'theme',
            label: isFr ? 'Tout le thème' : 'Entire Theme',
            value: 'entire theme palette (bg, surface, text, accent)',
            description: isFr ? 'Harmoniser toute la palette' : 'Harmonize all colors together',
            iconKey: 'theme',
          },
          {
            id: 'other',
            label: isFr ? 'Autre élément...' : 'Other...',
            value: 'other',
            isCustom: true,
            iconKey: 'custom',
          },
        ],
      };
    }

    // Step 2 for vague color change without any color mentioned -> ask for color/palette
    if (!answeredKeys.has('color') && !COLOR_WORD_RE.test(trimmed) && !COLOR_WORD_RE.test(lastAnswer) && !/#[0-9a-f]{3,8}/i.test(lastAnswer)) {
      return {
        status: 'clarify',
        stepType: 'color',
        questionMessage: isFr
          ? 'Quelle couleur ou palette souhaitez-vous appliquer ?'
          : 'Which color or palette would you like to apply?',
        options: [],
      };
    }

    // Step 2 for color: if generic color without shade, ask shade with swatches
    if (!answeredKeys.has('shade') && !SHADE_SPECIFIED_RE.test(trimmed) && !SHADE_SPECIFIED_RE.test(lastAnswer)) {
      const isGray = /\b(gray|grey|gris|grise)\b/i.test(trimmed);
      if (isGray) {
        return {
          status: 'clarify',
          stepType: 'shade',
          questionMessage: isFr
            ? 'Quelle nuance de gris préférez-vous ?'
            : 'Which shade of gray would you like?',
          options: [
            { id: 'gray-soft', label: isFr ? 'Gris Clair Ardoise (#f1f5f9)' : 'Soft Cool Gray (#f1f5f9)', value: 'soft cool light gray (#f1f5f9)', colorSwatch: '#f1f5f9' },
            { id: 'gray-warm', label: isFr ? 'Gris Pierre Doux (#e7e5e4)' : 'Warm Stone Gray (#e7e5e4)', value: 'warm neutral stone gray (#e7e5e4)', colorSwatch: '#e7e5e4' },
            { id: 'gray-mid', label: isFr ? 'Gris Moyen (#94a3b8)' : 'Medium Slate (#94a3b8)', value: 'medium slate gray (#94a3b8)', colorSwatch: '#94a3b8' },
            { id: 'gray-charcoal', label: isFr ? 'Gris Anthracite (#1f2937)' : 'Charcoal Dark (#1f2937)', value: 'charcoal dark gray (#1f2937)', colorSwatch: '#1f2937' },
            { id: 'gray-auto', label: isFr ? 'Automatique (Meilleur contraste)' : 'Auto (Best Contrast)', value: 'balanced gray with optimal readable contrast', iconKey: 'sparkles' },
            { id: 'other', label: isFr ? 'Autre nuance / Hex...' : 'Other shade / Hex...', value: 'other', isCustom: true, iconKey: 'custom' },
          ],
        };
      }
      if (requestedColor) {
        const isBlue = /\b(blue|bleu|bleue)\b/i.test(requestedColor);
        const isGreen = /\b(green|vert|verte)\b/i.test(requestedColor);
        const swatches = isBlue
          ? [
              { id: 'shade-light', label: isFr ? 'Bleu Ciel Doux (#eff6ff)' : 'Soft Sky Blue (#eff6ff)', value: 'soft sky blue (#eff6ff)', colorSwatch: '#eff6ff' },
              { id: 'shade-mid', label: isFr ? 'Bleu Cobalt (#2563eb)' : 'Cobalt Blue (#2563eb)', value: 'cobalt blue (#2563eb)', colorSwatch: '#2563eb' },
              { id: 'shade-deep', label: isFr ? 'Bleu Nuit (#0f172a)' : 'Midnight Navy (#0f172a)', value: 'midnight navy blue (#0f172a)', colorSwatch: '#0f172a' },
            ]
          : isGreen
            ? [
                { id: 'shade-light', label: isFr ? 'Menthe Douce (#f0fdf4)' : 'Soft Mint (#f0fdf4)', value: 'soft mint green (#f0fdf4)', colorSwatch: '#f0fdf4' },
                { id: 'shade-mid', label: isFr ? 'Émeraude (#059669)' : 'Emerald Green (#059669)', value: 'emerald green (#059669)', colorSwatch: '#059669' },
                { id: 'shade-deep', label: isFr ? 'Forêt Profond (#064e3b)' : 'Deep Forest (#064e3b)', value: 'deep forest green (#064e3b)', colorSwatch: '#064e3b' },
              ]
            : [
                { id: 'shade-light', label: isFr ? `Nuance claire (${requestedColor})` : `Light / Soft ${requestedColor}`, value: `light soft ${requestedColor}` },
                { id: 'shade-mid', label: isFr ? `Nuance vive (${requestedColor})` : `Balanced ${requestedColor}`, value: `balanced medium ${requestedColor}` },
                { id: 'shade-deep', label: isFr ? `Nuance profonde (${requestedColor})` : `Deep / Dark ${requestedColor}`, value: `deep dark ${requestedColor}` },
              ];
        return {
          status: 'clarify',
          stepType: 'shade',
          questionMessage: isFr
            ? `Quelle nuance de « ${requestedColor} » préférez-vous ?`
            : `Which shade of ${requestedColor} would you like?`,
          options: [
            ...swatches,
            { id: 'shade-auto', label: isFr ? 'Automatique (Meilleur contraste)' : 'Auto (Best Contrast)', value: `balanced ${requestedColor} with optimal readable contrast`, iconKey: 'sparkles' },
            { id: 'other', label: isFr ? 'Autre nuance / Hex...' : 'Other shade / Hex...', value: 'other', isCustom: true, iconKey: 'custom' },
          ],
        };
      }
    }

    const summary = effectiveHistory.map((h) => `${h.stepType}: ${h.value || h.answer}`).join('. ');
    return {
      status: 'ready',
      refinedPrompt: `Original request: "${trimmed}". Clarified details: ${summary}. Preserve readable contrast across all text and surfaces.`,
    };
  }

  // 3. Incomplete content additions: projects / experience / skills
  if (ADD_PROJECT_VAGUE_RE.test(trimmed) && !answeredKeys.has('content')) {
    return {
      status: 'clarify',
      stepType: 'content',
      offerGithubImport: true,
      questionMessage: isFr
        ? 'Comment souhaitez-vous ajouter un projet ?'
        : 'How would you like to add a project?',
      options: [
        { id: 'import-github', label: isFr ? 'Importer depuis GitHub' : 'Import from GitHub', value: 'open_github_projects', action: 'open_projects', iconKey: 'projects' },
        { id: 'describe-project', label: isFr ? 'Décrire le projet' : 'Describe project', value: 'other', isCustom: true, iconKey: 'custom' },
        { id: 'empty-project', label: isFr ? 'Créer une carte projet vide' : 'Create empty project card', value: 'Add an empty project card to the projects section without inventing project details', iconKey: 'projects' },
      ],
    };
  }

  if (ADD_EXPERIENCE_VAGUE_RE.test(trimmed) && !answeredKeys.has('content')) {
    return {
      status: 'clarify',
      stepType: 'content',
      questionMessage: isFr
        ? 'Comment souhaitez-vous ajouter une expérience ?'
        : 'How would you like to add an experience?',
      options: [
        { id: 'enter-experience', label: isFr ? 'Saisir les détails' : 'Enter details', value: 'other', isCustom: true, iconKey: 'custom' },
        { id: 'empty-experience', label: isFr ? 'Créer une section vide' : 'Create empty section', value: 'Ensure an empty experience section exists without inventing job history', iconKey: 'experience' },
      ],
    };
  }

  if (ADD_SKILLS_VAGUE_RE.test(trimmed) && !answeredKeys.has('content')) {
    return {
      status: 'clarify',
      stepType: 'content',
      questionMessage: isFr
        ? 'Comment souhaitez-vous ajouter vos compétences ?'
        : 'How would you like to add your skills?',
      options: [
        { id: 'enter-skills', label: isFr ? 'Saisir les détails' : 'Enter details', value: 'other', isCustom: true, iconKey: 'custom' },
        { id: 'empty-skills', label: isFr ? 'Créer une section vide' : 'Create empty section', value: 'Ensure an empty skills section exists without inventing skills', iconKey: 'skills' },
      ],
    };
  }

  // 4. Vague improvement request ("improve it", "make it better")
  if (VAGUE_IMPROVE_RE.test(trimmed) && !answeredKeys.has('style')) {
    return {
      status: 'clarify',
      stepType: 'style',
      questionMessage: isFr
        ? 'Que souhaitez-vous améliorer en priorité ?'
        : 'What aspect would you like to improve first?',
      options: [
        { id: 'improve-colors', label: isFr ? 'Couleurs & Thème' : 'Colors & Theme', value: 'Improve the color palette and visual contrast', iconKey: 'theme' },
        { id: 'improve-hero', label: isFr ? 'Hero & Accroche' : 'Hero & Tagline', value: 'Polish the hero layout and visual hierarchy without inventing facts', iconKey: 'role' },
        { id: 'improve-layout', label: isFr ? 'Mise en page des sections' : 'Section Layouts', value: 'Upgrade section layout variants for better visual balance', iconKey: 'frontend' },
        { id: 'improve-projects', label: isFr ? 'Présentation des projets' : 'Projects Showcase', value: 'Improve projects section layout and presentation', iconKey: 'projects' },
        { id: 'other', label: isFr ? 'Autre...' : 'Other...', value: 'other', isCustom: true, iconKey: 'custom' },
      ],
    };
  }

  // Ready to execute with accumulated context if any
  if (effectiveHistory.length > 0) {
    const summary = effectiveHistory.map((h) => `${h.stepType || 'detail'}: ${h.value || h.answer}`).join('. ');
    return {
      status: 'ready',
      refinedPrompt: `Original request: "${trimmed}". Clarified details: ${summary}.`,
    };
  }

  return {
    status: 'ready',
    refinedPrompt: trimmed,
  };
}
