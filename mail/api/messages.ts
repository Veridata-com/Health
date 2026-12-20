// GET: one page of a folder, newest first, with search. Also the sidebar counts.
import { requireOwner } from '../server/auth';
import { CLAUDE_DAILY_LIMIT, DAILY_SEND_LIMIT } from '../server/config';
import { store } from '../server/db';
import { query, route, send } from '../server/http';
import { sentToday } from '../server/mail';
import { FOLDERS } from '../server/types';
import type { Folder } from '../server/types';

export default route(['GET'], async (req, res) => {
  requireOwner(req);
  const q = query(req);
  const folderParam = q.get('folder') ?? 'inbox';
  const folder = (FOLDERS as string[]).includes(folderParam) || folderParam === 'starred' ? (folderParam as Folder | 'starred') : 'inbox';
  const db = store();
  const [messages, counts, sent, sentByClaude, drafts] = await Promise.all([
    db.list({
      mailbox: q.get('mailbox') || undefined,
      folder,
      q: q.get('q') || undefined,
      unread: q.get('unread') === '1',
      limit: 50,
      offset: Math.max(0, Number(q.get('offset') ?? 0) || 0),
    }),
    db.counts(),
    sentToday(),
    sentToday('claude'),
    db.list({ folder: 'drafts', limit: 100 }),
  ]);
  const toReview = drafts.filter((d) => d.author === 'claude').length;
  send(res, 200, { messages, counts, sentToday: sent, sentByClaudeToday: sentByClaude, dailyLimit: DAILY_SEND_LIMIT, claudeLimit: CLAUDE_DAILY_LIMIT, toReview });
});
