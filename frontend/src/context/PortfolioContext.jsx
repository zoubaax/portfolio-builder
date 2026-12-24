import { useBuilderChat } from '../hooks/useBuilderChat';
import { requestBuilderClarify, requestSuggestPalettes } from '../services/builderService';
import { isClearlyActionablePrompt, detectLocalClarification, isFrenchPrompt, resolveLanguage, isCustomOtherOption, isPlaceholderOtherText } from '../utils/clarificationHelper';
import { createEmptySection, applyPortfolioTemplate } from '../utils/portfolioDefaults';
import { stripPortfolioSecrets } from '../../../shared/portfolioSecurity';
import React, { createContext, useContext, useState, useReducer, useCallback, useEffect, useRef } from 'react';
import { useAuth, useUser } from '@clerk/react';
import { useNavigate } from 'react-router-dom';
import {
  THEME_PRESETS,
  GLOBAL_TEMPLATES,
  createFreshPortfolio
} from '../types/portfolio';
import { getSubdomain } from '../utils/subdomain';

const DEFAULT_WELCOME_MESSAGE = {
  id: 'msg-welcome',
  role: 'assistant',
  text: "Hello! I'm your AI Portfolio Agent. You can describe what you need in chat (e.g. 'Full-Stack Developer with clean light theme') or customize your layout directly.",
  timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
};

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? 'http://localhost:5050' : '');

const PortfolioContext = createContext(null);

