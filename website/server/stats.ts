/**
 * Turns raw rows into the dashboard's numbers. Pure, so it can be tested
 * and run the same way locally and on Vercel. People are counted once per
 * metric by their anonymous daily visitor code.
 */
import type { Row } from './db';

export interface Filter {
  country?: string | null;
  region?: string | null;
  tz: string;
}

interface Event {
  created_at: string;
  visitor: string;
  name: string;
  button: string | null;
  country: string | null;
  region: string | null;
  device: string | null;
  referrer: string | null;
  props: Record<string, unknown> | null;
}

const pct = (a: number, b: number) => (b > 0 ? a / b : 0);

function quantile(sorted: number[], q: number): number | null {
  if (!sorted.length) return null;
  const i = (sorted.length - 1) * q;
  const lo = Math.floor(i);
  const hi = Math.ceil(i);
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (i - lo);
}

function local(iso: string, tz: string): { date: string; hour: number } {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(iso));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
  return { date: `${get('year')}-${get('month')}-${get('day')}`, hour: Number(get('hour')) % 24 };
}

class Uniq {
  private m = new Map<string, Set<string>>();
  add(key: string, visitor: string) {
    let s = this.m.get(key);
    if (!s) this.m.set(key, (s = new Set()));
    s.add(visitor);
  }
  count(key: string) {
    return this.m.get(key)?.size ?? 0;
  }
  keys() {
    return [...this.m.keys()];
  }
}

