// POST: sends an email, or with { draft: true } saves it as a draft.
import { requireOwner } from '../server/auth';
import { readJson, route, send } from '../server/http';
import { saveDraft, send as sendMail } from '../server/mail';
import type { Compose } from '../server/mail';

export default route(['POST'], async (req, res) => {
  requireOwner(req);
  const body = await readJson<Omit<Compose, 'author'> & { draft?: boolean }>(req);
  const compose: Compose = {
    from: String(body.from ?? ''),
    to: Array.isArray(body.to) ? body.to.map(String) : [],
    cc: Array.isArray(body.cc) ? body.cc.map(String) : [],
    bcc: Array.isArray(body.bcc) ? body.bcc.map(String) : [],
    subject: String(body.subject ?? ''),
    text: String(body.text ?? ''),
    replyTo: body.replyTo ?? null,
    forwardOf: body.forwardOf ?? null,
    files: Array.isArray(body.files) ? body.files : [],
    draftId: body.draftId ?? null,
    author: 'you',
  };
  const message = body.draft ? await saveDraft(compose) : await sendMail(compose);
  send(res, 200, { message });
});
