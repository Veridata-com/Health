/**
 * Pixel art as SVG paths: a sprite is a list of rows, one character a pixel,
 * '.' for empty. Same-colored runs in a row are merged into one rectangle, and
 * every color becomes one path, ready for SVG or Skia.
 */

export interface PixelLayer {
  color: string;
  /** Path of 1 by 1 squares on the sprite's grid. */
  d: string;
}

export function spriteLayers(rows: readonly string[], palette: Record<string, string>): PixelLayer[] {
  const paths = new Map<string, string[]>();
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const c = row[x] as string;
      const color = palette[c];
      if (c === '.' || !color) {
        x++;
        continue;
      }
      let end = x + 1;
      while (end < row.length && row[end] === c) end++;
      const list = paths.get(color) ?? [];
      list.push(`M${x} ${y}h${end - x}v1h${x - end}z`);
      paths.set(color, list);
      x = end;
    }
  });
  return [...paths].map(([color, parts]) => ({ color, d: parts.join('') }));
}

/** Width of the widest row: the sprite's grid size. */
export const gridOf = (rows: readonly string[]): number => Math.max(rows.length, ...rows.map((r) => r.length));
