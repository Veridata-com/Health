/**
 * How Claude learns from you. Every draft Claude writes is logged with what
 * you did with it: sent as it was, sent after edits (and what you changed),
 * or discarded (and why). Replies Claude sent itself can be rated. Claude
 * reads this log, writes down lessons, and, once a type of email is
 * reliably right, you can let it send that type itself.
 */
import { mailboxFor } from './config';
import { store } from './db';
import type { Row } from './db';
import { HttpError } from './http';

export const CATEGORIES = {
  launch_date: 'When the app launches, iPhone or Android',
  how_it_works: 'How the quiz, the number or the report work',
  report_access: "Can't find or open the paid report",
  feedback_thanks: 'Thanks, praise and kind feedback',
  waitlist: 'Joining or leaving the waitlist',
  bug_report: 'Something is broken',
  feature_request: 'Ideas and wishes',
  refund_billing: 'Payments, double charges, refunds, invoices',
  privacy_request: 'Data access, deletion, GDPR',
  health_worry: 'Worried by a result, symptoms, distress',
  complaint: 'Angry, legal threats, regulators, reviews',
  press_partnership: 'Press, partners, influencers, investors',
  other: 'Anything else',
} as const;
export type Category = keyof typeof CATEGORIES;
export const isCategory = (c: unknown): c is Category => typeof c === 'string' && c in CATEGORIES;

/** Claude may send these itself on addresses in "send" mode from day one. */
const START_AUTO: Category[] = ['launch_date', 'how_it_works', 'report_access', 'feedback_thanks'];
/** These always wait for you, however well Claude does. */
export const ALWAYS_DRAFT: Category[] = ['refund_billing', 'privacy_request', 'health_worry', 'complaint'];

/** When the log says a type of email could be handed over. */
export const PROMOTE = { minDrafts: 8, unchangedShare: 0.85, recent: 5 };

export type Mode = 'auto' | 'draft' | 'off';

/** Whether Claude may send this type of email from this address by itself. */
export async function modeFor(mailbox: string, category: Category): Promise<Mode> {
  const box = mailboxFor(mailbox);
  if (!box || box.claude === 'off') return 'off';
  if (ALWAYS_DRAFT.includes(category)) return 'draft';
  const [row] = await store().select('mail_autonomy', { mailbox: `eq.${box.address}`, category: `eq.${category}` }, { limit: 1 });
  if (row) return row.mode === 'auto' ? 'auto' : 'draft';
  return box.claude === 'send' && START_AUTO.includes(category) ? 'auto' : 'draft';
}

export async function setMode(mailbox: string, category: Category, mode: 'auto' | 'draft', reason: string): Promise<void> {
  const box = mailboxFor(mailbox);
  if (!box || box.claude === 'off') throw new HttpError(400, 'Claude does not work on that address.');
  if (mode === 'auto' && ALWAYS_DRAFT.includes(category)) throw new HttpError(400, 'That type of email always waits for you.');
  await store().upsertRow('mail_autonomy', { mailbox: box.address, category, mode, reason, updated_at: new Date().toISOString() }, 'mailbox,category');
}

// ---------- What changed between Claude's draft and what you sent ----------

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).slice(0, 800);

/**
 * A word-level comparison: how similar the two are (0 to 1), and the phrases
 * you took out and put in, so Claude can see the pattern in your edits.
 */
export function compare(before: string, after: string): { similarity: number; removed: string[]; added: string[]; lengthChange: number } {
  const a = words(before);
  const b = words(after);
  const n = a.length;
  const m = b.length;
  const dp: Uint16Array[] = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i]![j] = a[i] === b[j] ? dp[i + 1]![j + 1]! + 1 : Math.max(dp[i + 1]![j]!, dp[i]![j + 1]!);
  const removed: string[] = [];
  const added: string[] = [];
  let i = 0;
  let j = 0;
  let rm: string[] = [];
  let ad: string[] = [];
  const flush = () => {
    if (rm.length) removed.push(rm.join(' '));
    if (ad.length) added.push(ad.join(' '));
    rm = [];
    ad = [];
  };
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) {
      flush();
      i++;
      j++;
    } else if (j < m && (i >= n || dp[i]![j + 1]! >= dp[i + 1]![j]!)) ad.push(b[j++]!);
    else rm.push(a[i++]!);
  }
  flush();
  const lcs = dp[0]![0]!;
  const similarity = n + m === 0 ? 1 : (2 * lcs) / (n + m);
  return { similarity: Math.round(similarity * 1000) / 1000, removed: removed.slice(0, 20).map((s) => s.slice(0, 300)), added: added.slice(0, 20).map((s) => s.slice(0, 300)), lengthChange: m - n };
}

