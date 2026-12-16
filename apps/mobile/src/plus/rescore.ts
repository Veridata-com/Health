/**
 * How often the estimate is re-scored from the check-ins. Plus members see
 * it after every check-in; free users see it move once a week, on the recap
 * day (Monday, the start of the week). The headline estimate is always
 * shown: only how fresh it is differs.
 */
import { weekStart } from '../retention/engine';

/**
 * The day whose check-ins the shown estimate is scored from: today for
 * Plus, else the latest recap day, never before tracking started.
 */
export function estimateDayFor(today: string, isPlus: boolean, startDay: string | null): string {
  if (isPlus) return today;
  const recap = weekStart(today);
  if (startDay && recap < startDay) return startDay < today ? startDay : today;
  return recap;
}
