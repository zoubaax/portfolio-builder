import { DEFAULT_NVIDIA_MODEL } from '../config/aiModels.js';
import { Request, Response } from 'express';
import {
  streamAiEdit,
  generatePortfolioFromPrompt,
  summarizeProjectWithAi,
  suggestPalettesForPrompt,
  clarifyBuilderRequest,
} from '../services/aiService.js';
import { imageService } from '../services/imageService.js';
import { SecurityError } from '../utils/securityConfig.js';
import { aiUsageService, estimateTokens } from '../services/aiUsageService.js';
import { sendSuccess, sendError } from '../utils/response.js';

export const aiController = {
  /**
   * Server-Sent Events (SSE) Streaming endpoint for AI Copilot chat edits
   */
  async streamChat(req: Request, res: Response) {
    const startTime = Date.now();
    const userId = (req as any).auth?.userId || req.body.userId || null;
    const { portfolio, prompt, provider, byokKey, sectionId } = req.body;
    let activeProvider = provider || 'nvidia';
    let activeModel = process.env.NVIDIA_MODEL || DEFAULT_NVIDIA_MODEL;

    if (!portfolio || !prompt) {
      return sendError(res, 'BAD_REQUEST', 'Missing portfolio schema or prompt', 400);
    }

    // Set SSE Headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    try {
      const updatedPortfolio = await streamAiEdit(
        portfolio,
        prompt,
        {
          provider,
          byokKey,
          onProviderSelected: ({ provider: selectedProvider, model: selectedModel }) => {
            activeProvider = selectedProvider;
            activeModel = selectedModel;
          },
        },
        (chunk) => {
          res.write(`data: ${JSON.stringify({ chunk })}\n\n`);
        },
        sectionId
      );

      res.write(`data: ${JSON.stringify({ done: true, updatedPortfolio })}\n\n`);
      res.end();

      // Record AI token usage asynchronously
      const promptTok = estimateTokens(prompt) + estimateTokens(JSON.stringify(portfolio).slice(0, 4000));
      const compTok = estimateTokens(JSON.stringify(updatedPortfolio).slice(0, 4000));
      aiUsageService.recordUsage({
        userId,
        operation: 'stream-chat',
        provider: activeProvider,
        model: activeModel,
        promptTokens: promptTok,
        completionTokens: compTok,
        totalTokens: promptTok + compTok,
        durationMs: Date.now() - startTime,
        status: 'success',
      });
    } catch (err: any) {
      res.write(`data: ${JSON.stringify({ error: err instanceof SecurityError ? err.message : 'AI generation failed. Please retry.' })}\n\n`);
      res.end();

      aiUsageService.recordUsage({
        userId,
        operation: 'stream-chat',
        provider: activeProvider,
        model: activeModel,
        promptTokens: estimateTokens(prompt),
        completionTokens: 0,
        totalTokens: estimateTokens(prompt),
        durationMs: Date.now() - startTime,
        status: 'error',
      });
    }
  },

  /**
   * Zero-to-one portfolio generation from a single prompt
   */
  async generateInitial(req: Request, res: Response) {
    const startTime = Date.now();
    const userId = (req as any).auth?.userId || req.body.userId || null;
    const { description, provider, byokKey } = req.body;
    let activeProvider = provider || 'nvidia';
    let activeModel = process.env.NVIDIA_MODEL || DEFAULT_NVIDIA_MODEL;

    try {
      if (!description?.trim()) {
        return sendError(res, 'BAD_REQUEST', 'Description prompt is required', 400);
      }

      const generatedSchema = await generatePortfolioFromPrompt(description, {
        provider,
        byokKey,
        onProviderSelected: ({ provider: selectedProvider, model: selectedModel }) => {
          activeProvider = selectedProvider;
          activeModel = selectedModel;
        },
      });

      const promptTok = estimateTokens(description);
      const compTok = estimateTokens(JSON.stringify(generatedSchema));
      aiUsageService.recordUsage({
        userId,
        operation: 'generate',
        provider: activeProvider,
        model: activeModel,
        promptTokens: promptTok,
        completionTokens: compTok,
        totalTokens: promptTok + compTok,
        durationMs: Date.now() - startTime,
        status: 'success',
      });

      return sendSuccess(res, generatedSchema, 'Portfolio generated successfully');
    } catch (err: any) {
      aiUsageService.recordUsage({
        userId,
        operation: 'generate',
        provider: activeProvider,
        model: activeModel,
        promptTokens: estimateTokens(description),
        completionTokens: 0,
        totalTokens: estimateTokens(description),
        durationMs: Date.now() - startTime,
        status: 'error',
      });
      return err instanceof SecurityError ? sendError(res, err.code, err.message, err.status) : sendError(res, 'AI_GEN_FAILED', 'Failed to generate portfolio. Please retry.', 500);
    }
  },

  /**
   * Generate an image for a project using FLUX.1-schnell (with resilient fallback)
   */
  async generateProjectImage(req: Request, res: Response) {
    const startTime = Date.now();
    const userId = (req as any).auth?.userId || req.body.userId || null;
    try {
      const { title, description, tags, prompt, currentImageUrl } = req.body;
      const result = await imageService.generateProjectImage({
        title,
        description,
        tags,
        prompt,
        currentImageUrl,
      });

      aiUsageService.recordUsage({
        userId,
        operation: 'image',
        provider: result.provider || 'cloudflare',
        model: '@cf/black-forest-labs/flux-1-schnell',
        promptTokens: estimateTokens(prompt || description || title),
        completionTokens: 50, // Image generation equivalent
        totalTokens: estimateTokens(prompt || description || title) + 50,
        durationMs: Date.now() - startTime,
        status: 'success',
      });

      return sendSuccess(res, result, 'Project visual generated');
    } catch (err: any) {
      aiUsageService.recordUsage({
        userId,
        operation: 'image',
        provider: 'cloudflare',
        model: '@cf/black-forest-labs/flux-1-schnell',
        durationMs: Date.now() - startTime,
        status: 'error',
      });
      return sendError(res, 'IMAGE_GEN_FAILED', err.message || 'Failed to generate visual', 500);
    }
  },

  /**
   * Synthesize an ultra-clean, high-impact project summary and tags from GitHub README documentation
   */
  async summarizeProject(req: Request, res: Response) {
    const startTime = Date.now();
    const userId = (req as any).auth?.userId || req.body.userId || null;
    const { name, owner, language, topics, rawDescription, readmeContent, provider, byokKey } = req.body;
    let activeProvider = provider || 'nvidia';
    let activeModel = process.env.NVIDIA_MODEL || DEFAULT_NVIDIA_MODEL;

    try {
      if (!name) {
        return sendError(res, 'BAD_REQUEST', 'Repository name is required', 400);
      }

      const summary = await summarizeProjectWithAi(
        {
          name,
          owner,
          language,
          topics,
          rawDescription,
          readmeContent,
        },
        {
          provider,
          byokKey,
          onProviderSelected: ({ provider: selectedProvider, model: selectedModel }) => {
            activeProvider = selectedProvider;
            activeModel = selectedModel;
          },
        }
      );

      const promptTok = estimateTokens(readmeContent || rawDescription || name);
      const compTok = estimateTokens(JSON.stringify(summary));
      aiUsageService.recordUsage({
        userId,
        operation: 'summarize',
        provider: activeProvider,
        model: activeModel,
        promptTokens: promptTok,
        completionTokens: compTok,
        totalTokens: promptTok + compTok,
        durationMs: Date.now() - startTime,
        status: 'success',
      });

      return sendSuccess(res, summary, 'Project synthesized successfully');
    } catch (err: any) {
      aiUsageService.recordUsage({
        userId,
        operation: 'summarize',
        provider: activeProvider,
        model: activeModel,
        durationMs: Date.now() - startTime,
        status: 'error',
      });
      return sendError(res, 'AI_SUMMARIZE_FAILED', err.message || 'Failed to summarize project', 500);
    }
  },

  /**
   * Dynamically generate tailored color palettes and adapted sub-options when prompt lacks color
   */
  async suggestPalettes(req: Request, res: Response) {
    const startTime = Date.now();
    const userId = (req as any).auth?.userId || req.body.userId || null;
    const { prompt, provider, byokKey } = req.body;
    let activeProvider = provider || 'nvidia';
    let activeModel = process.env.NVIDIA_MODEL || DEFAULT_NVIDIA_MODEL;

    try {
      if (!prompt || typeof prompt !== 'string') {
        return sendError(res, 'BAD_REQUEST', 'Prompt string is required', 400);
      }

      const result = await suggestPalettesForPrompt(prompt, {
        provider,
        byokKey,
        onProviderSelected: ({ provider: selectedProvider, model: selectedModel }) => {
          activeProvider = selectedProvider;
          activeModel = selectedModel;
        },
      });

      const promptTok = estimateTokens(prompt);
      const compTok = estimateTokens(JSON.stringify(result));
      aiUsageService.recordUsage({
        userId,
        operation: 'suggest-palettes',
        provider: activeProvider,
        model: activeModel,
        promptTokens: promptTok,
        completionTokens: compTok,
        totalTokens: promptTok + compTok,
        durationMs: Date.now() - startTime,
        status: 'success',
      });

      return sendSuccess(res, result, 'AI Color palettes generated successfully');
    } catch (err: any) {
      aiUsageService.recordUsage({
        userId,
        operation: 'suggest-palettes',
        provider: activeProvider,
        model: activeModel,
        durationMs: Date.now() - startTime,
        status: 'error',
      });
      return sendError(res, 'PALETTE_SUGGEST_FAILED', err.message || 'Failed to suggest color palettes', 500);
    }
  },

  /**
   * Analyze a builder prompt for ambiguity or missing context and return clarifying options
   */
  async clarifyRequest(req: Request, res: Response) {
    const startTime = Date.now();
    const userId = (req as any).auth?.userId || req.body.userId || null;
    const { prompt, portfolio, isFreshSession, language, conversationHistory, provider, byokKey } = req.body;
    let activeProvider = provider || 'nvidia';
    let activeModel = process.env.NVIDIA_MODEL || DEFAULT_NVIDIA_MODEL;

    try {
      if (!prompt || typeof prompt !== 'string') {
        return sendError(res, 'BAD_REQUEST', 'Prompt string is required', 400);
      }

      const result = await clarifyBuilderRequest(
        { prompt, portfolio, isFreshSession, language, conversationHistory },
        {
          provider,
          byokKey,
          onProviderSelected: ({ provider: selectedProvider, model: selectedModel }) => {
            activeProvider = selectedProvider;
            activeModel = selectedModel;
          },
        }
      );

      const promptTok = estimateTokens(prompt);
      const compTok = estimateTokens(JSON.stringify(result));
      aiUsageService.recordUsage({
        userId,
        operation: 'clarify',
        provider: activeProvider,
        model: activeModel,
        promptTokens: promptTok,
        completionTokens: compTok,
        totalTokens: promptTok + compTok,
        durationMs: Date.now() - startTime,
        status: 'success',
      });

      return sendSuccess(res, result, 'Clarification analysis completed');
    } catch (err: any) {
      aiUsageService.recordUsage({
        userId,
        operation: 'clarify',
        provider: activeProvider,
        model: activeModel,
        promptTokens: estimateTokens(prompt || ''),
        completionTokens: 0,
        totalTokens: estimateTokens(prompt || ''),
        durationMs: Date.now() - startTime,
        status: 'error',
      });
      return err instanceof SecurityError
        ? sendError(res, err.code, err.message, err.status)
        : sendError(res, 'AI_CLARIFY_FAILED', err.message || 'Failed to analyze request clarity', 500);
    }
  },

};
