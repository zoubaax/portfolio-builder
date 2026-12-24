import React, { useState, useRef, useEffect } from 'react';
import {
  RiPaletteLine,
  RiCheckLine,
  RiUser3Line,
  RiFocus2Line,
  RiSparkling2Line,
  RiBrainLine,
  RiCodeSSlashLine,
  RiLayoutMasonryLine,
  RiServerLine,
  RiPaintBrushLine,
  RiGitRepositoryLine,
  RiStackLine,
  RiLineChartLine,
  RiCompass3Line,
  RiContrastDrop2Line,
  RiText,
  RiWindowLine,
  RiCursorLine,
  RiQuestionLine,
  RiEditLine,
  RiArrowLeftLine,
} from 'react-icons/ri';
import { isCustomOtherOption, isFrenchPrompt, isPlaceholderOtherText } from '../../utils/clarificationHelper';

/**
 * Resolves option icons to modern, lightweight React Icons (Zero raw emojis)
 */
export const getOptionReactIcon = (opt) => {
  if (!opt) return null;
  if (React.isValidElement(opt.icon)) return opt.icon;

  const key = (opt.iconKey || opt.id || opt.icon || '').toString().toLowerCase();

  switch (key) {
    // Clarification target options
    case 'bg':
    case 'background':
      return <RiWindowLine className="w-3.5 h-3.5 text-indigo-600 shrink-0" />;
    case 'surface':
    case 'card':
    case 'cards':
      return <RiLayoutMasonryLine className="w-3.5 h-3.5 text-sky-600 shrink-0" />;
    case 'text':
      return <RiText className="w-3.5 h-3.5 text-zinc-700 shrink-0" />;
    case 'accent':
    case 'button':
      return <RiCursorLine className="w-3.5 h-3.5 text-violet-600 shrink-0" />;
    case 'theme':
    case 'palette':
      return <RiPaletteLine className="w-3.5 h-3.5 text-indigo-600 shrink-0" />;
    case 'shade':
      return <RiContrastDrop2Line className="w-3.5 h-3.5 text-zinc-600 shrink-0" />;

    // Role step options
    case 'ai':
    case '🧠':
    case 'brain':
    case 'data':
      return <RiBrainLine className="w-3.5 h-3.5 text-purple-600 shrink-0" />;
    case 'fullstack':
    case '💻':
    case 'code':
    case 'dev':
      return <RiCodeSSlashLine className="w-3.5 h-3.5 text-blue-600 shrink-0" />;
    case 'frontend':
    case '⚡':
    case 'react':
      return <RiLayoutMasonryLine className="w-3.5 h-3.5 text-amber-600 shrink-0" />;
    case 'devops':
    case 'backend':
    case '☁️':
    case 'cloud':
    case 'server':
      return <RiServerLine className="w-3.5 h-3.5 text-emerald-600 shrink-0" />;
    case 'designer':
    case '🎨':
    case 'design':
    case 'ui':
      return <RiPaintBrushLine className="w-3.5 h-3.5 text-pink-600 shrink-0" />;

    // Focus step options
    case 'projects':
    case '🚀':
    case 'github':
    case 'repo':
      return <RiGitRepositoryLine className="w-3.5 h-3.5 text-indigo-600 shrink-0" />;
    case 'skills':
    case 'tech':
    case 'stack':
      return <RiStackLine className="w-3.5 h-3.5 text-cyan-600 shrink-0" />;
    case 'experience':
    case '📈':
    case 'career':
      return <RiLineChartLine className="w-3.5 h-3.5 text-emerald-600 shrink-0" />;
    case 'balanced':
    case '✨':
    case 'overview':
      return <RiCompass3Line className="w-3.5 h-3.5 text-violet-600 shrink-0" />;

    case 'role':
    case 'identity':
      return <RiUser3Line className="w-3.5 h-3.5 text-indigo-600 shrink-0" />;
    case 'other':
    case 'autre':
    case 'custom':
      return <RiEditLine className="w-3.5 h-3.5 text-zinc-500 shrink-0" />;

    default:
      return <RiSparkling2Line className="w-3.5 h-3.5 text-zinc-500 shrink-0" />;
  }
};

/**
 * 4 Curated 100% Light, High-Contrast Palettes (Zero Dark Colors)
 */
