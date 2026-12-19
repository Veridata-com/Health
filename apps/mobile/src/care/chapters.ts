/** The chapter colour each habit wears in Nunio's care screens. */
import type { HabitId } from '../tracking/habits';
import { habit } from '../tracking/habits';
import type { ChapterId } from '../theme';

export const CHAPTER_OF = Object.fromEntries(
  (['sleep', 'activity', 'fruitVeg', 'alcohol', 'smokeFree', 'weight', 'fitness'] as HabitId[]).map((id) => [id, habit(id).chapter]),
) as Record<HabitId, ChapterId>;
