/**
 * Text for check-in values, in the chosen units and language.
 */
import { num, t } from '@/i18n';
import type { StringKey } from '@/i18n';
import type { Units } from '@/units';
import { kgToPounds, poundsToKg } from '@/units';
import type { Habit, HabitId } from './habits';

export function habitName(id: HabitId): string {
  return t(`habits.${id}.name` as StringKey);
}

/** The number as shown, converted for imperial weight. */
export function shownValue(h: Habit, value: number, units: Units): number {
  return h.id === 'weight' && units === 'imperial' ? Math.round(kgToPounds(value)) : value;
}

/** Back from the shown number to the stored metric value. */
export function storedValue(h: Habit, shown: number, units: Units): number {
  return h.id === 'weight' && units === 'imperial' ? poundsToKg(shown) : shown;
}

/** The step in shown units. */
export function shownStep(h: Habit, units: Units): number {
  return h.id === 'weight' && units === 'imperial' ? 1 : h.step;
}

export function valueText(h: Habit, value: number, units: Units): string {
  if (h.kind === 'yesNo') return t(value === 1 ? 'habits.smokeFree.yes' : 'habits.smokeFree.no');
  const shown = shownValue(h, value, units);
  const digits = shownStep(h, units) < 1 && shown % 1 !== 0 ? 1 : 0;
  return num(shown, digits);
}

export function unitText(h: Habit, units: Units): string {
  if (h.id === 'weight') return t(units === 'imperial' ? 'habits.weight.lb' : 'habits.weight.kg');
  // Yes or no answers have no unit; the value says it all.
  if (h.kind === 'yesNo') return '';
  return t(`habits.${h.id}.unit` as StringKey);
}

/** A time of day as 21:30 or 9:30 PM, following the language. */
export function timeText(hour: number, minute: number): string {
  const d = new Date(2026, 0, 1, hour, minute);
  return new Intl.DateTimeFormat(t('format.locale'), { hour: 'numeric', minute: '2-digit' }).format(d);
}

export function dateText(day: string, style: 'long' | 'short' = 'long'): string {
  const [y, m, d] = day.split('-').map(Number);
  const date = new Date(y as number, (m as number) - 1, d as number, 12);
  return new Intl.DateTimeFormat(
    t('format.locale'),
    style === 'long' ? { weekday: 'long', day: 'numeric', month: 'long' } : { day: 'numeric', month: 'short' },
  ).format(date);
}
