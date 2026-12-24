import React, { useState, useRef, useEffect } from 'react';
import { usePortfolio } from '../../context/PortfolioContext';
import { useUser } from '@clerk/react';
import {
  RiSideBarLine,
  RiStarLine,
  RiArrowDownSLine,
  RiArrowRightSLine,
  RiMoreFill,
  RiAddLine,
  RiChat1Line,
  RiCameraLine,
  RiArrowUpLine,
  RiLoader4Line,
  RiCheckLine,
  RiCheckDoubleLine,
  RiGithubFill,
  RiArrowRightLine,
  RiHistoryLine
} from 'react-icons/ri';
import { ColorPaletteCard } from './ColorPaletteCard';

export const V0ChatPanel = ({ onNewProject }) => {
  const { user } = useUser();
  const {
    portfolio,
    setPortfolio,
    chatMessages,
    sendChatMessage,
    handleConfirmPalette,
    handleSelectStepOption,
    handleSkipPalette,
    isGenerating,
    activeTasks,
    isChatCollapsed,
    setIsChatCollapsed,
    setViewMode,
    isHistoryOpen,
    setIsHistoryOpen,
    createNewSession,
    effectiveAvatar,
  } = usePortfolio();

  const [prompt, setPrompt] = useState('');
  const [expandedWorkSteps, setExpandedWorkSteps] = useState({});
  const [secondsElapsed, setSecondsElapsed] = useState(0);
  const scrollRef = useRef(null);

  // Timer for "Worked for Xs"
  useEffect(() => {
    let interval = null;
    if (isGenerating) {
      setSecondsElapsed(1);
      interval = setInterval(() => {
        setSecondsElapsed((prev) => prev + 1);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isGenerating]);

  // Auto-scroll to bottom of chat
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [chatMessages, isGenerating]);

  const handleSubmit = (e) => {
    e?.preventDefault();
    if (!prompt.trim() || isGenerating) return;
    const text = prompt.trim();
    setPrompt('');
    sendChatMessage(text);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const toggleWorkStep = (msgId) => {
    setExpandedWorkSteps((prev) => ({ ...prev, [msgId]: !prev[msgId] }));
  };

  const renderUserMessageContent = (text) => {
    if (typeof text !== 'string') return text;
    if (text.includes('Met à jour et enrichis la section Projets de mon portfolio avec mes vrais projets GitHub')) {
      const names = [...text.matchAll(/\d+\.\s+\*\*([^*]+)\*\*/g)].map((m) => m[1]);
      return (
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 font-semibold text-indigo-700">
            <span>🐙</span>
            <span>Importation de {names.length || 1} projet(s) GitHub</span>
          </div>
          {names.length > 0 && (
            <p className="text-[11px] text-zinc-600 font-mono bg-zinc-200/60 px-2 py-0.5 rounded-md">
              {names.join(', ')}
            </p>
          )}
        </div>
      );
    }
    return <p className="whitespace-pre-line">{text}</p>;
  };

  const renderAssistantMessageContent = (text) => {
    if (typeof text !== 'string') return text;
    if (text.startsWith('{') || text.startsWith('"')) {
      return '✓ Modifications appliquées avec succès au portfolio.';
    }
    // Clean up past sessions that quoted the raw project prompt
    if (text.includes('Met à jour et enrichis la section Projets') || text.includes('Voici mes projets GitHub :')) {
      const names = [...text.matchAll(/\d+\.\s+\*\*([^*]+)\*\*/g)].map((m) => m[1]);
      if (names.length > 0) {
        return `✓ Section Projets mise à jour avec succès avec vos projets GitHub : ${names.join(', ')}.`;
      }
      return '✓ Section Projets mise à jour avec succès avec vos projets GitHub.';
    }
    return text;
  };

  if (isChatCollapsed) {
    return null;
  }

  const projectTitle = portfolio.meta?.title?.split('—')[0]?.trim() || 'Portfolio';

  return (
    <aside className="w-90 lg:w-100 h-screen border-r border-zinc-200 bg-white flex flex-col z-20 shrink-0 select-none text-zinc-900 font-sans">
      
      {/* 1. Top Bar (Matching Screenshot: [ ◫ ] ☆ Test ▾) */}
      <div className="h-12 px-3.5 border-b border-zinc-100 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          {/* Collapse Icon [ ◫ ] */}
          <button
            onClick={() => setIsChatCollapsed(true)}
            className="w-7 h-7 rounded-md hover:bg-zinc-100 text-zinc-500 hover:text-zinc-900 flex items-center justify-center transition-colors cursor-pointer"
            title="Réduire le panneau de chat"
          >
            <RiSideBarLine className="w-4 h-4" />
          </button>

          {/* History Icon Trigger */}
          <button
            onClick={() => setIsHistoryOpen((prev) => !prev)}
            className="w-7 h-7 rounded-md hover:bg-zinc-100 text-zinc-500 hover:text-zinc-900 flex items-center justify-center transition-colors cursor-pointer"
            title="Historique des sessions"
          >
            <RiHistoryLine className="w-4 h-4" />
          </button>

          {/* Star + Project Name + Dropdown Chevron */}
          <button
            onClick={() => setIsHistoryOpen((prev) => !prev)}
            className="flex items-center gap-1.5 text-xs font-medium text-zinc-700 hover:text-zinc-900 cursor-pointer px-1.5 py-1 rounded hover:bg-zinc-100 transition-colors text-left"
            title="Changer de session ou voir l'historique"
          >
            <RiStarLine className="w-3.5 h-3.5 text-amber-400" />
            <span className="font-semibold text-zinc-800 max-w-35 truncate">{projectTitle}</span>
            <RiArrowDownSLine className="w-3 h-3 text-zinc-400" />
          </button>
        </div>

        {/* New Session Button */}
        <button
          onClick={createNewSession}
          className="flex items-center gap-1 text-xs font-medium text-zinc-600 hover:text-zinc-900 px-2 py-1 rounded hover:bg-zinc-100 transition-colors cursor-pointer"
          title="Nouvelle session"
        >
          <RiAddLine className="w-3.5 h-3.5 text-zinc-500" />
          <span>New</span>
        </button>
      </div>

      {/* 2. Messages Stream */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-5">
        {chatMessages.map((msg) => (
          <div key={msg.id} className="space-y-2 text-xs">
            {msg.role === 'user' ? (
              /* User Message (Right-aligned pill with avatar like screenshot) */
              <div className="flex items-start justify-end gap-2">
                <div className="max-w-[85%] bg-zinc-100 text-zinc-900 rounded-2xl px-3.5 py-2 leading-relaxed text-xs font-normal">
                  {renderUserMessageContent(msg.text)}
                </div>
                {effectiveAvatar ? (
                  <img
                    src={effectiveAvatar}
                    alt={user?.firstName || 'User'}
                    className="w-6 h-6 rounded-full object-cover shrink-0 mt-0.5 shadow-2xs border border-zinc-200"
                  />
                ) : (
                  <div className="w-6 h-6 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5 shadow-2xs">
                    {user?.firstName?.charAt(0) || 'Z'}
                  </div>
                )}
              </div>
            ) : (
              /* Assistant Message (Matching Screenshot: > Worked for 4s ... + text) */
              <div className="space-y-2 text-zinc-800">
                {/* Collapsible Step Accordion: > Worked for Xs (only if tasks or duration exist) */}
                {(msg.tasks?.length > 0 || msg.duration) && (
                  <div className="flex items-center justify-between text-xs text-zinc-500 hover:text-zinc-800 transition-colors py-1">
                    <button
                      onClick={() => toggleWorkStep(msg.id)}
                      className="flex items-center gap-1.5 cursor-pointer font-normal text-zinc-500 hover:text-zinc-800"
                    >
                      <RiArrowRightSLine
                        className={`w-3.5 h-3.5 transition-transform duration-200 ${
                          expandedWorkSteps[msg.id] ? 'rotate-90' : ''
                        }`}
                      />
                      <span>Worked for {msg.duration || 4}s</span>
                    </button>

                    <button className="text-zinc-400 hover:text-zinc-700 p-1 rounded cursor-pointer">
                      <RiMoreFill className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* Expanded Task Checklist Details if opened */}
                {expandedWorkSteps[msg.id] && msg.tasks && (
                  <div className="ml-5 p-2.5 bg-zinc-50 border border-zinc-100 rounded-xl space-y-1.5 animate-in fade-in duration-200">
                    <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 font-semibold mb-1">
                      Execution Steps
                    </p>
                    {msg.tasks.map((t) => (
                      <div key={t.id} className="flex items-center gap-1.5 text-[11px] text-zinc-600">
                        <RiCheckLine className="w-3 h-3 text-emerald-600 shrink-0" />
                        <span className="truncate">{t.label}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Main AI Text (Natural, Clean, No Raw JSON) */}
                <div className="text-xs text-zinc-800 leading-relaxed font-normal pl-5">
                  {msg.isLoading ||
                  (typeof msg.text === 'string' &&
                    (msg.text.includes("analyse votre profil") ||
                     msg.text.includes("Finding optimal color") ||
                     msg.text.includes("Analyzing your profile") ||
                     msg.text.includes("Synthesizing custom portfolio architecture"))) ? (
                    <div className="space-y-2 py-1">
                      <div className="flex items-center gap-2 text-zinc-500 text-xs font-normal">
                        <span>{renderAssistantMessageContent(msg.text)}</span>
                        <span className="inline-flex items-center gap-1">
                          <span className="ai-typing-dot shrink-0" />
                          <span className="ai-typing-dot shrink-0" />
                          <span className="ai-typing-dot shrink-0" />
                        </span>
                      </div>
                      <div className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-zinc-100 text-zinc-600 shadow-2xs">
                        <span className="ai-typing-dot shrink-0" />
                        <span className="ai-typing-dot shrink-0" />
                        <span className="ai-typing-dot shrink-0" />
                      </div>
                    </div>
                  ) : (
                    msg.text && msg.text !== msg.questionMessage && (
                      <p className="whitespace-pre-line">
                        {renderAssistantMessageContent(msg.text)}
                      </p>
                    )
                  )}

                  {/* Dynamic Multi-Step Interactive Question Card (Step 1: Color -> Step 2: Role -> Step 3: Focus) */}
                  {(msg.type === 'color_palette_selector' || msg.type === 'interactive_step') && (
                    <ColorPaletteCard
                      messageId={msg.id}
                      originalPrompt={msg.originalPrompt}
                      language={msg.language}
                      detectedRole={msg.detectedRole}
                      questionMessage={msg.questionMessage}
                      palettes={msg.palettes}
                      step={msg.step || 1}
                      stepType={msg.stepType || 'color'}
                      multiSelect={Boolean(msg.multiSelect)}
                      options={msg.options}
                      isResolved={msg.isResolved}
                      selectedPaletteData={msg.selectedPaletteData}
                      selectedOption={msg.selectedOption}
                      onSelectOption={(opt) =>
                        handleSelectStepOption
                          ? handleSelectStepOption(msg.id, msg.step || 1, opt)
                          : handleConfirmPalette?.(msg.id, msg.originalPrompt, opt)
                      }
                      onConfirm={(selectedPalette) =>
                        handleSelectStepOption
                          ? handleSelectStepOption(msg.id, 1, selectedPalette)
                          : handleConfirmPalette?.(msg.id, msg.originalPrompt, selectedPalette)
                      }
                      onSkip={() => handleSkipPalette?.(msg.id, msg.originalPrompt)}
                    />
                  )}

                  {/* Optional Interactive Action Buttons (Clean Light Button, Zero Dark) */}
                  {msg.action === 'open_projects' && (
                    <button
                      type="button"
                      onClick={() => setViewMode('projects')}
                      className="mt-3 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/80 transition-all shadow-2xs cursor-pointer active:scale-[0.98]"
                    >
                      <RiGithubFill className="w-3.5 h-3.5 text-indigo-600" />
                      <span>Accéder à l'onglet Projets</span>
                      <RiArrowRightLine className="w-3.5 h-3.5 text-indigo-600" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        ))}

        {/* Live Generating State: ChatGPT-style Thinking & Typing 3-Dots Indicator */}
        {isGenerating && !chatMessages.some((m) => m.role === 'assistant' && (m.isLoading || (typeof m.text === 'string' && (m.text.includes("analyse votre profil") || m.text.includes("Analyzing your profile") || m.text.includes("Synthesizing custom portfolio architecture"))))) && (
          <div className="space-y-2.5 text-xs text-zinc-800 animate-in fade-in duration-200">
            {/* Thinking status header with live seconds and animated 3 dots */}
            <div className="flex items-center justify-between text-xs text-zinc-500 font-normal py-0.5">
              <div className="flex items-center gap-2">
                <span className="font-medium text-zinc-700">Thinking</span>
                <span className="inline-flex items-center gap-1 text-zinc-500">
                  <span className="ai-typing-dot shrink-0" />
                  <span className="ai-typing-dot shrink-0" />
                  <span className="ai-typing-dot shrink-0" />
                </span>
                <span className="text-[11px] text-zinc-400 font-mono">({secondsElapsed}s)</span>
              </div>
            </div>

            {/* Classic ChatGPT-style Typing Bubble with 3 bouncing dots */}
            <div className="flex items-start gap-2">
              <div className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-zinc-100 text-zinc-600 shadow-2xs">
                <span className="ai-typing-dot shrink-0" />
                <span className="ai-typing-dot shrink-0" />
                <span className="ai-typing-dot shrink-0" />
              </div>
            </div>

            {/* Active Execution Tasks Breakdown if present */}
            {activeTasks && activeTasks.length > 0 && (
              <div className="ml-1 p-2.5 bg-zinc-50 border border-zinc-100 rounded-xl space-y-1.5">
                {activeTasks.map((t) => (
                  <div
                    key={t.id}
                    className={`flex items-center gap-1.5 text-[11px] ${
                      t.done
                        ? 'text-zinc-600'
                        : t.active
                          ? 'text-zinc-900 font-medium'
                          : 'text-zinc-400'
                    }`}
                  >
                    {t.done ? (
                      <RiCheckLine className="w-3 h-3 text-emerald-600 shrink-0" />
                    ) : t.active ? (
                      <RiLoader4Line className="w-3 h-3 animate-spin text-zinc-800 shrink-0" />
                    ) : (
                      <span className="w-1.5 h-1.5 rounded-full bg-zinc-300 ml-1 mr-1" />
                    )}
                    <span className="truncate">{t.label}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 3. Bottom Input Dock (Matching Screenshot: + Ask a follow-up... 💬 📷 ↑) */}
      <div className="p-3 border-t border-zinc-100 bg-white">
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-zinc-200 bg-white shadow-xs p-2 pl-3 flex items-center gap-2 hover:border-zinc-300 focus-within:border-zinc-400 transition-colors"
        >
          {/* + Attachment Button */}
          <button
            type="button"
            className="w-6 h-6 rounded-full hover:bg-zinc-100 text-zinc-500 hover:text-zinc-800 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            title="Add attachment"
          >
            <RiAddLine className="w-4 h-4" />
          </button>

          {/* Text Input: "Ask a follow-up..." */}
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isGenerating}
            placeholder={isGenerating ? "Thinking..." : "Ask a follow-up..."}
            className="flex-1 bg-transparent border-0 outline-none text-xs text-zinc-900 placeholder-zinc-400 font-sans"
          />

          {/* Right Action Icons: 💬 📷 ↑ */}
          <div className="flex items-center gap-1.5 shrink-0 text-zinc-400">
            <button
              type="button"
              className="p-1 hover:text-zinc-700 transition-colors cursor-pointer"
              title="Chat mode"
            >
              <RiChat1Line className="w-4 h-4" />
            </button>

            <button
              type="button"
              className="flex items-center p-1 hover:text-zinc-700 transition-colors cursor-pointer"
              title="Media upload"
            >
              <RiCameraLine className="w-4 h-4" />
              <RiArrowDownSLine className="w-2.5 h-2.5 -ml-0.5" />
            </button>

            {/* Circular Send Button */}
            <button
              type="submit"
              disabled={!prompt.trim() || isGenerating}
              className={`w-7 h-7 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                prompt.trim() && !isGenerating
                  ? 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-xs'
                  : 'bg-zinc-100 text-zinc-400 cursor-not-allowed'
              }`}
              title="Send"
            >
              <RiArrowUpLine className="w-4 h-4 font-bold" />
            </button>
          </div>
        </form>
      </div>

    </aside>
  );
};
