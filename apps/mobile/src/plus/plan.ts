/**
 * The personal plan for Plus members, a first version: today's target for
 * each daily habit as a quest, the habit behind the top change first, then
 * the rest by what the model says each is worth.
 */
import type { QuestProgress } from '../retention/engine';
import { habit } from '../tracking/habits';
import type { HabitId } from '../tracking/habits';
import type { Worths } from '../years/worth';

export function planQuests(daily: HabitId[], worths: Worths, met: Set<HabitId>, topFactor: string | null): QuestProgress[] {
  const worth = (h: HabitId) => worths[h]?.p50 ?? 0;
  const top = (h: HabitId) => (topFactor !== null && habit(h).factor === topFactor ? 1 : 0);
  return [...daily]
    .sort((a, b) => top(b) - top(a) || worth(b) - worth(a))
    .map((h) => {
      const done = met.has(h);
      return { id: `plan:${h}`, kind: 'target', habit: h, goal: 1, progress: done ? 1 : 0, done };
    });
}
