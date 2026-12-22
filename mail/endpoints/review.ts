// The Review page. GET: Claude's drafts waiting for you (with the email they
// answer), replies Claude sent that you haven't rated, the learning numbers
// and the lessons. POST: discard a draft, rate a reply, change what Claude may
// send itself, or delete a lesson.
import { requireOwner } from '../server/auth';
import { store } from '../server/db';
import { HttpError, readJson, route, send } from '../server/http';
import { CATEGORIES, isCategory, lessons, PROMOTE, rateAutoSend, removeLesson, setMode, stats } from '../server/learn';
import { destroy } from '../server/mail';

export default route(['GET', 'POST'], async (req, res) => {
  requireOwner(req);
  const db = store();

  if (req.method === 'POST') {
    const body = await readJson<{ action?: string; id?: string; comment?: string; ok?: boolean; mailbox?: string; category?: string; mode?: string }>(req, 20_000);
    const comment = typeof body.comment === 'string' && body.comment.trim() ? body.comment.trim() : null;
    switch (body.action) {
      case 'discard': {
        const draft = await db.get(String(body.id ?? ''));
        if (!draft || draft.folder !== 'drafts') throw new HttpError(404, 'That draft is gone.');
        await destroy([draft.id], comment);
        break;
      }
      case 'rate':
        await rateAutoSend(String(body.id ?? ''), body.ok === true, comment);
        break;
      case 'mode':
        if (!isCategory(body.category) || (body.mode !== 'auto' && body.mode !== 'draft')) throw new HttpError(400, 'Pick a type and a mode.');
        await setMode(String(body.mailbox ?? ''), body.category, body.mode, body.mode === 'auto' ? 'Handed over on the Review page' : 'Taken back on the Review page');
        break;
      case 'deleteLesson':
        await removeLesson(String(body.id ?? ''));
        break;
      default:
        throw new HttpError(400, 'Unknown action.');
    }
    return send(res, 200, { ok: true });
  }

  const draftRows = (await db.list({ folder: 'drafts', limit: 100 })).filter((d) => d.author === 'claude');
  const drafts = [];
  for (const d of draftRows) {
    const full = await db.get(d.id);
    if (!full) continue;
    const [review] = await db.select('mail_reviews', { ref_id: `eq.${d.id}` }, { limit: 1 });
    const originalId = String(review?.original_id ?? (full.draft_of ?? '').split(':')[1] ?? '');
    const original = originalId ? await db.get(originalId) : null;
    drafts.push({
      draft: full,
      category: review?.category ?? 'other',
      original: original && { id: original.id, from_addr: original.from_addr, from_name: original.from_name, subject: original.subject, text_body: (original.text_body ?? '').slice(0, 8000), sent_at: original.sent_at, mailbox: original.mailbox },
    });
  }

  const since = new Date(Date.now() - 14 * 86_400_000).toISOString();
  const autoRows = await db.select('mail_reviews', { kind: 'eq.auto', outcome: 'is.null', created_at: `gte.${since}` }, { order: 'created_at.desc', limit: 50 });
  const autoSent = [];
  for (const r of autoRows) {
    const m = await db.get(String(r.ref_id));
    if (m) autoSent.push({ reviewId: r.id, category: r.category, message: { id: m.id, to: m.to_addrs.map((a) => a.address), subject: m.subject, text_body: m.text_body, sent_at: m.sent_at, mailbox: m.mailbox, note: m.note } });
  }

  send(res, 200, { drafts, autoSent, stats: await stats(), lessons: await lessons(), categories: CATEGORIES, promote: PROMOTE });
});
