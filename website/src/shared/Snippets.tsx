/**
 * Small, live-drawn pieces of the app for the website: the same colours,
 * shapes and words as the real screens, with Vito as the example person.
 */
import type { CSSProperties, ReactNode } from 'react';
import { Nunio, Ring } from './Nunio';
import { SITE_URL } from './brand';

export function Phone({ children, scale = 1, tilt = 0, style }: { children: ReactNode; scale?: number; tilt?: number; style?: CSSProperties }) {
  return (
    <div className="phone" style={{ width: 300 * scale, height: 610 * scale, borderRadius: 44 * scale, transform: tilt ? `rotate(${tilt}deg)` : undefined, ...style }}>
      <div className="phone-screen" style={{ transform: `scale(${scale})` }}>
        <div className="phone-notch" />
        {children}
      </div>
    </div>
  );
}

/** A half ring gauge from the current age up to 110, filled to the result. */
export function Gauge({ value, from = 18, to = 110, size = 220, color = '#6113cb', children }: { value: number; from?: number; to?: number; size?: number; color?: string; children?: ReactNode }) {
  const p = Math.max(0, Math.min(1, (value - from) / (to - from)));
  const r = 80;
  const len = Math.PI * r * 1.5;
  return (
    <div className="gauge" style={{ width: size, height: size * 0.86 }}>
      <svg viewBox="0 0 200 172" width={size} height={size * 0.86}>
        <circle cx="100" cy="100" r={r} fill="none" stroke="#efe9ff" strokeWidth="16" strokeLinecap="round" strokeDasharray={`${len} 999`} transform="rotate(135 100 100)" />
        <circle
          className="gauge-fill"
          cx="100"
          cy="100"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="16"
          strokeLinecap="round"
          strokeDasharray={`${len * p} 999`}
          transform="rotate(135 100 100)"
        />
      </svg>
      <div className="gauge-label">{children}</div>
    </div>
  );
}

export function ResultSnippet() {
  return (
    <div className="snip snip-result">
      <div className="snip-top">
        <span className="snip-stat">🔥 12</span>
        <span className="snip-stat">⚡ 420</span>
        <span className="snip-stat" style={{ color: '#1d99e6' }}>💧 25</span>
      </div>
      <h4 className="snip-title">Vito, here's your estimate</h4>
      <div className="snip-card">
        <p className="snip-small">People with your answers live to about</p>
        <Gauge value={87} from={34} size={190}>
          <span className="snip-big">~87</span>
          <span className="snip-small">years</span>
        </Gauge>
        <p className="snip-range">Likely range 85 to 89</p>
        <p className="snip-plus">+3.5 years above average</p>
      </div>
    </div>
  );
}

export function ShareSnippet({ age = 87, name = 'Vito' }: { age?: number; name?: string }) {
  return (
    <div className="snip-share">
      <div className="snip-share-brand">
        <Ring size={18} />
        <span>nunio</span>
      </div>
      <Nunio pose="proud" width="72%" className="snip-share-nunio" />
      <p className="snip-share-label">{name ? `${name}'s habits point to about` : 'People with my habits live to about'}</p>
      <p className="snip-share-age">
        <span>~</span>
        {age}
      </p>
      <p className="snip-share-years">years</p>
      <p className="snip-share-foot">How long will you live? {SITE_URL}</p>
    </div>
  );
}

export function QuizSnippet() {
  return (
    <div className="snip snip-quiz">
      <div className="snip-progress">
        <span style={{ width: '42%' }} />
      </div>
      <div className="snip-quiz-nunio">
        <Nunio pose="asleep" width={92} />
        <div className="bubble tail-left snip-bubble">Sleep next. I do fourteen hours a day, personally.</div>
      </div>
      <p className="snip-chip" style={{ color: '#1c6bff', background: '#e8efff' }}>
        SLEEP 1/1
      </p>
      <h4 className="snip-title">How long do you usually sleep on a weeknight?</h4>
      <p className="snip-value">
        7.5<span> hours</span>
      </p>
      <div className="snip-ruler">
        {Array.from({ length: 19 }, (_, i) => (
          <i key={i} style={{ height: i % 2 ? 10 : 22 }} />
        ))}
        <b />
      </div>
      <div className="snip-btn">NEXT</div>
    </div>
  );
}