export function computeStats(rawEvents: Row[], rawWaitlist: Row[], rawPurchases: Row[], filter: Filter, fromIso: string) {
  const match = (r: { country?: unknown; region?: unknown }) =>
    (!filter.country || r.country === filter.country) && (!filter.region || r.region === filter.region);
  const all = rawEvents as unknown as Event[];
  const events = all.filter(match);
  const waitlist = rawWaitlist.filter(match);
  const purchases = rawPurchases.filter(match);

  const by = new Uniq();
  const durations: number[] = [];
  const buttons = new Map<string, { clicks: number; who: Set<string> }>();
  const steps = new Uniq();
  const stepNames = new Map<number, string>();
  const day = new Map<string, { visitors: Set<string>; finishes: Set<string>; waitlist: number; purchases: number }>();
  const hours = new Array<number>(24).fill(0);
  const hourSeen = new Set<string>();
  const devices = new Uniq();
  const refs = new Uniq();
  const dayOf = (iso: string) => {
    const { date } = local(iso, filter.tz);
    let d = day.get(date);
    if (!d) day.set(date, (d = { visitors: new Set(), finishes: new Set(), waitlist: 0, purchases: 0 }));
    return d;
  };

  for (const e of events) {
    by.add(e.name, e.visitor);
    if (e.name === 'page_view') {
      dayOf(e.created_at).visitors.add(e.visitor);
      const { hour } = local(e.created_at, filter.tz);
      const k = `${e.visitor}|${hour}`;
      if (!hourSeen.has(k)) {
        hourSeen.add(k);
        hours[hour]!++;
      }
      devices.add(e.device ?? 'unknown', e.visitor);
      refs.add(e.referrer || (typeof e.props?.utm_source === 'string' ? `utm: ${e.props.utm_source}` : 'Direct'), e.visitor);
    }
    if (e.name === 'quiz_finish') {
      dayOf(e.created_at).finishes.add(e.visitor);
      const d = Number(e.props?.duration);
      if (Number.isFinite(d) && d > 0 && d < 3600) durations.push(d);
    }
    if (e.name === 'quiz_step') {
      const i = Number(e.props?.index);
      if (Number.isFinite(i)) {
        steps.add(String(i), e.visitor);
        if (typeof e.props?.question === 'string') stepNames.set(i, e.props.question);
      }
    }
    if (e.button && (e.name === 'cta_click' || e.name === 'instagram_click' || e.name === 'checkout_start')) {
      const key = e.name === 'instagram_click' ? `instagram_${e.button}` : e.name === 'checkout_start' ? `unlock_${e.button}` : e.button;
      let b = buttons.get(key);
      if (!b) buttons.set(key, (b = { clicks: 0, who: new Set() }));
      b.clicks++;
      b.who.add(e.visitor);
    }
  }
  for (const w of waitlist) dayOf(String(w.created_at)).waitlist++;
  for (const p of purchases) dayOf(String(p.created_at)).purchases++;

  durations.sort((a, b) => a - b);
  const visitors = by.count('page_view');
  const starts = by.count('quiz_start');
  const finishes = by.count('quiz_finish');
  const results = by.count('result_view');
  const checkouts = by.count('checkout_start');
  const revenueCents = purchases.reduce((s, p) => s + (Number(p.amount) || 0), 0);

  // Every day in the range appears, also days with nothing.
  const daily: { date: string; visitors: number; finishes: number; waitlist: number; purchases: number }[] = [];
  const start = new Date(fromIso);
  const end = new Date();
  const seenDates = new Set<string>();
  for (let t = start.getTime(); t <= end.getTime() + 3_600_000; t += 3_600_000) {
    const { date } = local(new Date(t).toISOString(), filter.tz);
    if (seenDates.has(date)) continue;
    seenDates.add(date);
    const d = day.get(date);
    daily.push({ date, visitors: d?.visitors.size ?? 0, finishes: d?.finishes.size ?? 0, waitlist: d?.waitlist ?? 0, purchases: d?.purchases ?? 0 });
  }

  // Per country, always over all countries so the table can be used to filter.
  const cAll = all.filter((e) => !filter.region);
  const cu = new Uniq();
  for (const e of cAll) cu.add(`${e.country ?? 'XX'}|${e.name}`, e.visitor);
  const countryCodes = new Set<string>();
  for (const e of cAll) countryCodes.add(e.country ?? 'XX');
  for (const w of rawWaitlist) countryCodes.add(String(w.country ?? 'XX'));
  const countries = [...countryCodes]
    .map((c) => {
      const v = cu.count(`${c}|page_view`);
      const s = cu.count(`${c}|quiz_start`);
      const f = cu.count(`${c}|quiz_finish`);
      const w = rawWaitlist.filter((r) => (r.country ?? 'XX') === c).length;
      const p = rawPurchases.filter((r) => (r.country ?? 'XX') === c);
      return {
        country: c,
        visitors: v,
        starts: s,
        finishes: f,
        completion: pct(f, s),
        waitlist: w,
        // One visitor can sign up more than one email; never show more than 100%.
        waitlistRate: pct(Math.min(w, v), v),
        purchases: p.length,
        revenueCents: p.reduce((sum, r) => sum + (Number(r.amount) || 0), 0),
        conversion: pct(p.length, f),
      };
    })
    .sort((a, b) => b.visitors - a.visitors || b.waitlist - a.waitlist);

  // Regions inside the chosen country.
  const regions = filter.country
    ? (() => {
        const ru = new Uniq();
        for (const e of all.filter((x) => x.country === filter.country)) ru.add(`${e.region ?? '?'}|${e.name}`, e.visitor);
        const codes = new Set(all.filter((x) => x.country === filter.country).map((x) => x.region ?? '?'));
        return [...codes]
          .map((r) => ({ region: r, visitors: ru.count(`${r}|page_view`), finishes: ru.count(`${r}|quiz_finish`), purchases: rawPurchases.filter((p) => p.country === filter.country && (p.region ?? '?') === r).length }))
          .sort((a, b) => b.visitors - a.visitors);
      })()
    : [];

  const stepIdx = steps
    .keys()
    .map(Number)
    .sort((a, b) => a - b);

  return {
    totals: {
      visitors,
      quizStarts: starts,
      quizFinishes: finishes,
      resultViews: results,
      completion: pct(finishes, starts),
      quizSeconds: { median: quantile(durations, 0.5), p25: quantile(durations, 0.25), p75: quantile(durations, 0.75) },
      waitlist: waitlist.length,
      gateShown: by.count('gate_shown'),
      gateSignups: waitlist.filter((w) => w.source === 'results_gate').length,
      checkoutStarts: checkouts,
      purchases: purchases.length,
      revenueCents,
      shares: by.count('share_download'),
      instagram: by.count('instagram_click'),
    },
    rates: {
      visitToStart: pct(starts, visitors),
      startToFinish: pct(finishes, starts),
      finishToCheckout: pct(checkouts, finishes),
      checkoutToPurchase: pct(purchases.length, checkouts),
      finishToPurchase: pct(purchases.length, finishes),
      visitToWaitlist: pct(Math.min(waitlist.length, visitors), visitors),
      gateSignupRate: pct(waitlist.filter((w) => w.source === 'results_gate').length, by.count('gate_shown')),
    },
    funnel: [
      { step: 'Visited', count: visitors },
      { step: 'Started quiz', count: starts },
      { step: 'Finished quiz', count: finishes },
      { step: 'Opened checkout', count: checkouts },
      { step: 'Paid', count: purchases.length },
    ],
    daily,
    hourly: hours,
    buttons: [...buttons.entries()].map(([button, b]) => ({ button, clicks: b.clicks, unique: b.who.size })).sort((a, b) => b.unique - a.unique),
    waitlistSources: Object.entries(
      waitlist.reduce<Record<string, number>>((acc, w) => {
        const s = String(w.source ?? 'unknown');
        acc[s] = (acc[s] ?? 0) + 1;
        return acc;
      }, {}),
    )
      .map(([source, count]) => ({ source, count }))
      .sort((a, b) => b.count - a.count),
    dropoff: stepIdx.map((i) => ({ index: i, question: stepNames.get(i) ?? `#${i + 1}`, visitors: steps.count(String(i)) })),
    countries,
    regions,
    devices: devices.keys().map((d) => ({ device: d, visitors: devices.count(d) })).sort((a, b) => b.visitors - a.visitors),
    referrers: refs.keys().map((r) => ({ source: r, visitors: refs.count(r) })).sort((a, b) => b.visitors - a.visitors).slice(0, 10),
    recentSignups: waitlist
      .slice(-15)
      .reverse()
      .map((w) => ({ at: String(w.created_at), source: String(w.source ?? ''), country: String(w.country ?? 'XX') })),
  };
}

export type Stats = ReturnType<typeof computeStats>;
