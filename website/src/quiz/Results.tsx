/**
 * The results page. Free: the number, with its range, and a share card.
 * Paid ($4.99, once): every change ranked by years and the lifetime chance
 * of each cause of death. The waitlist asks once, in a pop-up, first.
 */
import { useEffect, useRef, useState } from 'react';
import { post, track, utm } from '../shared/api';
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, LAUNCH, priceFor } from '../shared/brand';
import { InstagramIcon, SupportLink } from '../shared/Chrome';
import { Nunio, Wordmark } from '../shared/Nunio';
import { Gauge } from '../shared/Snippets';
import { onWaitlist, ResultsGate, WaitlistForm } from '../shared/Waitlist';
import { countryName, t } from './content';
import { href, num, S } from '../shared/i18n';
import type { Answers } from './content';
import { ShareSection } from './ShareSection';
import { gateSeen, loadReport, markGateSeen, saveReport } from './storage';
import type { FreeResult, PaidResult } from './types';

const fmt = (n: number) => num(Math.round(n * 10) / 10, 1);
const DAYS_PER_YEAR = 365.25;
const toDays = (years: number) => Math.round(years * DAYS_PER_YEAR);
/** A gain of a year or more reads in years; a smaller one in days, which says more than "+0.2 years". */
const gain = (years: number, short = false) =>
  years >= 1 ? (short ? S.results.gainYrs(fmt(years)) : S.results.gainYears(fmt(years))) : S.results.gainDays(Math.max(1, toDays(years)));
/** The number and its unit apart, for the report's large figures. */
const gainParts = (years: number): [string, string] => {
  if (years >= 1) return [fmt(years), S.results.yrsUnit];
  const d = Math.max(1, toDays(years));
  return [num(d), S.results.dayUnit(d)];
};
const gainRange = (lo: number, hi: number) => (hi >= 1 ? S.results.rangeYears(fmt(lo), fmt(hi)) : S.results.rangeDays(toDays(lo), toDays(hi)));

function useCountUp(target: number, from: number, run: boolean, ms = 1800) {
  const [v, setV] = useState(from);
  useEffect(() => {
    if (!run) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setV(target);
      return;
    }
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / ms);
      const e = 1 - Math.pow(1 - p, 3);
      setV(from + (target - from) * e);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, from, run, ms]);
  return v;
}

function Burst() {
  const colors = ['#ccc3ff', '#719def', '#77dbff', '#00b3c2', '#56ecb5', '#70b445', '#e6cf3a', '#d98b09', '#ffb78b'];
  return (
    <div className="burst" aria-hidden>
      {Array.from({ length: 18 }, (_, i) => {
        const a = (i / 18) * Math.PI * 2;
        const d = 120 + (i % 3) * 40;
        return <span key={i} style={{ background: colors[i % colors.length], ['--x' as string]: `${Math.cos(a) * d}px`, ['--y' as string]: `${Math.sin(a) * d * 0.7}px`, ['--r' as string]: `${i * 40}deg` }} />;
      })}
    </div>
  );
}

function Check() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Lock() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" fill="currentColor" />
      <path d="M8 10.5V8a4 4 0 018 0v2.5" stroke="currentColor" strokeWidth="2.6" />
    </svg>
  );
}

/** Grey bars in place of hidden names, of a length that hints nothing. */
const HIDDEN = S.results.hidden;
const HIDDEN_CAUSES = S.results.hiddenCauses;

