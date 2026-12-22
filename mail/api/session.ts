// GET: who is signed in and how the inbox is set up. POST: log in. DELETE: log out.
import { clearCookie, login, needsCode, sessionCookie, signedIn } from '../server/auth';
import { DOMAIN, mailboxes } from '../server/config';
import { configured } from '../server/db';
import { readJson, route, send } from '../server/http';
import { canSend } from '../server/resend';

export default route(['GET', 'POST', 'DELETE'], async (req, res) => {
  if (req.method === 'DELETE') return send(res, 200, { ok: true }, { 'set-cookie': clearCookie() });
  if (req.method === 'POST') {
    const { password, code } = await readJson<{ password?: string; code?: string }>(req, 4_000);
    await login(req, String(password ?? ''), String(code ?? ''));
    const secure = (req.headers['x-forwarded-proto'] ?? '') === 'https';
    return send(res, 200, { ok: true }, { 'set-cookie': sessionCookie(secure) });
  }
  if (!signedIn(req)) return send(res, 200, { signedIn: false, needsCode: needsCode() });
  send(res, 200, {
    signedIn: true,
    domain: DOMAIN,
    mailboxes: mailboxes(),
    ready: { storage: configured || Boolean(process.env.LOCAL_STORE), sending: canSend },
  });
});