export const CLEAN_LIGHT_PALETTES = [
  {
    id: 'palette-clean-light',
    name: 'Blanc Pur & Minimaliste',
    nameEn: 'Pure Minimalist White',
    desc: 'Clarté absolue, esprit éditorial moderne et lisibilité maximale.',
    descEn: 'Ultra-crisp editorial clarity with royal sapphire accents.',
    bg: '#ffffff',
    surface: '#f8fafc',
    isDark: false,
    textPrimary: '#0f172a',
    textSecondary: '#475569',
    accent: '#2563eb',
    dotColor: '#2563eb',
    ringColor: '#dbeafe',
  },
  {
    id: 'palette-warm-cream',
    name: 'Crème Éditoriale & Ambre',
    nameEn: 'Warm Cream & Amber',
    desc: 'Ambiance chaleureuse, raffinée et élégante avec touches dorées.',
    descEn: 'Warm, refined luxury with golden amber highlights.',
    bg: '#fdfbf7',
    surface: '#ffffff',
    isDark: false,
    textPrimary: '#1c1917',
    textSecondary: '#78716c',
    accent: '#d97706',
    dotColor: '#d97706',
    ringColor: '#fef3c7',
  },
  {
    id: 'palette-nordic-frost',
    name: 'Glace Nordique & Cyan',
    nameEn: 'Nordic Frost & Cyan',
    desc: 'Ultra-propre, moderne et net, inspiré des interfaces cloud tech.',
    descEn: 'Clean high-precision slate with electric sky cyan accents.',
    bg: '#f8fafc',
    surface: '#ffffff',
    isDark: false,
    textPrimary: '#0f172a',
    textSecondary: '#334155',
    accent: '#0284c7',
    dotColor: '#0284c7',
    ringColor: '#e0f2fe',
  },
  {
    id: 'palette-sage-emerald',
    name: 'Sauge Douce & Émeraude',
    nameEn: 'Soft Sage & Emerald',
    desc: 'Nuances végétales fraîches, apaisantes et équilibrées.',
    descEn: 'Fresh, organic and modern with vibrant emerald accents.',
    bg: '#f0fdf4',
    surface: '#ffffff',
    isDark: false,
    textPrimary: '#14532d',
    textSecondary: '#374151',
    accent: '#059669',
    dotColor: '#059669',
    ringColor: '#dcfce7',
  },
];