/** Sent with at most a typo fixed counts as unchanged. */
const UNCHANGED = 0.97;

// ---------- The log ----------

export async function logDraft(p: { draftId: string; originalId: string; mailbox: string; category: Category; subject: string; body: string; note: string }) {
  await store().insertRow('mail_reviews', {
    kind: 'draft',
    ref_id: p.draftId,
    original_id: p.originalId,
    mailbox: p.mailbox,
    category: p.category,
    claude_subject: p.subject,
    claude_body: p.body,
    note: p.note,
  });
}

export async function logAutoSend(p: { messageId: string; originalId: string; mailbox: string; category: Category; subject: string; body: string; note: string }) {
  await store().insertRow('mail_reviews', {
    kind: 'auto',
    ref_id: p.messageId,
    original_id: p.originalId,
    mailbox: p.mailbox,
    category: p.category,
    claude_subject: p.subject,
    claude_body: p.body,
    note: p.note,
  });
}

const reviewFor = async (refId: string) => (await store().select('mail_reviews', { ref_id: `eq.${refId}` }, { limit: 1 }))[0] ?? null;

/** You sent one of Claude's drafts: record how much you changed. */
export async function draftSent(draftId: string, finalBody: string, sentId: string): Promise<void> {
  const r = await reviewFor(draftId);
  if (!r || r.outcome) return;
  const diff = compare(String(r.claude_body ?? ''), finalBody);
  await store().patchRows('mail_reviews', { id: `eq.${r.id}` }, {
    outcome: diff.similarity >= UNCHANGED ? 'sent' : 'sent_edited',
    final_body: finalBody,
    similarity: diff.similarity,
    changes: diff,
    sent_id: sentId,
    decided_at: new Date().toISOString(),
  });
}

/** You threw one of Claude's drafts away, maybe saying why. */
export async function draftDiscarded(draftId: string, comment: string | null): Promise<void> {
  const r = await reviewFor(draftId);
  if (!r || r.outcome) return;
  await store().patchRows('mail_reviews', { id: `eq.${r.id}` }, { outcome: 'discarded', comment: comment?.slice(0, 1000) || null, decided_at: new Date().toISOString() });
}

/**
 * Your verdict on a reply Claude sent itself. A thumbs down hands that type
 * of email on that address back to drafts at once.
 */
export async function rateAutoSend(reviewId: string, ok: boolean, comment: string | null): Promise<void> {
  const [r] = await store().select('mail_reviews', { id: `eq.${reviewId}` }, { limit: 1 });
  if (!r || r.kind !== 'auto') throw new HttpError(404, 'That reply is not in the log.');
  await store().patchRows('mail_reviews', { id: `eq.${reviewId}` }, { outcome: ok ? 'auto_ok' : 'auto_flagged', comment: comment?.slice(0, 1000) || null, decided_at: new Date().toISOString() });
  if (!ok && isCategory(r.category)) await setMode(String(r.mailbox), r.category, 'draft', 'A reply Claude sent was marked as not OK').catch(() => undefined);
}

/** Bodies are kept 90 days, then only the numbers stay. */
const KEEP_DAYS = 90;
async function forgetOld(): Promise<void> {
  const before = new Date(Date.now() - KEEP_DAYS * 86_400_000).toISOString();
  await store()
    .patchRows('mail_reviews', { created_at: `lt.${before}`, claude_body: 'not.is.null' }, { claude_body: null, final_body: null, changes: null, comment: null })
    .catch(() => undefined);
}

