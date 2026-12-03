import { useBuilderChat } from '../hooks/useBuilderChat';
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

  // Update Section Data (used by inline text edits and inspector)
  const updateSection = useCallback((sectionId, updater) => {
    setPortfolio((current) => {
      const updatedSections = current.sections.map((sec) => {
        if (sec.id === sectionId) {
          const newData = typeof updater === 'function' ? updater(sec.data) : { ...sec.data, ...updater };
          return { ...sec, data: newData };
        }
        return sec;
      });
      const newState = { ...current, sections: updatedSections };
      pushState(newState);
      return newState;
    });
  }, [pushState]);

  // Direct Inline Field Update (e.g., 'tagline', 'title', 'name', 'bio')
  const updateSectionField = useCallback((sectionId, fieldPath, newValue) => {
    setPortfolio((current) => {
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

  const sendChatMessage = useBuilderChat({ portfolio, isFreshSession, getAuthHeaders, pushState, persistSession, chatMessagesRef,
    setChatMessages, setIsGenerating, setCurrentPrompt, setStreamingCode, setActiveTasks, setActiveTab, setHasGeneratedFirstPortfolio });

  const refineSectionWithAi = useCallback((sectionId, prompt) => sendChatMessage(prompt, { sectionId }), [sendChatMessage]);

  // Older saved chats may contain choice cards. Honor only the option explicitly selected.
  const handleSelectStepOption = useCallback((msgId, step, option) => {
    const message = chatMessagesRef.current.find(item => item.id === msgId);
    const original = message?.originalPrompt || '';
    const selected = typeof option === 'string' ? option : JSON.stringify(option);
    const next = chatMessagesRef.current.map(item => item.id === msgId ? { ...item, isResolved: true } : item);
    chatMessagesRef.current = next;
    setChatMessages(next);
    return sendChatMessage(`${original}\nUser-selected preference: ${selected}`);
  }, [sendChatMessage]);
  const handleConfirmPalette = useCallback((msgId, originalPrompt, selectedPalette) => {
    return sendChatMessage(`${originalPrompt}\nUser-selected palette: ${JSON.stringify(selectedPalette)}`);
  }, [sendChatMessage]);
  const handleSkipPalette = useCallback((msgId, originalPrompt) => sendChatMessage(originalPrompt), [sendChatMessage]);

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
