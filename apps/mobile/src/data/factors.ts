/**
 * The model's habit factors and the level each paper compares against.
 * Kept free of app imports so tests can use it.
 */

/** One row of the evidence table, as the source sheet shows it. */
export interface SourceRow {
  id: string;
  citation: string;
  factor: string;
  exposure: string;
  sex: string;
  cause: string;
  rr: number | null;
  low: number | null;
  high: number | null;
  ciLevel: number | null;
  year: number | null;
  link: string;
  grade: string;
  location: string;
  usedInModel: boolean;
  role: 'risk' | 'decay';
  notes: string;
}

/** Factors the model uses, in the order the sheet lists them. */
export const MODEL_FACTORS = ['smoking', 'alcohol', 'bmi', 'physicalActivity', 'fruitVeg', 'sleepDuration', 'carTravel', 'motorbike'] as const;
export type ModelFactor = (typeof MODEL_FACTORS)[number];

export function isModelFactor(id: string): id is ModelFactor {
  return (MODEL_FACTORS as readonly string[]).includes(id);
}

/** The level each factor's risks are compared with, as the papers define it. */
export const REFERENCE: Record<ModelFactor, string | null> = {
  smoking: 'never',
  bmi: '22.5-<25.0',
  physicalActivity: '0',
  fruitVeg: null,
  alcohol: 'never',
  sleepDuration: '7',
  carTravel: 'average',
  motorbike: 'average',
};
