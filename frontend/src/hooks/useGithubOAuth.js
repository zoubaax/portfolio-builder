import { useEffect, useRef } from 'react';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? 'http://localhost:5050' : '');

export function useGithubOAuth(getAuthHeaders, onConnected, onError) {
  const cleanupRef = useRef(() => {});
  useEffect(() => () => cleanupRef.current(), []);

  return async () => {
    cleanupRef.current();
    const popup = window.open('about:blank', 'github_oauth_popup', 'width=600,height=720,status=no,resizable=yes');
    if (!popup) { onError('Autorisez les fenêtres popup pour connecter GitHub.'); return; }
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/github/authorize`, {
        method: 'POST', credentials: 'include', headers: await getAuthHeaders(), body: '{}',
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error?.message || 'Connexion GitHub impossible.');
      const destination = new URL(result.data.url);
      if (destination.origin !== 'https://github.com' || destination.pathname !== '/login/oauth/authorize') throw new Error('Réponse OAuth invalide.');
      const expectedOrigin = new URL(API_BASE_URL || window.location.origin).origin;
      const receive = (event) => {
        if (event.origin !== expectedOrigin || event.source !== popup || event.data?.type !== 'GITHUB_OAUTH_SUCCESS') return;
        cleanupRef.current();
        onConnected();
      };
      const timer = window.setInterval(() => { if (popup.closed) { cleanupRef.current(); onConnected(); } }, 1000);
      const expiry = window.setTimeout(() => cleanupRef.current(), 15 * 60_000);
      cleanupRef.current = () => { window.removeEventListener('message', receive); window.clearInterval(timer); window.clearTimeout(expiry); };
      window.addEventListener('message', receive);
      popup.location.href = destination.href;
    } catch (error) { popup.close(); onError(error.message || 'Connexion GitHub impossible.'); }
  };
}
