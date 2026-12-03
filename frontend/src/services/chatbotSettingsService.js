const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? 'http://localhost:5050' : '');

export async function saveChatbotSettings(portfolioId, settings, getAuthHeaders) {
  if (!portfolioId) throw new Error('Enregistrez votre portfolio avant de configurer son assistant.');
  const response = await fetch(`${API_BASE_URL}/api/v1/portfolios/${encodeURIComponent(portfolioId)}/chatbot-settings`, {
    method: 'PUT', headers: await getAuthHeaders(), body: JSON.stringify(settings),
  });
  const result = await response.json();
  if (!response.ok || !result.success) throw new Error(result.error?.message || 'Impossible de sauvegarder la configuration.');
  return result.data;
}