function Paywall({ result, onUnlock, busy, error }: { result: FreeResult; onUnlock: () => void; busy: boolean; error: string | null }) {
  const PRICE = priceFor(result.country);
  const { teaser } = result;
  const hasGain = teaser.topGain >= 0.1;
  return (
    <section className="pw" id="report" aria-labelledby="pw-title">
      <div className="pw-head">
        <p className="pw-eyebrow">
          <Lock /> {S.results.fullReport}
        </p>
        {hasGain ? (
          <h2 id="pw-title" className="display">
            {S.results.oneChangeA}
            <em className="tnum">{S.results.oneChangeYears(gain(teaser.topGain))}</em>
          </h2>
        ) : (
          <h2 id="pw-title" className="display">
            {S.results.dieOfA}
            <em>{S.results.dieOfLikely}</em>
            {S.results.dieOfB}
          </h2>
        )}
        <p className="pw-sub">{hasGain ? S.results.foundChanges(teaser.changes) : S.results.onTarget}</p>
      </div>

      <div className="pw-preview" aria-hidden>
        {teaser.gains.length ? (
          <div className="pw-block">
            <p className="pw-label">{S.results.rankedLabel}</p>
            {teaser.gains.slice(0, 3).map((g, i) => (
              <div className="pw-row" key={i}>
                <span className="pw-rank">{i + 1}</span>
                <span className="blurred pw-name">{HIDDEN[i]}</span>
                <span className="pw-gain tnum">{S.results.yrs(gain(g, true))}</span>
              </div>
            ))}
          </div>
        ) : null}
        <div className="pw-block">
          <p className="pw-label">{S.results.passAway}</p>
          {teaser.causeShares.slice(0, 3).map((s, i) => (
            <div className="pw-row cause" key={i}>
              <span className="pw-rank red">{i + 1}</span>
              <span className="blurred pw-name">{HIDDEN_CAUSES[i]}</span>
              <span className="pw-pct tnum">{Math.round(s)}%</span>
              <span className="pw-bar">
                <span style={{ width: `${Math.min(100, s * 3)}%` }} />
              </span>
            </div>
          ))}
        </div>
        <div className="pw-fade" />
      </div>

      <ul className="pw-list">
        <li>
          <Check /> {S.results.list1}
        </li>
        <li>
          <Check /> {S.results.list2(teaser.causes)}
        </li>
        <li>
          <Check /> {S.results.list3}
        </li>
        <li>
          <Check /> {S.results.list4}
        </li>
      </ul>

      <button className="btn btn-lg btn-block btn-teal pw-cta" onClick={onUnlock} disabled={busy}>
        {busy ? S.results.opening : hasGain ? S.results.unlockYears(gain(teaser.topGain), PRICE) : S.results.unlockReport(PRICE)}
      </button>
      {error ? (
        <p className="pw-error" role="alert">
          {error}
        </p>
      ) : null}
      <p className="pw-trust">
        <Lock /> {S.results.trust(PRICE)}
      </p>
    </section>
  );
}

