import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const COOKIE = 'wb_session';
const MAX_AGE_S = 60 * 60 * 24 * 30;
const MAX_FAILS = 5;
const LOCK_MS = 15 * 60 * 1000;

export function hashPin(pin) {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${scryptSync(pin, salt, 32).toString('hex')}`;
}

export function verifyPin(pin, stored) {
  const [saltHex, hashHex] = stored.split(':');
  const expected = Buffer.from(hashHex, 'hex');
  const actual = scryptSync(pin, Buffer.from(saltHex, 'hex'), 32);
  return timingSafeEqual(expected, actual);
}

function sign(value, secret) {
  return createHmac('sha256', secret).update(value).digest('hex');
}

export function makeToken(userId, secret) {
  // User ids are names and may contain dots, so encode before joining with '.'.
  const body = `${Buffer.from(String(userId)).toString('base64url')}.${Date.now() + MAX_AGE_S * 1000}`;
  return `${body}.${sign(body, secret)}`;
}

export function readToken(token, secret) {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const body = `${parts[0]}.${parts[1]}`;
  const a = Buffer.from(sign(body, secret));
  const b = Buffer.from(parts[2]);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  if (Number(parts[1]) < Date.now()) return null;
  return Buffer.from(parts[0], 'base64url').toString();
}

function cookieValue(req, name) {
  for (const part of (req.headers.cookie || '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

export function setSession(req, res, userId, secret) {
  // Secure whenever the request arrived over HTTPS (Netlify terminates TLS and forwards the proto).
  const https = req.secure || String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https';
  const secure = https ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${COOKIE}=${makeToken(userId, secret)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${MAX_AGE_S}${secure}`,
  );
}

export function clearSession(res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`);
}

export function sessionUserId(req, secret) {
  return readToken(cookieValue(req, COOKIE), secret);
}

/**
 * A 4-digit PIN is guessable, so lock a name after repeated wrong PINs.
 * Kept in storage, not memory: serverless instances don't share memory.
 */
export function createLockout(store) {
  const key = (id) => `locks/${id}`;
  return {
    async isLocked(id) {
      const f = await store.get(key(id));
      return Boolean(f && f.count >= MAX_FAILS && Date.now() < f.until);
    },
    async fail(id) {
      const f = await store.get(key(id));
      const count = f && Date.now() < f.until ? f.count + 1 : 1;
      await store.set(key(id), { count, until: Date.now() + LOCK_MS });
    },
    clear: (id) => store.delete(key(id)),
  };
}

export function validCredentials(name, pin) {
  return (
    typeof name === 'string' &&
    /^[\p{L}\p{N} _.-]{2,30}$/u.test(name.trim()) &&
    typeof pin === 'string' &&
    /^\d{4}$/.test(pin)
  );
}
