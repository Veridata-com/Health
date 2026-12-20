/**
 * How a rank task is proven. Ticking a box was too easy, so every task now
 * needs proof of one of two kinds:
 *
 * - Check-in tasks are things you do on a day (skip caffeine after lunch,
 *   walk after a meal). The daily check-in asks about them, and a task is
 *   done once you said yes on as many days as it asks for.
 * - Photo tasks leave something you can show (tomorrow's to-dos on paper, a
 *   side salad, the cut veg in the fridge). A photo finishes them, and the
 *   photo goes into your proof library.
 *
 * Pure, so the tests can import it.
 */
import type { TaskTick } from './engine';

export type TaskProof = { kind: 'checkin'; days: number } | { kind: 'photo' };

/** Drops for a finished task, on top of its points. */
export const TASK_DROPS = 10;

/** Tasks proven with a photo. */
const PHOTO = new Set([
  'sleep.0.1',
  'sleep.0.2',
  'sleep.1.1',
  'sleep.2.2',
  'sleep.4.2',
  'movement.0.1',
  'movement.1.2',
  'movement.2.1',
  'movement.3.1',
  'movement.3.2',
  'movement.4.1',
  'fitness.4.1',
  'fitness.4.2',
  'diet.0.1',
  'diet.0.2',
  'diet.1.1',
  'diet.1.2',
  'diet.2.2',
  'diet.3.1',
  'diet.3.2',
  'diet.4.1',
  'diet.4.2',
  'alcohol.1.1',
  'alcohol.2.2',
  'alcohol.4.1',
  'smoking.1.1',
  'smoking.2.1',
  'smoking.3.1',
  'smoking.4.1',
  // Diet variety: the pack on the shelf proves a B12 source.
  'diet.v.b12',
]);

/** Days of yes a check-in task needs, when it is more than one. */
const DAYS: Record<string, number> = {
  'sleep.1.2': 3,
  'sleep.2.1': 3,
  'sleep.3.1': 2,
  'sleep.3.2': 3,
  'movement.1.1': 3,
  'fitness.1.1': 2,
  'fitness.2.2': 2,
  'diet.2.1': 3,
  'alcohol.0.1': 7,
  'alcohol.0.2': 2,
  'alcohol.2.1': 3,
  'alcohol.3.1': 2,
  // Diet variety, as often as the guideline asks: nuts and whole grains on
  // most days, so three days; beans or lentils and fish once a week.
  'diet.v.wholeGrains': 3,
  'diet.v.nuts': 3,
  'diet.v.legumes': 1,
  'diet.v.fish': 1,
  'diet.v.dairy': 3,
};

export function taskProof(id: string): TaskProof {
  if (PHOTO.has(id)) return { kind: 'photo' };
  return { kind: 'checkin', days: DAYS[id] ?? 1 };
}

/** Days a check-in task was answered yes, per task id. */
export type TaskDays = Record<string, string[]>;

/** Yes-days so far for a check-in task, never more than it needs. */
export function taskHave(id: string, days: TaskDays): number {
  const p = taskProof(id);
  if (p.kind !== 'checkin') return 0;
  return Math.min(p.days, new Set(days[id] ?? []).size);
}

/** Whether a check-in task has all its days. */
export function taskComplete(id: string, days: TaskDays): boolean {
  const p = taskProof(id);
  return p.kind === 'checkin' && taskHave(id, days) >= p.days;
}

/** Photos in the library, newest first. */
export function proofPhotos(ticks: TaskTick[]): (TaskTick & { photo: string })[] {
  return ticks
    .filter((x): x is TaskTick & { photo: string } => typeof x.photo === 'string' && x.photo.length > 0)
    .sort((a, b) => (b.at ?? b.day).localeCompare(a.at ?? a.day));
}

/** How many of the newest photos everyone can see; the rest is Plus. */
export const FREE_PHOTOS = 6;
