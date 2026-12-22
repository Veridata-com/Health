// GET ?m=<message>&a=<attachment id or "raw">: a file from a message.
import { requireOwner } from '../server/auth';
import { store } from '../server/db';
import { HttpError, query, route } from '../server/http';

/** Types a browser may show inline; anything else downloads. */
const INLINE = /^(image\/(png|jpe?g|gif|webp)|application\/pdf|text\/plain)$/;

export default route(['GET'], async (req, res) => {
  requireOwner(req);
  const q = query(req);
  const db = store();
  const message = await db.get(q.get('m') ?? '');
  if (!message) throw new HttpError(404, 'That message is gone.');
  const which = q.get('a') ?? '';
  const file =
    which === 'raw'
      ? message.raw_path && { path: message.raw_path, name: 'original.eml', type: 'message/rfc822' }
      : message.attachments.find((a) => a.id === which || (a.cid && a.cid === which));
  if (!file) throw new HttpError(404, 'That file is gone.');
  const bytes = await db.getFile(file.path);
  if (!bytes) throw new HttpError(404, 'That file is gone.');
  const inline = q.get('inline') === '1' && INLINE.test(file.type);
  res.writeHead(200, {
    'content-type': inline ? file.type : 'application/octet-stream',
    'content-length': String(bytes.byteLength),
    'content-disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(file.name)}`,
    'cache-control': 'private, max-age=3600',
    'x-content-type-options': 'nosniff',
    'content-security-policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
  });
  res.end(Buffer.from(bytes));
});
