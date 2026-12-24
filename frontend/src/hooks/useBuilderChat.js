import { useCallback, useEffect, useRef } from 'react';
import { builderContext } from '../../../shared/portfolioSecurity';
import { requestBuilderEdit, requestBuilderGenerate } from '../services/builderService';
import { createEmptySection } from '../utils/portfolioDefaults';

const REQUIRED_SECTION_ORDER = ['hero', 'about', 'projects', 'skills', 'experience', 'contact'];

function normalizeGeneratedPortfolio(doc, { authIdentity = {}, selectedPalette = null, language = 'en' } = {}) {
  if (!doc || typeof doc !== 'object') return doc;
  const isFr = language === 'fr';
  const cloned = structuredClone(doc);
  const existingSections = Array.isArray(cloned.sections) ? cloned.sections : [];
  const byType = new Map();
  existingSections.forEach((sec) => {
    if (sec?.type && !byType.has(sec.type)) {
      byType.set(sec.type, sec);
    }
  });

  const normalizedSections = REQUIRED_SECTION_ORDER.map((type) => {
    const existing = byType.get(type);
    const base = createEmptySection(type);
    if (!existing) return base;
    return {
      ...base,
      ...existing,
      visible: existing.visible !== false,
      data: { ...base.data, ...(existing.data || {}) },
    };
  });

  const extraSections = existingSections.filter((sec) => sec?.type && !REQUIRED_SECTION_ORDER.includes(sec.type));
  cloned.sections = [...normalizedSections, ...extraSections];

  const hero = cloned.sections.find((s) => s.type === 'hero');
  if (hero) {
    if (!hero.variant || hero.variant === 'minimal-centered') {
      hero.variant = 'split-portrait';
    }
    if (!hero.data.name?.trim() && authIdentity?.name) {
      hero.data.name = authIdentity.name;
    }
    if (!hero.data.avatar?.trim() && authIdentity?.avatar) {
      hero.data.avatar = authIdentity.avatar;
    }
    if (!hero.data.badge?.trim()) {
      hero.data.badge = isFr ? 'Disponible pour missions & opportunités' : 'Available for opportunities';
    }
    if (!hero.data.tagline?.trim() && hero.data.title?.trim()) {
      hero.data.tagline = isFr
        ? `${hero.data.title} — Conception de solutions modernes, fiables et orientées impact.`
        : `${hero.data.title} — Building reliable, modern, and user-focused solutions.`;
    }
    const primaryText = hero.data.primaryCta?.text?.trim();
    hero.data.primaryCta = {
      text: primaryText || (isFr ? 'Voir mes Projets' : 'View Projects'),
      link: hero.data.primaryCta?.link?.trim() || '#projects',
    };
    const secondaryText = hero.data.secondaryCta?.text?.trim();
    hero.data.secondaryCta = {
      text: secondaryText || (isFr ? 'Me Contacter' : 'Contact Me'),
      link: hero.data.secondaryCta?.link?.trim() || '#contact',
    };
  }

  const contact = cloned.sections.find((s) => s.type === 'contact');
  if (contact) {
    if (!contact.data.email?.trim() && authIdentity?.email) {
      contact.data.email = authIdentity.email;
    }
    if (!contact.data.buttonText?.trim()) {
      contact.data.buttonText = isFr ? 'Envoyer un message' : 'Send Message';
    }
  }

  const resolvedName = hero?.data?.name?.trim() || authIdentity?.name || '';
  const resolvedTitle = hero?.data?.title?.trim() || '';
  if (!cloned.meta || typeof cloned.meta !== 'object') cloned.meta = {};
  if ((!cloned.meta.title?.trim() || cloned.meta.title.trim().toLowerCase() === 'portfolio') && resolvedName) {
    cloned.meta.title = resolvedTitle ? `${resolvedName} — ${resolvedTitle}` : `${resolvedName} — Portfolio`;
  }

  if (selectedPalette && selectedPalette.bg) {
    cloned.theme = {
      ...(cloned.theme || {}),
      id: selectedPalette.baseId || cloned.theme?.id || 'custom',
      name: selectedPalette.baseName || selectedPalette.name || cloned.theme?.name,
      palette: {
        ...(cloned.theme?.palette || {}),
        bg: selectedPalette.bg,
        surface: selectedPalette.surface || selectedPalette.bg,
        textPrimary: selectedPalette.textPrimary || '#0f172a',
        textSecondary: selectedPalette.textSecondary || '#475569',
        accent: selectedPalette.accent || '#2563eb',
        accentHover: selectedPalette.accentHover || selectedPalette.accent || '#1d4ed8',
        accentGlow: selectedPalette.accentGlow || `${selectedPalette.accent || '#2563eb'}33`,
        border: selectedPalette.border || 'rgba(0, 0, 0, 0.08)',
      },
    };
  }

  return cloned;
}

