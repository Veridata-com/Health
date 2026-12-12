import type { Sex } from '@vitalic/engine';

/** Shape of a baseline file in packages/baseline/data. */
export interface BaselineFile {
  country: string;
  sex: Sex;
  lifeTable: { year: number; officialE0: number; mx: number[]; sourceId: string; url: string };
  causeShares: { years: number[]; bands: { ages: { min: number; max: number }; shares: Record<string, number> }[]; sourceId: string; url: string };
  adaptations: string[];
  license: string;
}