export function CareSnippet() {
  return (
    <div className="snip snip-care">
      <div className="bubble snip-care-bubble">I can barely keep my eyes open.</div>
      <div className="snip-care-stage">
        <span className="snip-bulb" style={{ left: 22, top: 6 }}>💡</span>
        <span className="snip-bulb" style={{ right: 26, top: 0 }}>💡</span>
        <Nunio pose="tired" width={170} />
      </div>
      <div className="snip-sheet">
        <h4 className="snip-title" style={{ textAlign: 'center' }}>
          Now it's <em>your</em> turn.
        </h4>
        <div className="snip-task" style={{ borderColor: '#c3d6ff' }}>
          <i style={{ background: '#1c6bff' }} />
          Be in bed on time tonight
        </div>
        <div className="snip-task" style={{ borderColor: '#c4e6b2' }}>
          <i style={{ background: '#228900' }} />
          Eat a portion of fruit or veg
        </div>
        <div className="snip-btn">LOG IT NOW</div>
      </div>
    </div>
  );
}

export function QuestSnippet() {
  return (
    <div className="snip snip-quest">
      <div className="snip-top">
        <span className="snip-stat">🔥 12</span>
        <span className="snip-stat">⚡ 420</span>
      </div>
      <h4 className="snip-title" style={{ fontSize: 26 }}>Quests</h4>
      <p className="snip-small" style={{ textAlign: 'left' }}>Three new quests every day.</p>
      {[
        ['Log every daily habit', '#6113cb', true],
        ['Sleep before 23:00', '#1c6bff', true],
        ['Walk 20 minutes', '#006642', false],
      ].map(([label, color, done]) => (
        <div className="snip-quest-row" key={label as string}>
          <span className="snip-quest-check" style={{ background: done ? (color as string) : '#fff', borderColor: color as string }}>
            {done ? '✓' : ''}
          </span>
          <span>{label}</span>
          <span className="snip-xp">+20</span>
        </div>
      ))}
      <div className="snip-streak">
        <Nunio pose="proud" width={84} />
        <div>
          <strong>12 day streak</strong>
          <span>Nunio feels bright.</span>
        </div>
      </div>
    </div>
  );
}

export function CausesSnippet({ blur = true }: { blur?: boolean }) {
  const rows: [string, number, string][] = [
    ['Heart attack and coronary disease', 21, '#e23744'],
    ['Lung cancer', 14, '#b65e00'],
    ['Stroke', 9, '#6113cb'],
    ['Dementia', 8, '#1c6bff'],
  ];
  return (
    <div className="snip snip-causes">
      <p className="snip-chip" style={{ color: '#e23744', background: '#ffe8ea' }}>
        DAY 2
      </p>
      <h4 className="snip-title">What could cut it short</h4>
      {rows.map(([label, pct, color]) => (
        <div className="snip-cause" key={label}>
          <div className="snip-cause-top">
            <span className={blur ? 'blurred' : ''}>{label}</span>
            <b>{pct}%</b>
          </div>
          <div className="snip-bar">
            <span style={{ width: `${pct * 3.6}%`, background: color }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ChangeSnippet() {
  return (
    <div className="snip snip-change">
      <p className="snip-chip" style={{ color: '#087d5a', background: '#e3f8f1' }}>
        YOUR TOP CHANGE
      </p>
      <h4 className="snip-title">Move 150 minutes a week</h4>
      <div className="snip-gain">
        <span>+2.1</span> yrs
      </div>
      <p className="snip-small" style={{ textAlign: 'left' }}>
        +2.1 years, range 1.8 to 2.4. Evidence grade B.
      </p>
      <svg viewBox="0 0 240 90" className="snip-curve" aria-hidden>
        <path d="M0 10 C80 12 130 20 170 50 S220 88 240 88" fill="none" stroke="#c7ccd4" strokeWidth="3" strokeDasharray="6 5" />
        <path d="M0 10 C90 11 150 16 190 46 S228 86 240 88" fill="none" stroke="#12a77a" strokeWidth="4" />
      </svg>
    </div>
  );
}
