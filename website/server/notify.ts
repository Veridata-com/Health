/** Asks the mail app, which holds the email key, to tell the owner about a sale. */
import { HttpError } from './http';

export async function notifySale(session: string): Promise<void> {
  // Local development has no mail app unless MAIL_APP_URL names one.
  const base = process.env.MAIL_APP_URL ?? (process.env.VERCEL ? 'https://mail.trynunio.app' : null);
  if (!base) return;
  const res = await fetch(`${base}/api/sale`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ session }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    console.error('Sale email', res.status, await res.text().catch(() => ''));
    throw new HttpError(502, 'The sale email was not sent.');
  }
}
