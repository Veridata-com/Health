/**
 * Nunio, the Nunio tortoise. He is 190 years old and his shell is the
 * Nunio ring: nine plates in the chapter colors, seen from the side as a
 * dome.
 *
 * Pure drawing code with no React Native imports, so the app (through Skia's
 * SVG support), the icon script and the store screenshot template all draw
 * the same tortoise. Every pose is a set of numbers on one drawing.
 */

export type NunioPose = 'hello' | 'curious' | 'proud' | 'gentle' | 'hiding' | 'unhinged' | 'asleep' | 'gift' | 'frozen' | 'tired';

export interface NunioPalette {
  /** The nine shell plates, in ring order. */
  plates: readonly string[];
  sand: string;
  sandLip: string;
  night: string;
  white: string;
}

export interface NunioParts {
  /** Shell, feet, tail and shadow: everything that stays still. */
  body: string;
  /** Head and neck, drawn on top; animate it as one piece. */
  head: string;
  /** Where the neck meets the shell, the point the head pops out from. */
  neck: { x: number; y: number };
  width: number;
  height: number;
}

export const NUNIO_W = 280;
export const NUNIO_H = 200;

interface PoseShape {
  /** 0 closed, 1 fully open. */
  eye: number;
  /** How far the heavy lid comes down over the open eye, 0 to 1. */
  lid: number;
  /** Pupil offset in drawing units. */
  look: [number, number];
  /** Head rotation in degrees, positive tips the chin down. */
  tilt: number;
  /** 0 head inside the shell, 1 fully out. */
  out: number;
  mouth: 'smile' | 'grin' | 'flat' | 'o' | 'soft';
  extra?: 'zzz' | 'shake' | 'hourglass' | 'wave' | 'sparkle' | 'scarf';
}

const POSES: Record<NunioPose, PoseShape> = {
  hello: { eye: 1, lid: 0.28, look: [1.5, 0], tilt: -6, out: 1, mouth: 'smile', extra: 'wave' },
  curious: { eye: 1, lid: 0.1, look: [2.5, -1.5], tilt: 12, out: 1, mouth: 'o' },
  proud: { eye: 0, lid: 0, look: [0, 0], tilt: -16, out: 1, mouth: 'grin', extra: 'sparkle' },
  gentle: { eye: 1, lid: 0.45, look: [0.5, 1.5], tilt: 14, out: 0.8, mouth: 'soft' },
  hiding: { eye: 1, lid: 0.15, look: [2, 0], tilt: 0, out: 0.25, mouth: 'flat' },
  unhinged: { eye: 1, lid: 0, look: [0, 0], tilt: -4, out: 1, mouth: 'o', extra: 'shake' },
  asleep: { eye: 0, lid: 0, look: [0, 0], tilt: 18, out: 0.55, mouth: 'flat', extra: 'zzz' },
  gift: { eye: 1, lid: 0.3, look: [1.5, 0.5], tilt: -4, out: 1, mouth: 'smile', extra: 'hourglass' },
  frozen: { eye: 1, lid: 0.35, look: [1, 0], tilt: 6, out: 0.85, mouth: 'soft', extra: 'scarf' },
  tired: { eye: 1, lid: 0.62, look: [0.5, 2], tilt: 22, out: 0.7, mouth: 'flat' },
};

const r = (n: number) => Math.round(n * 100) / 100;

function arcPoint(cx: number, cy: number, radius: number, deg: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  return [r(cx + radius * Math.cos(a)), r(cy + radius * Math.sin(a))];
}

/** One plate: a slice of the ring between two angles, outer and inner radius. */
function plate(cx: number, cy: number, ro: number, ri: number, a0: number, a1: number): string {
  const [x0, y0] = arcPoint(cx, cy, ro, a0);
  const [x1, y1] = arcPoint(cx, cy, ro, a1);
  const [x2, y2] = arcPoint(cx, cy, ri, a1);
  const [x3, y3] = arcPoint(cx, cy, ri, a0);
  return `M${x0} ${y0} A${ro} ${ro} 0 0 1 ${x1} ${y1} L${x2} ${y2} A${ri} ${ri} 0 0 0 ${x3} ${y3} Z`;
}

