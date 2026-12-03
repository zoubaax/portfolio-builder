const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_BACKEND_URL || (import.meta.env.DEV ? 'http://localhost:5050' : '');

/** Submit only an identifier; the server resolves content and private credentials. */
export async function askPortfolioAi(portfolioId, messages, question, getAuthHeaders) {
  if (!portfolioId) throw new Error('Enregistrez le portfolio avant de tester son assistant.');
  const endpoint = getAuthHeaders ? 'portfolio-chat-preview' : 'portfolio-chat';
  const response = await fetch(`${API_BASE_URL}/api/v1/ai/${endpoint}`, {
    method: 'POST',
    headers: getAuthHeaders ? await getAuthHeaders() : { 'Content-Type': 'application/json' },
    body: JSON.stringify({ portfolioId, messages: messages.filter(m => ['user', 'assistant'].includes(m.role)).map(({ role, content }) => ({ role, content })), question }),
  });
  const result = await response.json();
  if (!response.ok || !result.success) throw new Error(result.error?.message || 'Erreur lors de la réponse IA');
  return result.data.reply;
}
