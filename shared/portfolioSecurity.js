// These properties are never portfolio content. Keep this boundary shared by
// browser persistence, API responses, exports, and model context construction.
const secretFields = /^(?:api[_-]?key|.*access[_-]?token|personalAccessToken|byok.*key|.*secret|password|authorization|encryptedApiKey)$/i;

export function stripPortfolioSecrets(value) {
  if (Array.isArray(value)) return value.map(stripPortfolioSecrets);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value)
    .filter(([key]) => !secretFields.test(key) && !['__proto__', 'constructor', 'prototype'].includes(key))
    .map(([key, item]) => [key, stripPortfolioSecrets(item)]));
}

export function builderContext(portfolio) {
  const clean = stripPortfolioSecrets(portfolio);
  if (!clean || typeof clean !== 'object') return clean;
  const { aiChatbot: _settings, ...content } = clean;
  return content;
}
