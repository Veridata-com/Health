// GET ?id=: a message with the rest of its thread, oldest first. Opening it marks it read.
import { requireOwner } from '../server/auth';
import { store } from '../server/db';
import { HttpError, query, route, send } from '../server/http';

export default route(['GET'], async (req, res) => {
  requireOwner(req);
  const db = store();
  const id = query(req).get('id') ?? '';
  const message = await db.get(id);
  if (!message) throw new HttpError(404, 'That message is gone.');
  const thread = (await db.thread(message.thread_id)).filter((m) => m.folder !== 'trash' || message.folder === 'trash');
  for (const m of thread) {
    if (!m.is_read) {
      m.is_read = true;
      await db.update(m.id, { is_read: true });
    }
  }
  send(res, 200, { id, thread });
});
