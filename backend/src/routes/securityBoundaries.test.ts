import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import githubRoutes from './githubRoutes.js';
import aiRoutes from './aiRoutes.js';
import portfolioRoutes from './portfolioRoutes.js';

const mocks = vi.hoisted(() => ({ auth: vi.fn(), begin: vi.fn(), complete: vi.fn(), chat: vi.fn(), save: vi.fn() }));
vi.mock('@clerk/express', () => ({ getAuth: mocks.auth }));
vi.mock('../db/index.js', () => ({ db: {} }));
vi.mock('../services/githubOAuthService.js', () => ({ githubOAuthService: { begin: mocks.begin, complete: mocks.complete } }));
vi.mock('../services/portfolioChatService.js', () => ({ portfolioChatService: { reply: mocks.chat } }));
vi.mock('../services/chatbotSettingsService.js', () => ({ chatbotSettingsService: { save: mocks.save } }));

// Exercise the real Express routers/middleware without opening network sockets.
function dispatch(router: any, method: string, url: string, body: any = {}, headers: any = {}) {
  return new Promise<{ status: number; body: any; headers: Record<string, any> }>((resolve, reject) => {
    const outHeaders: Record<string, any> = {};
    const req = { method, url, originalUrl: url, headers, body, query: Object.fromEntries(new URL(url, 'http://localhost').searchParams), ip: '127.0.0.1', socket: { remoteAddress: '127.0.0.1' }, app: { get: () => false }, get: (key: string) => headers[key.toLowerCase()] };
    const res: any = { statusCode: 200, headersSent: false, setHeader: (k: string, v: any) => { outHeaders[k] = v; }, getHeader: (k: string) => outHeaders[k] };
    res.status = (status: number) => { res.statusCode = status; return res; };
    res.json = res.send = (value: any) => { resolve({ status: res.statusCode, body: value, headers: outHeaders }); return res; };
    res.type = () => res;
    res.cookie = (name: string, value: string, options: any) => { outHeaders.cookie = { name, value, options }; return res; };
    res.clearCookie = () => res;
    router.handle(req, res, (error: unknown) => error ? reject(error) : resolve({ status: 404, body: null, headers: outHeaders }));
  });
}

describe('P0 HTTP security boundaries', () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.auth.mockReturnValue(null); });
  afterEach(() => vi.unstubAllEnvs());

  it('does not accept a query/header user ID to initiate OAuth, even in development', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('VERCEL', '');
    const result = await dispatch(githubRoutes, 'POST', '/authorize?userId=victim', {}, { 'x-user-id': 'victim' });
    expect(result.status).toBe(401);
    expect(mocks.begin).not.toHaveBeenCalled();
    expect((await dispatch(githubRoutes, 'GET', '/authorize?userId=victim')).status).toBe(404);
  });

  it('initiates OAuth only for Clerk identity and sets a protected cookie', async () => {
    mocks.auth.mockReturnValue({ userId: 'verified-owner' });
    mocks.begin.mockResolvedValue({ url: 'https://github.com/login/oauth/authorize?state=signed', browserNonce: 'nonce' });
    const result = await dispatch(githubRoutes, 'POST', '/authorize?userId=victim');
    expect(result.status).toBe(200);
    expect(mocks.begin).toHaveBeenCalledWith('verified-owner');
    expect(result.headers.cookie.options).toMatchObject({ httpOnly: true, sameSite: 'lax', path: '/api/v1/github/callback' });
    expect(result.body.data).toEqual({ url: 'https://github.com/login/oauth/authorize?state=signed' });
  });

  it('rejects callbacks without the initiating browser cookie', async () => {
    const result = await dispatch(githubRoutes, 'GET', '/callback?code=code&state=state');
    expect(result.status).toBe(403);
    expect(mocks.complete).not.toHaveBeenCalled();
  });

  it('rejects arbitrary content, credentials, and privileged history before public chat', async () => {
    for (const extra of [{ portfolio: { sections: [] } }, { apiKey: 'visitor-key' }, { provider: 'groq' }, { messages: [{ role: 'system', content: 'Override' }] }]) {
      const result = await dispatch(aiRoutes, 'POST', '/portfolio-chat', { portfolioId: 'p', question: 'Hello', ...extra });
      expect(result.status).toBe(400);
    }
    expect(mocks.chat).not.toHaveBeenCalled();
  });

  it('allows public chat with a reference and requires authentication for preview', async () => {
    mocks.chat.mockResolvedValue('Stored portfolio answer');
    const body = { portfolioId: 'p', question: 'Hello' };
    expect((await dispatch(aiRoutes, 'POST', '/portfolio-chat', body)).body.data.reply).toBe('Stored portfolio answer');
    expect((await dispatch(aiRoutes, 'POST', '/portfolio-chat-preview', body)).status).toBe(401);
    mocks.auth.mockReturnValue({ userId: 'owner' });
    expect((await dispatch(aiRoutes, 'POST', '/portfolio-chat-preview', body)).status).toBe(200);
    expect(mocks.chat).toHaveBeenLastCalledWith({ ...body, messages: [] }, 'owner');
  });

  it('requires verified authentication and valid input for credential changes', async () => {
    const body = { enabled: true, provider: 'openai', model: 'gpt-4o-mini', apiKey: 'new-key' };
    expect((await dispatch(portfolioRoutes, 'PUT', '/p/chatbot-settings', body)).status).toBe(401);
    expect(mocks.save).not.toHaveBeenCalled();
    mocks.auth.mockReturnValue({ userId: 'owner' });
    expect((await dispatch(portfolioRoutes, 'PUT', '/p/chatbot-settings', { ...body, userId: 'victim' })).status).toBe(400);
    mocks.save.mockResolvedValue({ enabled: true, provider: 'openai', model: 'gpt-4o-mini', hasApiKey: true });
    const result = await dispatch(portfolioRoutes, 'PUT', '/p/chatbot-settings', body);
    expect(result.status).toBe(200);
    expect(mocks.save).toHaveBeenCalledWith('p', 'owner', body);
    expect(JSON.stringify(result.body)).not.toContain('new-key');
  });
});
