/**
 * Turns quiz answers into the engine's profile. Unanswered and "not sure"
 * answers become 'unsure', so the model uses the population spread for them.
 */
import type { FactorInput, Profile, Sex } from '@vitalic/engine';
import type { Answers } from './definition';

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