function Report({ report, result }: { report: PaidResult; result: FreeResult }) {
  const max = Math.max(...report.causes.map((c) => c.p50), 0.01);
  return (
    <section className="report" id="report" aria-labelledby="rp-title">
      <p className="pw-eyebrow teal">
        <Check /> {S.results.fullReport}
      </p>
      <h2 id="rp-title" className="display">
        {S.results.mostA}
        <em>{S.results.most}</em>
        {S.results.mostB}
      </h2>
      {report.levers.length ? (
        <ol className="levers">
          {report.levers.map((l, i) => (
            <li key={l.factor} className={i === 0 ? 'top' : ''}>
              <span className="lv-rank">{i + 1}</span>
              <div className="lv-text">
                <strong>{t(`factors.${l.factor}.lever`)}</strong>
                <span>{S.results.leverRange(gainRange(l.gain.p10, l.gain.p90), l.grade)}</span>
              </div>
              <span className="lv-gain tnum">
                +{gainParts(l.gain.p50)[0]}
                <small> {gainParts(l.gain.p50)[1]}</small>
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="report-none">{t('results.noLevers')}</p>
      )}

      <h2 className="display" style={{ marginTop: 40 }}>
        {S.results.shortA}
        <em>{S.results.short}</em>
      </h2>
      <p className="report-sub">{S.results.reportSub(result.country === 'XX' ? S.results.worldwide : S.results.inCountry(countryName(result.country)))}</p>
      <ol className="causes">
        {report.causes
          .filter((c) => c.p50 >= 0.005)
          .map((c) => (
            <li key={c.cause}>
              <div className="cz-top">
                <strong>{t(`causes.${c.cause}`)}</strong>
                <span className="tnum">{Math.round(c.p50 * 100)}%</span>
              </div>
              <div className="cz-bar">
                <span style={{ width: `${(c.p50 / max) * 100}%` }} />
              </div>
              <span className="cz-range tnum">
                {Math.round(c.p10 * 100) === Math.round(c.p90 * 100) ? S.results.about(Math.round(c.p50 * 100)) : S.results.range(Math.round(c.p10 * 100), Math.round(c.p90 * 100))}
              </span>
            </li>
          ))}
      </ol>
      <p className="report-fine">{t('results.disclaimer1')} {t('results.disclaimer2')}</p>
    </section>
  );
}

export function Results({ result, answers, onRestart }: { result: FreeResult; answers: Answers; onRestart: () => void }) {
  const [gate, setGate] = useState(() => !gateSeen() && !onWaitlist());
  const [report, setReport] = useState<PaidResult | null>(loadReport);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sticky, setSticky] = useState(false);
  const heroRef = useRef<HTMLElement>(null);
  const target = Math.round(result.lifeExpectancy.p50);
  const reveal = !gate;
  const shown = useCountUp(target, result.age, reveal);
  const finished = Math.round(shown) === target;
  const above = result.lifeExpectancy.p50 >= result.national;

  useEffect(() => {
    track('result_view', { paid: !!report });
  }, []);

  // Back from Stripe: check the payment and fetch the report.
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const session = params.get('paid');
    const cancelled = params.has('cancelled');
    if (cancelled) history.replaceState(null, '', href('/quiz'));
    if (!session) return;
    setBusy(true);
    post<{ report: PaidResult }>('/api/unlock', { answers, sessionId: session })
      .then((r) => {
        saveReport(r.report);
        setReport(r.report);
        setGate(false);
        track('report_view');
        history.replaceState(null, '', href('/quiz'));
        window.setTimeout(() => document.getElementById('report')?.scrollIntoView({ behavior: 'smooth' }), 400);
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setBusy(false));
  }, []);

  useEffect(() => {
    const el = heroRef.current;
    if (!el || report) return;
    const io = new IntersectionObserver(([e]) => setSticky(!e!.isIntersecting && !!e!.boundingClientRect && e!.boundingClientRect.top < 0), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, [report, gate]);

  const unlock = async (from: string) => {
    track('checkout_start', { button: from });
    setBusy(true);
    setError(null);
    try {
      const r = await post<{ url: string }>('/api/checkout', { answers, utm: utm() });
      window.location.href = r.url;
    } catch (e) {
      setError(e instanceof Error ? e.message : S.results.checkoutFailed);
      setBusy(false);
    }
  };

  return (
    <div className="rs">
      <header className="rs-top">
        <a href={href('/')} aria-label={S.home}>
          <Wordmark />
        </a>
        <span className="rs-top-right">
          <SupportLink where="results" />
          <button className="link-btn rs-retake" onClick={onRestart}>
            {S.results.retake}
          </button>
        </span>
      </header>

      <main>
        <section className={`rs-hero ${gate ? 'veiled' : ''}`} ref={heroRef} aria-live="polite">
          <div className="rs-nunio">
            {finished ? <Burst /> : null}
            <div className={`bubble tail-down rs-bubble ${finished ? 'show' : ''}`}>{above ? t('nunio.result.good') : t('nunio.result.gentle')}</div>
            <Nunio pose={finished ? (above ? 'proud' : 'gentle') : 'curious'} width={170} />
          </div>
          <p className="rs-label">{S.results.label}</p>
          <Gauge value={shown} from={result.age} size={300} color="#6113cb">
            <span className="rs-big tnum">~{Math.round(shown)}</span>
            <span className="rs-years">{S.results.years}</span>
          </Gauge>
          <p className={`rs-range tnum ${finished ? 'show' : ''}`}>
            {Math.round(result.lifeExpectancy.p10) === Math.round(result.lifeExpectancy.p90)
              ? S.results.likely(fmt(result.lifeExpectancy.p10), fmt(result.lifeExpectancy.p90))
              : S.results.likely(String(Math.round(result.lifeExpectancy.p10)), String(Math.round(result.lifeExpectancy.p90)))}
          </p>
          <p className="rs-note">{S.results.note}</p>
          <a className="rs-jump" href="#report" onClick={() => track('cta_click', { button: 'results_jump' })}>
            {report ? S.results.seeReport : S.results.whatChanges}
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
              <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </a>
        </section>

        <div className="rs-body">
          {report ? <Report report={report} result={result} /> : <Paywall result={result} onUnlock={() => unlock('paywall')} busy={busy} error={error} />}

          <ShareSection age={target} />

          <section className="rs-mini">
            <div className="rs-mini-card">
              <div className="rs-mini-head">
                <Nunio pose="gift" width={84} />
                <div>
                  <h3>{S.results.appComing}</h3>
                  <p>{S.results.appLaunch(LAUNCH)}</p>
                </div>
              </div>
              <WaitlistForm source="results_inline" compact />
            </div>
            <a className="btn btn-lg btn-block btn-night rs-insta" href={INSTAGRAM_URL} target="_blank" rel="noopener" onClick={() => track('instagram_click', { button: 'results' })}>
              <InstagramIcon /> {S.results.followInsta(INSTAGRAM_HANDLE)}
            </a>
          </section>

          <p className="rs-fine">
            {t('results.disclaimer1')} {t('results.disclaimer2')} {S.results.built}
            {result.country === 'XX' ? '' : S.results.forCountry(countryName(result.country))}.
          </p>
        </div>
      </main>

      {!report && sticky && !gate ? (
        <div className="sticky">
          <div>
            <strong>{result.teaser.topGain >= 0.1 ? S.results.found(gain(result.teaser.topGain)) : S.results.yourCauses}</strong>
            <span>{S.results.stickyPrice(priceFor(result.country))}</span>
          </div>
          <button className="btn btn-teal" onClick={() => unlock('sticky')} disabled={busy}>
            {S.results.unlock}
          </button>
        </div>
      ) : null}

      {gate ? (
        <ResultsGate
          onClose={() => {
            markGateSeen();
            setGate(false);
          }}
        />
      ) : null}
    </div>
  );
}