/** The shell, feet, tail and ground shadow. */
function bodySvg(p: NunioPalette, pose: PoseShape): string {
  const cx = 116;
  const cy = 142;
  const ro = 92;
  const ri = 36;
  const gap = 2.4;
  const n = p.plates.length;
  const step = 180 / n;
  const ol = p.night;
  const plates = p.plates
    .map((color, i) => {
      const a0 = 180 + i * step + gap / 2;
      const a1 = 180 + (i + 1) * step - gap / 2;
      return `<path d="${plate(cx, cy, ro, ri, a0, a1)}" fill="${color}"/>`;
    })
    .join('');
  const shake = pose.extra === 'shake';
  const lines = shake
    ? `<path d="M16 52 l-10 -6 M12 74 l-12 0 M20 32 l-6 -10" stroke="${ol}" stroke-width="5" stroke-linecap="round"/>`
    : '';
  // Drawn as strokes, not text, so every renderer shows the same letters.
  const z = (x: number, y: number, w: number) => `<path d="M${x} ${y} h${w} l${-w} ${w} h${w}" stroke="${ol}" stroke-width="${r(w / 4)}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
  const zzz = pose.extra === 'zzz' ? z(200, 50, 18) + z(226, 26, 14) + z(246, 8, 10) : '';
  return (
    `<ellipse cx="${cx + 8}" cy="${cy + 40}" rx="104" ry="9" fill="${ol}" opacity="0.12"/>` +
    // Feet: two stubby legs in front, two in the back a shade darker.
    [
      [46, 0.75],
      [150, 0.75],
      [22, 1],
      [118, 1],
    ]
      .map(([x, o]) =>
        `<path d="M${x} ${cy} h34 v22 q0 14 -14 14 h-6 q-14 0 -14 -14 Z" fill="${o < 1 ? p.sandLip : p.sand}" stroke="${ol}" stroke-width="5" stroke-linejoin="round" opacity="1"/>` +
        `<path d="M${x + 9} ${cy + 30} h4 M${x + 18} ${cy + 31} h4" stroke="${ol}" stroke-width="3" stroke-linecap="round" opacity="0.5"/>`,
      )
      .join('') +
    // Tail.
    `<path d="M24 ${cy - 4} L4 ${cy + 8} L26 ${cy + 14} Z" fill="${p.sandLip}" stroke="${ol}" stroke-width="5" stroke-linejoin="round"/>` +
    // Dome: the outline, the dark core and the plates of the ring.
    `<path d="M${cx - ro - 5} ${cy + 2} A${ro + 5} ${ro + 5} 0 0 1 ${cx + ro + 5} ${cy + 2} Z" fill="${ol}"/>` +
    plates +
    // The core of the ring is a sand plate with a small hourglass mark.
    `<path d="M${cx - ri + 2} ${cy} A${ri - 2} ${ri - 2} 0 0 1 ${cx + ri - 2} ${cy} Z" fill="${p.sand}"/>` +
    `<path d="M${cx - 9} ${cy - 24} h18 l-9 10 l9 10 h-18 l9 -10 Z" fill="${p.sandLip}" stroke="${ol}" stroke-width="3" stroke-linejoin="round"/>` +
    // Rim along the bottom of the shell.
    `<path d="M${cx - ro - 8} ${cy - 2} H${cx + ro + 8} q6 0 4 7 q-4 9 -14 9 H${cx - ro + 2} q-10 0 -14 -9 q-2 -7 4 -7 Z" fill="${p.sandLip}" stroke="${ol}" stroke-width="5" stroke-linejoin="round"/>` +
    // A shine on the top plates.
    `<path d="M${cx - 52} ${cy - 66} A70 70 0 0 1 ${cx - 6} ${cy - 84}" stroke="${p.white}" stroke-width="6" stroke-linecap="round" fill="none" opacity="0.4"/>` +
    lines +
    zzz
  );
}

function mouthPath(kind: PoseShape['mouth'], ol: string, sandLip: string): string {
  switch (kind) {
    case 'grin':
      return `<path d="M222 108 Q234 124 248 106 Z" fill="${ol}" stroke="${ol}" stroke-width="3" stroke-linejoin="round"/><path d="M228 114 Q235 119 242 112" stroke="#e8707c" stroke-width="4" stroke-linecap="round" fill="none"/>`;
    case 'o':
      return `<ellipse cx="238" cy="112" rx="5" ry="6.5" fill="${ol}"/>`;
    case 'flat':
      return `<path d="M228 112 h16" stroke="${ol}" stroke-width="4" stroke-linecap="round"/>`;
    case 'soft':
      return `<path d="M228 114 Q236 110 244 114" stroke="${ol}" stroke-width="4" stroke-linecap="round" fill="none"/>`;
    default:
      return `<path d="M224 108 Q235 120 247 107" stroke="${ol}" stroke-width="4.5" stroke-linecap="round" fill="none"/>` +
        `<ellipse cx="220" cy="106" rx="6" ry="4" fill="${sandLip}" opacity="0.7"/>`;
  }
}

/**
 * The heavy upper eyelid: the part of the eye above lidY, as one path, so
 * no clip path is needed (clip ids clash when many tortoises share a page).
 */
function lid(cx: number, cy: number, radius: number, lidY: number, fill: string, ol: string): string {
  const dy = Math.max(-radius, Math.min(radius, lidY - cy));
  const w = r(Math.sqrt(radius * radius - dy * dy));
  const large = dy > 0 ? 1 : 0;
  return (
    `<path d="M${r(cx - w)} ${r(lidY)} A${radius} ${radius} 0 ${large} 1 ${r(cx + w)} ${r(lidY)} Z" fill="${fill}"/>` +
    `<path d="M${r(cx - w)} ${r(lidY)} H${r(cx + w)}" stroke="${ol}" stroke-width="4" stroke-linecap="round"/>`
  );
}

/** The head and neck, drawn facing right with its pivot at the neck. */
function headSvg(p: NunioPalette, pose: PoseShape, blink: boolean): string {
  const ol = p.night;
  const eyeOpen = blink ? 0 : pose.eye;
  const ex = 226;
  const ey = 86;
  const er = 13;
  let eye: string;
  if (eyeOpen <= 0.05) {
    // Closed: a happy arc for proud, a flat line for asleep and blinks.
    eye =
      pose.mouth === 'grin'
        ? `<path d="M${ex - 10} ${ey + 2} Q${ex} ${ey - 10} ${ex + 10} ${ey + 2}" stroke="${ol}" stroke-width="5" stroke-linecap="round" fill="none"/>`
        : `<path d="M${ex - 11} ${ey + 1} Q${ex} ${ey + 7} ${ex + 11} ${ey + 1}" stroke="${ol}" stroke-width="5" stroke-linecap="round" fill="none"/>`;
  } else {
    const wide = pose.extra === 'shake' ? 3 : 0;
    const [lx, ly] = pose.look;
    const lidY = ey - er - wide + pose.lid * 2 * (er + wide);
    eye =
      `<circle cx="${ex}" cy="${ey}" r="${er + wide}" fill="${p.white}" stroke="${ol}" stroke-width="4.5"/>` +
      `<circle cx="${ex + lx}" cy="${ey + ly}" r="${pose.extra === 'shake' ? 4.5 : 7}" fill="${ol}"/>` +
      `<circle cx="${ex + lx + 2.6}" cy="${ey + ly - 2.8}" r="2.3" fill="${p.white}"/>` +
      (pose.lid > 0 ? lid(ex, ey, er + wide - 1.5, lidY, p.sandLip, ol) : '');
  }
  const brow =
    pose.extra === 'shake'
      ? `<path d="M${ex - 12} ${ey - 24} l20 -6" stroke="${ol}" stroke-width="4.5" stroke-linecap="round"/>`
      : '';
  const wave =
    pose.extra === 'wave'
      ? `<path d="M182 150 C184 128 196 116 206 108" stroke="${ol}" stroke-width="0" fill="none"/>`
      : '';
  const hourglass =
    pose.extra === 'hourglass'
      ? `<g transform="translate(232 118) rotate(10)"><rect x="-13" y="0" width="26" height="5" rx="2" fill="${ol}"/><rect x="-13" y="33" width="26" height="5" rx="2" fill="${ol}"/>` +
        `<path d="M-10 5 H10 L2 19 L10 33 H-10 L-2 19 Z" fill="${p.white}" stroke="${ol}" stroke-width="3" stroke-linejoin="round"/>` +
        `<path d="M-6 30 H6 L0 22 Z" fill="${p.sand}"/><path d="M-6 8 H6 L0 15 Z" fill="${p.sand}"/></g>`
      : '';
  const sparkle =
    pose.extra === 'sparkle'
      ? `<g fill="${p.sand}" stroke="${ol}" stroke-width="3" stroke-linejoin="round"><path d="M250 44 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4 Z"/><path d="M198 34 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3 Z"/></g>`
      : '';
  // The ice-blue scarf a streak freeze lends him, with a snowflake.
  const scarf =
    pose.extra === 'scarf'
      ? `<path d="M204 116 C218 128 236 126 252 112" stroke="${ol}" stroke-width="20" stroke-linecap="round" fill="none"/>` +
        `<path d="M204 116 C218 128 236 126 252 112" stroke="#5cc8f5" stroke-width="12" stroke-linecap="round" fill="none"/>` +
        `<path d="M238 122 l4 28 l11 -5 Z" fill="#5cc8f5" stroke="${ol}" stroke-width="4" stroke-linejoin="round"/>` +
        `<g stroke="#5cc8f5" stroke-width="3.5" stroke-linecap="round"><path d="M252 40 v18 M243 49 h18 M246 43 l12 12 M258 43 l-12 12"/></g>`
      : '';
  return (
    // Neck: a thick sand stroke from inside the shell to the head.
    `<path d="M178 132 C190 128 196 112 204 100" stroke="${ol}" stroke-width="35" stroke-linecap="round" fill="none"/>` +
    `<path d="M178 132 C190 128 196 112 204 100" stroke="${p.sand}" stroke-width="25" stroke-linecap="round" fill="none"/>` +
    // Head.
    `<ellipse cx="224" cy="96" rx="33" ry="29" fill="${p.sand}" stroke="${ol}" stroke-width="5"/>` +
    `<ellipse cx="214" cy="80" rx="10" ry="5" fill="${p.white}" opacity="0.35"/>` +
    `<circle cx="250" cy="96" r="2.2" fill="${ol}" opacity="0.7"/>` +
    eye +
    brow +
    mouthPath(pose.mouth, ol, p.sandLip) +
    hourglass +
    scarf +
    wave +
    sparkle
  );
}

/** The two layers of Nunio in one pose, as SVG documents sharing one viewBox. */
export function nunioParts(palette: NunioPalette, pose: NunioPose, opts: { blink?: boolean } = {}): NunioParts {
  const shape = POSES[pose];
  const wrap = (inner: string) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${NUNIO_W} ${NUNIO_H}" width="${NUNIO_W}" height="${NUNIO_H}">${inner}</svg>`;
  return {
    body: wrap(bodySvg(palette, shape)),
    head: wrap(headSvg(palette, shape, !!opts.blink)),
    neck: { x: 182, y: 128 },
    width: NUNIO_W,
    height: NUNIO_H,
  };
}

