/**
 * Turns quiz answers into the engine's profile. Unanswered and "not sure"
 * answers become 'unsure', so the model uses the population spread for them.
 */
import type { FactorInput, Profile, Sex } from '@vitalic/engine';
import type { Answers } from './definition';
import { fitnessSd, relativeMets } from './fitness';
import type { FitnessSource } from './fitness';

/** IPAQ short form scoring (evidence row ipaq-scoring), sections 5.2 and 7.4. */
export const IPAQ = { vigorous: 8.0, moderate: 4.0, walking: 3.3, maxMinutesPerDay: 180 };

const num = (a: Answers, id: string): number | null => (typeof a[id] === 'number' ? (a[id] as number) : null);

export function bmiOf(a: Answers): number | null {
  const h = num(a, 'height');
  const w = num(a, 'weight');
  if (h === null || w === null) return null;
  return w / (h / 100) ** 2;
}

/** MET-minutes a week, or null when any needed answer is "not sure" or missing. */
export function metMinutesOf(a: Answers): number | null {
  let total = 0;
  for (const [kind, met] of [['vigorous', IPAQ.vigorous], ['moderate', IPAQ.moderate], ['walking', IPAQ.walking]] as const) {
    const days = num(a, `${kind}Days`);
    if (days === null) return null;
    if (days === 0) continue;
    const minutes = num(a, `${kind}Minutes`);
    if (minutes === null) return null;
    total += met * days * Math.min(minutes, IPAQ.maxMinutesPerDay);
  }
  return total;
}

export function hasCore(a: Answers): boolean {
  return typeof a.age === 'number' && (a.sex === 'female' || a.sex === 'male') && typeof a.country === 'string' && a.country !== 'unsure';
}

export function toProfile(a: Answers): Profile {
  if (!hasCore(a)) throw new Error('Age, sex and country are needed first');
  const inputs: Record<string, FactorInput> = {};
  const bmi = bmiOf(a);
  inputs.bmi = bmi === null ? { kind: 'unsure' } : { kind: 'measured', value: bmi, sd: 0 };
  const met = metMinutesOf(a);
  inputs.physicalActivity = met === null ? { kind: 'unsure' } : { kind: 'measured', value: met, sd: 0 };
  inputs.fruitVeg = typeof a.fruitVeg === 'string' && a.fruitVeg !== 'unsure' ? { kind: 'level', level: a.fruitVeg } : { kind: 'unsure' };
  inputs.smoking = smokingInput(a);
  inputs.alcohol = alcoholInput(a);
  const car = num(a, 'carKm');
  inputs.carTravel = car === null ? { kind: 'unsure' } : { kind: 'measured', value: car, sd: 0 };
  inputs.motorbike = motorbikeInput(a);
  const sleep = num(a, 'sleepHours');
  inputs.sleepDuration = sleep === null ? { kind: 'unsure' } : { kind: 'measured', value: sleep, sd: 0 };
  const fitness = fitnessInput(a);
  // Unknown fitness is left out, so exercise keeps its own risks.
  if (fitness) inputs.fitness = fitness;
  return { age: a.age as number, sex: a.sex as Sex, country: a.country as string, inputs };
}

/**
 * Former smokers who give a quit time follow the decay curve from current to
 * never (Pirie 2013). Without a quit time they get the former-smoker risks.
 */
export function smokingInput(a: Answers): FactorInput {
  if (a.smoking === 'former' && typeof a.quitYears === 'number') {
    return { kind: 'former', level: 'never', formerLevel: 'current', yearsSince: a.quitYears };
  }
  if (typeof a.smoking === 'string' && a.smoking !== 'unsure') return { kind: 'level', level: a.smoking };
  return { kind: 'unsure' };
}

/** One standard drink in the EU is about 10 g of alcohol (evidence row notes, Zhao 2023). */
export const GRAMS_PER_DRINK = 10;

/** Zhao 2023 level for grams of alcohol a day. */
export function alcoholLevel(gramsPerDay: number): string {
  if (gramsPerDay < 1.3) return 'occasional';
  if (gramsPerDay < 25) return '1.3-<25';
  if (gramsPerDay < 45) return '25-<45';
  if (gramsPerDay < 65) return '45-<65';
  return '>=65';
}

export function alcoholInput(a: Answers): FactorInput {
  if (a.alcohol === 'never' || a.alcohol === 'former') return { kind: 'level', level: a.alcohol };
  if (a.alcohol === 'current' && typeof a.drinksPerWeek === 'number') {
    return { kind: 'level', level: alcoholLevel((a.drinksPerWeek * GRAMS_PER_DRINK) / 7) };
  }
  return { kind: 'unsure' };
}

/** No motorbike is 0 km; riders give their km a week; otherwise the average person. */
export function motorbikeInput(a: Answers): FactorInput {
  if (a.motorbike === 'no') return { kind: 'measured', value: 0, sd: 0 };
  if (a.motorbike === 'yes' && typeof a.motoKm === 'number') return { kind: 'measured', value: a.motoKm, sd: 0 };
  return { kind: 'unsure' };
}

/** Where the VO2max came from, or null when the quiz has none. */
export function fitnessSourceOf(a: Answers): FitnessSource | null {
  if ((a.fitnessSource === 'watch' || a.fitnessSource === 'lab') && typeof a.vo2max === 'number') return a.fitnessSource;
  return null;
}

/**
 * VO2max as METs from the average for the user's age and sex, with the
 * watch error when it came from a watch. Null without a value.
 */
export function fitnessInput(a: Answers, vo2?: number): FactorInput | null {
  const source = fitnessSourceOf(a);
  if (!source || !hasCore(a)) return null;
  const value = vo2 ?? (a.vo2max as number);
  return { kind: 'measured', value: relativeMets(value, a.age as number, a.sex as Sex), sd: fitnessSd(source) };
}
