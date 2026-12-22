/** Small helpers shared by the API functions, on plain Node request objects. */
import { createHash } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { say } from './messages';

export type Req = IncomingMessage;
export type Res = ServerResponse;
export type Handler = (req: Req, res: Res) => Promise<void> | void;

export function send(res: Res, status: number, body: unknown, headers: Record<string, string> = {}): void {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers });
  res.end(JSON.stringify(body));
}

export async function readJson<T = Record<string, unknown>>(req: Req, limit = 32_000): Promise<T> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > limit) throw new HttpError(413, 'Request too large');
    chunks.push(chunk as Buffer);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') as T;
  } catch {
    throw new HttpError(400, 'Invalid JSON');
  }
}

export async function readRaw(req: Req, limit = 256_000): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > limit) throw new HttpError(413, 'Request too large');
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks).toString('utf8');
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Wraps a handler: method check and errors as JSON. */
export function route(methods: string[], fn: Handler): Handler {
  return async (req, res) => {
    if (!methods.includes(req.method ?? 'GET')) return send(res, 405, { error: 'Method not allowed' }, { allow: methods.join(', ') });
    try {
      await fn(req, res);
    } catch (e) {
      if (e instanceof HttpError) return send(res, e.status, { error: say(req, e.message) });
      console.error(e);
      send(res, 500, { error: say(req, 'Something went wrong on our side. Try again in a moment.') });
    }
  };
}

const header = (req: Req, name: string): string | undefined => {
  const v = req.headers[name];
  return Array.isArray(v) ? v[0] : v;
};

/** Country and region from Vercel's edge, or 'XX' when unknown. */
export function geo(req: Req): { country: string; region: string | null } {
  const country = (header(req, 'x-vercel-ip-country') ?? process.env.DEV_COUNTRY ?? 'XX').toUpperCase().slice(0, 2);
  const region = header(req, 'x-vercel-ip-country-region') ?? null;
  return { country, region: region ? decodeURIComponent(region).slice(0, 8) : null };
}

/**
 * An anonymous visitor code that changes every day: a hash of a secret, the
 * date, the IP address and the browser. The IP is never stored, and the same
 * person gets a new code tomorrow (the method Plausible uses).
 */
export function visitor(req: Req): string {
  const ip = (header(req, 'x-forwarded-for') ?? '').split(',')[0]!.trim() || req.socket.remoteAddress || '';
  const ua = header(req, 'user-agent') ?? '';
  const day = new Date().toISOString().slice(0, 10);
  const salt = process.env.ANALYTICS_SALT ?? 'nunio-local';
  return createHash('sha256').update(`${salt}|${day}|${ip}|${ua}`).digest('hex').slice(0, 20);
}

export function isBot(req: Req): boolean {
  return /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse/i.test(header(req, 'user-agent') ?? '');
}

/** The site's own address, for links back from Stripe. */
export function origin(req: Req): string {
  if (process.env.SITE_ORIGIN) return process.env.SITE_ORIGIN.replace(/\/$/, '');
  const host = header(req, 'x-forwarded-host') ?? header(req, 'host') ?? 'localhost:3000';
  const proto = header(req, 'x-forwarded-proto') ?? (host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https');
  return `${proto}://${host}`;
}

export function cookie(req: Req, name: string): string | null {
  const raw = header(req, 'cookie') ?? '';
  for (const part of raw.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

export const query = (req: Req) => new URL(req.url ?? '/', 'http://x').searchParams;
