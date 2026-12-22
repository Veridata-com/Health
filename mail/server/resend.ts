/** Sending through Resend's REST API. Without RESEND_API_KEY, local development only pretends. */
import { randomUUID } from 'node:crypto';
import { HttpError } from './http';

export interface Outgoing {
  from: string;
  to: string[];
  cc?: string[];
  bcc?: string[];
  reply_to?: string;
  subject: string;
  text: string;
  html: string;
  headers?: Record<string, string>;
  attachments?: { filename: string; content: string; content_type?: string }[];
}

const KEY = process.env.RESEND_API_KEY;
export const canSend = Boolean(KEY) || Boolean(process.env.LOCAL_STORE);

export async function sendEmail(mail: Outgoing): Promise<{ id: string }> {
  if (!KEY) {
    if (process.env.LOCAL_STORE) return { id: `local-${randomUUID()}` };
    throw new HttpError(503, 'Sending is not switched on yet: set RESEND_API_KEY in Vercel.');
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify(mail),
  });
  const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
  if (!res.ok || !body.id) {
    console.error('Resend', res.status, body);
    if (res.status === 429) throw new HttpError(429, 'The daily sending limit is reached. It resets at midnight UTC.');
    throw new HttpError(502, body.message ? `Resend said: ${body.message}` : 'The email could not be sent. Try again in a moment.');
  }
  return { id: body.id };
}

/** The Message-ID Resend gave a sent email, so replies to it join the thread. Best effort. */
export async function messageIdOf(resendId: string): Promise<string | null> {
  if (!KEY) return `<${resendId}@local>`;
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch(`https://api.resend.com/emails/${resendId}`, { headers: { authorization: `Bearer ${KEY}` } }).catch(() => null);
    if (res && (res.status === 401 || res.status === 403)) return null; // a sending-only key can't read emails back
    const body = res?.ok ? ((await res.json()) as { message_id?: string }) : null;
    if (body?.message_id) return body.message_id;
    await new Promise((r) => setTimeout(r, 600));
  }
  return null;
}
