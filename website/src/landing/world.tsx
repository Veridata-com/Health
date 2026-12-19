/**
 * Nunio's beach: the drawn pieces of the landing page world. Everything is
 * outlined in Night like Nunio himself, and moves with CSS only.
 */
import type { CSSProperties } from 'react';

const NIGHT = '#16182e';
const PLATES = ['#ccc3ff', '#719def', '#77dbff', '#00b3c2', '#56ecb5', '#70b445', '#e6cf3a', '#d98b09', '#ffb78b'];

/** A repeating wave, twice the width so it can slide by half and loop. */
export function wavePath(width: number, height: number, amp: number, length: number, base: number): string {
  let d = `M0 ${base}`;
  for (let x = 0; x < width; x += length) {
    d += ` q${length / 4} ${-amp} ${length / 2} 0 t${length / 2} 0`;
  }
  return `${d} V${height} H0 Z`;
}

export function Wave({ color, amp, length, base, speed, className, style }: { color: string; amp: number; length: number; base: number; speed: number; className?: string; style?: CSSProperties }) {
  const w = 2880;
  const h = 200;
  return (
    <div className={`wave ${className ?? ''}`} style={{ background: `linear-gradient(to bottom, transparent ${h - 40}px, ${color} ${h - 40}px)`, ...style }} aria-hidden>
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ animationDuration: `${speed}s` }}>
        <path d={wavePath(w, h, amp, length, base)} fill={color} />
      </svg>
    </div>
  );
}

export function Cloud({ style, scale = 1 }: { style?: CSSProperties; scale?: number }) {
  return (
    <svg className="cloud" viewBox="0 0 220 110" style={{ width: 220 * scale, ...style }} aria-hidden>
      <path d="M30 92 a28 28 0 0 1 8-54 a40 40 0 0 1 72-16 a34 34 0 0 1 58 14 a30 30 0 0 1 22 56 Z" fill="#fff" />
      <path d="M40 92 h150" stroke="#f3e3c4" strokeWidth="6" strokeLinecap="round" />
    </svg>
  );
}

export function Gull({ style }: { style?: CSSProperties }) {
  return (
    <div className="gull" style={style} aria-hidden>
      <svg viewBox="0 0 60 24">
        <path className="gull-wings" d="M2 14 Q15 0 30 14 Q45 0 58 14" fill="none" stroke={NIGHT} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

export function Sun() {
  return (
    <div className="sun" aria-hidden>
      <svg viewBox="0 0 300 300" className="sun-rays">
        {Array.from({ length: 12 }, (_, i) => (
          <path key={i} d="M150 18 L162 62 L138 62 Z" fill="#ffd36b" transform={`rotate(${i * 30} 150 150)`} />
        ))}
      </svg>
      <svg viewBox="0 0 300 300" className="sun-disc">
        <circle cx="150" cy="150" r="78" fill="#ffc233" stroke={NIGHT} strokeWidth="6" />
        <circle cx="122" cy="122" r="18" fill="#fff" opacity="0.45" />
      </svg>
    </div>
  );
}

export function BeachBall({ size = 90, style, className = '' }: { size?: number; style?: CSSProperties; className?: string }) {
  const n = 6;
  const wedges = Array.from({ length: n }, (_, i) => {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 1) / n) * Math.PI * 2;
    const p = (a: number) => `${50 + 44 * Math.cos(a)} ${50 + 44 * Math.sin(a)}`;
    return <path key={i} d={`M50 50 L${p(a0)} A44 44 0 0 1 ${p(a1)} Z`} fill={[PLATES[1], '#fff', PLATES[6], '#fff', PLATES[8], '#fff'][i]} />;
  });
  return (
    <div className={`ball ${className}`} style={{ width: size, height: size, ...style }} aria-hidden>
      <svg viewBox="0 0 100 100">
        <g className="ball-spin">{wedges}</g>
        <circle cx="50" cy="50" r="44" fill="none" stroke={NIGHT} strokeWidth="5" />
        <circle cx="50" cy="50" r="9" fill="#fff" stroke={NIGHT} strokeWidth="4" />
        <path d="M24 28 a34 34 0 0 1 18 -12" stroke="#fff" strokeWidth="6" strokeLinecap="round" fill="none" opacity="0.7" />
      </svg>
    </div>
  );
}

/** A swim ring in Nunio's shell colours. */
export function SwimRing({ size = 110, style, className = '' }: { size?: number; style?: CSSProperties; className?: string }) {
  const n = PLATES.length;
  return (
    <div className={`ring-float ${className}`} style={{ width: size, ...style }} aria-hidden>
      <svg viewBox="0 0 120 60">
        <ellipse cx="60" cy="30" rx="54" ry="24" fill={NIGHT} />
        {PLATES.map((c, i) => {
          const a0 = Math.PI + (i / n) * Math.PI * 2;
          const a1 = Math.PI + ((i + 1) / n) * Math.PI * 2;
          const pt = (a: number, rx: number, ry: number) => `${60 + rx * Math.cos(a)} ${30 + ry * Math.sin(a)}`;
          return <path key={i} d={`M${pt(a0, 50, 20)} A50 20 0 0 1 ${pt(a1, 50, 20)} L${pt(a1, 24, 9)} A24 9 0 0 0 ${pt(a0, 24, 9)} Z`} fill={c} />;
        })}
        <ellipse cx="60" cy="30" rx="22" ry="8" fill="#5cc8f5" stroke={NIGHT} strokeWidth="4" />
      </svg>
    </div>
  );
}

