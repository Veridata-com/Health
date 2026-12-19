/**
 * The app's quiz for the web: the same questions, ranges and evidence, minus
 * the two mood questions (on the web they would feed nothing). Nunio says a
 * line on every question, so people get to know him on the way.
 */
import en from '@/i18n/locales/en.json';
import { QUESTIONS } from '@/quiz/definition';
import type { Answers, Question } from '@/quiz/definition';
import type { NunioPose } from '@/brand/nunio';

export type { Answers, Question };

/** Mood questions only decide whether the app shows a support note, so the web leaves them out. */
const LEFT_OUT = new Set(['phq1', 'phq2']);

export const WEB_QUESTIONS: Question[] = QUESTIONS.filter((q) => !LEFT_OUT.has(q.id));

export function webVisible(answers: Answers): Question[] {
  return WEB_QUESTIONS.filter((q) => !q.showIf || q.showIf(answers));
}

/** Looks up an app string by its dotted key, with {name} values filled in. */
export function t(key: string, values: Record<string, string | number> = {}): string {
  let node: unknown = en;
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
  age: { text: 'First, a bit about you. No wrong answers here.', pose: 'hello' },
  sex: { text: 'Life tables count women and men apart. Women tend to live a few years longer.', pose: 'curious' },
  country: { text: 'Your country sets the starting point. Death rates differ a lot from place to place.', pose: 'curious' },
  height: { text: 'My shell is part of my skeleton, ribs and spine included. I can never take it off.', pose: 'proud', fact: true },
  weight: { text: 'Only for your BMI. I won’t tell anyone. I can’t use a phone.', pose: 'gentle' },
  sleepHours: { text: 'Sleep next. I do fourteen hours a day, personally.', pose: 'asleep' },
  vigorousDays: { text: 'Movement. I’m slow, and I still walk every day.', pose: 'hello' },
  vigorousMinutes: { text: 'Count bouts of at least 10 minutes. A rough guess is fine.', pose: 'curious' },
  moderateDays: { text: 'Moderate is the kind where you can still talk, but not sing.', pose: 'curious' },
  moderateMinutes: { text: 'Jonathan, a tortoise on St Helena, hatched around 1832. He’s my hero.', pose: 'proud', fact: true },
  walkingDays: { text: 'Walking counts for a lot. It’s my main sport.', pose: 'hello' },
  walkingMinutes: { text: 'A giant tortoise walks about 0.3 km an hour. No rush.', pose: 'gentle', fact: true },
  fitnessSource: { text: 'Many sports watches show VO2max. No watch? No problem.', pose: 'curious' },
  vo2max: { text: 'Fitness is one of the strongest signs of a long life we know of.', pose: 'proud' },
  fruitVeg: { text: 'Food next. I’ve eaten my greens for 190 years.', pose: 'gift' },
  carKm: { text: 'Safety. Roads worry me more than birthdays.', pose: 'gentle' },
  motorbike: { text: 'A group of tortoises is called a creep. True story.', pose: 'curious', fact: true },
  motoKm: { text: 'A rough guess is fine. Per week, all rides together.', pose: 'curious' },
  smoking: { text: 'Last bit: drinks and smoke. No judgement from me.', pose: 'gentle' },
  quitYears: { text: 'Good on you. The extra risk keeps falling for years after stopping.', pose: 'proud' },
  alcohol: { text: 'Tortoises have no teeth, just a sharp beak. Anyway, drinks.', pose: 'curious', fact: true },
  drinksPerWeek: { text: 'One drink is a small glass of wine, a small beer or a shot.', pose: 'gentle' },
};

/** Lines Nunio says while the numbers are worked out. */
export const COMPUTING_LINES = [
  'That’s everything. Tortoises are slow, but this part is fast.',
  'Each dot is one life, run with your answers.',
  'Almost there. I’ve waited 190 years, you can wait two seconds.',
];

/** Rough minutes left: about 9 seconds a question. */
export function minutesLeft(remaining: number): string {
  if (remaining <= 1) return 'Last question';
  const s = remaining * 9;
  if (s < 60) return 'Under a minute left';
  return `About ${Math.round(s / 60)} min left`;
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