export const ColorPaletteCard = ({
  messageId: _messageId,
  originalPrompt = '',
  language = null,
  detectedRole: _detectedRole,
  questionMessage,
  palettes = null,
  step = 1,
  stepType = 'color',
  multiSelect = false,
  options = null,
  isResolved = false,
  selectedPaletteData = null,
  selectedOption = null,
  onSelectOption,
  onConfirm,
  onSkip,
}) => {
  const isEn = language
    ? language === 'en'
    : Boolean(originalPrompt && !isFrenchPrompt(originalPrompt));

  const [isCustomMode, setIsCustomMode] = useState(false);
  const [customValue, setCustomValue] = useState('');
  const [customError, setCustomError] = useState('');
  const [selectedMulti, setSelectedMulti] = useState([]);
  const [draftPalette, setDraftPalette] = useState(null);
  const customInputRef = useRef(null);

  useEffect(() => {
    if (isResolved) {
      setIsCustomMode(false);
      setCustomValue('');
      setCustomError('');
      setSelectedMulti([]);
      setDraftPalette(null);
    }
  }, [isResolved]);

  useEffect(() => {
    if (isCustomMode) {
      customInputRef.current?.focus();
    }
  }, [isCustomMode]);

  const getCustomPlaceholder = () => {
    switch (stepType) {
      case 'role':
        return isEn
          ? 'e.g. Robotics Engineer, Freelance Photographer...'
          : 'Ex : Ingénieur Robotique, Photographe Freelance...';
      case 'target':
        return isEn
          ? 'e.g. Navigation bar, footer, card borders...'
          : 'Ex : Barre de navigation, pied de page, bordures...';
      case 'shade':
        return isEn
          ? 'e.g. #cbd5e1, warm charcoal, soft silver...'
          : 'Ex : #cbd5e1, gris perle, anthracite doux...';
      case 'color':
        return isEn
          ? 'e.g. Navy #0f172a with coral #f97316...'
          : 'Ex : Bleu nuit #0f172a avec corail #f97316...';
      case 'focus':
        return isEn
          ? 'e.g. Publications, client testimonials, open-source...'
          : 'Ex : Publications, témoignages clients, open-source...';
      case 'style':
        return isEn
          ? 'e.g. Typography, spacing, mobile layout...'
          : 'Ex : Typographie, espacement, version mobile...';
      case 'content':
        return isEn
          ? 'e.g. SaaS analytics app in React & Node.js...'
          : 'Ex : Application SaaS en React & Node.js...';
      case 'identity':
        return isEn
          ? 'e.g. Amine — AI Engineer building LLM & MLOps systems...'
          : 'Ex : Amine — Ingénieur IA spécialisé en systèmes LLM...';
      default:
        return isEn
          ? 'Type your custom answer...'
          : 'Saisissez votre réponse personnalisée...';
    }
  };

  const rawOptionsForCheck = options || [];
  const nonCustomOptionsForCheck = rawOptionsForCheck.filter((opt) => !isCustomOtherOption(opt));
  const looksLikeSections =
    nonCustomOptionsForCheck.filter((opt) => {
      const id = String(opt?.id || '').toLowerCase();
      const lbl = String(typeof opt === 'string' ? opt : opt?.label || opt?.name || '');
      return (
        ['projects', 'skills', 'experience', 'about', 'contact', 'hero'].includes(id) ||
        /\b(projects?|skills?|experience|about\s*me|contact|projets?|comp[eé]tences?|exp[eé]riences?|à\s*propos)\b/i.test(lbl)
      );
    }).length >= 2;
  const isMultiSelect = Boolean(multiSelect || stepType === 'sections' || (stepType === 'focus' && looksLikeSections));

  const getOptionKey = (opt, idx) =>
    typeof opt === 'string' ? opt : opt?.id || opt?.label || opt?.name || String(idx);

  const handleOptionClick = (opt, idx = 0) => {
    if (isCustomOtherOption(opt)) {
      setIsCustomMode(true);
      setCustomError('');
      return;
    }
    if (isMultiSelect) {
      const key = getOptionKey(opt, idx);
      const label = typeof opt === 'string' ? opt : opt.label || opt.name || opt.value;
      const value = typeof opt === 'string' ? opt : opt.value || label;
      setSelectedMulti((prev) =>
        prev.some((item) => item.key === key)
          ? prev.filter((item) => item.key !== key)
          : [...prev, { key, label, value }]
      );
      return;
    }
    if (onSelectOption) {
      onSelectOption(opt);
    }
  };

  const handleCustomSubmit = (e) => {
    e?.preventDefault();
    const trimmed = customValue.trim();
    if (!trimmed || isPlaceholderOtherText(trimmed)) {
      setCustomError(
        isEn ? 'Please enter a specific answer.' : 'Veuillez saisir une réponse précise.'
      );
      customInputRef.current?.focus();
      return;
    }
    setCustomError('');
    if (isMultiSelect) {
      const key = `custom-${trimmed.toLowerCase()}`;
      setSelectedMulti((prev) =>
        prev.some((item) => item.key === key) ? prev : [...prev, { key, label: trimmed, value: trimmed }]
      );
      setIsCustomMode(false);
      setCustomValue('');
      return;
    }
    const customOption = {
      id: `custom-${stepType || 'input'}`,
      label: trimmed,
      value: trimmed,
      isCustomValue: true,
    };
    if (onSelectOption) {
      onSelectOption(customOption);
    } else if (onConfirm) {
      onConfirm(customOption);
    }
  };

  const handleConfirmMulti = () => {
    if (selectedMulti.length === 0 || !onSelectOption) return;
    const labels = selectedMulti.map((item) => item.label);
    const values = selectedMulti.map((item) => item.value);
    onSelectOption({
      id: 'multi-sections',
      label: labels.join(', '),
      value: `Include and build these sections: ${values.join(', ')}`,
      isCustomValue: true,
    });
  };

  const handleCustomCancel = () => {
    setIsCustomMode(false);
    setCustomValue('');
    setCustomError('');
  };

  const showColorPicker = stepType === 'color' || stepType === 'shade';
  const matchedHex = customValue.match(/#[0-9a-fA-F]{6}/)?.[0] || '#2563eb';

  const renderCustomInputForm = () => (
    <form onSubmit={handleCustomSubmit} className="pt-1 space-y-2 animate-in fade-in duration-150">
      <div className="flex items-center gap-2">
        {showColorPicker && (
          <input
            type="color"
            value={matchedHex}
            aria-label={isEn ? 'Pick custom color' : 'Choisir une couleur'}
            onChange={(e) => {
              const hex = e.target.value;
              setCustomValue((prev) =>
                /#[0-9a-fA-F]{3,8}/.test(prev)
                  ? prev.replace(/#[0-9a-fA-F]{3,8}/, hex)
                  : prev.trim()
                    ? `${prev.trim()} (${hex})`
                    : hex
              );
              setCustomError('');
            }}
            className="w-8 h-8 rounded-lg border border-zinc-200 bg-white p-0.5 cursor-pointer shrink-0"
          />
        )}
        <input
          ref={customInputRef}
          type="text"
          value={customValue}
          onChange={(e) => {
            setCustomValue(e.target.value);
            if (customError) setCustomError('');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              handleCustomCancel();
            }
          }}
          placeholder={getCustomPlaceholder()}
          aria-label={isEn ? 'Custom answer' : 'Réponse personnalisée'}
          className="flex-1 px-3 py-2 rounded-xl border border-zinc-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 outline-none text-xs text-zinc-900 placeholder-zinc-400 bg-white"
        />
      </div>
      {customError && (
        <p className="text-[11px] text-rose-600 font-medium">{customError}</p>
      )}
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={handleCustomCancel}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer"
        >
          <RiArrowLeftLine className="w-3.5 h-3.5" />
          <span>{isEn ? 'Back' : 'Retour'}</span>
        </button>
        <button
          type="submit"
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-2xs transition-colors cursor-pointer"
        >
          <RiCheckLine className="w-3.5 h-3.5" />
          <span>{isEn ? 'Confirm' : 'Valider'}</span>
        </button>
      </div>
    </form>
  );

  // 1. Resolved State: Compact, Clean Confirmation Badge
  if (isResolved) {
    const title =
      selectedOption ||
      selectedPaletteData?.baseName ||
      selectedPaletteData?.name ||
      (isEn ? 'Preference saved' : 'Préférence validée');

    return (
      <div className="mt-2 px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200/80 flex items-center justify-between text-xs animate-in fade-in duration-150">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-[10px] shrink-0 font-bold">
            <RiCheckLine className="w-3 h-3" />
          </div>
          <span className="font-medium text-zinc-900 text-xs">
            {isEn ? 'Selected: ' : 'Choisi : '}
            <span className="font-semibold text-zinc-950">{title}</span>
          </span>
        </div>
        <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/60">
          ✓ {isEn ? 'Confirmed' : 'Validé'}
        </span>
      </div>
    );
  }

  // 2. Interactive Step: Color & Style Selection (uses AI palettes if provided, else CLEAN_LIGHT_PALETTES)
  if (stepType === 'color' || (step === 1 && stepType === 'color')) {
    const aiList = Array.isArray(palettes) && palettes.length > 0
      ? palettes.map((pal) => {
          const sub = Array.isArray(pal.subOptions) && pal.subOptions[0] ? pal.subOptions[0] : {};
          return {
            id: pal.id,
            name: pal.name,
            nameEn: pal.name,
            desc: pal.description || '',
            descEn: pal.description || '',
            bg: pal.bg,
            surface: pal.surface,
            isDark: Boolean(pal.isDark),
            textPrimary: sub.textPrimary || (pal.isDark ? '#f8fafc' : '#0f172a'),
            textSecondary: sub.textSecondary || (pal.isDark ? '#cbd5e1' : '#475569'),
            accent: sub.accent || '#2563eb',
            dotColor: sub.accent || '#2563eb',
          };
        })
      : null;
    const list = aiList || CLEAN_LIGHT_PALETTES;

    const handleSelectPalette = (palette) => {
      const resolved = {
        baseId: palette.id,
        baseName: isEn ? palette.nameEn : palette.name,
        name: isEn ? palette.nameEn : palette.name,
        subName: palette.isDark ? 'Dark Theme' : 'Light Theme',
        bg: palette.bg,
        surface: palette.surface,
        isDark: Boolean(palette.isDark),
        textPrimary: palette.textPrimary,
        textSecondary: palette.textSecondary,
        accent: palette.accent,
        accentHover: palette.accent,
        accentGlow: `${palette.accent}33`,
        border: palette.isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.08)',
      };
      setDraftPalette(resolved);
    };

    const handleConfirmDraftPalette = () => {
      if (!draftPalette) return;
      const finalPalette = {
        ...draftPalette,
        accentHover: draftPalette.accent,
        accentGlow: `${draftPalette.accent}33`,
      };
      if (onSelectOption) {
        onSelectOption({
          ...finalPalette,
          title: finalPalette.name,
        });
      } else if (onConfirm) {
        onConfirm(finalPalette);
      }
    };

    const updateDraftColor = (field, hex) => {
      setDraftPalette((prev) => (prev ? { ...prev, [field]: hex } : prev));
    };

    const paletteTokenFields = [
      { key: 'bg', label: isEn ? 'Background' : 'Arrière-plan (BG)' },
      { key: 'surface', label: isEn ? 'Cards / Surface' : 'Cartes / Surface' },
      { key: 'textPrimary', label: isEn ? 'Primary Text' : 'Texte principal' },
      { key: 'textSecondary', label: isEn ? 'Secondary Text' : 'Texte secondaire' },
      { key: 'accent', label: isEn ? 'Buttons / Accent' : 'Boutons / Accent' },
    ];

    return (
      <div className="mt-2.5 p-3.5 rounded-2xl bg-white border border-zinc-200 shadow-2xs space-y-3 text-zinc-900 animate-in fade-in duration-150">
        {/* Header */}
        <div className="flex items-center gap-2 text-xs">
          <div className="w-6 h-6 rounded-lg bg-indigo-50 border border-indigo-100/80 text-indigo-600 flex items-center justify-center shrink-0">
            <RiPaletteLine className="w-3.5 h-3.5" />
          </div>
          <div className="flex-1">
            <h4 className="text-xs font-semibold text-zinc-900 leading-tight">
              {isEn ? 'Visual Style & Palette' : 'Style Visuel & Harmonie de Couleurs'}
            </h4>
            <p className="text-[11px] text-zinc-500 mt-0.5">
              {isEn
                ? 'Choose a clean, light palette for your portfolio:'
                : 'Sélectionnez une ambiance lumineuse et épurée (1 clic) :'}
            </p>
          </div>
          {onSkip && (
            <button
              type="button"
              onClick={onSkip}
              className="text-[11px] text-zinc-400 hover:text-zinc-700 underline underline-offset-2 cursor-pointer shrink-0"
            >
              {isEn ? 'Apply as-is' : 'Appliquer tel quel'}
            </button>
          )}
        </div>

        {/* 4 Clean Light Options (Zero Dark Colors, Single Click) or Custom Color Input */}
        {isCustomMode ? (
          renderCustomInputForm()
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              {list.map((pal) => {
                const isSelectedDraft = draftPalette?.baseId === pal.id;
                return (
                <button
                  key={pal.id}
                  type="button"
                  onClick={() => handleSelectPalette(pal)}
                  aria-pressed={isSelectedDraft}
                  className={`p-2.5 rounded-xl border transition-all text-left flex items-start gap-2.5 group cursor-pointer shadow-2xs active:scale-[0.99] ${
                    isSelectedDraft
                      ? 'border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500/30'
                      : 'border-zinc-200 hover:border-zinc-400 bg-white hover:bg-zinc-50/80'
                  }`}
                >
                  {/* Swatch indicator */}
                  <div
                    className="w-5 h-5 rounded-full border border-black/10 shrink-0 mt-0.5 flex items-center justify-center shadow-xs"
                    style={{ backgroundColor: pal.bg }}
                  >
                    <div
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: pal.dotColor }}
                    />
                  </div>

                  {/* Title & Description */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-zinc-800 group-hover:text-black">
                        {isEn ? pal.nameEn : pal.name}
                      </span>
                      <span
                        className="w-2 h-2 rounded-full opacity-60 group-hover:opacity-100 transition-opacity"
                        style={{ backgroundColor: pal.accent }}
                      />
                    </div>
                    <p className="text-[10px] text-zinc-500 leading-snug line-clamp-1 mt-0.5">
                      {isEn ? pal.descEn : pal.desc}
                    </p>
                  </div>
                </button>
              );})}
            </div>

            {draftPalette && (
              <div className="mt-2 p-3 rounded-xl border border-indigo-200 bg-zinc-50/90 space-y-2.5 animate-in fade-in duration-150">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-zinc-900">
                    {isEn ? `Customize "${draftPalette.name}"` : `Personnaliser « ${draftPalette.name} »`}
                  </span>
                  <span className="text-[10px] text-zinc-500">
                    {isEn ? 'Edit any color before finishing' : 'Modifiez les couleurs puis validez'}
                  </span>
                </div>

                {/* Live Mini Preview */}
                <div
                  className="p-2.5 rounded-lg border flex items-center justify-between gap-2"
                  style={{
                    backgroundColor: draftPalette.bg,
                    borderColor: draftPalette.border,
                  }}
                >
                  <div
                    className="px-2.5 py-1.5 rounded-md border flex-1 min-w-0"
                    style={{
                      backgroundColor: draftPalette.surface,
                      borderColor: draftPalette.border,
                    }}
                  >
                    <p className="text-[11px] font-bold truncate" style={{ color: draftPalette.textPrimary }}>
                      {draftPalette.name}
                    </p>
                    <p className="text-[10px] truncate" style={{ color: draftPalette.textSecondary }}>
                      {isEn ? 'Sample portfolio text' : 'Aperçu du texte'}
                    </p>
                  </div>
                  <span
                    className="px-2.5 py-1 rounded-md text-[10px] font-semibold text-white shrink-0"
                    style={{ backgroundColor: draftPalette.accent }}
                  >
                    {isEn ? 'Button' : 'Bouton'}
                  </span>
                </div>

                {/* Editable Color Pickers */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {paletteTokenFields.map(({ key, label }) => (
                    <label
                      key={key}
                      className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-white border border-zinc-200 cursor-pointer hover:border-zinc-400"
                    >
                      <input
                        type="color"
                        value={draftPalette[key] || '#000000'}
                        aria-label={label}
                        onChange={(e) => updateDraftColor(key, e.target.value)}
                        className="w-5 h-5 rounded border-0 bg-transparent cursor-pointer p-0 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <span className="block text-[10px] font-medium text-zinc-700 truncate">{label}</span>
                        <span className="block text-[9px] font-mono text-zinc-400 uppercase">{draftPalette[key]}</span>
                      </div>
                    </label>
                  ))}
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setDraftPalette(null)}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200/60 transition-colors cursor-pointer"
                  >
                    {isEn ? 'Cancel' : 'Annuler'}
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmDraftPalette}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-2xs transition-colors cursor-pointer"
                  >
                    <RiCheckLine className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Finish' : 'Terminer'}</span>
                  </button>
                </div>
              </div>
            )}
            <div className="pt-0.5">
              <button
                type="button"
                onClick={() => {
                  setIsCustomMode(true);
                  setCustomError('');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-zinc-50 hover:bg-zinc-100 text-zinc-700 hover:text-black border border-zinc-200 hover:border-zinc-400 transition-all cursor-pointer"
              >
                <RiEditLine className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                <span>{isEn ? 'Other / Custom color...' : 'Autre / Couleur personnalisée...'}</span>
              </button>
            </div>
          </>
        )}
      </div>
    );
  }

  // 3. Interactive Clarification / Role / Focus / Target / Shade Options
  const stepIcons = {
    role: <RiUser3Line className="w-3.5 h-3.5" />,
    identity: <RiUser3Line className="w-3.5 h-3.5" />,
    focus: <RiFocus2Line className="w-3.5 h-3.5" />,
    target: <RiQuestionLine className="w-3.5 h-3.5" />,
    shade: <RiContrastDrop2Line className="w-3.5 h-3.5" />,
    style: <RiPaletteLine className="w-3.5 h-3.5" />,
    content: <RiGitRepositoryLine className="w-3.5 h-3.5" />,
    clarification: <RiQuestionLine className="w-3.5 h-3.5" />,
    default: <RiSparkling2Line className="w-3.5 h-3.5" />,
  };

  const currentIcon = stepIcons[stepType] || stepIcons.default;
  const rawOptions = options || [];
  const hasCustomOption = rawOptions.some((opt) => isCustomOtherOption(opt));
  const currentOptions =
    hasCustomOption || rawOptions.length === 0
      ? rawOptions
      : [
          ...rawOptions,
          {
            id: 'other',
            label: isEn ? 'Other...' : 'Autre...',
            value: 'other',
            isCustom: true,
            iconKey: 'custom',
          },
        ];

  return (
    <div className="mt-2.5 p-3.5 rounded-2xl bg-white border border-zinc-200 shadow-2xs space-y-3 text-zinc-900 animate-in fade-in duration-150">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 flex-1">
          <div className="w-6 h-6 rounded-lg bg-indigo-50 border border-indigo-100/80 text-indigo-600 flex items-center justify-center shrink-0">
            {currentIcon}
          </div>
          <div className="flex-1">
            <h4 className="text-xs font-semibold text-zinc-900 leading-tight">
              {questionMessage || (isEn ? 'Please choose an option:' : 'Veuillez choisir une option :')}
            </h4>
          </div>
        </div>
        {onSkip && (
          <button
            type="button"
            onClick={onSkip}
            className="text-[11px] text-zinc-400 hover:text-zinc-700 underline underline-offset-2 cursor-pointer shrink-0"
          >
            {isEn ? 'Apply as-is' : 'Appliquer tel quel'}
          </button>
        )}
      </div>

      {/* Clean Option Chips / Buttons or Inline Custom Input */}
      {isCustomMode ? (
        renderCustomInputForm()
      ) : (
        <>
          <div className="flex flex-wrap gap-2 pt-1">
            {currentOptions.map((opt, idx) => {
              const label = typeof opt === 'string' ? opt : opt.label || opt.name;
              const desc = typeof opt === 'object' ? opt.description : null;
              const swatch = typeof opt === 'object' ? opt.colorSwatch : null;
              const iconElement = typeof opt === 'object' && !swatch ? getOptionReactIcon(opt) : null;
              const key = getOptionKey(opt, idx);
              const isSelectedMulti = isMultiSelect && selectedMulti.some((item) => item.key === key);

              return (
                <button
                  key={opt?.id || idx}
                  type="button"
                  onClick={() => handleOptionClick(opt, idx)}
                  aria-pressed={isMultiSelect ? isSelectedMulti : undefined}
                  className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium border transition-all cursor-pointer shadow-2xs active:scale-[0.98] text-left ${
                    isSelectedMulti
                      ? 'bg-indigo-50 text-indigo-950 border-indigo-500 ring-1 ring-indigo-500/30 font-semibold'
                      : 'bg-zinc-50 hover:bg-zinc-100 text-zinc-800 hover:text-black border-zinc-200 hover:border-zinc-400'
                  }`}
                >
                  {swatch ? (
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                      style={{ backgroundColor: swatch }}
                    />
                  ) : isSelectedMulti ? (
                    <RiCheckLine className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                  ) : (
                    iconElement
                  )}
                  <div>
                    <span className="block leading-tight">{label}</span>
                    {desc && (
                      <span className="block text-[10px] text-zinc-500 font-normal mt-0.5 leading-tight">
                        {desc}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
            {isMultiSelect &&
              selectedMulti
                .filter((item) => item.key.startsWith('custom-'))
                .map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setSelectedMulti((prev) => prev.filter((p) => p.key !== item.key))}
                    className="inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold bg-indigo-50 text-indigo-950 border border-indigo-500 ring-1 ring-indigo-500/30 transition-all cursor-pointer shadow-2xs"
                  >
                    <RiCheckLine className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                ))}
          </div>

          {isMultiSelect && (
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-100">
              <button
                type="button"
                onClick={() => {
                  const all = nonCustomOptionsForCheck.map((opt, idx) => {
                    const label = typeof opt === 'string' ? opt : opt.label || opt.name;
                    const value = typeof opt === 'string' ? opt : opt.value || label;
                    return { key: getOptionKey(opt, idx), label, value };
                  });
                  setSelectedMulti(all);
                }}
                className="text-[11px] font-medium text-zinc-500 hover:text-zinc-900 underline underline-offset-2 cursor-pointer"
              >
                {isEn ? 'Select all' : 'Tout sélectionner'}
              </button>
              <button
                type="button"
                disabled={selectedMulti.length === 0}
                onClick={handleConfirmMulti}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 disabled:bg-zinc-200 disabled:text-zinc-400 text-white shadow-2xs transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <RiCheckLine className="w-3.5 h-3.5" />
                <span>
                  {isEn
                    ? `Confirm (${selectedMulti.length})`
                    : `Valider (${selectedMulti.length})`}
                </span>
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