export function Starfish({ size = 54, color = '#ffb78b', style, className = '' }: { size?: number; color?: string; style?: CSSProperties; className?: string }) {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? 17 : 44;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    return `${50 + r * Math.cos(a)},${50 + r * Math.sin(a)}`;
  }).join(' ');
  return (
    <svg className={`starfish ${className}`} viewBox="0 0 100 100" style={{ width: size, ...style }} aria-hidden>
      <polygon points={pts} fill={color} stroke={NIGHT} strokeWidth="5" strokeLinejoin="round" />
      {[0, 1, 2, 3, 4].map((i) => {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
        return <circle key={i} cx={50 + 24 * Math.cos(a)} cy={50 + 24 * Math.sin(a)} r="3.5" fill="#fff" opacity="0.8" />;
      })}
    </svg>
  );
}

export function Shell({ size = 46, color = '#ccc3ff', style, className = '' }: { size?: number; color?: string; style?: CSSProperties; className?: string }) {
  return (
    <svg className={`shell ${className}`} viewBox="0 0 100 90" style={{ width: size, ...style }} aria-hidden>
      <path d="M50 84 L12 40 Q14 8 50 6 Q86 8 88 40 Z" fill={color} stroke={NIGHT} strokeWidth="5" strokeLinejoin="round" />
      {[22, 36, 50, 64, 78].map((x) => (
        <path key={x} d={`M50 80 L${x} 14`} stroke={NIGHT} strokeWidth="3.5" opacity="0.55" strokeLinecap="round" />
      ))}
      <path d="M40 84 h20 v4 h-20 Z" fill={color} stroke={NIGHT} strokeWidth="4" />
    </svg>
  );
}

export function Palm({ style, className = '' }: { style?: CSSProperties; className?: string }) {
  const leaf = (rot: number, fill: string) => (
    <path d="M0 0 C40 -30 100 -26 140 10 C100 0 60 4 0 0 Z" fill={fill} stroke={NIGHT} strokeWidth="5" strokeLinejoin="round" transform={`rotate(${rot})`} />
  );
  return (
    <svg className={`palm ${className}`} viewBox="0 0 300 420" style={style} aria-hidden>
      <path d="M150 412 C140 320 120 220 160 120" stroke={NIGHT} strokeWidth="34" strokeLinecap="round" fill="none" />
      <path d="M150 412 C140 320 120 220 160 120" stroke="#c98a4b" strokeWidth="24" strokeLinecap="round" fill="none" />
      {[380, 340, 300, 260, 220, 180, 150].map((y, i) => (
        <path key={y} d={`M${132 + i * 1.5} ${y} q12 6 26 0`} stroke={NIGHT} strokeWidth="4" fill="none" strokeLinecap="round" opacity="0.6" />
      ))}
      <g className="palm-leaves" transform="translate(160 118)">
        {leaf(-160, '#3f9a3a')}
        {leaf(-120, '#56b44a')}
        {leaf(-60, '#56b44a')}
        {leaf(-20, '#3f9a3a')}
        {leaf(20, '#70b445')}
        {leaf(160, '#70b445')}
        <circle cx="-8" cy="10" r="13" fill="#8a5a2b" stroke={NIGHT} strokeWidth="4" />
        <circle cx="12" cy="14" r="13" fill="#8a5a2b" stroke={NIGHT} strokeWidth="4" />
      </g>
    </svg>
  );
}

export function Boat({ style, className = '' }: { style?: CSSProperties; className?: string }) {
  return (
    <svg className={`boat ${className}`} viewBox="0 0 220 180" style={style} aria-hidden>
      <path d="M108 20 V128" stroke={NIGHT} strokeWidth="6" strokeLinecap="round" />
      <path d="M114 28 L180 116 H114 Z" fill="#fff" stroke={NIGHT} strokeWidth="5" strokeLinejoin="round" />
      <path d="M102 40 L48 116 H102 Z" fill="#ffc233" stroke={NIGHT} strokeWidth="5" strokeLinejoin="round" />
      <path d="M108 20 l30 8 l-30 8 Z" fill="#e23744" stroke={NIGHT} strokeWidth="4" strokeLinejoin="round" />
      <path d="M20 128 H200 L176 166 H44 Z" fill="#6113cb" stroke={NIGHT} strokeWidth="6" strokeLinejoin="round" />
      <path d="M40 142 H180" stroke="#ccc3ff" strokeWidth="6" strokeLinecap="round" />
    </svg>
  );
}

export function Bubbles({ count = 10 }: { count?: number }) {
  return (
    <div className="bubbles" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} style={{ left: `${(i * 37) % 100}%`, width: 8 + ((i * 7) % 14), height: 8 + ((i * 7) % 14), animationDelay: `${(i * 0.9) % 7}s`, animationDuration: `${6 + (i % 4) * 1.5}s` }} />
      ))}
    </div>
  );
}

export function Sparkles({ count = 14 }: { count?: number }) {
  return (
    <div className="sparkles" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} style={{ left: `${(i * 53) % 100}%`, top: `${(i * 29) % 90}%`, animationDelay: `${(i * 0.37) % 3}s` }} />
      ))}
    </div>
  );
}

/** Small tortoise footprints, in pairs. */
export function Footprints({ count = 7, style, className = '' }: { count?: number; style?: CSSProperties; className?: string }) {
  return (
    <div className={`prints ${className}`} style={style} aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} style={{ animationDelay: `${i * 0.25}s` }}>
          <i />
          <i />
        </span>
      ))}
    </div>
  );
}

export { PLATES };
