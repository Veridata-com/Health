/**
 * The care tasks: each of Nunio's needs has two or three ways to help, so a
 * rescue rarely looks the same twice in a row. Every task takes about eight
 * seconds and cannot be failed.
 *
 * drag: pull each item onto Nunio. tap: tap each item as it appears around
 * him. hold: press and hold until the meter fills.
 */
import type { CareItem } from '../brand/careItems';
import type { NunioPose } from '../brand/nunio';
import type { HabitId } from '../tracking/habits';

export type Mechanic = 'drag' | 'tap' | 'hold';

export interface CareTask {
  habit: HabitId;
  mechanic: Mechanic;
  /** The items, one per step; hold tasks have none. */
  items: CareItem[];
  /** Nunio while you help, and once the task is done. */
  pose: NunioPose;
  endPose: NunioPose;
}

const task = (habit: HabitId, mechanic: Mechanic, items: CareItem[], pose: NunioPose, endPose: NunioPose): CareTask => ({ habit, mechanic, items, pose, endPose });

export const CARE_TASKS: Record<HabitId, CareTask[]> = {
  fruitVeg: [
    task('fruitVeg', 'drag', ['apple', 'carrot', 'broccoli'], 'curious', 'proud'),
    task('fruitVeg', 'tap', ['apple', 'broccoli', 'carrot', 'apple'], 'curious', 'proud'),
    // A mixed plate: beans, nuts and whole grains, the groups the variety check asks about.
    task('fruitVeg', 'drag', ['bean', 'nut', 'grain'], 'curious', 'proud'),
  ],
  sleep: [
    task('sleep', 'tap', ['bulb', 'bulb', 'bulb'], 'tired', 'asleep'),
    task('sleep', 'hold', [], 'tired', 'asleep'),
  ],
  activity: [
    task('activity', 'tap', ['step', 'step', 'step', 'step'], 'curious', 'proud'),
    task('activity', 'hold', [], 'curious', 'proud'),
  ],
  fitness: [
    task('fitness', 'hold', [], 'curious', 'proud'),
    task('fitness', 'tap', ['step', 'step', 'step', 'step'], 'curious', 'proud'),
  ],
  alcohol: [
    task('alcohol', 'drag', ['glass', 'glass', 'glass'], 'curious', 'proud'),
    task('alcohol', 'tap', ['glass', 'glass', 'glass'], 'curious', 'proud'),
  ],
  smokeFree: [
    task('smokeFree', 'tap', ['puff', 'puff', 'puff', 'puff'], 'gentle', 'proud'),
    task('smokeFree', 'drag', ['flower', 'leaf', 'flower'], 'gentle', 'proud'),
  ],
  weight: [
    task('weight', 'drag', ['leaf', 'apple', 'glass'], 'curious', 'proud'),
    task('weight', 'tap', ['leaf', 'apple', 'glass'], 'curious', 'proud'),
  ],
};

/** One task per habit, varied by the day and the rescues done before. */
export function tasksFor(habits: HabitId[], seed: number): CareTask[] {
  return habits.map((h, i) => {
    const options = CARE_TASKS[h];
    return options[(seed + i) % options.length] as CareTask;
  });
}

/** A number that changes from rescue to rescue, to vary the tasks. */
export function seedOf(day: string, rescuesBefore: number): number {
  return Number(day.replaceAll('-', '')) % 97 + rescuesBefore;
}
