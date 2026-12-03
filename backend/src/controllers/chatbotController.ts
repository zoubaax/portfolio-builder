import { Request, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { chatbotSettingsService } from '../services/chatbotSettingsService.js';
import { portfolioChatService } from '../services/portfolioChatService.js';
import { SecurityError } from '../utils/securityConfig.js';
import { sendError, sendSuccess } from '../utils/response.js';

function fail(res: Response, error: unknown) {
  return error instanceof SecurityError ? sendError(res, error.code, error.message, error.status)
    : sendError(res, 'CHATBOT_REQUEST_FAILED', 'The assistant request could not be completed. Please retry.', 500);
}

export const chatbotController = {
  async saveSettings(req: AuthenticatedRequest, res: Response) {
    try {
      return sendSuccess(res, await chatbotSettingsService.save(req.params.id as string, req.auth!.userId, req.body));
    } catch (error) { return fail(res, error); }
  },
  async publicChat(req: Request, res: Response) {
    try { return sendSuccess(res, { reply: await portfolioChatService.reply(req.body) }); }
    catch (error) { return fail(res, error); }
  },
  async previewChat(req: AuthenticatedRequest, res: Response) {
    try { return sendSuccess(res, { reply: await portfolioChatService.reply(req.body, req.auth!.userId) }); }
    catch (error) { return fail(res, error); }
  },
};
