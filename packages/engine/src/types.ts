/**
 * Data shapes for the model engine.
 *
 * Every number the engine uses arrives through an EvidenceBundle or a
 * BaselineTable, and every one of those numbers carries the id of the
 * source row it came from, so the app can open a source sheet for it.
 */

export type Sex = 'female' | 'male';

/** Evidence grade, as defined in the spec's evidence bar. */
export type Grade = 'A' | 'B' | 'C';

/** Pointer back to a row in the evidence spreadsheet or a baseline source. */
export type SourceId = string;

/** A relative risk with its reported interval (95% unless ciLevel says otherwise). */
export interface RelativeRisk {
  rr: number;
  low: number;
  high: number;
  /** Interval level in percent as reported by the paper. Default 95. */
  ciLevel?: number;
  sourceId: SourceId;
}

/** Inclusive age range in whole years. */
export interface AgeRange {
  min: number;
  max: number;
}

/**
 * National life table for one country and sex: central death rate m(x)
 * for single years of age from 0 to the table's last age.
 */
export interface LifeTable {
  country: string;
  sex: Sex;
  year: number;
  /** m(x), indexed by age. */
  mx: number[];
  /** Official period life expectancy at birth, used for validation. */
  officialE0: number;
  sourceId: SourceId;
  /**
   * For approximate tables only: spread (sd of the log) of one factor that
   * multiplies the whole table in each run, so ranges show how unsure the
   * table itself is. Absent for official tables.
   */
  logSd?: number;
}

/** Share of all deaths in an age band that fall in each cause group. */
export interface CauseShareBand {
  ages: AgeRange;
  /** Cause group id to share. Shares in one band add up to 1. */
  shares: Record<string, number>;
}

export interface CauseShares {
  country: string;
  sex: Sex;
  bands: CauseShareBand[];
  sourceId: SourceId;
}

export interface CauseGroup {
  id: string;
  /** Group a sensitive cause is displayed inside, if any. */
  displayGroup?: string;
}

export interface BaselineTable {
  lifeTable: LifeTable;
  causeShares: CauseShares;
}

/** Population distribution of a factor's levels for one age band and sex. */
export interface PrevalenceBand {
  ages: AgeRange;
  sex: Sex;
  /** Level id to share of population. Shares add up to 1. */
  shares: Record<string, number>;
  sourceId: SourceId;
}

/**
 * Relative risk of one factor level for one cause group.
 * An optional age range restricts the row; rows without one apply at all ages.
 */
export interface RiskRow {
  level: string;
  /** Cause group id, or '*' for an all-cause relative risk applied to every cause. */
  cause: string;
  ages?: AgeRange;
  /** Restricts the row to one sex; rows without one apply to both. */
  sex?: Sex;
  risk: RelativeRisk;
}

/**
 * How excess risk fades after a change, such as quitting smoking.
 * Points give the share of excess log risk that remains after t years.
 * Values between points are interpolated linearly; after the last point
 * the last value holds.
 */
export interface DecayCurve {
  /** The level whose excess risk decays, such as 'current'. */
  fromLevel: string;
  /** Share of the log excess risk left, by years since the change. Used for causes without their own curve. */
  points: { years: number; remaining: number }[];
  /** Curves for single causes that decay at their own pace, such as lung cancer. */
  byCause?: Record<string, { years: number; remaining: number }[]>;
  sourceId: SourceId;
}

/**
 * Part of this factor's effect that runs through another factor.
 * When both factors are in the user's profile, this factor's log RR is
 * multiplied by (1 - share).
 */
export interface Mediation {
  through: string;
  share: number;
  sourceId: SourceId;
}

export interface Factor {
  id: string;
  /** Quiz chapter the factor belongs to, used for colors in the app. */
  chapter: string;
  grade: Grade;
  /** Ordered list of exposure levels, low to high exposure. Levels without a risk row have RR 1. */
  levels: string[];
  risks: RiskRow[];
  prevalence: PrevalenceBand[];
  mediation?: Mediation[];
  decay?: DecayCurve;
  /**
   * For factors measured on a continuous scale (hours, MET-minutes, BMI,
   * VO2max): the upper bound of every level except the last, ascending.
   * A measured value v falls in the first level whose bound is above v.
   */
  cutpoints?: number[];
  /** Lever target from the evidence table. Absent for factors that are not levers. */
  leverTarget?: {
    level: string;
    sourceId: SourceId;
    /** Only users at one of these levels get the lever. */
    fromLevels?: string[];
    /**
     * A step up from where the user is, on the factor's measured scale,
     * instead of a fixed level, such as 1 MET more fitness. The lever stops
     * at `level`.
     */
    shift?: number;
  };
}

export interface EvidenceBundle {
  version: string;
  causes: CauseGroup[];
  factors: Factor[];
}

/**
 * The user's answer for one factor.
 * - 'level': a known level, optionally with the chance that the answer is a
 *   neighbouring level (measurement error on a categorical input).
 * - 'measured': a value on the factor's continuous scale with its
 *   measurement error (one standard deviation), mapped to a level per run.
 * - 'unsure': the model samples the level from the population mix of each age band.
 * - 'former': a level that the user left some years ago, for factors with decay.
 */
export type FactorInput =
  | { kind: 'level'; level: string; neighbourError?: number }
  | { kind: 'unsure' }
  | { kind: 'measured'; value: number; sd: number }
  | { kind: 'former'; level: string; formerLevel: string; yearsSince: number };

export interface Profile {
  age: number;
  sex: Sex;
  country: string;
  inputs: Record<string, FactorInput>;
}

export interface RunOptions {
  runs: number;
  /** Override for the seed. By default the seed is a hash of the profile. */
  seed?: number;
  /** Last age of the projection. */
  maxAge: number;
}

export interface Percentiles {
  p10: number;
  p50: number;
  p90: number;
}

export interface CauseResult {
  cause: string;
  /** Lifetime chance of dying of this cause, 0 to 1. */
  share: Percentiles;
}

export interface ModelResult {
  /** Life expectancy expressed as expected age at death. */
  lifeExpectancy: Percentiles;
  /** Remaining years from the current age. */
  remainingYears: Percentiles;
  /** Median age at death from the mean survival curve. */
  medianAgeAtDeath: number;
  /** Chance of being alive at each age, from the current age to maxAge. */
  survival: { age: number; p10: number; p50: number; p90: number; mean: number }[];
  /** Expected share of deaths at each age, averaged over runs. Sums to 1. */
  ageAtDeath: { age: number; share: number }[];
  /** Middle 80% of the age-at-death distribution. */
  ageAtDeathMiddle80: { low: number; high: number };
  /** One sampled age at death per run, for the computing screen. */
  sampledDeaths: number[];
  causes: CauseResult[];
  /** Remaining years in each run, in run order, so levers can pair runs. */
  perRun: Float64Array;
  runs: number;
  seed: number;
}

export interface LeverResult {
  factor: string;
  fromLevel: string;
  toLevel: string;
  grade: Grade;
  /** Paired difference in life expectancy, in years. */
  yearsGained: Percentiles;
  /** Causes whose lifetime share changes, largest drop first. */
  causeChanges: { cause: string; before: number; after: number }[];
  after: ModelResult;
}
