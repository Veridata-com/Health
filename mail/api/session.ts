// GET: who is signed in and how the inbox is set up. POST: log in. DELETE: log out.
import { checkPassword, clearCookie, sessionCookie, signedIn } from '../server/auth';
import { DOMAIN, mailboxes } from '../server/config';
import { configured } from '../server/db';
import { HttpError, readJson, route, send } from '../server/http';
import { canSend } from '../server/resend';

export default route(['GET', 'POST', 'DELETE'], async (req, res) => {
  if (req.method === 'DELETE') return send(res, 200, { ok: true }, { 'set-cookie': clearCookie() });
  if (req.method === 'POST') {
    const { password } = await readJson<{ password?: string }>(req, 4_000);
    if (!checkPassword(String(password ?? ''))) {
      await new Promise((r) => setTimeout(r, 700));
      throw new HttpError(401, 'That password is not right.');
    }
    const secure = (req.headers['x-forwarded-proto'] ?? '') === 'https';
    return send(res, 200, { ok: true }, { 'set-cookie': sessionCookie(secure) });
  }
  if (!signedIn(req)) return send(res, 200, { signedIn: false });
  send(res, 200, {
    signedIn: true,
    domain: DOMAIN,
    mailboxes: mailboxes(),
    ready: { storage: configured || Boolean(process.env.LOCAL_STORE), sending: canSend },
  });
});
