/**
 * The pixel-art icons: every sprite is square on its grid, uses only its
 * own palette characters, and draws something.
 */
import { describe, expect, it } from 'vitest';
import { GAME_GRID, GAME_ICONS, TONE_OF } from '../src/components/gameIconPaths';
import { ICON_GRID, SPRITES } from '../src/components/iconPaths';
import { spriteLayers } from '../src/components/pixel/layers';

describe('pixel icons', () => {
  for (const [name, rows] of Object.entries(SPRITES)) {
    it(`${name} is ${ICON_GRID} by ${ICON_GRID} in '#', '+' and '.'`, () => {
      expect(rows).toHaveLength(ICON_GRID);
      for (const r of rows) expect(r).toMatch(new RegExp(`^[#+.]{${ICON_GRID}}$`));
      expect(spriteLayers(rows, { '#': 'a', '+': 'b' }).length).toBeGreaterThan(0);
    });
  }
  for (const [name, def] of Object.entries(GAME_ICONS)) {
    it(`game icon ${name} is ${GAME_GRID} by ${GAME_GRID} in its tones`, () => {
      expect(def.rows).toHaveLength(GAME_GRID);
      const chars = `[${Object.keys(TONE_OF).join('')}.]`;
      for (const r of def.rows) expect(r).toMatch(new RegExp(`^${chars}{${GAME_GRID}}$`));
    });
  }
  it('merges runs of one color into one rectangle', () => {
    expect(spriteLayers(['.##.'], { '#': 'x' })).toEqual([{ color: 'x', d: 'M1 0h2v1h-2z' }]);
  });
});
