/**
 * The app icon: Nunio peeking over the rim of his shell, on sun yellow.
 *
 * A flat cartoon on a 100 by 100 grid: a round head with big shiny eyes,
 * light cheeks and a smile, the dome of his shell with three plates, and two
 * clawed hands on the rim, all with a thick night outline. Pure drawing code
 * with no React Native imports, so the brand-asset script and anything else
 * can draw the same icon.
 */

export interface NunioIconPalette {
  /** The tile. */
  sun: string;
  /** Head, shell and hands. */
  shell: string;
  /** Plates, cheeks and the shine on the head. */
  plate: string;
  /** Outline and pupils. */
  night: string;
  white: string;
}

export interface NunioIconOptions {
  /** Fill the tile with the sun colour. Off for the Android foreground layer. */
  background?: boolean;
  /**
   * One colour on a transparent ground, for Android's themed icon: the shapes
   * are filled with this colour and the outlines and pupils are cut out.
   */
  mono?: string;
  /** The viewBox, for drawing the grid inside a larger canvas. */
  viewBox?: string;
}

const OUTLINE = 3.6;
const r = (n: number) => Math.round(n * 100) / 100;

function drawing(c: NunioIconPalette, mono: boolean): string {
  const ol = (w = OUTLINE) => `stroke="${c.night}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;

  // Head: centre (50, 46), radius 24.
  const cx = 50;
  const cy = 46;
  const R = 24;
  let s = `<ellipse cx="${cx}" cy="${cy}" rx="${R + 1.5}" ry="${R}" fill="${c.shell}" ${ol()}/>`;
  if (!mono) {
    s += `<path d="M${r(cx - R * 0.62)} ${r(cy - R * 0.62)} Q${r(cx - R * 0.2)} ${r(cy - R * 0.9)} ${r(cx + R * 0.1)} ${r(cy - R * 0.86)}" fill="none" stroke="${c.plate}" stroke-width="3" stroke-linecap="round"/>`;
  }
  const eye = (x: number, y: number, id: string) => {
    const rx = 7.2;
    const ry = 8.6;
    const px = x + 0.8;
    const py = y + 1.2;
    return (
      `<clipPath id="${id}"><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/></clipPath>` +
      `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c.white}"/>` +
      `<g clip-path="url(#${id})"><circle cx="${px}" cy="${py}" r="${r(rx * 0.66)}" fill="${c.night}"/>` +
      `<circle cx="${r(px + rx * 0.26)}" cy="${r(py - ry * 0.3)}" r="${r(rx * 0.24)}" fill="${c.white}"/>` +
      `<circle cx="${r(px - rx * 0.22)}" cy="${r(py + ry * 0.24)}" r="${r(rx * 0.1)}" fill="${c.white}"/></g>` +
      `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="none" ${ol(2.8)}/>`
    );
  };
  s += eye(r(cx - R * 0.4), r(cy - R * 0.06), 'nunio-eye-l') + eye(r(cx + R * 0.4), r(cy - R * 0.06), 'nunio-eye-r');
  if (!mono) {
    s += `<ellipse cx="${r(cx - R * 0.68)}" cy="${r(cy + R * 0.36)}" rx="4" ry="2.6" fill="${c.plate}"/><ellipse cx="${r(cx + R * 0.68)}" cy="${r(cy + R * 0.36)}" rx="4" ry="2.6" fill="${c.plate}"/>`;
  }
  const my = r(cy + R * 0.46);
  s += `<path d="M${cx - 4.5} ${my} Q${cx} ${r(my + 4.4)} ${cx + 4.5} ${my}" fill="none" ${ol(2.8)}/>`;

  // Shell: the top of a dome, centre (50, 104), with three plates.
  const sy = 104;
  const srx = 46;
  const sry = 32;
  const top = sy - sry;
  s += `<clipPath id="nunio-shell"><ellipse cx="50" cy="${sy}" rx="${srx}" ry="${sry}"/></clipPath>`;
  s += `<ellipse cx="50" cy="${sy}" rx="${srx}" ry="${sry}" fill="${c.shell}" ${ol()}/>`;
  s += `<g clip-path="url(#nunio-shell)">`;
  s += `<path d="M38 ${top + 9} L62 ${top + 9} L68 ${top + 24} L32 ${top + 24} Z" fill="${c.plate}" ${ol(2.8)}/>`;
  s += `<path d="M8 ${top + 24} L28 ${top + 11} L33 ${top + 24}" fill="${c.plate}" ${ol(2.8)}/>`;
  s += `<path d="M92 ${top + 24} L72 ${top + 11} L67 ${top + 24}" fill="${c.plate}" ${ol(2.8)}/>`;
  s += `</g><ellipse cx="50" cy="${sy}" rx="${srx}" ry="${sry}" fill="none" ${ol()}/>`;

  // Hands on the rim.
  const hand = (x: number, y: number) =>
    `<ellipse cx="${x}" cy="${y}" rx="6.6" ry="5.2" fill="${c.shell}" ${ol(3)}/>` +
    `<path d="M${r(x - 2.2)} ${y - 5} V${y - 2} M${r(x + 2.2)} ${y - 5} V${y - 2}" ${ol(1.8)}/>`;
  s += hand(31, 73) + hand(69, 73);
  return s;
}

export function nunioIconSvg(palette: NunioIconPalette, opts: NunioIconOptions = {}): string {
  const viewBox = opts.viewBox ?? '0 0 100 100';
  if (opts.mono) {
    // Shapes white and lines black inside a mask: the lines become holes.
    const mask = drawing({ sun: '#000', shell: '#fff', plate: '#fff', night: '#000', white: '#fff' }, true);
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">` +
      `<mask id="nunio-mono" maskUnits="userSpaceOnUse" x="-50" y="-50" width="200" height="200"><rect x="-50" y="-50" width="200" height="200" fill="#000"/>${mask}</mask>` +
      `<rect x="-50" y="-50" width="200" height="200" fill="${opts.mono}" mask="url(#nunio-mono)"/></svg>`
    );
  }
  const tile = opts.background === false ? '' : `<rect x="-50" y="-50" width="200" height="200" fill="${palette.sun}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${tile}${drawing(palette, false)}</svg>`;
}
