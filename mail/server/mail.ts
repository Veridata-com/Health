/**
 * What the inbox does with mail, shared by the web app's API and Claude's
 * connector: take in received mail, send, keep drafts, move and delete.
 */
import { randomUUID } from 'node:crypto';
import PostalMime from 'postal-mime';
import { DAILY_SEND_LIMIT, DOMAIN, isOurs, mailboxFor, mailboxes, normalizeAddress } from './config';
import { store } from './db';
import { HttpError } from './http';
import { draftDiscarded, draftSent } from './learn';
import { messageIdOf, sendEmail } from './resend';
import { cap, escapeHtml, htmlToText, isReplySubject, quoteText, snippetOf, subjectKey, textToHtml } from './text';
import type { Address, Attachment, Folder, Message } from './types';

const BODY_MAX = 600_000;
const THREAD_DAYS = 45;

const safeName = (name: string) => name.replace(/[^\w.\- ]+/g, '_').slice(0, 120) || 'file';
const month = () => new Date().toISOString().slice(0, 7);

const toAddress = (a: { address?: string; name?: string } | undefined): Address | null =>
  a?.address ? { address: a.address.toLowerCase(), name: a.name || null } : null;

const listOf = (xs: { address?: string; name?: string; group?: unknown[] }[] | undefined): Address[] =>
  (xs ?? []).flatMap((x) => (x.group ? listOf(x.group as never) : [toAddress(x)])).filter((x): x is Address => Boolean(x));

/** Message-IDs named in In-Reply-To and References. */
const ids = (...values: (string | null | undefined)[]) =>
  values
    .flatMap((v) => (v ?? '').match(/<[^<>\s]+>/g) ?? [])
    .filter((v, i, all) => all.indexOf(v) === i);

/** The thread a new message belongs to: by its headers, else by subject and sender. */
async function findThread(mailbox: string, headerIds: string[], subject: string, counterpart: string): Promise<string> {
  const db = store();
  if (headerIds.length) {
    const known = (await db.byMessageIds(headerIds)).filter((m) => m.mailbox === mailbox);
    if (known[0]) return known[0].thread_id;
  }
  if (isReplySubject(subject)) {
    const since = new Date(Date.now() - THREAD_DAYS * 86_400_000).toISOString();
    const match = (await db.bySubject(mailbox, subjectKey(subject), since)).find(
      (m) => m.from_addr === counterpart || m.to_addrs.some((a) => a.address === counterpart),
    );
    if (match) return match.thread_id;
  }
  return randomUUID();
}

/** Takes in one received email for one of our addresses. */
export async function ingest(raw: Uint8Array, envelopeTo: string, rawPath: string | null): Promise<Message> {
  const db = store();
  const mailbox = normalizeAddress(envelopeTo);
  if (!isOurs(mailbox)) throw new HttpError(400, 'That address is not on this domain.');
  const email = await PostalMime.parse(raw);
  const messageId = email.messageId?.trim() || null;

  // The Worker may retry: keep one copy per address.
  if (messageId) {
    const existing = (await db.byMessageIds([messageId])).find((m) => m.mailbox === mailbox && m.direction === 'in');
    if (existing) return existing;
  }

  const from = toAddress(email.from as never) ?? { address: 'unknown@unknown', name: null };
  const subject = (email.subject ?? '').trim().slice(0, 500);
  const text = email.text?.trim() || (email.html ? htmlToText(email.html) : '');
  const id = randomUUID();

  const attachments: Attachment[] = [];
  for (const att of email.attachments ?? []) {
    const attId = randomUUID().slice(0, 8);
    const name = safeName(att.filename || (att.mimeType === 'message/rfc822' ? 'message.eml' : 'attachment'));
    const bytes = typeof att.content === 'string' ? new TextEncoder().encode(att.content) : new Uint8Array(att.content);
    const filePath = `att/${month()}/${id}/${attId}-${name}`;
    await db.putFile(filePath, bytes, att.mimeType);
    attachments.push({ id: attId, name, type: att.mimeType || 'application/octet-stream', size: bytes.byteLength, path: filePath, cid: att.contentId?.replace(/^<|>$/g, '') || null });
  }

  const sentAt = email.date && !Number.isNaN(Date.parse(email.date)) ? new Date(email.date) : new Date();
  return db.insert({
    id,
    mailbox,
    direction: 'in',
    folder: 'inbox',
    thread_id: await findThread(mailbox, ids(email.inReplyTo, email.references), subject, from.address),
    message_id: messageId,
    in_reply_to: email.inReplyTo ?? null,
    refs: email.references ?? null,
    subject_key: subjectKey(subject),
    from_addr: from.address,
    from_name: from.name ?? null,
    to_addrs: listOf(email.to as never),
    cc_addrs: listOf(email.cc as never),
    reply_to: listOf(email.replyTo as never)[0]?.address ?? null,
    subject,
    text_body: cap(text, BODY_MAX),
    html_body: cap(email.html, BODY_MAX),
    snippet: snippetOf(text),
    // A sender's clock can be wrong; never file mail far in the future.
    sent_at: new Date(Math.min(sentAt.getTime(), Date.now())).toISOString(),
    is_read: false,
    is_starred: false,
    attachments,
    raw_path: rawPath,
    author: null,
    note: null,
  });
}

