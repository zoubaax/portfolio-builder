import { and, eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { portfolios } from '../db/schema.js';
import { chatbotSettingsService } from './chatbotSettingsService.js';
import { chatWithPortfolioAi } from './aiService.js';
import { decryptSecret } from '../utils/crypto.js';
import { SecurityError } from '../utils/securityConfig.js';
import { ChatRequest, chatbotSettingsSchema } from '../schemas/chatbot.js';
import { builderContext } from '../../../shared/portfolioSecurity.js';

export const portfolioChatService = {
  async reply(request: ChatRequest, ownerId?: string) {
    // Public requests may resolve only published portfolios. Private preview
    // requires a verified owner, never a user ID supplied in the request body.
    const [record] = await db.select({ id: portfolios.id, userId: portfolios.userId, schemaData: portfolios.schemaData }).from(portfolios).where(and(
      eq(portfolios.id, request.portfolioId), ownerId ? eq(portfolios.userId, ownerId) : eq(portfolios.isPublished, true),
    )).limit(1);
    if (!record) throw new SecurityError('NOT_FOUND', 'Portfolio not found.', 404);
    const settings = await chatbotSettingsService.getPrivate(record.id, record.userId);
    if (!settings?.enabled) throw new SecurityError('CHATBOT_DISABLED', 'The portfolio assistant is disabled.', 403);
    const validated = chatbotSettingsSchema.safeParse({ enabled: settings.enabled, provider: settings.provider, model: settings.model });
    if (!validated.success) throw new SecurityError('CHATBOT_CONFIGURATION_REQUIRED', 'The owner must update the assistant configuration.');
    const apiKey = settings.encryptedApiKey ? decryptSecret(settings.encryptedApiKey) : undefined;
    if (settings.encryptedApiKey && !apiKey) throw new SecurityError('CHATBOT_KEY_INVALID', 'The owner must reconnect the assistant provider.');
    const content = builderContext(record.schemaData) as any;
    if (Array.isArray(content?.sections)) content.sections = content.sections.filter((section: any) => section.visible !== false);
    return chatWithPortfolioAi(content, request.messages, request.question, { provider: validated.data.provider, model: settings.model, apiKey: apiKey || undefined, ownerId: record.userId });
  },
};
