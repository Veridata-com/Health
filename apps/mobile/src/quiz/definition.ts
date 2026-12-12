/**
 * The quiz. A question stays only if it maps to a row in the evidence table:
 * the evidence ids below point into packages/evidence/evidence.csv or to a
 * baseline source. Questions in OUTSIDE_ESTIMATE are asked but feed no
 * number: the mind questions only decide whether the support screen shows,
 * and vaping and cannabis have no studies that meet the evidence bar. The
 * app says so next to each of them.
 */
import type { StringKey } from '@/i18n';
import type { ChapterId } from '@/theme';
import { COUNTRIES } from '@/data/registry';
import { fitnessNorm, VO2_MAX, VO2_MIN } from './fitness';

export type Answer = number | string | 'unsure';
export type Answers = Record<string, Answer>;

/** How the question is answered on screen. */
export type InputStyle = 'slider' | 'days' | 'dial' | 'cards' | 'grid' | 'scale';

interface Base {
  id: string;
  chapter: ChapterId;
  /** Defaults: slider for numbers, cards for choices. */
  input?: InputStyle;
  title: StringKey;
  help?: StringKey;
  /** Evidence rows or baseline sources this question feeds. */
  evidence: string[];
  allowUnsure: boolean;
  /** Shown only when this returns true for the answers so far. */
  showIf?: (a: Answers) => boolean;
}

export interface NumberQuestion extends Base {
  kind: 'number';
  min: number;
  max: number;
  step: number;
  initial: number;
  unit: StringKey;
}

export interface ChoiceQuestion extends Base {
  kind: 'choice';
  options: { value: string; label: StringKey }[];
}

export type Question = NumberQuestion | ChoiceQuestion;

/** PHQ-2 and GAD-2 answer scale, scored 0 to 3. */
const FREQUENCY: { value: string; label: StringKey }[] = [
  { value: '0', label: 'quiz.mind.f0' },
  { value: '1', label: 'quiz.mind.f1' },
  { value: '2', label: 'quiz.mind.f2' },
  { value: '3', label: 'quiz.mind.f3' },
];

const positive = (id: string) => (a: Answers) => typeof a[id] === 'number' && (a[id] as number) > 0;

