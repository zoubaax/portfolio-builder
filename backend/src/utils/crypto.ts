import crypto from 'crypto';
import { requiredSecret } from './securityConfig.js';

// Resolve lazily, after environment loading. Never reuse Clerk/admin secrets.
const encryptionKey = () => crypto.createHash('sha256').update(requiredSecret('ENCRYPTION_SECRET_KEY')).digest();
const signingKey = () => requiredSecret('OAUTH_STATE_SECRET');

/**
 * Encrypts a sensitive string (e.g. GitHub OAuth Access Token or BYOK API Key) using AES-256-GCM
 */
export function encryptSecret(plainText: string): string {
  if (!plainText) return plainText;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', encryptionKey(), iv);
  let encrypted = cipher.update(plainText, 'utf-8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');
  return `enc:${iv.toString('hex')}:${authTag}:${encrypted}`;
}

/**
 * Decrypts an AES-256-GCM encrypted string.
 * Legacy plaintext or malformed ciphertext is rejected; reconnect/re-enter it.
 */
export function decryptSecret(cipherText: string | null | undefined): string | null {
  if (!cipherText) return null;
  if (!cipherText.startsWith('enc:')) {
    return null;
  }

  const key = encryptionKey();
  try {
    const parts = cipherText.split(':');
    if (parts.length !== 4) return null;
    const [, ivHex, authTagHex, encrypted] = parts;
    if (!/^[a-f0-9]{24}$/i.test(ivHex) || !/^[a-f0-9]{32}$/i.test(authTagHex) || !/^(?:[a-f0-9]{2})+$/i.test(encrypted)) return null;
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));
    let decrypted = decipher.update(encrypted, 'hex', 'utf-8');
    decrypted += decipher.final('utf-8');
    return decrypted;
  } catch {
    return null;
  }
}

/**
 * Creates a cryptographically signed OAuth state string to prevent OAuth 2.0 CSRF attacks
 */
export function createOAuthState(userId: string, browserNonce: string): string {
  const nonce = crypto.randomBytes(16).toString('hex');
  const timestamp = Date.now();
  const payload = JSON.stringify({ userId, nonce, timestamp, browserHash: hashToken(browserNonce) });
  const b64Payload = Buffer.from(payload).toString('base64url');
  const signature = crypto.createHmac('sha256', signingKey()).update(b64Payload).digest('hex');
  return `${b64Payload}.${signature}`;
}

/**
 * Verifies an OAuth state string and returns the authenticated userId if valid and not expired (15m)
 */
export function verifyOAuthState(stateStr: string | null | undefined, browserNonce: string): { userId: string } | null {
  if (!stateStr || !stateStr.includes('.')) return null;
  const parts = stateStr.split('.');
  if (parts.length !== 2 || !browserNonce) return null;
  const [b64Payload, signature] = parts;
  if (!b64Payload || !signature) return null;

  const expectedSig = crypto.createHmac('sha256', signingKey()).update(b64Payload).digest('hex');
  const sigBuffer = Buffer.from(signature, 'utf-8');
  const expBuffer = Buffer.from(expectedSig, 'utf-8');

  if (sigBuffer.length !== expBuffer.length || !crypto.timingSafeEqual(sigBuffer, expBuffer)) {
    return null;
  }

  try {
    const jsonStr = Buffer.from(b64Payload, 'base64url').toString('utf-8');
    const parsed = JSON.parse(jsonStr);
    // Expire state after 15 minutes
    if (typeof parsed.userId !== 'string' || !parsed.userId ||
        typeof parsed.timestamp !== 'number' || !Number.isFinite(parsed.timestamp) ||
        parsed.timestamp > Date.now() || Date.now() - parsed.timestamp >= 15 * 60 * 1000 ||
        !/^[a-f0-9]{32}$/.test(parsed.nonce) || parsed.browserHash !== hashToken(browserNonce)) {
      return null;
    }
    return { userId: parsed.userId };
  } catch {
    return null;
  }
}

export function hashToken(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

/**
 * Escapes characters dangerous in HTML contexts to prevent Reflected/DOM XSS
 */
export function escapeHtml(str: string | null | undefined): string {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

