/**
 * Engine validation against official life expectancy, for every launch
 * country with baseline data: the average profile (no habits answered)
 * must reproduce the official figure within 0.3 years.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tableLifeExpectancy } from '../src';

const DATA = join(__dirname, '../../baseline/data');
const LIFE_TABLE_DIRS = ['eurostat', 'ons', 'cdc'];
const files = LIFE_TABLE_DIRS.flatMap((dir) =>
  readdirSync(join(DATA, dir))
    .filter((f) => f.endsWith('.json'))
    .map((f) => join(DATA, dir, f)),
);

describe('engine validation against official life expectancy', () => {
  it('has baseline data for every EU country, the UK and the US', () => {
    expect(files.length).toBeGreaterThanOrEqual(58);
  });
  for (const file of files) {
    const d = JSON.parse(readFileSync(file, 'utf8'));
    it(`${d.country} ${d.sex} reproduces ${d.lifeTable.officialE0} within 0.3 years`, () => {
      expect(d.lifeTable.mx).toHaveLength(111);
      const e0 = tableLifeExpectancy(d.lifeTable.mx, 0);
      expect(Math.abs(e0 - d.lifeTable.officialE0)).toBeLessThan(0.3);
    });
  }
});
