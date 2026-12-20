// Puts a few made-up emails into the local inbox, through the same path real
// mail takes (stored .eml, then /api/inbound). Run it while `npm run dev` is on.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { MAIL } from './functions.mjs';

const base = process.env.MAIL_URL ?? `http://localhost:${process.env.PORT ?? 3100}`;
const secret = process.env.INBOUND_SECRET ?? 'local-inbound';
const files = path.join(process.env.LOCAL_STORE ?? path.join(MAIL, '.data'), 'files');
const domain = process.env.MAIL_DOMAIN ?? 'trynunio.app';

const ago = (h) => new Date(Date.now() - h * 3600_000).toUTCString();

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

export const samples = [
  {
    to: `support@${domain}`,
    from: 'Maya Lindqvist <maya.lindqvist@example.com>',
    subject: 'When does the app come out?',
    text: 'Hi! I did the quiz last night and loved it. Is there an iPhone app yet, and when can I get it?\n\nThanks,\nMaya',
    date: ago(0.4),
  },
  {
    to: `billing@${domain}`,
    from: 'Tom Becker <tom.becker@example.org>',
    subject: 'Charged twice for the report',
    text: 'Hello, my card shows two charges of $4.99 from this morning, but I only bought the report once. Could you refund one of them?\n\nTom',
    date: ago(2),
  },
  {
    to: `hello@${domain}`,
    from: 'Priya at Wellness Weekly <priya@wellnessweekly.example>',
    subject: 'Feature in our January issue?',
    text: 'Hi Nunio team,\n\nWe are putting together a piece on longevity tools for our January issue and would love to include you. Do you have 15 minutes this week?\n\nBest,\nPriya',
    html: '<div style="font-family:Georgia,serif;font-size:16px"><p>Hi Nunio team,</p><p>We are putting together a piece on <b>longevity tools</b> for our January issue and would love to include you. Do you have 15 minutes this week?</p><p>Best,<br>Priya</p><img src="https://wellnessweekly.example/pixel.gif" width="1" height="1" alt=""></div>',
    date: ago(5),
  },
  {
    to: `support@${domain}`,
    from: 'Luis Ortega <luis.ortega@example.com>',
    subject: 'No encuentro mi informe',
    text: 'Hola, pagué el informe completo en el ordenador pero ahora lo abro en el móvil y no aparece. ¿Qué hago?\n\nLuis',
    date: ago(9),
  },
  {
    to: `privacy@${domain}`,
    from: 'Anna Novak <anna.novak@example.net>',
    subject: 'Please delete my data',
    text: 'Hi, I joined the waitlist a while ago. Please delete my email address and any data you hold about me.\n\nAnna',
    date: ago(26),
    attachment: { name: 'request.txt', type: 'text/plain', body: 'GDPR Article 17 request from Anna Novak.' },
  },
  {
    to: `me@${domain}`,
    from: 'Stripe <notifications@stripe.example>',
    subject: 'Your payout is on the way',
    text: 'A payout of $42.18 is on its way to your bank account.',
    date: ago(30),
  },
];

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const s of samples) {
    const out = await deliver(eml(s), s.to);
    console.log('Delivered', s.to, s.subject, out.id);
  }
}
