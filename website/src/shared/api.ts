/**
 * Talks to the site's own server. Analytics are anonymous: the server turns
 * each visit into a daily changing code and keeps no cookie, no IP address
 * and no answers.
 */
import { lang } from './i18n';

export type EventName =
  | 'page_view'
  | 'cta_click'
  | 'quiz_start'
  | 'quiz_step'
  | 'quiz_finish'
  | 'result_view'
  | 'gate_shown'
  | 'gate_closed'
  | 'waitlist_open'
  | 'waitlist_signup'
  | 'share_download'
  | 'checkout_start'
  | 'report_view'
  | 'instagram_click'
  | 'support_click';

function device(): 'phone' | 'tablet' | 'desktop' {
  const w = Math.min(window.screen.width, window.screen.height);
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  if (coarse && w < 600) return 'phone';
  if (coarse) return 'tablet';
  return 'desktop';
}

function utm(): Record<string, string> {
  const out: Record<string, string> = {};
  const params = new URLSearchParams(location.search);
  for (const k of ['utm_source', 'utm_medium', 'utm_campaign']) {
    const v = params.get(k);
    if (v) out[k] = v.slice(0, 60);
  }
  return out;
}

/** Sends one event and never waits for it or fails loudly. */
export function track(name: EventName, props: Record<string, string | number | boolean> = {}): void {
  try {
    const body = JSON.stringify({
      name,
      page: location.pathname,
      device: device(),
      referrer: name === 'page_view' && document.referrer && !document.referrer.includes(location.host) ? new URL(document.referrer).host : undefined,
      props: { ...props, lang, ...(name === 'page_view' ? utm() : {}) },
    });
    if (navigator.sendBeacon) {
      navigator.sendBeacon('/api/event', new Blob([body], { type: 'application/json' }));
    } else {
      void fetch('/api/event', { method: 'POST', body, headers: { 'content-type': 'application/json' }, keepalive: true });
    }
  } catch {
    // Analytics never get in the way.
  }
}

export async function post<T>(url: string, data: unknown): Promise<T> {
  // The server answers errors in the page's language.
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-nunio-lang': lang }, body: JSON.stringify(data) });
  const json = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(json.error ?? `Request failed (${res.status})`);
  return json;
}

export async function joinWaitlist(email: string, source: string): Promise<void> {
  // The server records the signup with its button and the page's language.
  await post('/api/waitlist', { email, source, lang });
}
