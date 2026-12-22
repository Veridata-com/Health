import { checkPassword, sessionCookie } from '../../server/admin';
import { HttpError, readJson, route, send } from '../../server/http';

export default route(['POST'], async (req, res) => {
  const { password } = await readJson<{ password?: string }>(req, 1000);
  if (!checkPassword(String(password ?? ''))) {
    await new Promise((r) => setTimeout(r, 900));
    throw new HttpError(401, 'That password is not right.');
  }
  const secure = (req.headers['x-forwarded-proto'] ?? '') === 'https' || !!process.env.VERCEL;
  send(res, 200, { ok: true }, { 'set-cookie': sessionCookie(secure) });
});
