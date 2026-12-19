/**
 * What Vitalic Plus adds, the one list behind the comparison table on the
 * Plus page and the Plus tab. Each row names its text keys under
 * `plus.features`; `free` and `plus` say what each plan gets: a check, a
 * lock, or a few words (keys under `plus.limits`).
 */
import type { StringKey } from '@/i18n';

export type PlanValue = true | false | StringKey;

export interface PlusFeature {
  id: string;
  label: StringKey;
  free: PlanValue;
  plus: PlanValue;
}

export const PLUS_FEATURES: PlusFeature[] = [
  { id: 'estimate', label: 'plus.features.estimate', free: true, plus: true },
  { id: 'loop', label: 'plus.features.loop', free: true, plus: true },
  { id: 'years', label: 'plus.features.years', free: false, plus: true },
  { id: 'earned', label: 'plus.features.earned', free: false, plus: true },
  { id: 'rescore', label: 'plus.features.rescore', free: 'plus.limits.weekly', plus: 'plus.limits.everyCheckIn' },
  { id: 'whatIf', label: 'plus.features.whatIf', free: 'plus.limits.slidersOnly', plus: true },
  { id: 'breakdown', label: 'plus.features.breakdown', free: 'plus.limits.orderOnly', plus: true },
  { id: 'plan', label: 'plus.features.plan', free: false, plus: true },
  { id: 'trends', label: 'plus.features.trends', free: 'plus.limits.days14', plus: 'plus.limits.allHistory' },
  { id: 'recap', label: 'plus.features.recap', free: 'plus.limits.short', plus: 'plus.limits.full' },
  { id: 'freezes', label: 'plus.features.freezes', free: 'plus.limits.freezesFree', plus: 'plus.limits.freezesPlus' },
];

/** The rows that differ between the plans, for the short table on the Plus tab. */
export const PLUS_ONLY = PLUS_FEATURES.filter((f) => f.free !== f.plus && f.free !== true);

/** Days of trends a free user sees. */
export const FREE_TREND_DAYS = 14;
