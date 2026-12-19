/** The dashboard's numbers for a time range and an optional country or region. */
import { requireAdmin } from '../../server/admin';
import { db } from '../../server/db';
import { query, route, send } from '../../server/http';
import { computeStats } from '../../server/stats';

const RANGES: Record<string, number> = { '24h': 1, '7d': 7, '30d': 30, '90d': 90, all: 3650 };

export default route(['GET'], async (req, res) => {
  requireAdmin(req);
  const q = query(req);
  const days = RANGES[q.get('range') ?? '30d'] ?? 30;
  const tz = (() => {
    const z = q.get('tz') ?? 'UTC';
    try {
      new Intl.DateTimeFormat('en', { timeZone: z });
      return z;
    } catch {
      return 'UTC';
    }
  })();
  let from = new Date(Date.now() - days * 86_400_000).toISOString();
  const store = db();
  const [events, waitlist, purchases] = await Promise.all([
    store.since('events', from, 'created_at,visitor,name,button,country,region,device,referrer,props'),
    store.since('waitlist', from, 'created_at,source,country,region'),
    store.since('purchases', from, 'created_at,amount,currency,country,region'),
  ]);
  // "All time" starts at the first row, not ten years ago.
  if ((q.get('range') ?? '') === 'all') {
    const first = [events[0]?.created_at, waitlist[0]?.created_at, purchases[0]?.created_at].filter(Boolean).map(String).sort()[0];
    if (first) from = first;
  }
  const stats = computeStats(events, waitlist, purchases, { country: q.get('country'), region: q.get('region'), tz }, from);
  send(res, 200, { from, tz, stats });
});
