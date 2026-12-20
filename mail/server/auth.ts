/** The owner login: one password from the environment, then a signed cookie for 30 days. */
import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookie, HttpError } from './http';
import type { Req } from './http';

export const COOKIE = 'nunio_mail';
const DAYS = 30;

function secret(): string {
  const p = process.env.MAIL_PASSWORD;
  if (!p) throw new HttpError(503, 'Set MAIL_PASSWORD in Vercel to use the inbox.');
  return `${p}|${process.env.SESSION_SECRET ?? ''}`;
}

const sign = (value: string) => createHmac('sha256', secret()).update(value).digest('base64url');

/** Compares two secrets in constant time. */
export function same(given: string | null | undefined, want: string | undefined): boolean {
  if (!want || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(want);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function checkPassword(given: string): boolean {
  if (!process.env.MAIL_PASSWORD) throw new HttpError(503, 'Set MAIL_PASSWORD in Vercel to use the inbox.');
  return same(given, process.env.MAIL_PASSWORD);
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

export function requireOwner(req: Req): void {
  if (!signedIn(req)) throw new HttpError(401, 'Please log in.');
}

/** The Worker that receives mail signs its calls with INBOUND_SECRET. */
export function requireInbound(req: Req): void {
  const given = (req.headers.authorization ?? '').replace(/^Bearer\s+/i, '');
  if (!same(given, process.env.INBOUND_SECRET)) throw new HttpError(401, 'Not allowed.');
}
