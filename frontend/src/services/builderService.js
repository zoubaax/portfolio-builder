import { builderContext, stripPortfolioSecrets } from '../../../shared/portfolioSecurity';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? 'http://localhost:5050' : '');

export async function requestBuilderClarify({ prompt, portfolio, isFreshSession, language, conversationHistory = [], getAuthHeaders }) {
  try {
    const response = await fetch(`${API_BASE_URL}/api/v1/ai/clarify`, {
      method: 'POST',
      headers: await getAuthHeaders(),
      body: JSON.stringify({
        prompt,
        ...(portfolio ? { portfolio: builderContext(portfolio) } : {}),
        isFreshSession: Boolean(isFreshSession),
        ...(language ? { language } : {}),
        conversationHistory,
      }),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.success || !result.data) return null;
    return result.data;
  } catch {
    return null;
  }
}

export async function requestSuggestPalettes({ prompt, getAuthHeaders }) {
  try {
    const response = await fetch(`${API_BASE_URL}/api/v1/ai/suggest-palettes`, {
      method: 'POST',
      headers: await getAuthHeaders(),
      body: JSON.stringify({ prompt }),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.success || !Array.isArray(result.data?.palettes)) return null;
    return result.data;
  } catch {
    return null;
  }
}

export async function requestBuilderGenerate({ description, getAuthHeaders }) {
  const response = await fetch(`${API_BASE_URL}/api/v1/ai/generate`, {
    method: 'POST', headers: await getAuthHeaders(), body: JSON.stringify({ description }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) throw new Error(result?.error?.message || 'The builder is unavailable. Please retry.');
  if (!result.data?.meta || !result.data?.theme || !Array.isArray(result.data?.sections)) throw new Error('The builder returned an invalid portfolio.');
  return builderContext(result.data);
}

export async function requestBuilderEdit({ portfolio, prompt, sectionId, getAuthHeaders, onChunk = () => {} }) {
  const response = await fetch(`${API_BASE_URL}/api/v1/ai/stream-chat`, {
    method: 'POST', headers: await getAuthHeaders(),
    body: JSON.stringify({ portfolio: builderContext(portfolio), prompt, ...(sectionId ? { sectionId } : {}) }),
  });
  if (!response.ok || !response.body) throw new Error('The builder is unavailable. Please retry.');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let result;
  const processLine = line => {
    if (!line.startsWith('data:')) return;
    let event;
    try { event = JSON.parse(line.slice(5).trim()); }
    catch { throw new Error('The builder returned an unreadable response.'); }
    if (event.error) throw new Error(event.error);
    if (typeof event.chunk === 'string') onChunk(event.chunk);
    if (event.done) {
      if (!event.updatedPortfolio?.meta || !event.updatedPortfolio?.theme || !Array.isArray(event.updatedPortfolio?.sections)) throw new Error('The builder returned an invalid portfolio.');
      result = builderContext(event.updatedPortfolio);
    }
  };
  try {
    while (true) {
      const { value, done } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      lines.forEach(line => processLine(line.trim()));
      if (done) break;
    }
    if (buffer.trim()) processLine(buffer.trim());
    if (!result) throw new Error('Generation ended before a valid update was received.');
    return { ...result, ...(portfolio.aiChatbot ? { aiChatbot: stripPortfolioSecrets(portfolio.aiChatbot) } : {}) };
  } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
}
