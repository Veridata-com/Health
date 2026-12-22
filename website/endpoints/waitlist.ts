/** Adds an email to the app waitlist. The same email twice is fine and stays one row. */
import { db } from '../server/db';
import { geo, HttpError, readJson, route, send, visitor } from '../server/http';

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const SOURCES = new Set(['hero_waitlist', 'band_waitlist', 'roadmap_end', 'results_gate', 'results_inline', 'nav']);

export default route(['POST'], async (req, res) => {
  const body = await readJson<{ email?: string; source?: string; lang?: string; utm?: Record<string, unknown> }>(req, 2000);
  const email = String(body.email ?? '').trim().toLowerCase();
  if (!EMAIL.test(email) || email.length > 254) throw new HttpError(400, 'That email address looks incomplete.');
  const source = SOURCES.has(String(body.source)) ? String(body.source) : 'other';
  const { country, region } = geo(req);
  const lang = body.lang === 'es' ? 'es' : 'en';
  const campaign: Record<string, string> = {};
  for (const k of ['utm_source', 'utm_medium', 'utm_campaign']) {
    const v = body.utm?.[k];
    if (typeof v === 'string' && v) campaign[k] = v.slice(0, 60);
  }
  // The lang column came later: a database set up before it still takes the signup.
  await db()
    .insertIgnore('waitlist', { email, source, country, region, lang }, 'email')
    .catch(() => db().insertIgnore('waitlist', { email, source, country, region }, 'email'));
  // The signup also shows in the event stream, by button, without the email.
  await db()
    .insert('events', { visitor: visitor(req), name: 'waitlist_signup', page: null, button: source, device: null, referrer: null, country, region, props: { source, lang, ...campaign } })
    .catch(() => undefined);
  send(res, 200, { ok: true });
});
