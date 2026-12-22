/**
 * Small, live-drawn pieces of the app for the website: the same colours,
 * shapes and words as the real screens, with Vito as the example person.
 */
import type { CSSProperties, ReactNode } from 'react';
import { IconMark, Nunio } from './Nunio';
import { SITE_URL } from './brand';
import { S } from './i18n';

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
      <h4 className="snip-title">{S.snippets.resultTitle}</h4>
      <div className="snip-card">
        <p className="snip-small">{S.snippets.resultLabel}</p>
        <Gauge value={87} from={34} size={190}>
          <span className="snip-big">~87</span>
          <span className="snip-small">{S.snippets.years}</span>
        </Gauge>
        <p className="snip-range">{S.snippets.resultRange}</p>
        <p className="snip-plus">{S.snippets.resultPlus}</p>
      </div>
    </div>
  );
}

export function ShareSnippet({ age = 87, name = 'Vito' }: { age?: number; name?: string }) {
  return (
    <div className="snip-share">
      <div className="snip-share-brand">
        <IconMark size={18} />
        <span>nunio</span>
      </div>
      <Nunio pose="proud" width="72%" className="snip-share-nunio" />
      <p className="snip-share-label">{name ? S.snippets.shareNamed(name) : S.snippets.shareLabel}</p>
      <p className="snip-share-age">
        <span>~</span>
        {age}
      </p>
      <p className="snip-share-years">{S.snippets.years}</p>
      <p className="snip-share-foot">
        {S.snippets.shareFoot} {SITE_URL}
      </p>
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
        <div className="bubble tail-left snip-bubble">{S.snippets.quizBubble}</div>
      </div>
      <p className="snip-chip" style={{ color: '#1c6bff', background: '#e8efff' }}>
        {S.snippets.quizChip}
      </p>
      <h4 className="snip-title">{S.snippets.quizTitle}</h4>
      <p className="snip-value">
        {S.snippets.quizValue}
        <span> {S.snippets.hours}</span>
      </p>
      <div className="snip-ruler">
        {Array.from({ length: 19 }, (_, i) => (
          <i key={i} style={{ height: i % 2 ? 10 : 22 }} />
        ))}
        <b />
      </div>
      <div className="snip-btn">{S.snippets.next}</div>
    </div>
  );
}

export function CareSnippet() {
  return (
    <div className="snip snip-care">
      <div className="bubble snip-care-bubble">{S.snippets.careBubble}</div>
      <div className="snip-care-stage">
        <span className="snip-bulb" style={{ left: 22, top: 6 }}>💡</span>
        <span className="snip-bulb" style={{ right: 26, top: 0 }}>💡</span>
        <Nunio pose="tired" width={170} />
      </div>
      <div className="snip-sheet">
        <h4 className="snip-title" style={{ textAlign: 'center' }}>
          {S.snippets.careTitleA}
          <em>{S.snippets.careTitleYour}</em>
          {S.snippets.careTitleB}
        </h4>
        <div className="snip-task" style={{ borderColor: '#c3d6ff' }}>
          <i style={{ background: '#1c6bff' }} />
          {S.snippets.careBed}
        </div>
        <div className="snip-task" style={{ borderColor: '#c4e6b2' }}>
          <i style={{ background: '#228900' }} />
          {S.snippets.careFruit}
        </div>
        <div className="snip-btn">{S.snippets.logNow}</div>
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
      <h4 className="snip-title" style={{ fontSize: 26 }}>
        {S.snippets.quests}
      </h4>
      <p className="snip-small" style={{ textAlign: 'left' }}>
        {S.snippets.questsLine}
      </p>
      {[
        [S.snippets.questLog, '#6113cb', true],
        [S.snippets.questSleep, '#1c6bff', true],
        [S.snippets.questWalk, '#006642', false],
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
          <strong>{S.snippets.streak}</strong>
          <span>{S.snippets.bright}</span>
        </div>
      </div>
    </div>
  );
}

export function CausesSnippet({ blur = true }: { blur?: boolean }) {
  const rows: [string, number, string][] = [
    [S.snippets.causes[0]!, 21, '#e23744'],
    [S.snippets.causes[1]!, 14, '#b65e00'],
    [S.snippets.causes[2]!, 9, '#6113cb'],
    [S.snippets.causes[3]!, 8, '#1c6bff'],
  ];
  return (
    <div className="snip snip-causes">
      <p className="snip-chip" style={{ color: '#e23744', background: '#ffe8ea' }}>
        {S.snippets.day2}
      </p>
      <h4 className="snip-title">{S.snippets.causesTitle}</h4>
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
        {S.snippets.topChange}
      </p>
      <h4 className="snip-title">{S.snippets.changeTitle}</h4>
      <div className="snip-gain">
        <span>{S.snippets.changeGain}</span> {S.snippets.yrs}
      </div>
      <p className="snip-small" style={{ textAlign: 'left' }}>
        {S.snippets.changeLine}
      </p>
      <svg viewBox="0 0 240 90" className="snip-curve" aria-hidden>
        <path d="M0 10 C80 12 130 20 170 50 S220 88 240 88" fill="none" stroke="#c7ccd4" strokeWidth="3" strokeDasharray="6 5" />
        <path d="M0 10 C90 11 150 16 190 46 S228 86 240 88" fill="none" stroke="#12a77a" strokeWidth="4" />
      </svg>
    </div>
  );
}