export const QUESTIONS: Question[] = [
  { id: 'age', chapter: 'you', kind: 'number', title: 'quiz.age.title', min: 18, max: 100, step: 1, initial: 40, unit: 'quiz.units.years', allowUnsure: false, evidence: ['life table'] },
  {
    id: 'sex',
    chapter: 'you',
    kind: 'choice',
    title: 'quiz.sex.title',
    help: 'quiz.sex.help',
    input: 'grid',
    options: [
      { value: 'female', label: 'quiz.sex.female' },
      { value: 'male', label: 'quiz.sex.male' },
    ],
    allowUnsure: false,
    evidence: ['life table', 'causes of death'],
  },
  {
    id: 'country',
    chapter: 'you',
    kind: 'choice',
    title: 'quiz.country.title',
    help: 'quiz.country.help',
    input: 'grid',
    options: COUNTRIES.map((c) => ({ value: c, label: `countries.${c}` as StringKey })),
    allowUnsure: false,
    evidence: ['life table', 'causes of death'],
  },
  { id: 'height', chapter: 'you', kind: 'number', title: 'quiz.height.title', min: 120, max: 220, step: 1, initial: 172, unit: 'quiz.units.cm', allowUnsure: true, evidence: ['bmi-eu-1'] },
  { id: 'weight', chapter: 'you', kind: 'number', title: 'quiz.weight.title', min: 30, max: 250, step: 1, initial: 75, unit: 'quiz.units.kg', allowUnsure: true, evidence: ['bmi-eu-1'] },
  {
    id: 'sleepHours',
    chapter: 'sleep',
    kind: 'number',
    input: 'dial',
    title: 'quiz.sleepHours.title',
    help: 'quiz.sleepHours.help',
    min: 3,
    max: 12,
    step: 0.5,
    initial: 7,
    unit: 'quiz.units.hoursNight',
    allowUnsure: true,
    evidence: ['sleep-yin-7', 'sleep-yin-5', 'sleep-yin-9'],
  },
  {
    id: 'phq1',
    chapter: 'mind',
    kind: 'choice',
    title: 'quiz.mind.phq1',
    help: 'quiz.mind.help',
    input: 'scale',
    options: FREQUENCY,
    allowUnsure: true,
    evidence: ['phq2-instrument'],
  },
  {
    id: 'phq2',
    chapter: 'mind',
    kind: 'choice',
    title: 'quiz.mind.phq2',
    help: 'quiz.mind.help',
    input: 'scale',
    options: FREQUENCY,
    allowUnsure: true,
    evidence: ['phq2-instrument'],
  },
  {
    id: 'gad1',
    chapter: 'mind',
    kind: 'choice',
    title: 'quiz.mind.gad1',
    help: 'quiz.mind.help',
    input: 'scale',
    options: FREQUENCY,
    allowUnsure: true,
    evidence: ['gad2-instrument'],
  },
  {
    id: 'gad2',
    chapter: 'mind',
    kind: 'choice',
    title: 'quiz.mind.gad2',
    help: 'quiz.mind.help',
    input: 'scale',
    options: FREQUENCY,
    allowUnsure: true,
    evidence: ['gad2-instrument'],
  },
  { id: 'vigorousDays', chapter: 'movement', kind: 'number', input: 'days', title: 'quiz.vigorousDays.title', help: 'quiz.vigorousDays.help', min: 0, max: 7, step: 1, initial: 0, unit: 'quiz.units.days', allowUnsure: true, evidence: ['ipaq-scoring', 'pa-ischaemicHeart-1'] },
  { id: 'vigorousMinutes', chapter: 'movement', kind: 'number', title: 'quiz.vigorousMinutes.title', min: 10, max: 180, step: 5, initial: 30, unit: 'quiz.units.minutes', allowUnsure: true, evidence: ['ipaq-scoring'], showIf: positive('vigorousDays') },
  { id: 'moderateDays', chapter: 'movement', kind: 'number', input: 'days', title: 'quiz.moderateDays.title', help: 'quiz.moderateDays.help', min: 0, max: 7, step: 1, initial: 0, unit: 'quiz.units.days', allowUnsure: true, evidence: ['ipaq-scoring'] },
  { id: 'moderateMinutes', chapter: 'movement', kind: 'number', title: 'quiz.moderateMinutes.title', min: 10, max: 180, step: 5, initial: 30, unit: 'quiz.units.minutes', allowUnsure: true, evidence: ['ipaq-scoring'], showIf: positive('moderateDays') },
  { id: 'walkingDays', chapter: 'movement', kind: 'number', input: 'days', title: 'quiz.walkingDays.title', help: 'quiz.walkingDays.help', min: 0, max: 7, step: 1, initial: 0, unit: 'quiz.units.days', allowUnsure: true, evidence: ['ipaq-scoring'] },
  { id: 'walkingMinutes', chapter: 'movement', kind: 'number', title: 'quiz.walkingMinutes.title', min: 10, max: 180, step: 5, initial: 30, unit: 'quiz.units.minutes', allowUnsure: true, evidence: ['ipaq-scoring'], showIf: positive('walkingDays') },
  {
    id: 'fitnessSource',
    chapter: 'movement',
    kind: 'choice',
    title: 'quiz.fitnessSource.title',
    help: 'quiz.fitnessSource.help',
    options: [
      { value: 'watch', label: 'quiz.fitnessSource.watch' },
      { value: 'lab', label: 'quiz.fitnessSource.lab' },
      { value: 'no', label: 'quiz.fitnessSource.no' },
    ],
    allowUnsure: false,
    evidence: ['fit-all', 'fit-norm-hunt'],
  },
  {
    id: 'vo2max',
    chapter: 'movement',
    kind: 'number',
    title: 'quiz.vo2max.title',
    help: 'quiz.vo2max.help',
    min: VO2_MIN,
    max: VO2_MAX,
    step: 1,
    initial: 40,
    unit: 'quiz.units.vo2',
    allowUnsure: true,
    evidence: ['fit-all', 'fit-norm-hunt', 'pa-fit-lee-m', 'vo2-watch-exercise'],
    showIf: (a: Answers) => a.fitnessSource === 'watch' || a.fitnessSource === 'lab',
  },
  {
    id: 'fruitVeg',
    chapter: 'food',
    kind: 'choice',
    title: 'quiz.fruitVeg.title',
    help: 'quiz.fruitVeg.help',
    options: [
      { value: '0', label: 'quiz.fruitVeg.none' },
      { value: '1-4', label: 'quiz.fruitVeg.some' },
      { value: '>=5', label: 'quiz.fruitVeg.five' },
    ],
    allowUnsure: true,
    evidence: ['fv-chd', 'fv-stroke', 'fv-cancer'],
  },
  {
    id: 'carKm',
    chapter: 'safety',
    kind: 'number',
    title: 'quiz.carKm.title',
    help: 'quiz.carKm.help',
    min: 0,
    max: 1500,
    step: 10,
    initial: 100,
    unit: 'quiz.units.kmWeek',
    allowUnsure: true,
    evidence: ['road-car-eurostat'],
  },
  {
    id: 'motorbike',
    chapter: 'safety',
    kind: 'choice',
    input: 'grid',
    title: 'quiz.motorbike.title',
    help: 'quiz.motorbike.help',
    options: [
      { value: 'no', label: 'quiz.motorbike.no' },
      { value: 'yes', label: 'quiz.motorbike.yes' },
    ],
    allowUnsure: true,
    evidence: ['road-moto-eurostat'],
  },
  {
    id: 'motoKm',
    chapter: 'safety',
    kind: 'number',
    title: 'quiz.motoKm.title',
    min: 0,
    max: 800,
    step: 5,
    initial: 40,
    unit: 'quiz.units.kmWeek',
    allowUnsure: true,
    evidence: ['road-moto-eurostat'],
    showIf: (a: Answers) => a.motorbike === 'yes',
  },
  {
    id: 'smoking',
    chapter: 'substances',
    kind: 'choice',
    title: 'quiz.smoking.title',
    options: [
      { value: 'never', label: 'quiz.smoking.never' },
      { value: 'former', label: 'quiz.smoking.former' },
      { value: 'current', label: 'quiz.smoking.current' },
    ],
    allowUnsure: true,
    evidence: ['smk-thun-f-current-lungCancer', 'smk-carter-renal'],
  },
  {
    id: 'quitYears',
    chapter: 'substances',
    kind: 'number',
    title: 'quiz.quitYears.title',
    help: 'quiz.quitYears.help',
    min: 0,
    max: 80,
    step: 1,
    initial: 5,
    unit: 'quiz.units.yearsAgo',
    allowUnsure: true,
    evidence: ['smk-pirie-all-stop39', 'smk-pirie-lung-stop39'],
    showIf: (a: Answers) => a.smoking === 'former',
  },
  {
    id: 'vaping',
    chapter: 'substances',
    kind: 'choice',
    title: 'quiz.vaping.title',
    options: [
      { value: 'never', label: 'quiz.vaping.never' },
      { value: 'former', label: 'quiz.vaping.former' },
      { value: 'sometimes', label: 'quiz.vaping.sometimes' },
      { value: 'daily', label: 'quiz.vaping.daily' },
    ],
    allowUnsure: true,
    evidence: ['vape-banks-2023'],
  },
  {
    id: 'alcohol',
    chapter: 'substances',
    kind: 'choice',
    title: 'quiz.alcohol.title',
    options: [
      { value: 'never', label: 'quiz.alcohol.never' },
      { value: 'former', label: 'quiz.alcohol.former' },
      { value: 'current', label: 'quiz.alcohol.current' },
    ],
    allowUnsure: true,
    evidence: ['alc-zhao-m-1', 'alc-zhao-f-1'],
  },
  {
    id: 'drinksPerWeek',
    chapter: 'substances',
    kind: 'number',
    title: 'quiz.drinksPerWeek.title',
    help: 'quiz.drinksPerWeek.help',
    min: 0,
    max: 100,
    step: 1,
    initial: 3,
    unit: 'quiz.units.drinks',
    allowUnsure: true,
    evidence: ['alc-zhao-m-3', 'alc-zhao-f-3'],
    showIf: (a: Answers) => a.alcohol === 'current',
  },
  {
    id: 'cannabis',
    chapter: 'substances',
    kind: 'choice',
    title: 'quiz.cannabis.title',
    options: [
      { value: 'none', label: 'quiz.cannabis.none' },
      { value: 'monthly', label: 'quiz.cannabis.monthly' },
      { value: 'weekly', label: 'quiz.cannabis.weekly' },
      { value: 'daily', label: 'quiz.cannabis.daily' },
    ],
    allowUnsure: true,
    evidence: ['cannabis-mortality-2025'],
  },
];

