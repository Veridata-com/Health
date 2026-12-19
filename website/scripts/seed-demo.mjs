// Fills the local .data/ store with made-up visits, for previewing the
// dashboard on your own machine. It never touches Supabase.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { SITE } from './aliases.mjs';

const dir = process.env.LOCAL_STORE ?? path.join(SITE, '.data');
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const pick = (pairs) => {
  let r = rnd() * pairs.reduce((s, [, w]) => s + w, 0);
  for (const [v, w] of pairs) if ((r -= w) <= 0) return v;
  return pairs[0][0];
};
const countries = [['NL', 30, ['NH', 'ZH', 'UT', 'NB']], ['US', 24, ['CA', 'NY', 'TX', 'FL']], ['UK', 12, ['ENG', 'SCT']], ['DE', 10, ['BE', 'BY', 'NW']], ['BE', 6, ['VLG', 'BRU']], ['FR', 5, ['IDF']], ['CA', 5, ['ON', 'BC']], ['ES', 4, ['MD']], ['IN', 4, ['MH']]];
const iso = (c) => (c === 'UK' ? 'GB' : c);
const qs = ['age', 'sex', 'country', 'height', 'weight', 'sleepHours', 'vigorousDays', 'moderateDays', 'walkingDays', 'walkingMinutes', 'fitnessSource', 'fruitVeg', 'carKm', 'motorbike', 'smoking', 'alcohol', 'drinksPerWeek'];
const events = [];
const waitlist = [];
const purchases = [];
const now = Date.now();
for (let v = 0; v < 1400; v++) {
  const [c, , regions] = pick(countries.map((x) => [x, x[1]]));
  const region = regions[Math.floor(rnd() * regions.length)];
  const day = Math.floor(Math.pow(rnd(), 0.7) * 30);
  const hour = pick([[8, 2], [12, 4], [19, 6], [21, 7], [23, 3], [2, 1]]);
  let t = now - day * 86400000 - ((now / 3600000) % 24) * 3600000 + hour * 3600000 + rnd() * 3600000;
  if (t > now) t -= 86400000;
  const visitor = `demo${v}`;
  const device = pick([['phone', 68], ['desktop', 26], ['tablet', 6]]);
  const ev = (name, extra = {}) => events.push({ created_at: new Date((t += 4000 + rnd() * 9000)).toISOString(), visitor, name, page: null, button: extra.button ?? null, device, referrer: extra.referrer ?? null, country: iso(c), region, props: extra.props ?? {} });
  ev('page_view', { referrer: pick([[null, 5], ['instagram.com', 4], ['l.instagram.com', 2], ['google.com', 2], ['t.co', 1]]) });
  const wantsWaitlist = rnd() < 0.06;
  if (wantsWaitlist) {
    ev('cta_click', { button: 'hero_waitlist' });
    waitlist.push({ created_at: new Date(t).toISOString(), email: `${visitor}@example.com`, source: 'hero_waitlist', country: iso(c), region });
  }
  if (rnd() > (c === 'US' ? 0.62 : 0.55)) continue;
  ev('cta_click', { button: pick([['hero_reveal', 8], ['nav', 1], ['roadmap_step2', 1]]) });
  ev('quiz_start');
  const start = t;
  let quit = false;
  for (let i = 0; i < qs.length; i++) {
    if (rnd() < 0.022) {
      quit = true;
      break;
    }
    ev('quiz_step', { props: { index: i, question: qs[i] } });
  }
  if (quit) continue;
  ev('quiz_finish', { props: { duration: Math.round((t - start) / 1000) } });
  ev('result_view');
  ev('gate_shown');
  if (rnd() < 0.17) waitlist.push({ created_at: new Date(t).toISOString(), email: `${visitor}g@example.com`, source: 'results_gate', country: iso(c), region });
  if (rnd() < 0.12) ev('share_download', { props: { method: device === 'desktop' ? 'download' : 'share' } });
  if (rnd() < 0.05) ev('instagram_click', { button: 'results' });
  if (rnd() < (c === 'US' ? 0.16 : c === 'NL' ? 0.11 : 0.08)) {
    ev('checkout_start', { button: pick([['paywall', 3], ['sticky', 1]]) });
    if (rnd() < 0.62) purchases.push({ created_at: new Date(t + 60000).toISOString(), stripe_session: `cs_demo_${v}`, amount: 499, currency: 'usd', country: iso(c), region, visitor });
  }
}
const byTime = (a, b) => a.created_at.localeCompare(b.created_at);
mkdirSync(dir, { recursive: true });
writeFileSync(path.join(dir, 'events.json'), JSON.stringify(events.sort(byTime)));
writeFileSync(path.join(dir, 'waitlist.json'), JSON.stringify(waitlist.sort(byTime)));
writeFileSync(path.join(dir, 'purchases.json'), JSON.stringify(purchases.sort(byTime)));
console.log(`Demo data: ${events.length} events, ${waitlist.length} signups, ${purchases.length} purchases in ${dir}`);
