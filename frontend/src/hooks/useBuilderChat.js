import { useCallback, useEffect, useRef } from 'react';
import { builderContext } from '../../../shared/portfolioSecurity';
import { requestBuilderEdit, requestBuilderGenerate } from '../services/builderService';

export function useBuilderChat({ portfolio, isFreshSession, getAuthHeaders, pushState, persistSession, chatMessagesRef, setChatMessages,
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
      const updated = isFreshSession && !options.sectionId
        ? await requestBuilderGenerate({ description: prompt, getAuthHeaders })
        : await requestBuilderEdit({ portfolio, prompt, sectionId: options.sectionId, getAuthHeaders,
          onChunk: chunk => setStreamingCode(previous => previous + chunk) });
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
  }, [portfolio, isFreshSession, getAuthHeaders, pushState, persistSession, chatMessagesRef, setChatMessages, setIsGenerating,
    setCurrentPrompt, setStreamingCode, setActiveTasks, setActiveTab, setHasGeneratedFirstPortfolio]);
}
