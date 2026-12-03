import { builderContext, stripPortfolioSecrets } from '../../../shared/portfolioSecurity.js';
import { chatbotSettingsService } from './chatbotSettingsService.js';
import { db } from '../db/index.js';
import { portfolios, portfolioVersions, users } from '../db/schema.js';
import { eq, and, desc, sql } from 'drizzle-orm';

/**
 * Strips secret API keys and private fields from portfolio schemas before public distribution
 */
export function sanitizePublicSchema(schema: any): any {
  return stripPortfolioSecrets(schema);
}

/**
 * Portfolio Service Layer
 * Strictly enforces tenant isolation on all database operations
 */
export const portfolioService = {
  /**
   * Get all portfolios owned by the authenticated tenant
   */
  async getUserPortfolios(userId: string) {
    return await db
      .select({
        id: portfolios.id,
        userId: portfolios.userId,
        title: portfolios.title,
        subdomainSlug: portfolios.subdomainSlug,
        isPublished: portfolios.isPublished,
        publishedAt: portfolios.publishedAt,
        version: portfolios.version,
        createdAt: portfolios.createdAt,
        updatedAt: portfolios.updatedAt,
        msgCount: sql<number>`jsonb_array_length(CASE WHEN jsonb_typeof(${portfolios.chatHistory}) = 'array' THEN ${portfolios.chatHistory} ELSE '[]'::jsonb END)`,
      })
      .from(portfolios)
      .where(eq(portfolios.userId, userId))
      .orderBy(desc(portfolios.updatedAt));
  },

  /**
   * Get single portfolio with strict tenant isolation
   */
  async getPortfolioById(portfolioId: string, userId: string) {
    const results = await db
      .select()
      .from(portfolios)
      .where(and(eq(portfolios.id, portfolioId), eq(portfolios.userId, userId)))
      .limit(1);

    if (!results[0]) return null;
    return { ...results[0], schemaData: { ...builderContext(results[0].schemaData) as object, aiChatbot: await chatbotSettingsService.getSafe(portfolioId, userId) }, chatHistory: stripPortfolioSecrets(results[0].chatHistory) };
  },

  /**
   * Public subdomain resolution: only queries published portfolios
   */
  async getPublishedBySlug(slug: string) {
    const results = await db
      .select({
        id: portfolios.id,
        userId: portfolios.userId,
        subdomainSlug: portfolios.subdomainSlug,
        title: portfolios.title,
        schemaData: portfolios.schemaData,
        publishedAt: portfolios.publishedAt,
        version: portfolios.version,
      })
      .from(portfolios)
      .where(and(eq(portfolios.subdomainSlug, slug), eq(portfolios.isPublished, true)))
      .limit(1);

    if (!results[0]) return null;

    const { userId, ...published } = results[0];
    const config = await chatbotSettingsService.getSafe(published.id, userId);
    return { ...published, schemaData: { ...builderContext(published.schemaData) as object, aiChatbot: { enabled: config.enabled } } };
  },

  /**
   * Create a new portfolio for user with initial version snapshot
   */
  async createPortfolio(
    userId: string,
    data: { title: string; subdomainSlug: string; schemaData: any; chatHistory?: any }
  ) {
    // Ensure user record exists in Neon (sync from Clerk)
    await db
      .insert(users)
      .values({
        id: userId,
        email: `${userId}@clerk.user`,
        username: data.subdomainSlug,
      })
      .onConflictDoNothing();

    const portfolioId = `port_${Date.now()}`;

    const [newPortfolio] = await db
      .insert(portfolios)
      .values({
        id: portfolioId,
        userId,
        subdomainSlug: data.subdomainSlug.toLowerCase().trim(),
        title: data.title,
        schemaData: builderContext(data.schemaData),
        chatHistory: stripPortfolioSecrets(data.chatHistory ?? []),
        version: 1,
      })
      .returning();

    // Create initial version snapshot
    await db.insert(portfolioVersions).values({
      id: `ver_${Date.now()}`,
      portfolioId: newPortfolio.id,
      userId,
      snapshotData: builderContext(data.schemaData),
      promptNote: 'Initial Creation',
    });

    return { ...newPortfolio, schemaData: builderContext(newPortfolio.schemaData) };
  },

  /**
   * Update portfolio schema and save history snapshot
   */
  async updatePortfolio(
    portfolioId: string,
    userId: string,
    data: { schemaData?: any; title?: string; isPublished?: boolean; promptNote?: string; chatHistory?: any; subdomainSlug?: string }
  ) {
    // 1. Verify ownership
    const existing = await this.getPortfolioById(portfolioId, userId);
    if (!existing) return null;

    const nextVersion = existing.version + 1;

    // 2. Perform isolated update
    const [updated] = await db
      .update(portfolios)
      .set({
        schemaData: builderContext(data.schemaData ?? existing.schemaData),
        title: data.title ?? existing.title,
        subdomainSlug: data.subdomainSlug ? data.subdomainSlug.toLowerCase().trim() : existing.subdomainSlug,
        chatHistory: stripPortfolioSecrets(data.chatHistory !== undefined ? data.chatHistory : existing.chatHistory),
        isPublished: data.isPublished ?? existing.isPublished,
        publishedAt: data.isPublished ? new Date() : existing.publishedAt,
        version: nextVersion,
        updatedAt: new Date(),
      })
      .where(and(eq(portfolios.id, portfolioId), eq(portfolios.userId, userId)))
      .returning();

    // 3. Save snapshot to history if schema was modified
    if (data.schemaData) {
      await db.insert(portfolioVersions).values({
        id: `ver_${Date.now()}`,
        portfolioId,
        userId,
        snapshotData: builderContext(data.schemaData),
        promptNote: data.promptNote || `Revision v${nextVersion}`,
      });
    }

    return { ...updated, schemaData: { ...builderContext(updated.schemaData) as object, aiChatbot: await chatbotSettingsService.getSafe(portfolioId, userId) } };
  },

  /**
   * Retrieve version history for rollback drawer
   */
  async getVersions(portfolioId: string, userId: string) {
    const versions = await db
      .select()
      .from(portfolioVersions)
      .where(and(eq(portfolioVersions.portfolioId, portfolioId), eq(portfolioVersions.userId, userId)))
      .orderBy(desc(portfolioVersions.createdAt));
    return versions.map(version => ({ ...version, snapshotData: builderContext(version.snapshotData) }));
  },

  /**
   * Rollback portfolio to a specific past version
   */
  async rollbackVersion(portfolioId: string, userId: string, versionId: string) {
    const versionResults = await db
      .select()
      .from(portfolioVersions)
      .where(and(eq(portfolioVersions.id, versionId), eq(portfolioVersions.portfolioId, portfolioId), eq(portfolioVersions.userId, userId)))
      .limit(1);

    const versionRecord = versionResults[0];
    if (!versionRecord) return null;

    return await this.updatePortfolio(portfolioId, userId, {
      schemaData: versionRecord.snapshotData,
      promptNote: `Rolled back to version snapshot from ${versionRecord.createdAt.toISOString()}`,
    });
  },

  /**
   * Delete portfolio with tenant isolation
   */
  async deletePortfolio(portfolioId: string, userId: string) {
    const results = await db
      .delete(portfolios)
      .where(and(eq(portfolios.id, portfolioId), eq(portfolios.userId, userId)))
      .returning();

    return results[0] ? { ...results[0], schemaData: builderContext(results[0].schemaData), chatHistory: stripPortfolioSecrets(results[0].chatHistory) } : null;
  },
};
