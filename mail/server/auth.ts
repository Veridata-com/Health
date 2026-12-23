/**
 * Getting into the inbox: a password and a 6-digit code from an authenticator
 * app, then a signed cookie for 14 days. Wrong tries are counted per network
 * address and in total, and logins lock for a while after too many.
 */
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { store } from './db';
import { cookie, HttpError } from './http';
import type { Req } from './http';

export const COOKIE = 'nunio_mail';
const DAYS = 14;
const LIVE = process.env.VERCEL === '1';

/** Compares two secrets in constant time. */
export function same(given: string | null | undefined, want: string | undefined): boolean {
  if (!want || !given) return false;
  const a = createHash('sha256').update(given).digest();
  const b = createHash('sha256').update(want).digest();
  return timingSafeEqual(a, b) && given.length === want.length;
}

/** On the live site, refuse to run with short or missing secrets. */
export function requireStrong(name: string, min: number): string {
  const v = process.env[name] ?? '';
  if (!v) throw new HttpError(503, `Set ${name} in Vercel first.`);
  if (LIVE && v.length < min) throw new HttpError(503, `${name} is too short: use at least ${min} characters.`);
  return v;
}

function secret(): string {
  return `${requireStrong('MAIL_PASSWORD', 12)}|${LIVE ? requireStrong('SESSION_SECRET', 32) : process.env.SESSION_SECRET ?? ''}`;
}

const sign = (value: string) => createHmac('sha256', secret()).update(value).digest('base64url');

// ---------- One-time codes (RFC 6238, the kind Google Authenticator and 1Password make) ----------

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function base32(s: string): Buffer {
  const clean = s.replace(/[\s=-]/g, '').toUpperCase();
  let bits = '';
  for (const c of clean) {
    const i = B32.indexOf(c);
    if (i < 0) throw new HttpError(503, 'MAIL_TOTP_SECRET is not valid base32.');
    bits += i.toString(2).padStart(5, '0');
  }
  const out: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(out);
}

export function totp(secretB32: string, counter: number): string {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const h = createHmac('sha1', base32(secretB32)).update(msg).digest();
  const o = h[h.length - 1]! & 0xf;
  const n = ((h[o]! & 0x7f) << 24) | (h[o + 1]! << 16) | (h[o + 2]! << 8) | h[o + 3]!;
  return String(n % 1_000_000).padStart(6, '0');
}

/** The 30-second step a code belongs to, allowing one step of clock drift either way. */
function codeStep(secretB32: string, code: string): number | null {
  const now = Math.floor(Date.now() / 30_000);
  for (const step of [now, now - 1, now + 1]) if (same(code, totp(secretB32, step))) return step;
  return null;
}

/**
 * MAIL_LOGIN_CODE=off pauses the login code: the password alone signs in, and
 * MAIL_TOTP_SECRET stays set so the same authenticator entry works again once
 * the variable is removed. Lockout and every other check still apply.
 */
const codePaused = () => process.env.MAIL_LOGIN_CODE?.trim().toLowerCase() === 'off';
export const needsCode = () => !codePaused() && (Boolean(process.env.MAIL_TOTP_SECRET) || LIVE);

// ---------- Login with lockout ----------

const WINDOW_MIN = 15;
const PER_ADDRESS = 5;
const IN_TOTAL = 30;

function ipOf(req: Req): string {
  const fwd = req.headers['x-forwarded-for'];
  return (Array.isArray(fwd) ? fwd[0] : fwd ?? '').split(',')[0]!.trim() || req.socket.remoteAddress || '';
}
const ipHash = (req: Req) => createHash('sha256').update(`${process.env.SESSION_SECRET ?? ''}|${ipOf(req)}`).digest('hex').slice(0, 24);

export async function login(req: Req, password: string, code: string): Promise<void> {
  const db = store();
  const ip = ipHash(req);
  const since = new Date(Date.now() - WINDOW_MIN * 60_000).toISOString();
  const [mine, all] = await Promise.all([
    db.countRows('mail_auth', { ok: 'eq.false', ip_hash: `eq.${ip}`, created_at: `gte.${since}` }),
    db.countRows('mail_auth', { ok: 'eq.false', created_at: `gte.${since}` }),
  ]);
  if (mine >= PER_ADDRESS || all >= IN_TOTAL) throw new HttpError(429, `Too many wrong tries. Logins are paused for ${WINDOW_MIN} minutes.`);

  const fail = async (why: string) => {
    await db.insertRow('mail_auth', { ip_hash: ip, ok: false, kind: why });
    await new Promise((r) => setTimeout(r, 800));
    throw new HttpError(401, 'That password or code is not right.');
  };

  if (!same(password, requireStrong('MAIL_PASSWORD', 12))) return fail('password');
  if (needsCode()) {
    const key = process.env.MAIL_TOTP_SECRET;
    if (!key) throw new HttpError(503, 'Set MAIL_TOTP_SECRET in Vercel to turn on login codes (see the README).');
    const step = codeStep(key, code.replace(/\s/g, ''));
    if (step === null) return fail('code');
    // A code works once, so someone watching over your shoulder can't reuse it.
    if (await db.countRows('mail_auth', { ok: 'eq.true', kind: `eq.code:${step}` })) return fail('code reused');
    await db.insertRow('mail_auth', { ip_hash: ip, ok: true, kind: `code:${step}` });
  } else {
    await db.insertRow('mail_auth', { ip_hash: ip, ok: true, kind: 'password' });
  }
  // Keep a month of login history, no more.
  await db.deleteRows('mail_auth', { created_at: `lt.${new Date(Date.now() - 30 * 86_400_000).toISOString()}` }).catch(() => undefined);
}

export function sessionCookie(secure: boolean): string {
  const exp = Date.now() + DAYS * 86_400_000;
  return `${COOKIE}=${exp}.${sign(String(exp))}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${DAYS * 86400}${secure ? '; Secure' : ''}`;
}

export const clearCookie = () => `${COOKIE}=; Path=/api; HttpOnly; SameSite=Strict; Max-Age=0`;

export function signedIn(req: Req): boolean {
  const [exp, sig] = (cookie(req, COOKIE) ?? '').split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  return same(sig, sign(exp));
}

/** Changes must come from the inbox page itself, not from another site. */
function sameSite(req: Req): boolean {
  if (req.method === 'GET' || req.method === 'HEAD') return true;
  const site = req.headers['sec-fetch-site'];
  if (site && site !== 'same-origin' && site !== 'none') return false;
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host === (req.headers['x-forwarded-host'] ?? req.headers.host);
  } catch {
    return false;
  }
}

export function requireOwner(req: Req): void {
  if (!sameSite(req)) throw new HttpError(403, 'Not allowed from another site.');
  if (!signedIn(req)) throw new HttpError(401, 'Please log in.');
}

/** The Worker that receives mail signs its calls with INBOUND_SECRET. */
export function requireInbound(req: Req): void {
  const given = (req.headers.authorization ?? '').replace(/^Bearer\s+/i, '');
  if (!same(given, requireStrong('INBOUND_SECRET', 32))) throw new HttpError(401, 'Not allowed.');
}
