/**
 * Pixel avatars: random ones use only free parts and every skin tone; every
 * part draws on the grid; streak and Plus parts open as promised.
 */
import { describe, expect, it } from 'vitest';
import { AVATAR_GRID, avatarCells, avatarLayers, isOpen, PART_ORDER, PARTS, parseAvatar, randomAvatar } from '../src/avatar/parts';
import type { Avatar } from '../src/avatar/parts';

describe('avatars', () => {
  it('starts everyone with free parts, every skin tone possible', () => {
    let seed = 7;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const skins = new Set<string>();
    for (let i = 0; i < 400; i++) {
      const a = randomAvatar(rand);
      skins.add(a.skin);
      for (const p of PART_ORDER) expect(PARTS[p].find((c) => c.id === a[p])?.need ?? null).toBeNull();
    }
    expect(skins.size).toBe(PARTS.skin.length);
  });

  it('draws every choice of every part on the grid', () => {
    const base: Avatar = { skin: 's1', hair: 'short', hairColor: 'black', top: 'green', bg: 'mint', extra: 'none' };
    for (const p of PART_ORDER) {
      for (const c of PARTS[p]) {
        const cells = avatarCells({ ...base, [p]: c.id });
        expect(cells).toHaveLength(AVATAR_GRID);
        for (const r of cells) expect(r).toHaveLength(AVATAR_GRID);
        expect(avatarLayers({ ...base, [p]: c.id }).length).toBeGreaterThan(4);
      }
    }
  });

  it('opens streak parts at the streak and Plus parts with Plus', () => {
    expect(isOpen({ streak: 7 }, { bestStreak: 6, isPlus: true })).toBe(false);
    expect(isOpen({ streak: 7 }, { bestStreak: 7, isPlus: false })).toBe(true);
    expect(isOpen({ plus: true }, { bestStreak: 100, isPlus: false })).toBe(false);
    expect(isOpen({ plus: true }, { bestStreak: 0, isPlus: true })).toBe(true);
    expect(isOpen(null, { bestStreak: 0, isPlus: false })).toBe(true);
  });

  it('reads back a saved avatar and rejects a broken one', () => {
    const a = randomAvatar();
    expect(parseAvatar(JSON.stringify(a))).toEqual(a);
    expect(parseAvatar('{"skin":1}')).toBeNull();
    expect(parseAvatar('not json')).toBeNull();
  });
});
