// Test helpers: builds an email and delivers it to the local inbox through
// the same path real mail takes (stored .eml, then /api/inbound).
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { MAIL } from './functions.mjs';

const base = process.env.MAIL_URL ?? `http://localhost:${process.env.PORT ?? 3100}`;
const secret = process.env.INBOUND_SECRET ?? 'local-inbound';
const files = path.join(process.env.LOCAL_STORE ?? path.join(MAIL, '.data'), 'files');

export function eml({ from, to, subject, text, html, date, messageId, inReplyTo, attachment }) {
  const boundary = `b-${randomUUID()}`;
  const head = [
    `From: ${from}`,
    `To: ${to}`,
    `Subject: ${subject}`,
    `Date: ${date ?? new Date().toUTCString()}`,
    `Message-ID: ${messageId ?? `<${randomUUID()}@example.com>`}`,
    ...(inReplyTo ? [`In-Reply-To: ${inReplyTo}`, `References: ${inReplyTo}`] : []),
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
  ];
  const alt = `a-${randomUUID()}`;
  const parts = [
    `--${boundary}`,
    `Content-Type: multipart/alternative; boundary="${alt}"`,
    '',
    `--${alt}`,
    'Content-Type: text/plain; charset=utf-8',
    '',
    text,
    ...(html ? [`--${alt}`, 'Content-Type: text/html; charset=utf-8', '', html] : []),
    `--${alt}--`,
    ...(attachment
      ? [`--${boundary}`, `Content-Type: ${attachment.type}; name="${attachment.name}"`, `Content-Disposition: attachment; filename="${attachment.name}"`, 'Content-Transfer-Encoding: base64', '', Buffer.from(attachment.body).toString('base64')]
      : []),
    `--${boundary}--`,
    '',
  ];
  return [...head, '', ...parts].join('\r\n');
}

export async function deliver(raw, to) {
  const rel = `raw/${new Date().toISOString().slice(0, 10)}/${randomUUID()}.eml`;
  mkdirSync(path.dirname(path.join(files, rel)), { recursive: true });
  writeFileSync(path.join(files, rel), raw);
  const res = await fetch(`${base}/api/inbound`, {
    method: 'POST',
    headers: { authorization: `Bearer ${secret}`, 'content-type': 'application/json' },
    body: JSON.stringify({ path: rel, to }),
  });
  if (!res.ok) throw new Error(`inbound ${res.status} ${await res.text()}`);
  return res.json();
}