export interface CategoryStats {
  category: Category;
  label: string;
  drafts: number;
  sentUnchanged: number;
  sentEdited: number;
  discarded: number;
  waiting: number;
  autoSent: number;
  autoFlagged: number;
  /** Share of decided drafts sent unchanged. */
  unchangedShare: number | null;
  /** The last few decided drafts were all sent unchanged. */
  recentClean: boolean;
  locked: boolean;
  modes: { mailbox: string; mode: Mode }[];
  /** The log suggests you could let Claude send these. */
  ready: boolean;
}

export async function stats(): Promise<CategoryStats[]> {
  await forgetOld();
  const rows = await store().select('mail_reviews', { created_at: `gte.${new Date(Date.now() - 180 * 86_400_000).toISOString()}` }, { order: 'created_at.desc', limit: 5000 });
  const boxes = (await import('./config')).mailboxes().filter((b) => b.claude !== 'off');
  const out: CategoryStats[] = [];
  for (const category of Object.keys(CATEGORIES) as Category[]) {
    const mine = rows.filter((r) => r.category === category);
    const drafts = mine.filter((r) => r.kind === 'draft');
    const decided = drafts.filter((r) => r.outcome);
    const sentUnchanged = decided.filter((r) => r.outcome === 'sent').length;
    const recent = decided.slice(0, PROMOTE.recent);
    const modes = await Promise.all(boxes.map(async (b) => ({ mailbox: b.address, mode: await modeFor(b.address, category) })));
    const unchangedShare = decided.length ? sentUnchanged / decided.length : null;
    const locked = ALWAYS_DRAFT.includes(category);
    const recentClean = recent.length >= PROMOTE.recent && recent.every((r) => r.outcome === 'sent');
    out.push({
      category,
      label: CATEGORIES[category],
      drafts: drafts.length,
      sentUnchanged,
      sentEdited: decided.filter((r) => r.outcome === 'sent_edited').length,
      discarded: decided.filter((r) => r.outcome === 'discarded').length,
      waiting: drafts.length - decided.length,
      autoSent: mine.filter((r) => r.kind === 'auto').length,
      autoFlagged: mine.filter((r) => r.outcome === 'auto_flagged').length,
      unchangedShare,
      recentClean,
      locked,
      modes,
      ready: !locked && decided.length >= PROMOTE.minDrafts && (unchangedShare ?? 0) >= PROMOTE.unchangedShare && recentClean && modes.some((m) => m.mode === 'draft'),
    });
  }
  return out;
}

/** Recent decisions with before and after, for Claude to learn from. */
export async function examples(opts: { category?: Category; limit?: number }): Promise<Row[]> {
  await forgetOld();
  const filter: Record<string, string> = { outcome: 'not.is.null' };
  if (opts.category) filter.category = `eq.${opts.category}`;
  const rows = await store().select('mail_reviews', filter, { order: 'decided_at.desc', limit: Math.min(50, opts.limit ?? 15) });
  return rows.map((r) => ({
    category: r.category,
    mailbox: r.mailbox,
    kind: r.kind,
    outcome: r.outcome,
    similarity: r.similarity ?? null,
    your_comment: r.comment ?? null,
    claude_wrote: r.claude_body,
    you_sent: r.outcome === 'sent_edited' ? r.final_body : undefined,
    what_changed: r.outcome === 'sent_edited' ? r.changes : undefined,
    decided_at: r.decided_at,
  }));
}

// ---------- Lessons: what Claude takes away, in its own words, that you can delete ----------

export async function lessons(): Promise<Row[]> {
  return store().select('mail_lessons', {}, { order: 'created_at.desc', limit: 60 });
}

export async function addLesson(text: string, category: Category | null): Promise<Row> {
  const clean = text.trim().slice(0, 400);
  if (clean.length < 8) throw new HttpError(400, 'Write the lesson as a full sentence.');
  if ((await store().countRows('mail_lessons', {})) >= 60) throw new HttpError(400, 'There are 60 lessons already. Merge or remove some first (ask the owner to delete old ones on the Review page).');
  return store().insertRow('mail_lessons', { text: clean, category });
}

export async function removeLesson(id: string): Promise<void> {
  await store().deleteRows('mail_lessons', { id: `eq.${id}` });
}
