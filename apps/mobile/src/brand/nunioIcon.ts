/**
 * The app icon: Nunio peeking over the rim of his shell, on sun yellow.
 *
 * A flat drawing on a 100 by 100 grid: a wide head with a small beak and
 * nostrils, a faceted shell with hexagon plates, and two clawed paws on the
 * rim, all with a thick night outline. Pure drawing code with no React Native
 * imports, so the brand-asset script and anything else can draw the same icon.
 */

export interface NunioIconPalette {
  /** The tile. */
  sun: string;
  /** Head, shell and paws. */
  shell: string;
  /** The hexagon plates on the shell. */
  plate: string;
  /** Outline and pupils. */
  night: string;
  white: string;
}

export interface NunioIconOptions {
  /** Fill the tile with the sun colour. Off for the Android foreground layer. */
  background?: boolean;
  /**
   * Extend the shell past the edges of the grid, for layers that are drawn
   * larger than they are shown, such as Android's adaptive icon foreground.
   */
  bleed?: boolean;
  /**
   * One colour on a transparent ground, for Android's themed icon: the shapes
   * are filled with this colour and the outlines and pupils are cut out.
   */
  mono?: string;
  /** The viewBox, for drawing the grid inside a larger canvas. */
  viewBox?: string;
}

const OUTLINE = 3.6;

function stroke(color: string, width = OUTLINE): string {
  return `stroke="${color}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"`;
}

function drawing(c: NunioIconPalette, bleed: boolean): string {
  const ol = (w?: number) => stroke(c.night, w);
  const eye = (x: number, y: number, id: string) =>
    `<clipPath id="${id}"><ellipse cx="${x}" cy="${y}" rx="6.2" ry="7.2"/></clipPath>` +
    `<ellipse cx="${x}" cy="${y}" rx="6.2" ry="7.2" fill="${c.white}"/>` +
    `<g clip-path="url(#${id})"><circle cx="${x + 0.9}" cy="${y + 1}" r="3.97" fill="${c.night}"/><circle cx="${x + 2.39}" cy="${y - 1.02}" r="1.49" fill="${c.white}"/></g>` +
    `<ellipse cx="${x}" cy="${y}" rx="6.2" ry="7.2" fill="none" ${ol(2.6)}/>`;
  const head =
    `<g transform="translate(50 42) scale(1.12)">` +
    `<path d="M-23 -1 C-23 -16 -13 -21 0 -21 C13 -21 23 -16 23 -1 C23 9 13 16 2.2 18.6 L0 20 L-2.2 18.6 C-13 16 -23 9 -23 -1 Z" fill="${c.shell}" ${ol()}/>` +
    eye(-9, -4, 'nunio-eye-l') +
    eye(9, -4, 'nunio-eye-r') +
    `<circle cx="-2.4" cy="6" r="1" fill="${c.night}"/><circle cx="2.4" cy="6" r="1" fill="${c.night}"/>` +
    `<path d="M-6 10 L0 13.2 L6 10" fill="none" ${ol(2.6)}/>` +
    `</g>`;
  const shellPath = bleed
    ? 'M-30 135 L-30 108 L2 104 L8 82 L26 70 L50 66 L74 70 L92 82 L98 104 L130 108 L130 135 Z'
    : 'M2 104 L8 82 L26 70 L50 66 L74 70 L92 82 L98 104 Z';
  const shell =
    `<path d="${shellPath}" fill="${c.shell}" ${ol()}/>` +
    `<path d="M41 76 L50 72 L59 76 L59 87 L50 91 L41 87 Z" fill="${c.plate}" ${ol(3)}/>` +
    `<path d="M16 90 L24 80 L33 82 L35 94 L26 102 L16 102 Z" fill="${c.plate}" ${ol(3)}/>` +
    `<path d="M84 90 L76 80 L67 82 L65 94 L74 102 L84 102 Z" fill="${c.plate}" ${ol(3)}/>` +
    (bleed
      ? `<path d="M-6 118 L4 110 L14 112 L16 124 L6 132 L-6 132 Z" fill="${c.plate}" ${ol(3)}/><path d="M106 118 L96 110 L86 112 L84 124 L94 132 L106 132 Z" fill="${c.plate}" ${ol(3)}/><path d="M41 106 L50 102 L59 106 L59 117 L50 121 L41 117 Z" fill="${c.plate}" ${ol(3)}/>`
      : '');
  const paw = (x: number, y: number, rot: number) =>
    `<g transform="translate(${x} ${y}) scale(1.15) rotate(${rot})">` +
    `<path d="M-6.5 3 L-6 -4 Q0 -7 6 -4 L6.5 3 Z" fill="${c.shell}" ${ol(3)}/>` +
    `<path d="M-3 3 V0.5 M0 3 V0.5 M3 3 V0.5" ${ol(1.8)}/></g>`;
  return head + shell + paw(26, 73, -14) + paw(74, 73, 14);
}

export function nunioIconSvg(palette: NunioIconPalette, opts: NunioIconOptions = {}): string {
  const viewBox = opts.viewBox ?? '0 0 100 100';
  const bleed = opts.bleed ?? false;
  if (opts.mono) {
    // Shapes white and lines black inside a mask: the lines become holes.
    const mask = drawing({ sun: '#000', shell: '#fff', plate: '#fff', night: '#000', white: '#fff' }, bleed);
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">` +
      `<mask id="nunio-mono" maskUnits="userSpaceOnUse" x="-50" y="-50" width="200" height="200"><rect x="-50" y="-50" width="200" height="200" fill="#000"/>${mask}</mask>` +
      `<rect x="-50" y="-50" width="200" height="200" fill="${opts.mono}" mask="url(#nunio-mono)"/></svg>`
    );
  }
  const tile = opts.background === false ? '' : `<rect x="-50" y="-50" width="200" height="200" fill="${palette.sun}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${tile}${drawing(palette, bleed)}</svg>`;
}
