/**
 * The computing screen, as in the app: each step ticks off, then the dots
 * fall in, one per simulated life, before the number is revealed.
 */
import { useEffect, useRef, useState } from 'react';
import { post } from '../shared/api';
import { Nunio } from '../shared/Nunio';
import { COMPUTING_LINES, countryName } from './content';
import type { Answers } from './content';
import type { FreeResult } from './types';

const RUNS = 2000;
const MAX_AGE = 110;

function DeathDots({ deaths, from, shown }: { deaths: number[]; from: number; shown: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = c.clientWidth;
    const h = c.clientHeight;
    c.width = w * dpr;
    c.height = h * dpr;
    const ctx = c.getContext('2d')!;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);
    const r = 2.6;
    const cols = Math.floor(w / (r * 2.4));
    const heights = new Array<number>(cols).fill(0);
    const n = Math.round((shown / RUNS) * deaths.length);
    for (let i = 0; i < n; i++) {
      const d = deaths[i]!;
      const col = Math.max(0, Math.min(cols - 1, Math.floor(((d - from) / (MAX_AGE - from)) * cols)));
      const stack = heights[col]!++;
      const x = col * r * 2.4 + r + 1;
      const y = h - r - 1 - stack * r * 2.2;
      if (y < r) continue;
      const t = i / deaths.length;
      ctx.fillStyle = i === n - 1 ? '#f5b230' : `hsl(${265 - t * 40} 75% ${55 + t * 8}%)`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }, [deaths, from, shown]);
  return <canvas ref={ref} className="dots" aria-label="Each dot is the age at death in one simulated life." role="img" />;
}

export function Computing({ answers, onDone, onBack }: { answers: Answers; onDone: (r: FreeResult) => void; onBack: () => void }) {
  const [step, setStep] = useState(0);
  const [result, setResult] = useState<FreeResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [shown, setShown] = useState(0);
  const started = useRef(false);
  const country = typeof answers.country === 'string' ? countryName(answers.country) : '';

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    post<{ result: FreeResult }>('/api/estimate', { answers })
      .then((r) => setResult(r.result))
      .catch((e: Error) => setError(e.message));
  }, [answers]);

  // Steps tick off at a readable pace; the last waits for the server.
  useEffect(() => {
    if (step >= 3) return;
    const id = window.setTimeout(() => setStep((s) => s + 1), 750);
    return () => clearTimeout(id);
  }, [step]);

  useEffect(() => {
    if (!result || step < 3) return;
    const startT = performance.now();
    const dur = 2200;
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - startT) / dur);
      setShown(Math.round(RUNS * (1 - Math.pow(1 - p, 2.2))));
      if (p < 1) raf = requestAnimationFrame(tick);
      else setStep(4);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [result, step >= 3]);

  const steps = [
    `Loaded 110 ages of death rates for ${country}`,
    'Applied your habits to the risks from the studies',
    `Ran ${RUNS.toLocaleString('en-US')} simulated lives`,
    'Tried every change that could add years',
  ];
  const done = step >= 4 && result;
  const line = COMPUTING_LINES[Math.min(COMPUTING_LINES.length - 1, Math.max(0, step - 2))]!;

  return (
    <div className="qz qz-computing">
      <main className="qz-main computing">
        <div className="qz-nunio">
          <Nunio pose={done ? 'proud' : 'curious'} width={128} />
          <div className="bubble tail-left qz-bubble">{done ? 'Done! Ready to see it?' : line}</div>
        </div>
        <h1 className="qz-title">Working out your number</h1>
        <ul className="steps" aria-live="polite">
          {steps.map((s, i) => {
            const ok = i < step || (i === 3 && step >= 4);
            return (
              <li key={i} className={ok ? 'ok' : i === step ? 'now' : ''}>
                <span className="step-icon" aria-hidden>
                  {ok ? (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                      <path d="M5 12.5l4.5 4.5L19 7.5" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : null}
                </span>
                {s}
              </li>
            );
          })}
        </ul>
        {error ? (
          <div className="card error-card" role="alert">
            <p>
              <strong>Something went wrong.</strong> {error}
            </p>
            <button className="btn btn-ghost" onClick={onBack}>
              Back to the questions
            </button>
          </div>
        ) : null}
        {result && step >= 3 ? (
          <div className="card dots-card">
            <p className="dots-count tnum">
              {shown.toLocaleString('en-US')} of {RUNS.toLocaleString('en-US')} lives
            </p>
            <DeathDots deaths={result.deaths} from={result.age} shown={shown} />
            <div className="dots-axis tnum">
              <span>{result.age}</span>
              <span>{MAX_AGE}</span>
            </div>
            <p className="dots-note">Each dot is the age at death in one simulated life like yours.</p>
          </div>
        ) : null}
      </main>
      <footer className="qz-foot">
        <button className="btn btn-lg qz-next" disabled={!done} onClick={() => result && onDone(result)}>
          {done ? 'Reveal my number' : 'Working…'}
        </button>
      </footer>
    </div>
  );
}
