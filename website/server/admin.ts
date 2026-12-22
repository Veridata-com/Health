/** The admin login: one password from the environment, then a signed cookie for 7 days. */
import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookie, HttpError } from './http';
import type { Req } from './http';

export const COOKIE = 'nunio_admin';
const DAYS = 7;

function key(): string {
  const p = process.env.ADMIN_PASSWORD;
  if (!p) throw new HttpError(503, 'Set ADMIN_PASSWORD in Vercel to use the dashboard.');
  return `${p}|${process.env.ANALYTICS_SALT ?? ''}`;
}

const sign = (value: string) => createHmac('sha256', key()).update(value).digest('base64url');

export function checkPassword(given: string): boolean {
  // Trim both sides: a stray space from copy-paste or a phone keyboard should not lock the owner out.
  const want = Buffer.from((process.env.ADMIN_PASSWORD ?? '').trim());
  const got = Buffer.from(given.trim());
  if (!want.length) throw new HttpError(503, 'Set ADMIN_PASSWORD in Vercel to use the dashboard.');
  return want.length === got.length && timingSafeEqual(want, got);
}

export function sessionCookie(secure: boolean): string {
  const exp = Date.now() + DAYS * 86_400_000;
  const value = `${exp}.${sign(String(exp))}`;
  return `${COOKIE}=${value}; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=${DAYS * 86400}${secure ? '; Secure' : ''}`;
}

export function clearCookie(): string {
  return `${COOKIE}=; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=0`;
}

export function requireAdmin(req: Req): void {
  const raw = cookie(req, COOKIE);
  const [exp, sig] = (raw ?? '').split('.');
  if (!exp || !sig || Number(exp) < Date.now()) throw new HttpError(401, 'Please log in.');
  const want = Buffer.from(sign(exp));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) throw new HttpError(401, 'Please log in.');
}
