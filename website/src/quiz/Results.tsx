/**
 * The results page. Free: the number, with its range, and a share card.
 * Paid ($4.99, once): every change ranked by years and the lifetime chance
 * of each cause of death. The waitlist asks once, in a pop-up, first.
 */
import { useEffect, useRef, useState } from 'react';
import { post, track } from '../shared/api';
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, LAUNCH, PRICE } from '../shared/brand';
import { InstagramIcon } from '../shared/Chrome';
import { Nunio, Wordmark } from '../shared/Nunio';
import { Gauge } from '../shared/Snippets';
import { onWaitlist, ResultsGate, WaitlistForm } from '../shared/Waitlist';
import { countryName, t } from './content';
import type { Answers } from './content';
import { ShareSection } from './ShareSection';
import { gateSeen, loadReport, markGateSeen, saveReport } from './storage';
import type { FreeResult, PaidResult } from './types';

const fmt = (n: number) => (Math.round(n * 10) / 10).toFixed(1);
const DAYS_PER_YEAR = 365.25;
const toDays = (years: number) => Math.round(years * DAYS_PER_YEAR);
/** A gain of a year or more reads in years; a smaller one in days, which says more than "+0.2 years". */
const gainUnit = (years: number, short = false): [string, string] => {
  if (years >= 1) return [fmt(years), short ? 'yrs' : 'years'];
  const d = Math.max(1, toDays(years));
  return [String(d), d === 1 ? 'day' : 'days'];
};
const gain = (years: number, short = false) => gainUnit(years, short).join(' ');
const gainRange = (lo: number, hi: number) => (hi >= 1 ? `${fmt(lo)} to ${fmt(hi)} years` : `${toDays(lo)} to ${toDays(hi)} days`);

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
const HIDDEN = ['Hidden change number one', 'Second change', 'A third change here', 'Fourth change', 'Fifth one'];
const HIDDEN_CAUSES = ['Most likely cause hidden', 'Second cause', 'Third cause here', 'Fourth cause', 'Fifth'];

function Paywall({ result, onUnlock, busy, error }: { result: FreeResult; onUnlock: () => void; busy: boolean; error: string | null }) {
  const { teaser } = result;
  const hasGain = teaser.topGain >= 0.1;
  return (
    <section className="pw" id="report" aria-labelledby="pw-title">
      <div className="pw-head">
        <p className="pw-eyebrow">
          <Lock /> Your full report
        </p>
        {hasGain ? (
          <h2 id="pw-title" className="display">
            One change could add <em className="tnum">+{gain(teaser.topGain)}</em>
          </h2>
        ) : (
          <h2 id="pw-title" className="display">
            See what you’re most <em>likely</em> to die of
          </h2>
        )}
        <p className="pw-sub">
          {hasGain
            ? `We found ${teaser.changes} ${teaser.changes === 1 ? 'change' : 'changes'} in your answers that add years for people like you. Unlock which ones, and what you’re most likely to die of.`
            : 'Your habits already meet the targets we model. Unlock your lifetime chance of each cause of death.'}
        </p>
      </div>

      <div className="pw-preview" aria-hidden>
        {teaser.gains.length ? (
          <div className="pw-block">
            <p className="pw-label">Changes ranked by years gained</p>
            {teaser.gains.slice(0, 3).map((g, i) => (
              <div className="pw-row" key={i}>
                <span className="pw-rank">{i + 1}</span>
                <span className="blurred pw-name">{HIDDEN[i]}</span>
                <span className="pw-gain tnum">+{gain(g, true)}</span>
              </div>
            ))}
          </div>
        ) : null}
        <div className="pw-block">
          <p className="pw-label">How you’re most likely to pass away</p>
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
          <Check /> Every change ranked by the years it adds for you
        </li>
        <li>
          <Check /> Your lifetime chance of {teaser.causes} causes of death
        </li>
        <li>
          <Check /> Ranges and evidence grades for every number
        </li>
        <li>
          <Check /> Pay once. No subscription, no account
        </li>
      </ul>

      <button className="btn btn-lg btn-block btn-teal pw-cta" onClick={onUnlock} disabled={busy}>
        {busy ? 'Opening secure checkout…' : hasGain ? `Unlock my +${gain(teaser.topGain)} · ${PRICE}` : `Unlock my full report · ${PRICE}`}
      </button>
      {error ? (
        <p className="pw-error" role="alert">
          {error}
        </p>
      ) : null}
      <p className="pw-trust">
        <Lock /> Secure payment by Stripe · Apple Pay and Google Pay · One-time {PRICE}
      </p>
    </section>
  );
}