/** How far out of the shell the head sits in this pose, 0 to 1. */
export function nunioHeadOut(pose: NunioPose): number {
  return POSES[pose].out;
}

/** Head rotation for this pose, in degrees around the neck. */
export function nunioTilt(pose: NunioPose): number {
  return POSES[pose].tilt;
}

/**
 * The whole tortoise as one SVG, with the head placed as the pose says. For
 * still pictures: icons, share cards and store screenshots.
 */
export function nunioSvg(palette: NunioPalette, pose: NunioPose, opts: { blink?: boolean; background?: string } = {}): string {
  const parts = nunioParts(palette, pose, opts);
  const shape = POSES[pose];
  const inner = (doc: string) => doc.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
  const dx = r((1 - shape.out) * -46);
  const dy = r((1 - shape.out) * 30);
  const bg = opts.background ? `<rect width="${NUNIO_W}" height="${NUNIO_H}" fill="${opts.background}"/>` : '';
  // The head goes behind the shell's rim so it can slide in.
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${NUNIO_W} ${NUNIO_H}" width="${NUNIO_W}" height="${NUNIO_H}">` +
    bg +
    `<g transform="translate(${dx} ${dy}) rotate(${shape.tilt} ${parts.neck.x} ${parts.neck.y})">${inner(parts.head)}</g>` +
    inner(parts.body) +
    `</svg>`
  );
}