export function useBuilderChat({ portfolio, isFreshSession, authIdentity, getAuthHeaders, pushState, persistSession, chatMessagesRef, setChatMessages,
  setIsGenerating, setCurrentPrompt, setStreamingCode, setActiveTasks, setActiveTab, setHasGeneratedFirstPortfolio }) {
  const running = useRef(false);
  const currentPortfolio = useRef(portfolio);
  useEffect(() => { currentPortfolio.current = portfolio; }, [portfolio]);
  return useCallback(async (prompt, options = {}) => {
    if (!prompt?.trim() || running.current) return;
    running.current = true;
    const started = Date.now();
    const assistantId = `msg-ai-${started}`;
    const stamp = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const messages = [...chatMessagesRef.current,
      { id: `msg-user-${started}`, role: 'user', text: options.displayText || prompt, timestamp: stamp() },
      { id: assistantId, role: 'assistant', text: 'Processing your request…', isLoading: true, timestamp: stamp() },
    ];
    const show = next => { chatMessagesRef.current = next; setChatMessages(next); };
    const finish = text => chatMessagesRef.current.map(message => message.id === assistantId ? { ...message, text, isLoading: false, duration: Math.max(1, Math.round((Date.now() - started) / 1000)) } : message);
    show(messages);
    setActiveTab('chat'); setIsGenerating(true); setCurrentPrompt(prompt); setStreamingCode('');
    setActiveTasks([{ id: 'generation', label: 'Processing your request', active: true, done: false }]);
    try {
      const isInitialGen = isFreshSession && !options.sectionId;
      const rawUpdated = isInitialGen
        ? await requestBuilderGenerate({ description: prompt, getAuthHeaders })
        : await requestBuilderEdit({ portfolio, prompt, sectionId: options.sectionId, getAuthHeaders,
          onChunk: chunk => setStreamingCode(previous => previous + chunk) });
      const updated = isInitialGen
        ? normalizeGeneratedPortfolio(rawUpdated, {
            authIdentity,
            selectedPalette: options.selectedPalette,
            language: options.language || 'en',
          })
        : rawUpdated;
      if (currentPortfolio.current !== portfolio) throw new Error('The portfolio changed while generation was running. Please retry on the current version.');
      const changed = JSON.stringify(builderContext(updated)) !== JSON.stringify(builderContext(portfolio));
      if (!changed) { show(finish('No changes were returned. Please clarify the edit you want.')); return; }
      pushState(updated);
      setHasGeneratedFirstPortfolio(true);
      const completed = finish('Portfolio updated.');
      show(completed);
      const saved = await persistSession(updated, completed, prompt).catch(() => false);
      if (saved === false) show(finish('Portfolio updated in the editor, but saving failed. Please retry saving.'));
      return updated;
    } catch (error) {
      show(finish(`Generation failed: ${error.message || 'Please retry.'} Your portfolio was not changed.`));
    } finally {
      running.current = false; setActiveTasks(null); setIsGenerating(false);
    }
  }, [portfolio, isFreshSession, authIdentity, getAuthHeaders, pushState, persistSession, chatMessagesRef, setChatMessages, setIsGenerating,
    setCurrentPrompt, setStreamingCode, setActiveTasks, setActiveTab, setHasGeneratedFirstPortfolio]);
}
