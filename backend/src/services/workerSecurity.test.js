import { afterEach, describe, expect, it, vi } from 'vitest';
import worker, { isSafePublicImageUrl } from '../../../cloudflare/worker.js';

describe('edge avatar metadata', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('allows only approved HTTPS image hosts', () => {
    expect(isSafePublicImageUrl('https://avatars.githubusercontent.com/u/1')).toBe(true);
    expect(isSafePublicImageUrl('https://images.unsplash.com/photo-1')).toBe(true);
    expect(isSafePublicImageUrl('https://evil.example/avatar')).toBe(false);
    expect(isSafePublicImageUrl('https://github.com.evil.example/avatar')).toBe(false);
    expect(isSafePublicImageUrl('https://127.0.0.1/avatar')).toBe(false);
    expect(isSafePublicImageUrl('https://localhost/avatar')).toBe(false);
    expect(isSafePublicImageUrl('http://github.com/avatar')).toBe(false);
    expect(isSafePublicImageUrl('https://img.example/avatar')).toBe(false);
  });

  it('does not fetch a user avatar or follow a redirect after reading tenant metadata', async () => {
    let headMarkup = '';
    class Rewriter {
      on(selector, handler) { if (selector === 'head') this.head = handler; return this; }
      transform(response) { this.head.element({ prepend: html => { headMarkup = html; } }); return response; }
    }
    vi.stubGlobal('HTMLRewriter', Rewriter);
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response('<html><head></head></html>', { headers: { 'content-type': 'text/html' } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ data: { schemaData: { sections: [{ type: 'hero', data: { name: 'Alice', avatar: 'https://github.com/alice.png' } }] } } }), { headers: { 'content-type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    await worker.fetch(new Request('https://alice.portfolify.tech/'), {}, {});
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][1].redirect).toBe('manual');
    expect(headMarkup).toContain('https://github.com/alice.png');
  });

  it('uses the site icon for an unapproved avatar host', async () => {
    let headMarkup = '';
    class Rewriter {
      on(selector, handler) { if (selector === 'head') this.head = handler; return this; }
      transform(response) { this.head.element({ prepend: html => { headMarkup = html; } }); return response; }
    }
    vi.stubGlobal('HTMLRewriter', Rewriter);
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(new Response('<html></html>', { headers: { 'content-type': 'text/html' } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ data: { schemaData: { sections: [{ type: 'hero', data: { avatar: 'https://evil.example/avatar' } }] } } }))));
    await worker.fetch(new Request('https://alice.portfolify.tech/'), {}, {});
    expect(headMarkup).toContain('https://alice.portfolify.tech/favicon.svg');
    expect(headMarkup).not.toContain('evil.example');
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('does not add wildcard CORS headers to proxied API responses', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { headers: { 'content-type': 'application/json' } })));
    const response = await worker.fetch(new Request('https://alice.portfolify.tech/api/v1/portfolios'), {}, {});
    expect(response.headers.get('access-control-allow-origin')).toBeNull();
  });
});