/**
 * Nunio from above, for the app icon: the full ring as his shell, four feet
 * and his head poking out at the top right. Drawn on a 1024 square.
 */
export function nunioTopSvg(palette: NunioPalette, opts: { background?: string; size?: number; mono?: string } = {}): string {
  const S = 1024;
  const c = S / 2 + 30;
  const ro = 280;
  const ri = 140;
  const n = palette.plates.length;
  const step = 360 / n;
  const gap = 5;
  const ol = palette.night;
  const fill = (color: string) => opts.mono ?? color;
  const plates = palette.plates
    .map((color, i) => `<path d="${plate(c, c, ro, ri, -90 + i * step + gap / 2, -90 + (i + 1) * step - gap / 2)}" fill="${fill(color)}"/>`)
    .join('');
  const foot = (deg: number) => {
    const [x, y] = arcPoint(c, c, ro + 34, deg);
    return `<ellipse cx="${x}" cy="${y}" rx="78" ry="86" transform="rotate(${deg + 90} ${x} ${y})" fill="${fill(palette.sand)}" stroke="${opts.mono ? 'none' : ol}" stroke-width="22"/>`;
  };
  const [hx, hy] = arcPoint(c, c, ro + 60, -45);
  const head = opts.mono
    ? `<circle cx="${hx}" cy="${hy}" r="136" fill="${opts.mono}"/>`
    : `<circle cx="${hx}" cy="${hy}" r="136" fill="${palette.sand}" stroke="${ol}" stroke-width="22"/>` +
      `<circle cx="${hx - 34}" cy="${hy - 6}" r="34" fill="${palette.white}" stroke="${ol}" stroke-width="14"/>` +
      `<circle cx="${hx + 42}" cy="${hy + 30}" r="34" fill="${palette.white}" stroke="${ol}" stroke-width="14"/>` +
      `<circle cx="${hx - 28}" cy="${hy - 2}" r="17" fill="${ol}"/>` +
      `<circle cx="${hx + 48}" cy="${hy + 34}" r="17" fill="${ol}"/>` +
      `<circle cx="${hx - 22}" cy="${hy - 10}" r="6" fill="${palette.white}"/>` +
      `<circle cx="${hx + 54}" cy="${hy + 26}" r="6" fill="${palette.white}"/>`;
  const bg = opts.background ? `<rect width="${S}" height="${S}" fill="${opts.background}"/>` : '';
  const size = opts.size ?? S;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" width="${size}" height="${size}">` +
    bg +
    `<g transform="translate(${S / 2} ${S / 2}) scale(0.86) translate(${-S / 2} ${-S / 2})">` +
    [-100, 10, 80, -170].map(foot).join('') +
    `<path d="M${c - 20} ${c + ro} l20 70 l20 -70 Z" fill="${fill(palette.sandLip)}" stroke="${opts.mono ? 'none' : ol}" stroke-width="18" stroke-linejoin="round" transform="rotate(45 ${c} ${c})"/>` +
    head +
    `<circle cx="${c}" cy="${c}" r="${ro + 14}" fill="${opts.mono ? 'none' : ol}"/>` +
    plates +
    `<circle cx="${c}" cy="${c}" r="${ri - 8}" fill="${fill(palette.sand)}"/>` +
    (opts.mono
      ? ''
      : `<path d="M${c - 46} ${c - 70} h92 l-46 70 l46 70 h-92 l46 -70 Z" fill="${palette.sandLip}" stroke="${ol}" stroke-width="16" stroke-linejoin="round"/>`) +
    `</g></svg>`
  );
}