export interface Compose {
  /** Which of our addresses it is from. */
  from: string;
  to: string[];
  cc?: string[];
  bcc?: string[];
  subject: string;
  text: string;
  /** The message this answers, for threading and the quote. */
  replyTo?: string | null;
  /** The message this forwards, with its attachments. */
  forwardOf?: string | null;
  /** New files, base64. */
  files?: { name: string; type: string; content: string }[];
  author: 'you' | 'claude';
  /** A draft this replaces once it is sent or saved. */
  draftId?: string | null;
  note?: string | null;
}

const ADDRESS = /^[^\s@<>()",;]+@[^\s@<>()",;]+\.[^\s@<>()",;]+$/;

function cleanList(xs: string[] | undefined): string[] {
  const out = (xs ?? []).map((x) => x.trim().toLowerCase()).filter(Boolean);
  for (const a of out) if (!ADDRESS.test(a)) throw new HttpError(400, `"${a}" does not look like an email address.`);
  return [...new Set(out)].slice(0, 50);
}

export const startOfDay = () => `${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`;

export async function sentToday(author?: 'claude'): Promise<number> {
  return store().sentSince(startOfDay(), author);
}

const when = (iso: string) => new Date(iso).toUTCString().replace(' GMT', ' UTC');
const who = (m: Message) => (m.from_name ? `${m.from_name} <${m.from_addr}>` : m.from_addr);

/** The body below the new text: a quote for replies, the original for forwards. */
function below(original: Message | null, forward: boolean): { text: string; html: string } {
  if (!original) return { text: '', html: '' };
  const origText = original.text_body ?? (original.html_body ? htmlToText(original.html_body) : '');
  const origHtml = original.html_body ?? textToHtml(origText);
  if (forward) {
    const head = `---------- Forwarded message ----------\nFrom: ${who(original)}\nDate: ${when(original.sent_at)}\nSubject: ${original.subject}\nTo: ${original.to_addrs.map((a) => a.address).join(', ')}`;
    return {
      text: `\n\n${head}\n\n${origText}`,
      html: `<br><div>${escapeHtml(head).replace(/\n/g, '<br>')}</div><br>${origHtml}`,
    };
  }
  const line = `On ${when(original.sent_at)}, ${who(original)} wrote:`;
  return {
    text: `\n\n${line}\n${quoteText(origText)}`,
    html: `<br><div>${escapeHtml(line)}</div><blockquote style="margin:0 0 0 8px;padding-left:12px;border-left:3px solid #e3e6ea;color:#4f5560">${origHtml}</blockquote>`,
  };
}

/** Builds the stored row for a message written here, sent or kept as a draft. */
async function prepare(c: Compose) {
  const db = store();
  const from = normalizeAddress(c.from);
  if (!isOurs(from)) throw new HttpError(400, 'Send from one of your own addresses.');
  const to = cleanList(c.to);
  const cc = cleanList(c.cc);
  const bcc = cleanList(c.bcc);
  const original = c.replyTo ? await db.get(c.replyTo) : c.forwardOf ? await db.get(c.forwardOf) : null;
  if ((c.replyTo || c.forwardOf) && !original) throw new HttpError(404, 'The message you are answering is gone.');
  const subject = c.subject.trim().slice(0, 500) || '(no subject)';
  const refs = c.replyTo && original ? [...ids(original.refs, original.message_id)].join(' ') : null;
  return { db, from, to, cc, bcc, original, subject, refs };
}

export async function send(c: Compose): Promise<Message> {
  const { db, from, to, cc, bcc, original, subject, refs } = await prepare(c);
  if (!to.length) throw new HttpError(400, 'Add at least one person to send to.');
  if ((await sentToday()) >= DAILY_SEND_LIMIT) throw new HttpError(429, `You have sent ${DAILY_SEND_LIMIT} emails today, the free plan's limit. It resets at midnight UTC.`);

  const extra = below(original, Boolean(c.forwardOf));
  const text = `${c.text.trimEnd()}${extra.text}`;
  const html = `<div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;font-size:15px;line-height:1.5;color:#2b3038">${textToHtml(c.text.trimEnd())}${extra.html}</div>`;

  const files = [...(c.files ?? [])];
  if (c.forwardOf && original) {
    for (const a of original.attachments) {
      const bytes = await db.getFile(a.path);
      if (bytes) files.push({ name: a.name, type: a.type, content: Buffer.from(bytes).toString('base64') });
    }
  }
  if (files.reduce((n, f) => n + f.content.length * 0.75, 0) > 20_000_000) throw new HttpError(413, 'Attachments are too big: keep them under 20 MB in all.');

  const box = mailboxFor(from);
  const id = randomUUID();
  // Our own Message-ID, so replies thread even when the key may only send (it can't look the email up afterwards).
  const ownMessageId = `<${id}@${DOMAIN}>`;
  const headers: Record<string, string> = { 'Message-ID': ownMessageId };
  if (c.replyTo && original?.message_id) {
    headers['In-Reply-To'] = original.message_id;
    if (refs) headers.References = refs;
  }
  const sent = await sendEmail({
    from: `${box?.name ?? 'Nunio'} <${from}>`,
    to,
    cc: cc.length ? cc : undefined,
    bcc: bcc.length ? bcc : undefined,
    subject,
    text,
    html,
    headers,
    attachments: files.length ? files.map((f) => ({ filename: safeName(f.name), content: f.content, content_type: f.type || undefined })) : undefined,
  });

  // Keep our own copy of what went out, files included.
  const attachments: Attachment[] = [];
  for (const f of files) {
    const attId = randomUUID().slice(0, 8);
    const bytes = Buffer.from(f.content, 'base64');
    const filePath = `att/${month()}/${id}/${attId}-${safeName(f.name)}`;
    await db.putFile(filePath, bytes, f.type);
    attachments.push({ id: attId, name: safeName(f.name), type: f.type || 'application/octet-stream', size: bytes.byteLength, path: filePath });
  }
  const row = await db.insert({
    id,
    mailbox: from,
    direction: 'out',
    folder: 'sent',
    thread_id: c.replyTo && original ? original.thread_id : randomUUID(),
    message_id: (await messageIdOf(sent.id)) ?? ownMessageId,
    in_reply_to: headers['In-Reply-To'] ?? null,
    refs,
    subject_key: subjectKey(subject),
    from_addr: from,
    from_name: box?.name ?? null,
    to_addrs: to.map((address) => ({ address })),
    cc_addrs: cc.map((address) => ({ address })),
    reply_to: null,
    subject,
    text_body: cap(text, BODY_MAX),
    html_body: cap(html, BODY_MAX),
    snippet: snippetOf(c.text),
    sent_at: new Date().toISOString(),
    is_read: true,
    is_starred: false,
    attachments,
    raw_path: null,
    resend_id: sent.id,
    author: c.author,
    note: c.author === 'claude' ? c.note ?? null : null,
  });
  if (c.draftId) {
    const draft = await db.get(c.draftId);
    if (draft?.author === 'claude') await draftSent(c.draftId, c.text, row.id).catch((e) => console.error('Learning log', e));
    if (draft?.folder === 'drafts') await db.remove(c.draftId).catch(() => undefined);
  }
  if (original && !original.is_read) await db.update(original.id, { is_read: true }).catch(() => undefined);
  return row;
}

/** Saves a draft without sending. Claude's drafts carry a note on why they wait. */
export async function saveDraft(c: Compose): Promise<Message> {
  const { db, from, to, cc, original, subject, refs } = await prepare(c);
  const box = mailboxFor(from);
  const row: Partial<Message> = {
    mailbox: from,
    direction: 'out',
    folder: 'drafts',
    thread_id: c.replyTo && original ? original.thread_id : randomUUID(),
    message_id: null,
    in_reply_to: c.replyTo && original ? original.message_id : null,
    refs,
    subject_key: subjectKey(subject),
    from_addr: from,
    from_name: box?.name ?? null,
    to_addrs: to.map((address) => ({ address })),
    cc_addrs: cc.map((address) => ({ address })),
    subject,
    text_body: cap(c.text, BODY_MAX),
    html_body: null,
    snippet: snippetOf(c.text),
    sent_at: new Date().toISOString(),
    is_read: true,
    author: c.author,
    note: c.note ?? null,
    // Which message the draft answers, so Send can thread and quote it.
    draft_of: c.replyTo ? `reply:${c.replyTo}` : c.forwardOf ? `forward:${c.forwardOf}` : null,
  };
  if (c.draftId) {
    const old = await db.get(c.draftId);
    // Your edits to Claude's draft stay Claude's draft, so the log can compare them when you send.
    if (old?.folder === 'drafts') return db.update(c.draftId, { ...row, author: old.author ?? row.author, note: old.note ?? row.note });
  }
  return db.insert(row);
}

/** What a draft answers, from the link saveDraft keeps. */
export function draftLink(draft: Message): { replyTo: string | null; forwardOf: string | null } {
  const [kind, id] = (draft.draft_of ?? '').split(':');
  return { replyTo: kind === 'reply' ? id ?? null : null, forwardOf: kind === 'forward' ? id ?? null : null };
}

export async function move(idsToMove: string[], patch: { folder?: Folder; is_read?: boolean; is_starred?: boolean }): Promise<void> {
  const db = store();
  for (const id of idsToMove.slice(0, 200)) await db.update(id, patch);
}

/** Deletes for good: the rows, their files and the original .eml. */
export async function destroy(idsToDelete: string[], comment: string | null = null): Promise<void> {
  const db = store();
  for (const id of idsToDelete.slice(0, 200)) {
    const m = await db.get(id);
    if (!m) continue;
    if (m.folder === 'drafts' && m.author === 'claude') await draftDiscarded(id, comment).catch((e) => console.error('Learning log', e));
    const paths = m.attachments.map((a) => a.path);
    if (m.raw_path) paths.push(m.raw_path);
    await db.removeFiles(paths);
    await db.remove(id);
  }
}

export { mailboxes };