export const PortfolioProvider = ({ children }) => {
  const navigate = useNavigate();
  const { getToken, userId, isSignedIn } = useAuth();
  const { user } = useUser();

  // Certified GitHub account verified cryptographically (Clerk OAuth or Neon DB)
  const clerkGitHubAccount = user?.externalAccounts?.find(
    (acc) => acc.provider === 'oauth_github' || acc.verification?.strategy === 'oauth_github' || acc.provider === 'github'
  );

  const [githubProfile, setGithubProfile] = useState({
    username: null,
    avatarUrl: null,
    connected: false,
  });

  const getAuthHeaders = useCallback(async () => {
    let token = null;
    try {
      if (getToken) token = await getToken();
    } catch (e) {}

    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  }, [getToken]);

  // Query linked GitHub account status from backend Neon DB
  useEffect(() => {
    let isMounted = true;
    const fetchGhStatus = async () => {
      const uid = user?.id || userId;
      if (!uid) return;
      try {
        const headers = await getAuthHeaders();
        const res = await fetch(`${API_BASE_URL}/api/v1/github/status`, { headers });
        if (res.ok) {
          const json = await res.json();
          if (isMounted && json.success && json.data?.connected) {
            setGithubProfile(json.data);
          }
        }
      } catch (e) {
        console.warn('PortfolioContext GitHub status check:', e);
      }
    };
    fetchGhStatus();
    return () => {
      isMounted = false;
    };
  }, [user?.id, userId, getAuthHeaders]);

  // Detected GitHub username from connected OAuth or Clerk account
  const detectedGithubUsername =
    githubProfile.username || clerkGitHubAccount?.username || user?.username || '';

  // Dynamic user profile avatar: prioritize authentic GitHub avatar, fallback to Clerk user profile image
  const effectiveAvatar =
    githubProfile.avatarUrl ||
    (detectedGithubUsername ? `https://github.com/${detectedGithubUsername}.png` : '') ||
    user?.imageUrl ||
    '';

  // LocalStorage Draft Hydration Helper
  const getInitialPortfolio = () => {
    try {
      const saved = typeof window !== 'undefined' ? localStorage.getItem('portfolify_draft_portfolio') : null;
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.theme && Array.isArray(parsed.sections) && parsed.sections.length > 0) {
          return stripPortfolioSecrets(parsed);
        }
      }
    } catch (e) {
      console.warn('Failed to parse cached portfolio draft from localStorage:', e);
    }
    return createFreshPortfolio(user?.fullName || user?.firstName || '', user?.imageUrl || '');
  };

  const getInitialPortfolioId = () => {
    try {
      return typeof window !== 'undefined' ? localStorage.getItem('portfolify_active_portfolio_id') || null : null;
    } catch (e) {
      return null;
    }
  };

  // Main portfolio state - initialized with cached draft or fresh portfolio
  const [portfolio, setPortfolio] = useReducer((current, update) =>
    stripPortfolioSecrets(typeof update === 'function' ? update(current) : update), undefined, getInitialPortfolio);
  const [portfolioId, setPortfolioId] = useState(getInitialPortfolioId);
  const [isFreshSession, setIsFreshSession] = useState(() => {
    try {
      if (localStorage.getItem('portfolify_active_portfolio_id')) return false;
      const marker = localStorage.getItem('portfolify_draft_is_fresh');
      return marker === 'true' || (marker === null && !localStorage.getItem('portfolify_draft_portfolio'));
    }
    catch { return true; }
  });
  useEffect(() => {
    try {
      if (localStorage.getItem('portfolify_draft_is_fresh') === null) {
        localStorage.setItem('portfolify_draft_is_fresh', String(isFreshSession));
      }
    } catch (e) {}
  }, [isFreshSession]);
  const [saveStatus, setSaveStatus] = useState('idle'); // 'idle' | 'saving' | 'saved' | 'error'
  const [isPublished, setIsPublished] = useState(false);
  const [versions, setVersions] = useState([]);
  
  // History for Undo / Redo
  const [history, setHistory] = useState(() => [getInitialPortfolio()]);
  const [historyIndex, setHistoryIndex] = useState(0);

  // Chat & Multi-session management state
  const [chatMessages, setChatMessages] = useState([DEFAULT_WELCOME_MESSAGE]);
  const chatMessagesRef = useRef([DEFAULT_WELCOME_MESSAGE]);
  const portfolioIdRef = useRef(getInitialPortfolioId());
  const loadedPortfolioIdRef = useRef(null);
  const activeLoadingIdRef = useRef(null);
  const isInitialMountRef = useRef(true);
  const autoSaveTimeoutRef = useRef(null);
  const lastSavedJsonRef = useRef('');
  const pendingSaveRef = useRef(null);


  useEffect(() => {
    chatMessagesRef.current = chatMessages;
  }, [chatMessages]);

  useEffect(() => {
    portfolioIdRef.current = portfolioId;
  }, [portfolioId]);

  const [sessions, setSessions] = useState([]);
  const [isLoadingSessions, setIsLoadingSessions] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  // Studio UI view state
  const [studioTheme, setStudioTheme] = useState('light'); // Clean V0/Linear light aesthetic
  const [deviceView, setDeviceView] = useState('desktop'); // 'desktop' | 'tablet' | 'mobile'
  const [simulatedWidth, setSimulatedWidth] = useState(null); // null (100% desktop) or number in px (e.g. 390)
  const isMobileViewport = simulatedWidth !== null ? simulatedWidth < 768 : deviceView === 'mobile';
  const [isEditMode, setIsEditMode] = useState(() => !getSubdomain()); // Read-only for visitor subdomains, edit mode for studio
  const [viewMode, setViewMode] = useState('preview'); // 'preview' | 'code' (v0 tab toggle)
  const [isChatCollapsed, setIsChatCollapsed] = useState(false); // v0 1-click fullscreen toggle
  const [activeTab, setActiveTab] = useState('chat'); // 'chat' | 'sections' | 'theme' | 'history'
  const [selectedSectionId, setSelectedSectionId] = useState('sec-hero');
  const [isGenerating, setIsGenerating] = useState(false);
  const [activeTasks, setActiveTasks] = useState(null);
  const [streamingCode, setStreamingCode] = useState('');
  const [currentPrompt, setCurrentPrompt] = useState('');
  const [hasGeneratedFirstPortfolio, setHasGeneratedFirstPortfolio] = useState(false);

  // Fetch Version Snapshots from Neon DB
  const fetchVersions = useCallback(async (id = portfolioId) => {
    if (!id) return;
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`${API_BASE_URL}/api/v1/portfolios/${id}/versions`, { headers });
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setVersions(data.data);
      }
    } catch (err) {
      console.error('Failed to fetch versions', err);
    }
  }, [portfolioId, getAuthHeaders]);

  // Fetch All User Sessions (Chat & Portfolio History)
  const fetchUserSessions = useCallback(async () => {
    setIsLoadingSessions(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`${API_BASE_URL}/api/v1/portfolios`, { headers });
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setSessions(data.data);
      }
    } catch (err) {
      console.error('Failed to fetch user sessions', err);
    } finally {
      setIsLoadingSessions(false);
    }
  }, [getAuthHeaders]);

  // Auto-sync sessions when auth is ready
  useEffect(() => {
    if (isSignedIn) {
      fetchUserSessions();
    }
  }, [isSignedIn, fetchUserSessions]);

  // Load a specific portfolio & chat session from Neon DB
  const loadPortfolioSession = useCallback(async (id) => {
    if (!id) return;
    if (loadedPortfolioIdRef.current === id) return;
    activeLoadingIdRef.current = id;
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`${API_BASE_URL}/api/v1/portfolios/${id}`, { headers });
      const data = await res.json();
      if (activeLoadingIdRef.current !== id) return; // Cancelled if user switched or clicked + New
      if (data.success && data.data) {
        const item = data.data;
        loadedPortfolioIdRef.current = item.id;
        setIsFreshSession(false);
        setPortfolioId(item.id);
        portfolioIdRef.current = item.id;
        try {
          localStorage.setItem('portfolify_active_portfolio_id', item.id);
          localStorage.setItem('portfolify_draft_is_fresh', 'false');
        } catch (e) {}

        if (item.schemaData) {
          try {
            lastSavedJsonRef.current = JSON.stringify(item.schemaData);
            localStorage.setItem('portfolify_draft_portfolio', JSON.stringify(stripPortfolioSecrets(item.schemaData)));
          } catch (e) {}
          setPortfolio(item.schemaData);
          setHistory([item.schemaData]);
          setHistoryIndex(0);
        }
        setIsPublished(!!item.isPublished);

        if (Array.isArray(item.chatHistory) && item.chatHistory.length > 0) {
          setChatMessages(item.chatHistory);
          chatMessagesRef.current = item.chatHistory;
        } else {
          const fallbackMessages = [
            {
              id: `msg-welcome-${item.id}`,
              role: 'assistant',
              text: `📂 Session "${item.title || 'Portfolio'}" chargée avec succès. Vous pouvez continuer à personnaliser votre portfolio ici.`,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            },
          ];
          setChatMessages(fallbackMessages);
          chatMessagesRef.current = fallbackMessages;
        }
        setHasGeneratedFirstPortfolio(true);
        clarificationSessionRef.current = { originalPrompt: '', history: [], offerGithubImport: false, language: null };
        fetchVersions(item.id);
        setIsHistoryOpen(false);
        navigate(`/studio/${item.id}`, { replace: true });
        return item;
      }
    } catch (err) {
      console.error('Failed to load portfolio session', err);
    }
  }, [getAuthHeaders, fetchVersions, navigate]);

  // Load public portfolio for a visitor subdomain slug
  const loadPublicPortfolio = useCallback(async (slug) => {
    if (!slug) return null;
    setIsEditMode(false);
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/portfolios/public/${encodeURIComponent(slug)}`);
      const data = await res.json();
      if (data.success && data.data) {
        const item = data.data;
        const schema = item.schemaData || item;
        setPortfolio(schema);
        if (item.id) {
          setPortfolioId(item.id);
        }
        setIsPublished(true);
        setIsEditMode(false);
        return item;
      }
      return null;
    } catch (err) {
      console.error('Failed to load public portfolio by slug:', err);
      return null;
    }
  }, []);

  // Start a fresh, clean chat session
  const createNewSession = useCallback(() => {
    activeLoadingIdRef.current = null;
    loadedPortfolioIdRef.current = null;
    try {
      localStorage.removeItem('portfolify_draft_portfolio');
      localStorage.removeItem('portfolify_active_portfolio_id');
      localStorage.setItem('portfolify_draft_is_fresh', 'true');
    } catch (e) {}
    navigate('/studio', { replace: true });
    setPortfolioId(null);
    setIsFreshSession(true);
    portfolioIdRef.current = null;
    const fresh = createFreshPortfolio(user?.fullName || user?.firstName || '', user?.imageUrl || '');
    try {
      lastSavedJsonRef.current = JSON.stringify(fresh);
    } catch (e) {}
    setPortfolio(fresh);
    setHistory([fresh]);
    setHistoryIndex(0);
    setChatMessages([DEFAULT_WELCOME_MESSAGE]);
    chatMessagesRef.current = [DEFAULT_WELCOME_MESSAGE];
    setHasGeneratedFirstPortfolio(false);
    clarificationSessionRef.current = { originalPrompt: '', history: [], offerGithubImport: false, language: null };
    setVersions([]);
    setIsHistoryOpen(false);
  }, [navigate, user]);

  // Delete a session
  const deleteSession = useCallback(async (id) => {
    if (!id) return;
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`${API_BASE_URL}/api/v1/portfolios/${id}`, {
        method: 'DELETE',
        headers,
      });
      const data = await res.json();
      if (data.success) {
        setSessions((prev) => prev.filter((s) => s.id !== id));
        if (portfolioId === id) {
          createNewSession();
        }
      }
    } catch (err) {
      console.error('Failed to delete session', err);
    }
  }, [portfolioId, getAuthHeaders, createNewSession]);

  // Rename a session
  const renameSession = useCallback(async (id, newTitle) => {
    if (!id || !newTitle?.trim()) return;
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`${API_BASE_URL}/api/v1/portfolios/${id}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({ title: newTitle.trim() }),
      });
      const data = await res.json();
      if (data.success) {
        setSessions((prev) =>
          prev.map((s) => (s.id === id ? { ...s, title: newTitle.trim() } : s))
        );
        if (portfolioId === id) {
          setPortfolio((prev) => ({
            ...prev,
            meta: { ...prev.meta, title: newTitle.trim() },
          }));
        }
      }
    } catch (err) {
      console.error('Failed to rename session', err);
    }
  }, [portfolioId, getAuthHeaders]);

  // Auto-Persist Session (Persists schema & chatHistory seamlessly on AI generations)
  const persistSession = useCallback((currentPortfolio, currentChat, promptNote) => {
    const snapshot = JSON.stringify(stripPortfolioSecrets(currentPortfolio));
    if (pendingSaveRef.current?.snapshot === snapshot) return pendingSaveRef.current.promise;
    const prior = pendingSaveRef.current?.promise || Promise.resolve();
    const save = async () => {
    try {
      const headers = await getAuthHeaders();
      const title = currentPortfolio.meta?.title || 'Portfolio';
      const rawSlug = currentPortfolio.meta?.slug || `port-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;
      const cleanSlug = rawSlug
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, '-')
        .replace(/--+/g, '-')
        .replace(/^-|-$/g, '')
        .substring(0, 48) || `port-${Date.now().toString().slice(-6)}`;

      const currentId = portfolioIdRef.current || portfolioId;
      const chatToPersist = Array.isArray(currentChat) && currentChat.length > 0
        ? currentChat
        : (chatMessagesRef.current || []);

      if (currentId) {
        const response = await fetch(`${API_BASE_URL}/api/v1/portfolios/${currentId}`, {
          method: 'PUT',
          headers,
          body: JSON.stringify({
            schemaData: currentPortfolio,
            chatHistory: chatToPersist,
            title,
            promptNote: promptNote || 'AI Prompt Update',
          }),
        });
        if (!response.ok) throw new Error('Saving failed');
        fetchVersions(currentId);
        fetchUserSessions();
      } else {
        const res = await fetch(`${API_BASE_URL}/api/v1/portfolios`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            title,
            subdomainSlug: cleanSlug,
            schemaData: currentPortfolio,
            chatHistory: chatToPersist,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success || !data.data?.id) throw new Error('Saving failed');
        if (data.success && data.data?.id) {
          const newId = data.data.id;
          setPortfolioId(newId);
          portfolioIdRef.current = newId;
          try {
            localStorage.setItem('portfolify_active_portfolio_id', newId);
            localStorage.setItem('portfolify_draft_is_fresh', 'false');
          } catch (e) {}
          navigate(`/studio/${newId}`, { replace: true });
          fetchVersions(newId);
          fetchUserSessions();
        }
      }
      lastSavedJsonRef.current = snapshot;
      return true;
    } catch (err) {
      setSaveStatus('error');
      return false;
    }
    };
    const promise = prior.catch(() => false).then(save);
    pendingSaveRef.current = { snapshot, promise };
    promise.then(() => {
      if (pendingSaveRef.current?.promise === promise) pendingSaveRef.current = null;
    });
    return promise;
  }, [portfolioId, getAuthHeaders, fetchVersions, fetchUserSessions, navigate]);

  // Real Debounced Auto-Save & Instant LocalStorage Cache
  useEffect(() => {
    if (!portfolio || !portfolio.sections) return;

    // 1. Immediately cache in localStorage for instant offline & page reload safety
    try {
      localStorage.setItem('portfolify_draft_portfolio', JSON.stringify(stripPortfolioSecrets(portfolio)));
    } catch (e) {
      console.warn('LocalStorage draft cache failed:', e);
    }

    // 2. Skip server roundtrip on initial component mount
    if (isInitialMountRef.current) {
      isInitialMountRef.current = false;
      try {
        lastSavedJsonRef.current = JSON.stringify(stripPortfolioSecrets(portfolio));
      } catch (e) {}
      return;
    }

    // 3. Skip if no structural/content changes
    const currentJson = JSON.stringify(stripPortfolioSecrets(portfolio));
    if (currentJson === lastSavedJsonRef.current) {
      return;
    }

    setSaveStatus('saving');

    if (autoSaveTimeoutRef.current) {
      clearTimeout(autoSaveTimeoutRef.current);
    }

    autoSaveTimeoutRef.current = setTimeout(async () => {
      try {
        if (lastSavedJsonRef.current === currentJson) { setSaveStatus('saved'); return; }
        const saved = await persistSession(portfolio, chatMessagesRef.current, 'Auto-saved modification');
        if (!saved) { setSaveStatus('error'); return; }
        lastSavedJsonRef.current = currentJson;
        setSaveStatus('saved');
        setTimeout(() => {
          setSaveStatus((prev) => (prev === 'saved' ? 'idle' : prev));
        }, 2200);
      } catch (err) {
        console.warn('Auto-save persist error:', err);
        setSaveStatus('error');
      }
    }, 1000);

    return () => {
      if (autoSaveTimeoutRef.current) {
        clearTimeout(autoSaveTimeoutRef.current);
      }
    };
  }, [portfolio, persistSession]);

  // Save or Update Portfolio to Neon DB
  const savePortfolio = useCallback(async (publish = false, promptNote = '', customSlug = null) => {
    setSaveStatus('saving');
    try {
      const headers = await getAuthHeaders();
      const title = portfolio.meta?.title || 'Portfolio';
      const rawSlug = customSlug || portfolio.meta?.slug || `port-${Date.now().toString().slice(-4)}`;
      const cleanSlug = rawSlug
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, '-')
        .replace(/--+/g, '-')
        .replace(/^-|-$/g, '')
        .substring(0, 48) || `port-${Date.now().toString().slice(-6)}`;

      const currentChatHistory = chatMessagesRef.current || chatMessages;
      const updatedPortfolio = {
        ...portfolio,
        meta: {
          ...portfolio.meta,
          slug: cleanSlug,
        },
      };

      let response;
      if (portfolioId) {
        response = await fetch(`${API_BASE_URL}/api/v1/portfolios/${portfolioId}`, {
          method: 'PUT',
          headers,
          body: JSON.stringify({
            schemaData: updatedPortfolio,
            chatHistory: currentChatHistory,
            title,
            isPublished: publish,
            subdomainSlug: cleanSlug,
            promptNote: promptNote || (publish ? 'Published site update' : 'Saved studio revision'),
          }),
        });
      } else {
        response = await fetch(`${API_BASE_URL}/api/v1/portfolios`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            title,
            subdomainSlug: cleanSlug,
            schemaData: updatedPortfolio,
            chatHistory: currentChatHistory,
          }),
        });
      }

      const result = await response.json();
      if (result.success && result.data) {
        setPortfolioId(result.data.id);
        portfolioIdRef.current = result.data.id;
        setIsFreshSession(false);
        try {
          localStorage.setItem('portfolify_active_portfolio_id', result.data.id);
          localStorage.setItem('portfolify_draft_is_fresh', 'false');
        } catch (e) {}
        setIsPublished(result.data.isPublished);
        setPortfolio((prev) => ({
          ...prev,
          meta: {
            ...prev?.meta,
            slug: result.data.subdomainSlug || cleanSlug,
          },
        }));
        setSaveStatus('saved');
        navigate(`/studio/${result.data.id}`, { replace: true });
        fetchVersions(result.data.id);
        fetchUserSessions();
        setTimeout(() => setSaveStatus('idle'), 3000);
        return result.data;
      } else {
        setSaveStatus('error');
        setTimeout(() => setSaveStatus('idle'), 3000);
        throw new Error(result.message || 'Failed to save');
      }
    } catch (err) {
      console.error('Save error:', err);
      setSaveStatus('error');
      setTimeout(() => setSaveStatus('idle'), 3000);
      throw err;
    }
  }, [portfolio, portfolioId, chatMessages, getAuthHeaders, fetchVersions, fetchUserSessions]);

  // Rollback to specific version snapshot
  const rollbackToVersion = useCallback(async (versionId) => {
    if (!portfolioId) return;
    setSaveStatus('saving');
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`${API_BASE_URL}/api/v1/portfolios/${portfolioId}/versions/${versionId}/rollback`, {
        method: 'POST',
        headers,
      });
      const data = await res.json();
      if (data.success && data.data?.schemaData) {
        pushState(data.data.schemaData);
        setSaveStatus('saved');
        fetchVersions(portfolioId);
        setTimeout(() => setSaveStatus('idle'), 3000);
      }
    } catch (err) {
      console.error('Rollback error', err);
      setSaveStatus('error');
    }
  }, [portfolioId, getAuthHeaders, fetchVersions]);

  const toggleStudioTheme = useCallback(() => {
    setStudioTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  // Push state to history
  const pushState = useCallback((newState) => {
    setIsFreshSession(false);
    try { localStorage.setItem('portfolify_draft_is_fresh', 'false'); } catch (e) {}
    setHistory((prev) => {
      const trimmed = prev.slice(0, historyIndex + 1);
      return [...trimmed, newState];
    });
    setHistoryIndex((prev) => prev + 1);
    setPortfolio(newState);
  }, [historyIndex]);

  // Undo / Redo
  const undo = useCallback(() => {
    if (historyIndex > 0) {
      const nextIndex = historyIndex - 1;
      setHistoryIndex(nextIndex);
      setPortfolio(history[nextIndex]);
    }
  }, [history, historyIndex]);

  const redo = useCallback(() => {
    if (historyIndex < history.length - 1) {
      const nextIndex = historyIndex + 1;
      setHistoryIndex(nextIndex);
      setPortfolio(history[nextIndex]);
    }
  }, [history, historyIndex]);

  // Jump to specific version index (v0 version scrubber: v1, v2, v3)
  const jumpToHistoryIndex = useCallback((targetIndex) => {
    if (targetIndex >= 0 && targetIndex < history.length) {
      setHistoryIndex(targetIndex);
      setPortfolio(history[targetIndex]);
    }
  }, [history]);

  const portfolioRef = useRef(portfolio);
  useEffect(() => { portfolioRef.current = portfolio; }, [portfolio]);

  // Update Section Data (used by inline text edits, inspector, and GitHub project sync)
  const updateSection = useCallback((sectionId, updater, options = {}) => {
    const basePortfolio = portfolioRef.current;
    const updatedSections = basePortfolio.sections.map((sec) => {
      if (sec.id === sectionId) {
        const newData = typeof updater === 'function' ? updater(sec.data) : { ...sec.data, ...updater };
        return { ...sec, data: newData };
      }
      return sec;
    });
    const newState = { ...basePortfolio, sections: updatedSections };
    portfolioRef.current = newState;
    pushState(newState);

    if (options?.immediateSave) {
      if (autoSaveTimeoutRef.current) clearTimeout(autoSaveTimeoutRef.current);
      setSaveStatus('saving');
      persistSession(newState, chatMessagesRef.current, options.note || 'Updated section').then((ok) => {
        if (ok) {
          try { lastSavedJsonRef.current = JSON.stringify(stripPortfolioSecrets(newState)); } catch {}
          setSaveStatus('saved');
          setTimeout(() => setSaveStatus((prev) => (prev === 'saved' ? 'idle' : prev)), 2200);
        } else {
          setSaveStatus('error');
        }
      }).catch(() => setSaveStatus('error'));
    }
  }, [pushState, persistSession]);

  // Direct Inline Field Update (e.g., 'tagline', 'title', 'name', 'bio')
  const updateSectionField = useCallback((sectionId, fieldPath, newValue) => {
    setPortfolio((current) => {
      const targetSection = current.sections.find((sec) => sec.id === sectionId);
      const isSocialSync =
        fieldPath === 'socials' &&
        (targetSection?.type === 'hero' || targetSection?.type === 'contact');

      const normalizedSocialsArray = isSocialSync
        ? Array.isArray(newValue)
          ? newValue
          : newValue && typeof newValue === 'object'
          ? Object.entries(newValue)
              .filter(([, url]) => Boolean(String(url || '').trim()))
              .map(([platform, url]) => ({ platform, url: String(url).trim() }))
          : []
        : null;

      const updatedSections = current.sections.map((sec) => {
        if (sec.id === sectionId) {
          const dataCopy = { ...sec.data };
          // Support top-level field or nested
          if (!fieldPath.includes('.')) {
            dataCopy[fieldPath] = newValue;
          } else {
            const parts = fieldPath.split('.');
            let curr = dataCopy;
            for (let i = 0; i < parts.length - 1; i++) {
              curr[parts[i]] = { ...curr[parts[i]] };
              curr = curr[parts[i]];
            }
            curr[parts[parts.length - 1]] = newValue;
          }
          return { ...sec, data: dataCopy };
        }

        if (isSocialSync && (sec.type === 'contact' || sec.type === 'hero')) {
          const dataCopy = { ...sec.data };
          if (Array.isArray(sec.data?.socials) || !sec.data?.socials) {
            dataCopy.socials = normalizedSocialsArray;
          }
          if (sec.type === 'contact' && !dataCopy.email) {
            const emailEntry = normalizedSocialsArray.find(
              (s) => String(s?.platform || '').toLowerCase() === 'email' && s?.url
            );
            if (emailEntry) {
              dataCopy.email = String(emailEntry.url).replace(/^mailto:/i, '');
            }
          }
          return { ...sec, data: dataCopy };
        }

        return sec;
      });
      const newState = { ...current, sections: updatedSections };
      pushState(newState);
      return newState;
    });
  }, [pushState]);

  // Change Section Variant
  const changeSectionVariant = useCallback((sectionId, variant) => {
    setPortfolio((current) => {
      const updatedSections = current.sections.map((sec) => {
        if (sec.id === sectionId) {
          return { ...sec, variant };
        }
        return sec;
      });
      const newState = { ...current, sections: updatedSections };
      pushState(newState);
      return newState;
    });
  }, [pushState]);

  // Apply a Global Template to generalize layout & theme across all sections
  const applyGlobalTemplate = useCallback((templateId) => {
    const targetTemplate = GLOBAL_TEMPLATES.find((t) => t.id === templateId);
    if (!targetTemplate) return;

    setPortfolio((current) => {
      const newState = applyPortfolioTemplate(current, targetTemplate, THEME_PRESETS[targetTemplate.themeId]);
      pushState(newState);
      return newState;
    });

    setViewMode('preview');
  }, [pushState, setViewMode]);

  // Toggle Section Visibility
  const toggleSectionVisibility = useCallback((sectionId) => {
    setPortfolio((current) => {
      const updatedSections = current.sections.map((sec) => {
        if (sec.id === sectionId) {
          return { ...sec, visible: sec.visible === false ? true : false };
        }
        return sec;
      });
      const newState = { ...current, sections: updatedSections };
      pushState(newState);
      return newState;
    });
  }, [pushState]);

  // Reorder Sections
  const moveSection = useCallback((fromIndex, toIndex) => {
    setPortfolio((current) => {
      const sections = [...current.sections];
      const [moved] = sections.splice(fromIndex, 1);
      sections.splice(toIndex, 0, moved);
      const newState = { ...current, sections };
      pushState(newState);
      return newState;
    });
  }, [pushState]);

  // Delete Section (Elementor Trash Icon)
  const deleteSection = useCallback((sectionId) => {
    setPortfolio((current) => {
      const updatedSections = current.sections.filter((s) => s.id !== sectionId);
      const newState = { ...current, sections: updatedSections };
      pushState(newState);
      return newState;
    });
  }, [pushState]);

  // Duplicate Section (Elementor Duplicate Icon)
  const duplicateSection = useCallback((sectionId) => {
    setPortfolio((current) => {
      const targetIndex = current.sections.findIndex((s) => s.id === sectionId);
      if (targetIndex === -1) return current;

      const target = current.sections[targetIndex];
      const duplicated = {
        ...JSON.parse(JSON.stringify(target)),
        id: `sec-${Date.now()}`,
      };

      const sectionsCopy = [...current.sections];
      sectionsCopy.splice(targetIndex + 1, 0, duplicated);
      const newState = { ...current, sections: sectionsCopy };
      pushState(newState);
      return newState;
    });
  }, [pushState]);

  // Add New Section (The Elementor '+' button)
  const addSection = useCallback((type, afterIndex) => {
    setPortfolio((current) => {
      const newSection = createEmptySection(type, `sec-${type}-${Date.now()}`);

      const sections = [...current.sections];
      const insertAt = typeof afterIndex === 'number' ? afterIndex + 1 : sections.length;
      sections.splice(insertAt, 0, newSection);

      const newState = { ...current, sections };
      pushState(newState);
      return newState;
    });
  }, [pushState]);

  // Set Theme Preset
  const setThemePreset = useCallback((presetId) => {
    const selectedPreset = THEME_PRESETS[presetId];
    if (!selectedPreset) return;

    setPortfolio((current) => {
      const newState = { ...current, theme: selectedPreset };
      pushState(newState);
      return newState;
    });
  }, [pushState]);

  // Update Theme Color or Font Token
  const updateThemeToken = useCallback((category, key, value) => {
    setPortfolio((current) => {
      const newTheme = {
        ...current.theme,
        [category]: {
          ...current.theme[category],
          [key]: value,
        },
      };
      const newState = { ...current, theme: newTheme };
      pushState(newState);
      return newState;
    });
  }, [pushState]);

  // Template selection changes presentation only; it never loads a sample résumé.
  const loadPresetPortfolio = useCallback((presetType) => {
    const themeId = { developer: 'cyber-dark', designer: 'bento-violet', minimalist: 'minimal-editorial' }[presetType];
    if (themeId) setThemePreset(themeId);
  }, [setThemePreset]);

  const authIdentity = React.useMemo(() => ({
    name: user?.fullName || user?.firstName || detectedGithubUsername || '',
    email: user?.primaryEmailAddress?.emailAddress || user?.emailAddresses?.[0]?.emailAddress || '',
    avatar: effectiveAvatar || '',
  }), [user?.fullName, user?.firstName, user?.primaryEmailAddress?.emailAddress, user?.emailAddresses, detectedGithubUsername, effectiveAvatar]);

  const executeBuilderChat = useBuilderChat({ portfolio, isFreshSession, authIdentity, getAuthHeaders, pushState, persistSession, chatMessagesRef,
    setChatMessages, setIsGenerating, setCurrentPrompt, setStreamingCode, setActiveTasks, setActiveTab, setHasGeneratedFirstPortfolio });

  const clarificationSessionRef = useRef({ originalPrompt: '', history: [], offerGithubImport: false, language: null, selectedPalette: null });

  const isEffectiveFreshPortfolio = useCallback((targetPortfolio) => {
    if (isFreshSession || !targetPortfolio?.sections?.length) return true;
    const hero = targetPortfolio.sections.find((s) => s.type === 'hero')?.data;
    const about = targetPortfolio.sections.find((s) => s.type === 'about')?.data;
    const projects = targetPortfolio.sections.find((s) => s.type === 'projects')?.data?.projects;
    const experience = targetPortfolio.sections.find((s) => s.type === 'experience')?.data?.items;
    const skills = targetPortfolio.sections.find((s) => s.type === 'skills')?.data?.categories;
    const hasHeroContent = Boolean(hero?.name?.trim() || hero?.title?.trim() || hero?.tagline?.trim());
    const hasBio = Array.isArray(about?.bio) ? about.bio.some((b) => b?.trim()) : Boolean(about?.bio?.trim());
    const hasItems = (Array.isArray(projects) && projects.length > 0)
      || (Array.isArray(experience) && experience.length > 0)
      || (Array.isArray(skills) && skills.length > 0);
    return !hasHeroContent && !hasBio && !hasItems;
  }, [isFreshSession]);

  const presentClarificationStep = useCallback(async ({ prompt, clarifyResult, displayPrompt, isInitialStep = false, language = null, replaceMessageId = null }) => {
    const stamp = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const now = Date.now();
    const resolvedLang = resolveLanguage(clarificationSessionRef.current.originalPrompt || prompt, language || clarificationSessionRef.current.language);
    let palettes = clarifyResult.palettes || null;
    if (clarifyResult.stepType === 'color' && !palettes) {
      const suggested = await requestSuggestPalettes({ prompt, getAuthHeaders });
      if (suggested?.palettes?.length) palettes = suggested.palettes;
    }

    const userMsg = !replaceMessageId && displayPrompt
      ? [{ id: `msg-user-${now}`, role: 'user', text: displayPrompt, timestamp: stamp() }]
      : [];
    const assistantMsg = {
      id: `msg-clarify-${now + 1}`,
      role: 'assistant',
      type: 'interactive_step',
      step: clarificationSessionRef.current.history.length + 1,
      stepType: clarifyResult.stepType || 'clarification',
      multiSelect: Boolean(clarifyResult.multiSelect),
      questionMessage: clarifyResult.questionMessage,
      text: clarifyResult.questionMessage,
      options: clarifyResult.options || [],
      palettes,
      originalPrompt: clarificationSessionRef.current.originalPrompt || prompt,
      language: resolvedLang,
      action: clarifyResult.offerGithubImport ? 'open_projects' : undefined,
      isResolved: false,
      timestamp: stamp(),
    };

    const baseMessages = replaceMessageId
      ? chatMessagesRef.current.map((m) => (m.id === replaceMessageId ? assistantMsg : m))
      : [...chatMessagesRef.current, ...userMsg, assistantMsg];

    chatMessagesRef.current = baseMessages;
    setChatMessages(baseMessages);
    setActiveTab('chat');
  }, [getAuthHeaders]);

  const sendChatMessage = useCallback(async (prompt, options = {}) => {
    if (!prompt?.trim()) return;
    const trimmed = prompt.trim();

    // Direct execution when targeted section edit or explicitly bypassing clarification
    if (options.skipClarify || options.sectionId) {
      clarificationSessionRef.current = { originalPrompt: '', history: [], offerGithubImport: false, language: null };
      return executeBuilderChat(trimmed, options);
    }

    // If user typed a reply while an interactive clarification card is awaiting an answer,
    // treat their typed text as the answer to that pending question.
    const pendingCard = [...chatMessagesRef.current].reverse().find(
      (m) => m.role === 'assistant' && (m.type === 'interactive_step' || m.type === 'color_palette_selector') && !m.isResolved
    );
    if (pendingCard) {
      if (/^(cancel|annuler|stop|never\s*mind)$/i.test(trimmed)) {
        const cancelLabel = clarificationSessionRef.current.language === 'fr' ? 'Annulé' : 'Cancelled';
        const cancelled = chatMessagesRef.current.map(item =>
          item.id === pendingCard.id ? { ...item, isResolved: true, selectedOption: cancelLabel } : item
        );
        chatMessagesRef.current = cancelled;
        setChatMessages(cancelled);
        clarificationSessionRef.current = { originalPrompt: '', history: [], offerGithubImport: false, language: null };
        return;
      }
      if (isPlaceholderOtherText(trimmed)) {
        return;
      }
      return handleSelectStepOptionRef.current?.(pendingCard.id, pendingCard.step || 1, {
        id: 'custom-reply',
        label: trimmed,
        value: trimmed,
        isCustomValue: true,
      });
    }

    if (isClearlyActionablePrompt(trimmed)) {
      clarificationSessionRef.current = { originalPrompt: '', history: [], offerGithubImport: false, language: null };
      return executeBuilderChat(trimmed, options);
    }

    const effectiveFresh = isEffectiveFreshPortfolio(portfolio);
    const sessionLanguage = resolveLanguage(trimmed);

    const localClarify = detectLocalClarification({
      prompt: trimmed,
      isFreshSession: effectiveFresh,
      conversationHistory: [],
      portfolio,
      language: sessionLanguage,
    });

    // Show instant user message + thinking indicator while backend clarifies/suggests palettes
    const stamp = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const loadingId = `msg-clarify-loading-${Date.now()}`;
    const userDisplay = options.displayText || trimmed;
    const withLoading = [
      ...chatMessagesRef.current,
      { id: `msg-user-${Date.now()}`, role: 'user', text: userDisplay, timestamp: stamp() },
      {
        id: loadingId,
        role: 'assistant',
        text: sessionLanguage === 'fr' ? 'Analyse de votre demande...' : 'Analyzing your profile...',
        isLoading: true,
        timestamp: stamp(),
      },
    ];
    chatMessagesRef.current = withLoading;
    setChatMessages(withLoading);

    // Analyze ambiguity / missing context via backend AI (with deterministic guard)
    clarificationSessionRef.current = { originalPrompt: trimmed, history: [], offerGithubImport: false, language: sessionLanguage };
    setIsGenerating(true);
    setActiveTab('chat');
    let clarifyResult = null;
    try {
      clarifyResult = await requestBuilderClarify({
        prompt: trimmed,
        portfolio,
        isFreshSession: effectiveFresh,
        language: sessionLanguage,
        conversationHistory: [],
        getAuthHeaders,
      });
    } catch {
      clarifyResult = null;
    }

    if (
      !clarifyResult ||
      (clarifyResult.status !== 'clarify' && localClarify?.status === 'clarify') ||
      (clarifyResult.status === 'clarify' && clarifyResult.stepType === 'role' && localClarify?.status === 'clarify' && localClarify.stepType !== 'role')
    ) {
      clarifyResult = localClarify;
    }

    if (clarifyResult?.status === 'clarify') {
      if (clarifyResult.offerGithubImport) {
        clarificationSessionRef.current.offerGithubImport = true;
      }
      await presentClarificationStep({
        prompt: trimmed,
        clarifyResult,
        displayPrompt: userDisplay,
        isInitialStep: true,
        language: sessionLanguage,
        replaceMessageId: loadingId,
      });
      setIsGenerating(false);
      return;
    }

    // Remove temporary loading bubble before executeBuilderChat adds its own user/loading pair
    const cleanedMessages = chatMessagesRef.current.filter((m) => m.id !== loadingId && !m.id.startsWith('msg-user-'));
    const idxBeforeLoading = withLoading.length - 2;
    chatMessagesRef.current = withLoading.slice(0, idxBeforeLoading);
    setChatMessages(chatMessagesRef.current);
    setIsGenerating(false);

    clarificationSessionRef.current = { originalPrompt: '', history: [], offerGithubImport: false, language: null };
    return executeBuilderChat(clarifyResult?.refinedPrompt || trimmed, {
      ...options,
      displayText: userDisplay,
    });
  }, [executeBuilderChat, portfolio, isEffectiveFreshPortfolio, getAuthHeaders, presentClarificationStep]);

  const refineSectionWithAi = useCallback((sectionId, prompt) => executeBuilderChat(prompt, { sectionId }), [executeBuilderChat]);

  const handleSelectStepOptionRef = useRef(null);

  const handleSelectStepOption = useCallback(async (msgId, _step, option) => {
    const message = chatMessagesRef.current.find(item => item.id === msgId);
    if (!message || message.isResolved) return;
    const isObj = option && typeof option === 'object';
    if (!isObj || !option.isCustomValue) {
      if (isCustomOtherOption(option)) return;
    }
    const original = message?.originalPrompt || clarificationSessionRef.current.originalPrompt || '';
    const rawLabel = isObj ? (option.label || option.baseName || option.name || option.title || option.value || '') : String(option ?? '');
    const label = rawLabel.trim();
    if (!label || isPlaceholderOtherText(label)) return;
    const value = isObj
      ? (option.bg ? `${option.name || option.baseName} (bg: ${option.bg}, surface: ${option.surface}, textPrimary: ${option.textPrimary}, textSecondary: ${option.textSecondary}, accent: ${option.accent})` : (option.value || label))
      : label;

    const resolvedMessages = chatMessagesRef.current.map(item =>
      item.id === msgId
        ? { ...item, isResolved: true, selectedOption: label, ...(isObj && option.bg ? { selectedPaletteData: option } : {}) }
        : item
    );
    chatMessagesRef.current = resolvedMessages;
    setChatMessages(resolvedMessages);

    if (isObj && (option.action === 'open_projects' || option.id === 'import-github')) {
      clarificationSessionRef.current = { originalPrompt: '', history: [], offerGithubImport: false, language: null };
      setViewMode('projects');
      return;
    }

    const sessionLanguage = message?.language || clarificationSessionRef.current.language || resolveLanguage(original);
    const updatedHistory = [
      ...clarificationSessionRef.current.history,
      {
        question: message?.questionMessage || message?.text || '',
        answer: label,
        value,
        stepType: message?.stepType || 'clarification',
      },
    ];
    const selectedPaletteObj = isObj && option.bg ? option : clarificationSessionRef.current.selectedPalette;
    clarificationSessionRef.current = {
      originalPrompt: original,
      history: updatedHistory,
      offerGithubImport: clarificationSessionRef.current.offerGithubImport || Boolean(message?.action === 'open_projects'),
      language: sessionLanguage,
      selectedPalette: selectedPaletteObj,
    };

    const effectiveFresh = isEffectiveFreshPortfolio(portfolio);

    const localNext = detectLocalClarification({
      prompt: original,
      isFreshSession: effectiveFresh,
      conversationHistory: updatedHistory,
      portfolio,
      language: sessionLanguage,
    });

    // Show immediate user choice + thinking dots so the UI never looks frozen between steps
    const stamp = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const loadingId = `msg-step-loading-${Date.now()}`;
    const baseBeforeStep = chatMessagesRef.current;
    const withStepLoading = [
      ...baseBeforeStep,
      { id: `msg-user-${Date.now()}`, role: 'user', text: label, timestamp: stamp() },
      {
        id: loadingId,
        role: 'assistant',
        text: sessionLanguage === 'fr' ? 'Préparation de l’étape suivante...' : 'Preparing next step...',
        isLoading: true,
        timestamp: stamp(),
      },
    ];
    chatMessagesRef.current = withStepLoading;
    setChatMessages(withStepLoading);

    setIsGenerating(true);
    let nextResult = null;
    try {
      nextResult = await requestBuilderClarify({
        prompt: original,
        portfolio,
        isFreshSession: effectiveFresh,
        language: sessionLanguage,
        conversationHistory: updatedHistory.map(h => ({ question: h.question, answer: `${h.answer} (${h.value})` })),
        getAuthHeaders,
      });
    } catch {
      nextResult = null;
    }

    const answeredStepTypes = new Set(updatedHistory.map((h) => h.stepType).filter(Boolean));
    if (
      !nextResult ||
      (nextResult.status !== 'clarify' && localNext?.status === 'clarify') ||
      (nextResult.status === 'clarify' && answeredStepTypes.has(nextResult.stepType))
    ) {
      nextResult = localNext;
    }

    if (nextResult?.status === 'clarify') {
      if (nextResult.offerGithubImport) {
        clarificationSessionRef.current.offerGithubImport = true;
      }
      await presentClarificationStep({
        prompt: original,
        clarifyResult: nextResult,
        displayPrompt: label,
        isInitialStep: false,
        language: sessionLanguage,
        replaceMessageId: loadingId,
      });
      setIsGenerating(false);
      return;
    }

    // Restore messages before executeBuilderChat adds its own user + generation bubble
    chatMessagesRef.current = baseBeforeStep;
    setChatMessages(baseBeforeStep);
    setIsGenerating(false);

    const shouldOfferGithub = clarificationSessionRef.current.offerGithubImport || Boolean(nextResult?.offerGithubImport);
    const chosenPalette = clarificationSessionRef.current.selectedPalette;
    const rawFinalPrompt = nextResult?.refinedPrompt
      || `${original}\nClarified context: ${updatedHistory.map(h => `${h.stepType}: ${h.value}`).join('; ')}`;
    const authHint = authIdentity.name && !rawFinalPrompt.toLowerCase().includes(authIdentity.name.toLowerCase())
      ? ` Owner name: ${authIdentity.name}.`
      : '';
    const finalPrompt = `${rawFinalPrompt}${authHint}`;
    clarificationSessionRef.current = { originalPrompt: '', history: [], offerGithubImport: false, language: null, selectedPalette: null };

    const updatedPortfolio = await executeBuilderChat(finalPrompt, {
      displayText: label,
      skipClarify: true,
      selectedPalette: chosenPalette,
      language: sessionLanguage,
    });

    if (updatedPortfolio && shouldOfferGithub) {
      const isFr = sessionLanguage === 'fr';
      const stamp = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const ghMsg = {
        id: `msg-gh-${Date.now()}`,
        role: 'assistant',
        text: isFr
          ? 'Souhaitez-vous importer vos vrais projets depuis GitHub pour enrichir la section Projets ?'
          : 'Would you like to import your real repositories from GitHub to populate your Projects section?',
        action: 'open_projects',
        timestamp: stamp(),
      };
      const withGh = [...chatMessagesRef.current, ghMsg];
      chatMessagesRef.current = withGh;
      setChatMessages(withGh);
    }
  }, [executeBuilderChat, portfolio, isEffectiveFreshPortfolio, getAuthHeaders, presentClarificationStep]);

  useEffect(() => {
    handleSelectStepOptionRef.current = handleSelectStepOption;
  }, [handleSelectStepOption]);

  const handleConfirmPalette = useCallback((msgId, originalPrompt, selectedPalette) => {
    return handleSelectStepOption(msgId, 1, selectedPalette);
  }, [handleSelectStepOption]);

  const handleSkipPalette = useCallback((msgId, originalPrompt) => {
    const message = chatMessagesRef.current.find(item => item.id === msgId);
    if (!message || message.isResolved) return;
    const isFr = (message?.language || clarificationSessionRef.current.language) === 'fr';
    const resolved = chatMessagesRef.current.map(item =>
      item.id === msgId ? { ...item, isResolved: true, selectedOption: isFr ? 'Appliqué tel quel' : 'Applied as-is' } : item
    );
    chatMessagesRef.current = resolved;
    setChatMessages(resolved);
    const priorHistory = clarificationSessionRef.current.history;
    const basePrompt = originalPrompt || clarificationSessionRef.current.originalPrompt || '';
    const summary = priorHistory.length > 0
      ? `${basePrompt}\nClarified context: ${priorHistory.map(h => `${h.stepType}: ${h.value}`).join('; ')}`
      : basePrompt;
    clarificationSessionRef.current = { originalPrompt: '', history: [], offerGithubImport: false, language: null };
    return executeBuilderChat(summary, { skipClarify: true });
  }, [executeBuilderChat]);

  return (
    <PortfolioContext.Provider
      value={{
        portfolio,
        setPortfolio,
        studioTheme,
        setStudioTheme,
        toggleStudioTheme,
        deviceView,
        setDeviceView,
        simulatedWidth,
        setSimulatedWidth,
        isMobileViewport,
        isEditMode,
        setIsEditMode,
        viewMode,
        setViewMode,
        isChatCollapsed,
        setIsChatCollapsed,
        activeTab,
        setActiveTab,
        selectedSectionId,
        setSelectedSectionId,
        chatMessages,
        sessions,
        isLoadingSessions,
        isHistoryOpen,
        setIsHistoryOpen,
        fetchUserSessions,
        loadPortfolioSession,
        loadPublicPortfolio,
        createNewSession,
        deleteSession,
        renameSession,
        isGenerating,
        activeTasks,
        streamingCode,
        currentPrompt,
        hasGeneratedFirstPortfolio,
        history,
        historyIndex,
        canUndo: historyIndex > 0,
        canRedo: historyIndex < history.length - 1,
        undo,
        redo,
        jumpToHistoryIndex,
        updateSection,
        updateSectionField,
        changeSectionVariant,
        applyGlobalTemplate,
        globalTemplates: GLOBAL_TEMPLATES,
        toggleSectionVisibility,
        moveSection,
        deleteSection,
        duplicateSection,
        addSection,
        refineSectionWithAi,
        setThemePreset,
        updateThemeToken,
        loadPresetPortfolio,
        sendChatMessage,
        sendMessage: sendChatMessage,
        handleSelectStepOption,
        handleConfirmPalette,
        handleSkipPalette,
        portfolioId,
        setPortfolioId,
        saveStatus,
        isPublished,
        versions,
        savePortfolio,
        fetchVersions,
        rollbackToVersion,
        getAuthHeaders,
        githubUsername: detectedGithubUsername,
        githubAvatarUrl: effectiveAvatar,
        effectiveAvatar,
      }}
    >
      {children}
    </PortfolioContext.Provider>
  );
};

export const usePortfolio = () => {
  const context = useContext(PortfolioContext);
  if (!context) {
    throw new Error('usePortfolio must be used within a PortfolioProvider');
  }
  return context;
};