/** The bare Nunio ring, the shell before it becomes Nunio: nine plates on a square of 200. */
export function ringSvg(palette: NunioPalette): string {
  const n = palette.plates.length;
  const step = 360 / n;
  const plates = palette.plates.map((color, i) => `<path d="${plate(100, 100, 92, 56, -90 + i * step + 2.5, -90 + (i + 1) * step - 2.5)}" fill="${color}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">${plates}</svg>`;
}

/**
 * The Nunio hourglass with the sand part way through: 0 all sand on top,
 * 1 all sand below. On a 60 by 80 box.
 */
export function hourglassSvg(palette: NunioPalette, progress: number): string {
  const p = Math.max(0, Math.min(1, progress));
  const ol = palette.night;
  // Top bulb: a triangle from y 10 to 40; the sand sinks from its top.
  const topY = 14 + 24 * p;
  const topHalf = r(((40 - topY) / 26) * 18);
  // Bottom bulb: sand piles up from y 70.
  const botY = 70 - 24 * p;
  const botHalf = r(((70 - botY) / 26) * 18 + 4 * (1 - p));
  const stream = p > 0 && p < 1 ? `<path d="M30 40 V${r(botY)}" stroke="${palette.sand}" stroke-width="2.5"/>` : '';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 80" width="60" height="80">` +
    `<path d="M10 10 H50 L33 40 L50 70 H10 L27 40 Z" fill="#ffffff" stroke="${ol}" stroke-width="4" stroke-linejoin="round"/>` +
    (p < 1 ? `<path d="M${r(30 - topHalf)} ${r(topY)} H${r(30 + topHalf)} L30 40 Z" fill="${palette.sand}"/>` : '') +
    (p > 0 ? `<path d="M${r(30 - Math.max(2, botHalf))} 68 H${r(30 + Math.max(2, botHalf))} L30 ${r(botY)} Z" fill="${palette.sand}"/>` : '') +
    stream +
    `<rect x="6" y="4" width="48" height="8" rx="3" fill="${ol}"/>` +
    `<rect x="6" y="68" width="48" height="8" rx="3" fill="${ol}"/>` +
    `</svg>`
  );
}
