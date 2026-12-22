/** Records one anonymous analytics event. */
import { db, dbReady } from '../server/db';
import { geo, isBot, readJson, route, send, visitor } from '../server/http';

const NAMES = new Set([
  'page_view', 'cta_click', 'quiz_start', 'quiz_step', 'quiz_finish', 'result_view', 'gate_shown', 'gate_closed',
  'waitlist_open', 'waitlist_signup', 'share_download', 'checkout_start', 'report_view', 'instagram_click', 'support_click',
]);

const short = (v: unknown, n = 60) => (typeof v === 'string' ? v.slice(0, n) : null);

export default route(['POST'], async (req, res) => {
  if (isBot(req) || !dbReady()) return send(res, 204, {});
  const body = await readJson<{ name?: string; page?: string; device?: string; referrer?: string; props?: Record<string, unknown> }>(req, 4000);
  if (!body.name || !NAMES.has(body.name)) return send(res, 400, { error: 'Unknown event' });
  // Keep only small flat values.
  const props: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(body.props ?? {}).slice(0, 8)) {
    if (typeof v === 'number' || typeof v === 'boolean') props[k.slice(0, 24)] = v;
    else if (typeof v === 'string') props[k.slice(0, 24)] = v.slice(0, 60);
  }
  const { country, region } = geo(req);
  await db().insert('events', {
    visitor: visitor(req),
    name: body.name,
    page: short(body.page, 40),
    button: short(props.button),
    device: ['phone', 'tablet', 'desktop'].includes(String(body.device)) ? body.device : null,
    referrer: short(body.referrer, 80),
    country,
    region,
    props,
  });
  send(res, 204, {});
});
