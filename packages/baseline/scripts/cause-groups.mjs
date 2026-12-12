/**
 * App cause groups as sums of Eurostat ICD-10 groups (hlth_cd_aro).
 * Groups do not overlap; "other" takes every death not in another group,
 * so the shares in each age band add up to 1.
 *
 * Deaths by intentional self-harm stay inside "otherExternal" so they count
 * in every total but never show as their own bar.
 */
export const CAUSE_GROUPS = [
  { id: 'lungCancer', codes: ['C33_C34'] },
  { id: 'colorectalCancer', codes: ['C18-C21'] },
  { id: 'breastCancer', codes: ['C50'] },
  { id: 'prostateCancer', codes: ['C61'] },
  { id: 'pancreasCancer', codes: ['C25'] },
  { id: 'upperAerodigestiveCancer', codes: ['C00-C14', 'C15', 'C32'] },
  { id: 'liverCancer', codes: ['C22'] },
  { id: 'stomachCancer', codes: ['C16'] },
  { id: 'melanoma', codes: ['C43'] },
  {
    id: 'otherCancer',
    codes: ['C00-D48'],
    minus: ['C33_C34', 'C18-C21', 'C50', 'C61', 'C25', 'C00-C14', 'C15', 'C32', 'C22', 'C16', 'C43'],
  },
  { id: 'ischaemicHeart', codes: ['I20-I25'] },
  { id: 'stroke', codes: ['I60-I69'] },
  { id: 'otherCirculatory', codes: ['I'], minus: ['I20-I25', 'I60-I69'] },
  { id: 'diabetes', codes: ['E10-E14'] },
  { id: 'chronicRespiratory', codes: ['J40-J47'] },
  { id: 'pneumoniaInfluenza', codes: ['J09-J11', 'J12-J18'] },
  { id: 'dementia', codes: ['F01_F03', 'G30'] },
  { id: 'liverDisease', codes: ['K70_K73_K74'] },
  { id: 'kidneyDisease', codes: ['N00-N29'] },
  { id: 'transport', codes: ['V_Y85'] },
  { id: 'otherExternal', codes: ['V01-Y89'], minus: ['V_Y85'] },
  { id: 'other', remainder: true },
];

/** Five-year bands from Eurostat; under 1 and 1 to 4 kept apart. */
export const AGE_BANDS = [
  { code: 'Y_LT1', ages: { min: 0, max: 0 } },
  { code: 'Y1-4', ages: { min: 1, max: 4 } },
  ...[5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90].map((a) => ({
    code: `Y${a}-${a + 4}`,
    ages: { min: a, max: a + 4 },
  })),
  { code: 'Y_GE95', ages: { min: 95, max: 110 } },
];
