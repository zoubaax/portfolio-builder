import { z } from 'zod';
import { NVIDIA_CHAT_MODELS } from '../config/aiModels.js';

export const chatbotModels = {
  openai: ['gpt-4o-mini', 'gpt-4o'],
  gemini: ['gemini-1.5-flash', 'gemini-1.5-pro', 'gemini-2.0-flash'],
  groq: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant'],
  nvidia: NVIDIA_CHAT_MODELS,
} as const;
export type ChatbotProvider = keyof typeof chatbotModels;

export const chatbotSettingsSchema = z.object({
  enabled: z.boolean(),
  provider: z.enum(['openai', 'gemini', 'groq', 'nvidia']),
  model: z.string().max(150),
  apiKey: z.string().trim().min(1).max(256).optional(),
  removeApiKey: z.boolean().optional(),
}).strict().refine(data => (chatbotModels[data.provider] as readonly string[]).includes(data.model), { message: 'Unsupported provider/model combination', path: ['model'] })
  .refine(data => !(data.apiKey && data.removeApiKey), { message: 'Cannot replace and remove a key together', path: ['apiKey'] });

export const portfolioChatSchema = z.object({
  portfolioId: z.string().min(1).max(100),
  messages: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(3000) }).strict()).max(50).default([]),
  question: z.string().trim().min(1).max(1000),
}).strict();
export type ChatRequest = z.infer<typeof portfolioChatSchema>;
export type ChatbotSettingsInput = z.infer<typeof chatbotSettingsSchema>;
