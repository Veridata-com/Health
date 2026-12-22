/**
 * The owner's dashboard at /trynunioadminlogin. Everything here is
 * anonymous: daily visitor codes, countries and button names, no emails.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { Stats } from '../../server/stats';
import { Nunio, Wordmark } from '../shared/Nunio';
import { flagOf } from '../shared/countries';

const RANGES = [
  ['24h', '24 hours'],
  ['7d', '7 days'],
  ['30d', '30 days'],
  ['90d', '90 days'],
  ['all', 'All time'],
] as const;

const BUTTONS: Record<string, string> = {
  hero_reveal: 'Landing: Reveal my life expectancy',
  hero_waitlist: 'Landing: Sign up for app waitlist',
  nav: 'Top bar: Take the quiz',
  feature_number: 'Landing: Find out mine',
  band_waitlist: 'Landing: Join the app waitlist (yellow section)',
  finale: 'Landing bottom: Reveal my life expectancy',
  roadmap_step2: 'Old landing: roadmap quiz button',
  roadmap_end: 'Old landing: roadmap end',
  results_jump: 'Results: What could change it?',
  unlock_paywall: 'Results: Unlock report button',
  unlock_sticky: 'Results: Sticky unlock bar',
  instagram_nav: 'Instagram: top bar',
  instagram_footer: 'Instagram: footer',
  instagram_night: 'Instagram: landing night section',
  instagram_roadmap_end: 'Instagram: old landing roadmap end',
  instagram_results: 'Instagram: results page',
};

const SOURCES: Record<string, string> = {
  hero_waitlist: 'Landing hero button',
  band_waitlist: 'Landing yellow app section',
  roadmap_end: 'Old landing roadmap end',
  results_gate: 'Pop-up before the result',
  results_inline: 'Results page form',
};

const QUESTIONS: Record<string, string> = {
  age: 'Age',
  sex: 'Sex',
  country: 'Country',
  height: 'Height',
  weight: 'Weight',
  sleepHours: 'Sleep',
  vigorousDays: 'Hard exercise days',
  vigorousMinutes: 'Hard exercise minutes',
  moderateDays: 'Moderate exercise days',
  moderateMinutes: 'Moderate minutes',
  walkingDays: 'Walking days',
  walkingMinutes: 'Walking minutes',
  fitnessSource: 'Knows VO2max?',
  vo2max: 'VO2max',
  fruitVeg: 'Fruit and veg',
  carKm: 'Car km',
  motorbike: 'Motorbike?',
  motoKm: 'Motorbike km',
  smoking: 'Smoking',
  quitYears: 'Years since quitting',
  alcohol: 'Alcohol',
  drinksPerWeek: 'Drinks a week',
};

const nf = new Intl.NumberFormat('en-US');
const pct = (v: number) => (v > 0 && v < 0.001 ? '<0.1%' : `${(v * 100).toFixed(v >= 0.1 ? 0 : 1)}%`);
const money = (cents: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
const secs = (s: number | null) => (s == null ? '–' : s >= 60 ? `${Math.floor(s / 60)}m ${String(Math.round(s % 60)).padStart(2, '0')}s` : `${Math.round(s)}s`);
const cname = (c: string) => (c === 'XX' ? 'Unknown' : (new Intl.DisplayNames(['en'], { type: 'region' }).of(c) ?? c));

function Login({ onIn }: { onIn: () => void }) {
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    const r = await fetch('/api/admin/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: pw }) });
    setBusy(false);
    if (r.ok) onIn();
    else setErr(((await r.json().catch(() => ({}))) as { error?: string }).error ?? 'Could not log in.');
  };
  return (
    <div className="ad-login">
      <form className="ad-login-card" onSubmit={submit}>
        <Nunio pose="curious" width={150} />
        <h1>Nunio dashboard</h1>
        <p>Owner only. Enter the admin password.</p>
        <input className="field" type="password" autoComplete="current-password" autoCapitalize="off" autoCorrect="off" spellCheck={false} placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus />
        <button className="btn btn-lg btn-block btn-night" disabled={busy || !pw}>
          {busy ? 'Checking…' : 'Log in'}
        </button>
        {err ? (
          <p className="ad-err" role="alert">
            {err}
          </p>
        ) : null}
      </form>
    </div>
  );
}

function Tile({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: boolean }) {
  return (
    <div className={`ad-tile ${accent ? 'accent' : ''}`}>
      <span className="ad-tile-label">{label}</span>
      <strong className="tnum">{value}</strong>
      {sub ? <span className="ad-tile-sub">{sub}</span> : null}
    </div>
  );
}

function Panel({ title, note, children, wide }: { title: string; note?: string; children: ReactNode; wide?: boolean }) {
  return (
    <section className={`ad-panel ${wide ? 'wide' : ''}`}>
      <header>
        <h2>{title}</h2>
        {note ? <p>{note}</p> : null}
      </header>
      {children}
    </section>
  );
}

/** Vertical bars with a hover readout; one series, one colour. */
function Bars({ data, color = '#6113cb', height = 120, label }: { data: { key: string; value: number; tip: string }[]; color?: string; height?: number; label: (k: string, i: number) => string | null }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="ad-bars" onMouseLeave={() => setHover(null)}>
      <div className="ad-bars-plot" style={{ height }}>
        {data.map((d, i) => (
          <div key={d.key} className="ad-bar-hit" onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={0} aria-label={d.tip}>
            <span className="ad-bar" style={{ height: `${(d.value / max) * 100}%`, background: color, opacity: hover === null || hover === i ? 1 : 0.45, minHeight: d.value ? 3 : 0 }} />
          </div>
        ))}
        {hover !== null ? (
          <div className="ad-tip" style={{ left: `${((hover + 0.5) / data.length) * 100}%` }}>
            {data[hover]!.tip}
          </div>
        ) : null}
      </div>
      <div className="ad-bars-axis">
        {data.map((d, i) => (
          <span key={d.key}>{label(d.key, i)}</span>
        ))}
      </div>
    </div>
  );
}

