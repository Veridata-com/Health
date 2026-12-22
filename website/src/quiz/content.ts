/**
 * The app's quiz for the web: the same questions, ranges and evidence, minus
 * the two mood questions (on the web they would feed nothing). Nunio says a
 * line on every question, so people get to know him on the way.
 */
import { QUESTIONS } from '@/quiz/definition';
import type { Answers, Question } from '@/quiz/definition';
import type { NunioPose } from '@/brand/nunio';
import { APP_STRINGS, S } from '../shared/i18n';

export type { Answers, Question };

/** Mood questions only decide whether the app shows a support note, so the web leaves them out. */
const LEFT_OUT = new Set(['phq1', 'phq2']);

export const WEB_QUESTIONS: Question[] = QUESTIONS.filter((q) => !LEFT_OUT.has(q.id));

export function webVisible(answers: Answers): Question[] {
  return WEB_QUESTIONS.filter((q) => !q.showIf || q.showIf(answers));
}

/** Looks up an app string by its dotted key, with {name} values filled in. */
export function t(key: string, values: Record<string, string | number> = {}): string {
  let node: unknown = APP_STRINGS;
  for (const part of key.split('.')) node = node && typeof node === 'object' ? (node as Record<string, unknown>)[part] : undefined;
  const text = typeof node === 'string' ? node : key;
  return text.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ''));
}

export const countryName = (c: string) => t(`countries.${c}`);

interface Line {
  text: string;
  pose: NunioPose;
  /** Marks a fun fact, shown with a small label. */
  fact?: boolean;
}

export const NUNIO_LINES: Record<string, Line> = {
  age: { text: S.nunioLines.age!, pose: 'hello' },
  sex: { text: S.nunioLines.sex!, pose: 'curious' },
  country: { text: S.nunioLines.country!, pose: 'curious' },
  height: { text: S.nunioLines.height!, pose: 'proud', fact: true },
  weight: { text: S.nunioLines.weight!, pose: 'gentle' },
  sleepHours: { text: S.nunioLines.sleepHours!, pose: 'asleep' },
  vigorousDays: { text: S.nunioLines.vigorousDays!, pose: 'hello' },
  vigorousMinutes: { text: S.nunioLines.vigorousMinutes!, pose: 'curious' },
  moderateDays: { text: S.nunioLines.moderateDays!, pose: 'curious' },
  moderateMinutes: { text: S.nunioLines.moderateMinutes!, pose: 'proud', fact: true },
  walkingDays: { text: S.nunioLines.walkingDays!, pose: 'hello' },
  walkingMinutes: { text: S.nunioLines.walkingMinutes!, pose: 'gentle', fact: true },
  fitnessSource: { text: S.nunioLines.fitnessSource!, pose: 'curious' },
  vo2max: { text: S.nunioLines.vo2max!, pose: 'proud' },
  fruitVeg: { text: S.nunioLines.fruitVeg!, pose: 'gift' },
  carKm: { text: S.nunioLines.carKm!, pose: 'gentle' },
  motorbike: { text: S.nunioLines.motorbike!, pose: 'curious', fact: true },
  motoKm: { text: S.nunioLines.motoKm!, pose: 'curious' },
  smoking: { text: S.nunioLines.smoking!, pose: 'gentle' },
  quitYears: { text: S.nunioLines.quitYears!, pose: 'proud' },
  alcohol: { text: S.nunioLines.alcohol!, pose: 'curious', fact: true },
  drinksPerWeek: { text: S.nunioLines.drinksPerWeek!, pose: 'gentle' },
};

/** Lines Nunio says while the numbers are worked out. */
export const COMPUTING_LINES = S.computing.lines;

/** Rough minutes left: about 9 seconds a question. */
export function minutesLeft(remaining: number): string {
  if (remaining <= 1) return S.quiz.last;
  const s = remaining * 9;
  if (s < 60) return S.quiz.underMinute;
  return S.quiz.minutes(Math.round(s / 60));
}

/** The chapter colours for the progress bar. */
export const CHAPTER_COLOR: Record<string, string> = {
  you: '#6113cb',
  sleep: '#1c6bff',
  movement: '#006642',
  food: '#228900',
  safety: '#b08a00',
  substances: '#b65e00',
  mind: '#005e8a',
};

export const CHAPTER_TINT: Record<string, string> = {
  you: '#f1eaff',
  sleep: '#e8efff',
  movement: '#e2f5ec',
  food: '#e9f6e1',
  safety: '#fbf3cf',
  substances: '#fdecd9',
  mind: '#e2f2fa',
};
