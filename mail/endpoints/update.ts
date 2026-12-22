// POST { ids, folder?, is_read?, is_starred? } moves or marks messages; { ids, forever: true } deletes them.
import { requireOwner } from '../server/auth';
import { HttpError, readJson, route, send } from '../server/http';
import { destroy, move } from '../server/mail';
import { FOLDERS } from '../server/types';
import type { Folder } from '../server/types';

export default route(['POST'], async (req, res) => {
  requireOwner(req);
  const body = await readJson<{ ids?: string[]; folder?: string; is_read?: boolean; is_starred?: boolean; forever?: boolean }>(req);
  const ids = (body.ids ?? []).filter((x) => typeof x === 'string');
  if (!ids.length) throw new HttpError(400, 'Pick a message first.');
  if (body.forever) {
    await destroy(ids);
    return send(res, 200, { ok: true });
  }
  const patch: { folder?: Folder; is_read?: boolean; is_starred?: boolean } = {};
  if (body.folder) {
    if (!(FOLDERS as string[]).includes(body.folder) || body.folder === 'drafts' || body.folder === 'sent') throw new HttpError(400, 'That folder does not exist.');
    patch.folder = body.folder as Folder;
  }
  if (typeof body.is_read === 'boolean') patch.is_read = body.is_read;
  if (typeof body.is_starred === 'boolean') patch.is_starred = body.is_starred;
  await move(ids, patch);
  send(res, 200, { ok: true });
});
