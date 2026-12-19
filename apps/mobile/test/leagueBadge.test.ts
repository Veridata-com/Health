/**
 * The pixel-art league badges: every league draws, each looks different,
 * and the tree inside grows up the ladder.
 */
import { describe, expect, it } from 'vitest';
import { LEAGUES } from '../src/retention/engine';
import { BADGE_GRID, badgeCells, badgeLayers } from '../src/components/leagueBadge/pixels';

const treeCells = (tier: number) => badgeCells(tier).flat().filter((c) => c !== null && 'gGbByrsS'.includes(c)).length;

describe('league badges', () => {
  it('draws one badge per league on the grid', () => {
    for (let tier = 0; tier < LEAGUES.length; tier++) {
      const cells = badgeCells(tier);
      expect(cells).toHaveLength(BADGE_GRID);
      expect(cells.every((row) => row.length === BADGE_GRID)).toBe(true);
      expect(badgeLayers(tier).length).toBeGreaterThan(5);
    }
  });

  it('gives every league its own look', () => {
    const shapes = new Set(LEAGUES.map((_, tier) => JSON.stringify(badgeLayers(tier))));
    expect(shapes.size).toBe(LEAGUES.length);
  });

  it('grows the tree from Bronze to Emerald', () => {
    for (let tier = 1; tier <= 5; tier++) expect(treeCells(tier)).toBeGreaterThan(treeCells(tier - 1));
  });

  it('outlines the frame, so no badge has a bare edge', () => {
    for (let tier = 0; tier < LEAGUES.length; tier++) {
      const cells = badgeCells(tier);
      cells.forEach((row, y) =>
        row.forEach((c, x) => {
          if (!c) return;
          const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !cells[y + dy!]?.[x + dx!]);
          if (edge) expect(c).toBe('o');
        }),
      );
    }
  });
});
