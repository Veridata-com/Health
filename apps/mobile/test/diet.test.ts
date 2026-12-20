/**
 * The diet variety check: which groups count for which diet, the verdict,
 * the tick-all answer format and the variety tasks it hands out.
 */
import { describe, expect, it } from 'vitest';
import { dietGroupsFor, multiValues, NONE, toggleMulti } from '../src/quiz/diet';
import { dietVariety, taskGaps } from '../src/quiz/variety';
import { provenGroups, tasksFor, taskIds, varietyTaskIds } from '../src/ranks/engine';
import { taskProof } from '../src/ranks/tasks';

describe('tick-all answers', () => {
  const order = ['wholeGrains', 'nuts', 'legumes', 'fish', 'dairy', NONE];
  it('keeps option order and toggles values', () => {
    let a = toggleMulti(undefined, 'legumes', order);
    a = toggleMulti(a, 'wholeGrains', order);
    expect(a).toBe('wholeGrains,legumes');
    expect(toggleMulti(a, 'legumes', order)).toBe('wholeGrains');
    expect(toggleMulti('wholeGrains', 'wholeGrains', order)).toBe('');
  });
  it('none clears the rest, and a value clears none', () => {
    expect(toggleMulti('nuts,fish', NONE, order)).toBe(NONE);
    expect(toggleMulti(NONE, 'nuts', order)).toBe('nuts');
    expect(multiValues(NONE)).toEqual([]);
    expect(multiValues('unsure')).toEqual([]);
  });
  it('drops values the diet no longer shows', () => {
    const vegan = [...dietGroupsFor('vegan'), NONE];
    expect(toggleMulti('fish,dairy', 'nuts', vegan)).toBe('nuts');
  });
});

describe('dietVariety', () => {
  it('waits for both diet answers', () => {
    expect(dietVariety({})).toBeNull();
    expect(dietVariety({ dietType: 'vegan' })).toBeNull();
    expect(dietVariety({ dietType: 'vegan', dietFoods: 'unsure' })).toBeNull();
  });
  it('calls an omnivore with every group varied', () => {
    const v = dietVariety({ dietType: 'omnivore', dietFoods: 'wholeGrains,nuts,legumes,fish,dairy', fruitVeg: '1-4' });
    expect(v).toMatchObject({ verdict: 'varied', gaps: [], covered: 6, checked: 6 });
  });
  it('puts B12 first for a vegan without it', () => {
    const v = dietVariety({ dietType: 'vegan', dietFoods: 'wholeGrains,nuts,legumes', fruitVeg: '>=5' });
    expect(v).toMatchObject({ verdict: 'mostly', gaps: ['b12'], checked: 5 });
  });
  it('lets dairy stand in for B12 on a vegetarian diet', () => {
    expect(dietVariety({ dietType: 'vegetarian', dietFoods: 'wholeGrains,nuts,legumes,dairy', fruitVeg: '1-4' })?.verdict).toBe('varied');
    expect(dietVariety({ dietType: 'vegetarian', dietFoods: 'wholeGrains,nuts,legumes', fruitVeg: '1-4' })?.gaps).toEqual(['b12']);
  });
  it('never asks fish of vegetarians or dairy of vegans', () => {
    expect(dietVariety({ dietType: 'vegetarian', dietFoods: NONE, fruitVeg: '0' })?.gaps).not.toContain('fish');
    expect(dietVariety({ dietType: 'vegan', dietFoods: NONE, fruitVeg: '0' })?.gaps).not.toContain('dairy');
  });
  it('calls a diet with two or more gaps narrow, most important first', () => {
    const v = dietVariety({ dietType: 'pescatarian', dietFoods: 'fish,dairy', fruitVeg: '0' });
    expect(v?.verdict).toBe('narrow');
    expect(v?.gaps).toEqual(['fruitVeg', 'legumes', 'nuts', 'wholeGrains']);
  });
  it('leaves fruit and veg out when it was skipped', () => {
    expect(dietVariety({ dietType: 'omnivore', dietFoods: 'wholeGrains,nuts,legumes,fish,dairy', fruitVeg: 'unsure' })).toMatchObject({ verdict: 'varied', checked: 5 });
  });
  it('counts groups proven by finished tasks', () => {
    const a = { dietType: 'omnivore', dietFoods: 'wholeGrains,nuts,fish,dairy', fruitVeg: '1-4' };
    expect(dietVariety(a)?.gaps).toEqual(['legumes']);
    expect(dietVariety(a, provenGroups([{ id: 'diet.v.legumes', day: '2026-12-20' }]))?.verdict).toBe('varied');
  });
});

describe('variety tasks', () => {
  const a = { dietType: 'vegan', dietFoods: 'wholeGrains', fruitVeg: '0' };
  it('hands out one task per missing food group, not for fruit and veg', () => {
    expect(taskGaps(dietVariety(a))).toEqual(['b12', 'legumes', 'nuts']);
    expect(varietyTaskIds(a)).toEqual(['diet.v.b12', 'diet.v.legumes', 'diet.v.nuts']);
  });
  it('adds them to the diet marker only', () => {
    expect(tasksFor('diet', 1, a)).toEqual([...taskIds('diet', 1), 'diet.v.b12', 'diet.v.legumes', 'diet.v.nuts']);
    expect(tasksFor('sleep', 1, a)).toEqual(taskIds('sleep', 1));
  });
  it('proves B12 with a photo and the rest in the check-in', () => {
    expect(taskProof('diet.v.b12')).toEqual({ kind: 'photo' });
    expect(taskProof('diet.v.nuts')).toEqual({ kind: 'checkin', days: 3 });
    expect(taskProof('diet.v.legumes')).toEqual({ kind: 'checkin', days: 1 });
  });
});
