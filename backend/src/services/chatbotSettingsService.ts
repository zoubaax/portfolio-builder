import { and, eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { portfolios, portfolioChatbotSettings } from '../db/schema.js';
import { encryptSecret } from '../utils/crypto.js';
import { SecurityError } from '../utils/securityConfig.js';
import { ChatbotSettingsInput } from '../schemas/chatbot.js';

export const chatbotSettingsService = {
  async getPrivate(portfolioId: string, userId: string) {
    const [settings] = await db.select().from(portfolioChatbotSettings).where(and(
      eq(portfolioChatbotSettings.portfolioId, portfolioId), eq(portfolioChatbotSettings.userId, userId),
    )).limit(1);
    return settings;
  },

  async getSafe(portfolioId: string, userId: string) {
    const settings = await this.getPrivate(portfolioId, userId);
    return settings ? { enabled: settings.enabled, provider: settings.provider, model: settings.model, hasApiKey: Boolean(settings.encryptedApiKey) }
      : { enabled: false, provider: 'openai', model: 'gpt-4o-mini', hasApiKey: false };
  },

  async save(portfolioId: string, userId: string, data: ChatbotSettingsInput) {
    const [owner] = await db.select({ id: portfolios.id }).from(portfolios).where(and(
      eq(portfolios.id, portfolioId), eq(portfolios.userId, userId),
    )).limit(1);
    if (!owner) throw new SecurityError('NOT_FOUND', 'Portfolio not found.', 404);
    const previous = await this.getPrivate(portfolioId, userId);
    const encryptedApiKey = data.apiKey ? encryptSecret(data.apiKey)
      : data.removeApiKey || previous?.provider !== data.provider ? null : previous?.encryptedApiKey || null;
    const values = { enabled: data.enabled, provider: data.provider, model: data.model, encryptedApiKey };
    await db.insert(portfolioChatbotSettings).values({ portfolioId, userId, ...values }).onConflictDoUpdate({
      target: portfolioChatbotSettings.portfolioId, set: values, setWhere: eq(portfolioChatbotSettings.userId, userId),
    });
    return { enabled: data.enabled, provider: data.provider, model: data.model, hasApiKey: Boolean(encryptedApiKey) };
  },
};
