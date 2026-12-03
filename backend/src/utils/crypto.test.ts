import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  encryptSecret,
  decryptSecret,
  createOAuthState,
  verifyOAuthState,
  escapeHtml,
} from './crypto.js';

describe('Crypto & Security Utilities', () => {
  beforeEach(() => {
    vi.stubEnv('ENCRYPTION_SECRET_KEY', 'encryption-key-for-tests-only-32-characters');
    vi.stubEnv('OAUTH_STATE_SECRET', 'signing-key-for-tests-only-32-characters');
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); });
  it('encrypts and decrypts secret strings with AES-256-GCM', () => {
    const originalToken = 'gho_1234567890abcdefghijklmnopqrstuvwxyz';
    const encrypted = encryptSecret(originalToken);

    expect(encrypted).not.toBe(originalToken);
    expect(encrypted.startsWith('enc:')).toBe(true);

    const decrypted = decryptSecret(encrypted);
    expect(decrypted).toBe(originalToken);
  });

  it('rejects legacy plaintext instead of using it as a credential', () => {
    const legacyPlaintext = 'plain_old_token_123';
    expect(decryptSecret(legacyPlaintext)).toBeNull();
  });

  it('creates and verifies cryptographically signed OAuth state', () => {
    const state = createOAuthState('user_2xyz', 'browser-nonce');
    expect(state).toContain('.');

    const verified = verifyOAuthState(state, 'browser-nonce');
    expect(verified).not.toBeNull();
    expect(verified?.userId).toBe('user_2xyz');
  });

  it('rejects tampered OAuth state tokens', () => {
    const state = createOAuthState('user_2xyz', 'browser-nonce');
    const [payload, sig] = state.split('.');
    const tampered = `${payload}.${sig[0] === '0' ? '1' : '0'}${sig.slice(1)}`;

    expect(verifyOAuthState(tampered, 'browser-nonce')).toBeNull();
  });

  it('rejects a callback from another browser', () => {
    expect(verifyOAuthState(createOAuthState('owner', 'browser-a'), 'browser-b')).toBeNull();
  });

  it('rejects expired and future-dated state', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    const state = createOAuthState('owner', 'browser');
    vi.advanceTimersByTime(15 * 60_000);
    expect(verifyOAuthState(state, 'browser')).toBeNull();
    vi.setSystemTime(new Date('2025-12-31T23:59:00Z'));
    expect(verifyOAuthState(state, 'browser')).toBeNull();
  });

  it('fails closed without explicit independent secrets', () => {
    vi.stubEnv('ENCRYPTION_SECRET_KEY', '');
    vi.stubEnv('OAUTH_STATE_SECRET', '');
    vi.stubEnv('CLERK_SECRET_KEY', 'a-valid-looking-clerk-key-must-not-be-used');
    vi.stubEnv('ADMIN_SECRET_KEY', 'a-valid-looking-admin-key-must-not-be-used');
    expect(() => encryptSecret('credential')).toThrow('ENCRYPTION_SECRET_KEY');
    expect(() => createOAuthState('owner', 'browser')).toThrow('OAUTH_STATE_SECRET');
  });

  it('rejects corrupted and wrong-key ciphertext', () => {
    const ciphertext = encryptSecret('credential');
    expect(decryptSecret('enc:bad')).toBeNull();
    expect(decryptSecret(`${ciphertext}00`)).toBeNull();
    vi.stubEnv('ENCRYPTION_SECRET_KEY', 'different-encryption-key-32-characters');
    expect(decryptSecret(ciphertext)).toBeNull();
  });

  it('escapes dangerous HTML characters', () => {
    expect(escapeHtml('<script>alert("XSS & \'")</script>')).toBe(
      '&lt;script&gt;alert(&quot;XSS &amp; &#39;&quot;)&lt;/script&gt;'
    );
  });
});