function Report({ report, result }: { report: PaidResult; result: FreeResult }) {
  const max = Math.max(...report.causes.map((c) => c.p50), 0.01);
  return (
    <section className="report" id="report" aria-labelledby="rp-title">
      <p className="pw-eyebrow teal">
        <Check /> Your full report
      </p>
      <h2 id="rp-title" className="display">
        Changes that add the <em>most</em> years
      </h2>
      {report.levers.length ? (
        <ol className="levers">
          {report.levers.map((l, i) => (
            <li key={l.factor} className={i === 0 ? 'top' : ''}>
              <span className="lv-rank">{i + 1}</span>
              <div className="lv-text">
                <strong>{t(`factors.${l.factor}.lever`)}</strong>
                <span>
                  Range {gainRange(l.gain.p10, l.gain.p90)} · Evidence grade {l.grade}
                </span>
              </div>
              <span className="lv-gain tnum">
                +{gainUnit(l.gain.p50, true)[0]} <small>{gainUnit(l.gain.p50, true)[1]}</small>
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="report-none">{t('results.noLevers')}</p>
      )}

      <h2 className="display" style={{ marginTop: 40 }}>
        What could cut it <em>short</em>
      </h2>
      <p className="report-sub">Your lifetime chance of dying of each cause, for people with your answers {result.country === 'XX' ? 'worldwide' : `in ${countryName(result.country)}`}.</p>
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
                {Math.round(c.p10 * 100) === Math.round(c.p90 * 100) ? `About ${Math.round(c.p50 * 100)}%` : `Range ${Math.round(c.p10 * 100)} to ${Math.round(c.p90 * 100)}%`}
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
    if (cancelled) history.replaceState(null, '', '/quiz');
    if (!session) return;
    setBusy(true);
    post<{ report: PaidResult }>('/api/unlock', { answers, sessionId: session })
      .then((r) => {
        saveReport(r.report);
        setReport(r.report);
        setGate(false);
        track('report_view');
        history.replaceState(null, '', '/quiz');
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
      const r = await post<{ url: string }>('/api/checkout', { answers });
      window.location.href = r.url;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Checkout could not open. Try again in a moment.');
      setBusy(false);
    }
  };

  return (
    <div className="rs">
      <header className="rs-top">
        <a href="/" aria-label="Nunio home">
          <Wordmark />
        </a>
        <button className="link-btn rs-retake" onClick={onRestart}>
          Retake the quiz
        </button>
      </header>

      <main>
        <section className={`rs-hero ${gate ? 'veiled' : ''}`} ref={heroRef} aria-live="polite">
          <div className="rs-nunio">
            {finished ? <Burst /> : null}
            <div className={`bubble tail-down rs-bubble ${finished ? 'show' : ''}`}>{above ? t('nunio.result.good') : t('nunio.result.gentle')}</div>
            <Nunio pose={finished ? (above ? 'proud' : 'gentle') : 'curious'} width={170} />
          </div>
          <p className="rs-label">People with your answers live to about</p>
          <Gauge value={shown} from={result.age} size={300} color="#6113cb">
            <span className="rs-big tnum">~{Math.round(shown)}</span>
            <span className="rs-years">years</span>
          </Gauge>
          <p className={`rs-range tnum ${finished ? 'show' : ''}`}>
            {Math.round(result.lifeExpectancy.p10) === Math.round(result.lifeExpectancy.p90)
              ? `Likely range ${fmt(result.lifeExpectancy.p10)} to ${fmt(result.lifeExpectancy.p90)}`
              : `Likely range ${Math.round(result.lifeExpectancy.p10)} to ${Math.round(result.lifeExpectancy.p90)}`}
          </p>
          <p className="rs-note">An average for people with similar habits, not a personal prediction.</p>
          <a className="rs-jump" href="#report" onClick={() => track('cta_click', { button: 'results_jump' })}>
            {report ? 'See your full report' : 'What could change it?'}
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
                  <h3>The Nunio app is coming</h3>
                  <p>Launching around {LAUNCH}. Join the waitlist, it’s free.</p>
                </div>
              </div>
              <WaitlistForm source="results_inline" compact />
            </div>
            <a className="btn btn-lg btn-block btn-night rs-insta" href={INSTAGRAM_URL} target="_blank" rel="noopener" onClick={() => track('instagram_click', { button: 'results' })}>
              <InstagramIcon /> Follow {INSTAGRAM_HANDLE} on Instagram
            </a>
          </section>

          <p className="rs-fine">
            {t('results.disclaimer1')} {t('results.disclaimer2')} Built on published studies and official life tables{result.country === 'XX' ? '' : ` for ${countryName(result.country)}`}.
          </p>
        </div>
      </main>

      {!report && sticky && !gate ? (
        <div className="sticky">
          <div>
            <strong>{result.teaser.topGain >= 0.1 ? `+${gain(result.teaser.topGain)} found` : 'Your causes of death'}</strong>
            <span>Full report · {PRICE}</span>
          </div>
          <button className="btn btn-teal" onClick={() => unlock('sticky')} disabled={busy}>
            Unlock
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
