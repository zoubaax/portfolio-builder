import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGithubOAuth } from './useGithubOAuth';

describe('authenticated GitHub popup', () => {
  let popup;
  beforeEach(() => {
    popup = { location: { href: '' }, closed: false, close: vi.fn() };
    vi.spyOn(window, 'open').mockReturnValue(popup);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ success: true, data: { url: 'https://github.com/login/oauth/authorize?state=signed' } }) }));
  });
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  it('uses an authenticated POST and ignores messages from the wrong origin or window', async () => {
    const connected = vi.fn();
    const { result, unmount } = renderHook(() => useGithubOAuth(async () => ({ Authorization: 'Bearer session' }), connected, vi.fn()));
    await act(async () => { await result.current(); });
    const [url, request] = fetch.mock.calls[0];
    expect(url).not.toContain('userId');
    expect(request).toMatchObject({ method: 'POST', credentials: 'include', body: '{}', headers: { Authorization: 'Bearer session' } });
    expect(popup.location.href).toContain('https://github.com/login/oauth/authorize');
    const expectedOrigin = new URL(url, window.location.origin).origin;
    act(() => {
      window.dispatchEvent(new MessageEvent('message', { origin: 'https://attacker.example', source: popup, data: { type: 'GITHUB_OAUTH_SUCCESS' } }));
      window.dispatchEvent(new MessageEvent('message', { origin: expectedOrigin, source: window, data: { type: 'GITHUB_OAUTH_SUCCESS' } }));
    });
    expect(connected).not.toHaveBeenCalled();
    act(() => window.dispatchEvent(new MessageEvent('message', { origin: expectedOrigin, source: popup, data: { type: 'GITHUB_OAUTH_SUCCESS', token: 'must-never-store' } })));
    expect(connected).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('gh_export_token')).toBeNull();
    unmount();
  });

  it('closes the popup and reports authentication errors', async () => {
    fetch.mockResolvedValueOnce({ ok: false, json: async () => ({ success: false, error: { message: 'Session required' } }) });
    const error = vi.fn();
    const { result } = renderHook(() => useGithubOAuth(async () => ({}), vi.fn(), error));
    await act(async () => { await result.current(); });
    expect(popup.close).toHaveBeenCalled();
    expect(error).toHaveBeenCalledWith('Session required');
  });
});