/**
 * Questions that are asked but feed no number, with the note shown beside
 * them and the evidence section the note opens.
 */
export const OUTSIDE_ESTIMATE: Record<string, { note: StringKey; focus: string }> = {
  phq1: { note: 'quiz.outside.mind', focus: 'outside' },
  phq2: { note: 'quiz.outside.mind', focus: 'outside' },
  gad1: { note: 'quiz.outside.mind', focus: 'outside' },
  gad2: { note: 'quiz.outside.mind', focus: 'outside' },
  vaping: { note: 'quiz.outside.vaping', focus: 'outside' },
  cannabis: { note: 'quiz.outside.cannabis', focus: 'outside' },
};

/** Where a number question starts: VO2max starts at the average for the user's age and sex. */
export function initialValue(q: NumberQuestion, a: Answers): number {
  if (q.id === 'vo2max' && typeof a.age === 'number' && (a.sex === 'female' || a.sex === 'male')) return Math.round(fitnessNorm(a.age, a.sex).mean);
  return q.initial;
}

/** Questions that apply given the answers so far, in order. */
export function visibleQuestions(answers: Answers): Question[] {
  return QUESTIONS.filter((q) => !q.showIf || q.showIf(answers));
}

/** Chapters the quiz covers, in the color sweep order. */
export function quizChapters(): ChapterId[] {
  const seen: ChapterId[] = [];
  for (const q of QUESTIONS) if (!seen.includes(q.chapter)) seen.push(q.chapter);
  return seen;
}

/** Sum of two 0 to 3 items, or null when either was skipped. */
function score(a: Answers, x: string, y: string): number | null {
  const p = Number(a[x]);
  const q = Number(a[y]);
  return a[x] === undefined || a[y] === undefined || a[x] === 'unsure' || a[y] === 'unsure' ? null : p + q;
}

/** PHQ-2 or GAD-2 at 3 or more is a positive screen (Kroenke 2003; Kroenke 2007). */
export function positiveMoodScreen(a: Answers): boolean {
  return (score(a, 'phq1', 'phq2') ?? 0) >= 3 || (score(a, 'gad1', 'gad2') ?? 0) >= 3;
}
