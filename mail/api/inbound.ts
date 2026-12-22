// POST from the Cloudflare Worker: { path, to } once it has saved a received
// email in storage. The email is read from there, so its size is no problem.
import { requireInbound } from '../server/auth';
import { store } from '../server/db';
import { HttpError, readJson, route, send } from '../server/http';
import { ingest } from '../server/mail';

export default route(['POST'], async (req, res) => {
  requireInbound(req);
  const { path, to } = await readJson<{ path?: string; to?: string }>(req, 8_000);
  if (!path || !/^raw\/[\w\-/.]+\.eml$/.test(path) || !to) throw new HttpError(400, 'Need the stored path and the recipient.');
  const raw = await store().getFile(path);
  if (!raw) throw new HttpError(404, 'That email is not in storage.');
  const message = await ingest(raw, to, path);
  send(res, 200, { id: message.id, thread: message.thread_id });
});