/** A horizontal bar inside a table cell. */
function Meter({ value, max, color = '#6113cb' }: { value: number; max: number; color?: string }) {
  return (
    <span className="ad-meter">
      <span style={{ width: `${max ? (value / max) * 100 : 0}%`, background: color }} />
    </span>
  );
}

type SortKey = 'visitors' | 'finishes' | 'completion' | 'waitlist' | 'waitlistRate' | 'purchases' | 'conversion';

function Countries({ rows, active, onPick }: { rows: Stats['countries']; active: string | null; onPick: (c: string | null) => void }) {
  const [sort, setSort] = useState<SortKey>('visitors');
  const sorted = useMemo(() => [...rows].sort((a, b) => (b[sort] as number) - (a[sort] as number)), [rows, sort]);
  const max = Math.max(1, ...rows.map((r) => r.visitors));
  const th = (k: SortKey, label: string) => (
    <th>
      <button className={sort === k ? 'on' : ''} onClick={() => setSort(k)}>
        {label}
        {sort === k ? ' ↓' : ''}
      </button>
    </th>
  );
  if (!rows.length) return <p className="ad-empty">No visits in this range yet.</p>;
  return (
    <div className="ad-table-wrap">
      <table className="ad-table">
        <thead>
          <tr>
            <th>Country</th>
            {th('visitors', 'Visitors')}
            {th('finishes', 'Finished quiz')}
            {th('completion', 'Completion')}
            {th('waitlist', 'Waitlist')}
            {th('waitlistRate', 'Waitlist rate')}
            {th('purchases', 'Paid')}
            {th('conversion', 'Paid / finished')}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <tr key={r.country} className={active === r.country ? 'on' : ''} onClick={() => onPick(active === r.country ? null : r.country)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onPick(active === r.country ? null : r.country)}>
              <td>
                <span className="flag">{flagOf(r.country === 'GR' ? 'EL' : r.country === 'GB' ? 'UK' : r.country)}</span> {cname(r.country)}
              </td>
              <td className="tnum">
                <span className="ad-num-bar">
                  {nf.format(r.visitors)}
                  <Meter value={r.visitors} max={max} />
                </span>
              </td>
              <td className="tnum">{nf.format(r.finishes)}</td>
              <td className="tnum">{r.starts ? pct(r.completion) : '–'}</td>
              <td className="tnum">{nf.format(r.waitlist)}</td>
              <td className="tnum">{r.visitors ? pct(r.waitlistRate) : '–'}</td>
              <td className="tnum">{nf.format(r.purchases)}</td>
              <td className="tnum">{r.finishes ? pct(r.conversion) : '–'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ListBars({ rows, color }: { rows: { label: string; value: number; extra?: string }[]; color?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="ad-empty">Nothing yet.</p>;
  return (
    <ul className="ad-list">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="ad-list-top">
            <span>{r.label}</span>
            <strong className="tnum">
              {nf.format(r.value)}
              {r.extra ? <em>{r.extra}</em> : null}
            </strong>
          </div>
          <Meter value={r.value} max={max} color={color} />
        </li>
      ))}
    </ul>
  );
}

export function Admin() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [range, setRange] = useState('30d');
  const [country, setCountry] = useState<string | null>(null);
  const [region, setRegion] = useState<string | null>(null);
  const [data, setData] = useState<{ stats: Stats; from: string; tz: string } | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const q = new URLSearchParams({ range, tz });
    if (country) q.set('country', country);
    if (region) q.set('region', region);
    const r = await fetch(`/api/admin/stats?${q}`);
    setLoading(false);
    if (r.status === 401) return setAuthed(false);
    const json = (await r.json().catch(() => ({}))) as { stats?: Stats; from?: string; tz?: string; error?: string };
    if (!r.ok || !json.stats) return setError(json.error ?? 'Could not load the numbers.');
    setAuthed(true);
    setData({ stats: json.stats, from: json.from!, tz: json.tz! });
  }, [range, country, region, tz]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!authed) return;
    const id = window.setInterval(() => void load(), 60_000);
    return () => clearInterval(id);
  }, [authed, load]);

  if (authed === false) return <Login onIn={() => void load()} />;
  if (!data) return <div className="ad-loading">{error || 'Loading…'}</div>;

  const s = data.stats;
  const t = s.totals;
  const dayLabel = (d: string, i: number, n: number) => ((n <= 7 || i % Math.ceil(n / 4) === 0) && (n <= 7 || i < n - Math.ceil(n / 8)) ? new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : null);
  const funnelMax = Math.max(1, s.funnel[0]!.count);

  return (
    <div className="ad">
      <header className="ad-head">
        <div className="ad-brand">
          <Wordmark />
          <span className="ad-badge">Dashboard</span>
        </div>
        <div className="ad-filters">
          <div className="ad-seg" role="group" aria-label="Time range">
            {RANGES.map(([k, label]) => (
              <button key={k} className={range === k ? 'on' : ''} onClick={() => setRange(k)}>
                {label}
              </button>
            ))}
          </div>
          <select
            className="ad-select"
            value={country ?? ''}
            onChange={(e) => {
              setCountry(e.target.value || null);
              setRegion(null);
            }}
            aria-label="Country"
          >
            <option value="">All countries</option>
            {s.countries.map((c) => (
              <option key={c.country} value={c.country}>
                {cname(c.country)} ({c.visitors})
              </option>
            ))}
          </select>
          {country && s.regions.length > 1 ? (
            <select className="ad-select" value={region ?? ''} onChange={(e) => setRegion(e.target.value || null)} aria-label="Region">
              <option value="">All regions</option>
              {s.regions.map((r) => (
                <option key={r.region} value={r.region}>
                  {r.region} ({r.visitors})
                </option>
              ))}
            </select>
          ) : null}
          <button className="ad-ghost" onClick={() => void load()} disabled={loading}>
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
          <button
            className="ad-ghost"
            onClick={async () => {
              await fetch('/api/admin/logout', { method: 'POST' });
              setAuthed(false);
            }}
          >
            Log out
          </button>
        </div>
      </header>

      {country ? (
        <div className="ad-chip-row">
          <span className="ad-chip">
            {flagOf(country === 'GR' ? 'EL' : country === 'GB' ? 'UK' : country)} {cname(country)}
            {region ? ` · ${region}` : ''}
            <button
              aria-label="Clear country filter"
              onClick={() => {
                setCountry(null);
                setRegion(null);
              }}
            >
              ×
            </button>
          </span>
        </div>
      ) : null}
      {error ? <p className="ad-err">{error}</p> : null}

      <div className="ad-tiles">
        <Tile label="Unique visitors" value={nf.format(t.visitors)} sub="Counted once a day" />
        <Tile label="Started the quiz" value={nf.format(t.quizStarts)} sub={`${pct(s.rates.visitToStart)} of visitors`} />
        <Tile label="Finished the quiz" value={pct(t.completion)} sub={`${nf.format(t.quizFinishes)} ${t.quizFinishes === 1 ? 'person' : 'people'}`} />
        <Tile label="Median quiz time" value={secs(t.quizSeconds.median)} sub={t.quizSeconds.p25 != null ? `Middle half ${secs(t.quizSeconds.p25)} to ${secs(t.quizSeconds.p75)}` : 'No finishes yet'} />
        <Tile label="Waitlist signups" value={nf.format(t.waitlist)} sub={`${pct(s.rates.visitToWaitlist)} of visitors`} />
        <Tile label="Paid reports" value={nf.format(t.purchases)} sub={`${pct(s.rates.finishToPurchase)} of finishers`} accent />
        <Tile label="Revenue" value={money(t.revenueCents)} sub={`${nf.format(t.checkoutStarts)} opened checkout`} accent />
      </div>

      <div className="ad-grid">
        <Panel title="Funnel" note="Unique people at each step. Percent is of the step before.">
          <ol className="ad-funnel">
            {s.funnel.map((f, i) => (
              <li key={f.step}>
                <div className="ad-list-top">
                  <span>{f.step}</span>
                  <strong className="tnum">
                    {nf.format(f.count)}
                    {i > 0 ? <em>{s.funnel[i - 1]!.count ? pct(f.count / s.funnel[i - 1]!.count) : '–'}</em> : null}
                  </strong>
                </div>
                <Meter value={f.count} max={funnelMax} color={i === s.funnel.length - 1 ? '#12a77a' : '#6113cb'} />
              </li>
            ))}
          </ol>
          <div className="ad-mini-stats">
            <span>
              Pop-up before result: <strong>{pct(s.rates.gateSignupRate)}</strong> signed up ({t.gateSignups} of {t.gateShown})
            </span>
            <span>
              Share cards made: <strong>{nf.format(t.shares)}</strong>
            </span>
            <span>
              Instagram clicks: <strong>{nf.format(t.instagram)}</strong>
            </span>
          </div>
        </Panel>

        <Panel title="Over time" note={`Per day, ${data.tz}. Hover a bar for the number.`}>
          <div className="ad-multiples">
            {(
              [
                ['visitors', 'Visitors', '#6113cb'],
                ['finishes', 'Finished quiz', '#6113cb'],
                ['waitlist', 'Waitlist signups', '#6113cb'],
                ['purchases', 'Paid reports', '#12a77a'],
              ] as const
            ).map(([k, label, color]) => (
              <div key={k}>
                <h3>
                  {label} <span className="tnum">{nf.format(s.daily.reduce((sum, d) => sum + d[k], 0))}</span>
                </h3>
                <Bars
                  data={s.daily.map((d) => ({ key: d.date, value: d[k], tip: `${new Date(`${d.date}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}: ${nf.format(d[k])}` }))}
                  color={color}
                  height={70}
                  label={(d, i) => dayLabel(d, i, s.daily.length)}
                />
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Countries" note="Click a row to filter the whole dashboard to that country." wide>
          <Countries
            rows={s.countries}
            active={country}
            onPick={(c) => {
              setCountry(c);
              setRegion(null);
            }}
          />
          {country && s.regions.length ? (
            <div className="ad-regions">
              <h3>Regions in {cname(country)}</h3>
              <ListBars rows={s.regions.map((r) => ({ label: r.region, value: r.visitors, extra: `${r.finishes} finished · ${r.purchases} paid` }))} />
            </div>
          ) : null}
        </Panel>

        <Panel title="Buttons" note="Unique people who clicked, with total clicks.">
          <ListBars rows={s.buttons.map((b) => ({ label: BUTTONS[b.button] ?? b.button, value: b.unique, extra: `${nf.format(b.clicks)} clicks` }))} />
        </Panel>

        <Panel title="Waitlist signups by place">
          <ListBars rows={s.waitlistSources.map((w) => ({ label: SOURCES[w.source] ?? w.source, value: w.count }))} color="#12a77a" />
          <h3 className="ad-sub">Latest signups</h3>
          {s.recentSignups.length ? (
            <ul className="ad-recent">
              {s.recentSignups.map((r, i) => (
                <li key={i}>
                  <span className="tnum">{new Date(r.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                  <span>{SOURCES[r.source] ?? r.source}</span>
                  <span>{cname(r.country)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="ad-empty">No signups yet.</p>
          )}
        </Panel>

        <Panel title="Where people stop in the quiz" note="Unique people who answered each question." wide>
          <Bars
            data={s.dropoff.map((d) => ({ key: String(d.index), value: d.visitors, tip: `${d.index + 1}. ${QUESTIONS[d.question] ?? d.question}: ${nf.format(d.visitors)} ${d.visitors === 1 ? 'person' : 'people'}` }))}
            height={140}
            label={(_, i) => String(i + 1)}
          />
        </Panel>

        <Panel title="Time of day" note={`When people first visit, ${data.tz}.`}>
          <Bars data={s.hourly.map((v, h) => ({ key: String(h), value: v, tip: `${String(h).padStart(2, '0')}:00 to ${String(h).padStart(2, '0')}:59: ${nf.format(v)} visitors` }))} height={110} label={(_, h) => (h % 6 === 0 ? `${String(h).padStart(2, '0')}:00` : null)} />
        </Panel>

        <Panel title="Devices and sources">
          <ListBars rows={s.devices.map((d) => ({ label: d.device[0]!.toUpperCase() + d.device.slice(1), value: d.visitors }))} />
          <h3 className="ad-sub">Came from</h3>
          <ListBars rows={s.referrers.map((r) => ({ label: r.source, value: r.visitors }))} />
        </Panel>
      </div>
      <p className="ad-foot">
        Anonymous by design: no cookies for visitors, no IP addresses, no emails shown here. A visitor is counted once a day, so someone who comes back tomorrow counts again. Updates every minute.
      </p>
    </div>
  );
}
