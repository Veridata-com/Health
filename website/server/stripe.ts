/** Stripe Checkout over its REST API, so no SDK ships with the functions. */
import { createHmac, timingSafeEqual } from 'node:crypto';
import { HttpError } from './http';
import { currencyFor, PRICE_CENTS } from '../src/shared/pricing';

// Methods whose money only arrives days later: the report unlocks when the
// buyer comes back, so checkout offers only methods that confirm at once.
const DELAYED = ['sepa_debit', 'multibanco', 'pix', 'billie'];

const API = 'https://api.stripe.com/v1';


function secret(): string {
  const k = process.env.STRIPE_SECRET_KEY;
  if (!k) throw new HttpError(503, 'Payments are not switched on yet. Please check back soon.');
  return k;
}

function form(data: Record<string, string | number>): string {
  return Object.entries(data)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');
}

async function stripe<T>(method: 'GET' | 'POST', path: string, body?: Record<string, string | number>): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { authorization: `Bearer ${secret()}`, 'content-type': 'application/x-www-form-urlencoded' },
    body: body ? form(body) : undefined,
  });
  const json = (await res.json()) as T & { error?: { message?: string } };
  if (!res.ok) {
    console.error('Stripe', res.status, json.error?.message);
    throw new HttpError(502, 'Checkout could not open. Try again in a moment.');
  }
  return json;
}

export interface Session {
  id: string;
  url: string | null;
  payment_status: 'paid' | 'unpaid' | 'no_payment_required';
  amount_total: number | null;
  currency: string | null;
  metadata: Record<string, string>;
}

const PRODUCT = {
  en: { name: 'Your full Nunio report', description: 'Every change ranked by years gained, and your lifetime chance of each cause of death.' },
  es: { name: 'Tu informe completo de Nunio', description: 'Cada cambio ordenado por años ganados, y tu probabilidad de morir por cada causa.' },
};

export function createCheckout(opts: { origin: string; answersHash: string; country: string; home: string; lang: 'en' | 'es'; utm?: Record<string, unknown> }): Promise<Session> {
  const quiz = opts.lang === 'es' ? '/es/quiz' : '/quiz';
  // The campaign that sent the buyer, so each sale shows its post or account in Stripe.
  const campaign: Record<string, string> = {};
  for (const k of ['utm_source', 'utm_medium', 'utm_campaign']) {
    const v = opts.utm?.[k];
    if (typeof v === 'string' && v) campaign[`metadata[${k}]`] = v.slice(0, 60);
  }
  return stripe<Session>('POST', '/checkout/sessions', {
    ...campaign,
    ...Object.fromEntries(DELAYED.map((m, i) => [`excluded_payment_method_types[${i}]`, m])),
    mode: 'payment',
    'line_items[0][quantity]': 1,
    'line_items[0][price_data][currency]': currencyFor(opts.home),
    'line_items[0][price_data][unit_amount]': PRICE_CENTS,
    'line_items[0][price_data][product_data][name]': PRODUCT[opts.lang].name,
    'line_items[0][price_data][product_data][description]': PRODUCT[opts.lang].description,
    locale: opts.lang === 'es' ? 'es' : 'auto',
    'metadata[answers_hash]': opts.answersHash,
    'metadata[country]': opts.country,
    'payment_intent_data[metadata][product]': 'nunio_web_report',
    success_url: `${opts.origin}${quiz}?paid={CHECKOUT_SESSION_ID}`,
    cancel_url: `${opts.origin}${quiz}?cancelled=1`,
    allow_promotion_codes: 'true',
  });
}

export function getSession(id: string): Promise<Session> {
  if (!/^cs_[A-Za-z0-9_]+$/.test(id)) throw new HttpError(400, 'That payment link is not valid.');
  return stripe<Session>('GET', `/checkout/sessions/${id}`);
}

/** Checks a webhook's Stripe-Signature header (scheme v1, 5 minute tolerance). */
export function verifyWebhook(payload: string, header: string | undefined): boolean {
  const secretKey = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secretKey || !header) return false;
  const parts = Object.fromEntries(header.split(',').map((p) => p.split('=') as [string, string]));
  const t = Number(parts.t);
  if (!t || Math.abs(Date.now() / 1000 - t) > 300) return false;
  const expected = createHmac('sha256', secretKey).update(`${t}.${payload}`).digest('hex');
  return header
    .split(',')
    .filter((p) => p.startsWith('v1='))
    .some((p) => {
      const sig = Buffer.from(p.slice(3), 'hex');
      const exp = Buffer.from(expected, 'hex');
      return sig.length === exp.length && timingSafeEqual(sig, exp);
    });
}
