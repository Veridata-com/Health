import type { Percentiles } from '@vitalic/engine';
import type { CheckIn, HabitId } from '../tracking/habits';

export type ConsentKind = 'healthProcessing' | 'age18';

export interface ConsentRecord {
  kind: ConsentKind;
  /** Version of the consent text the user agreed to. */
  version: string;
  granted: boolean;
  /** ISO 8601 time of the answer. */
  at: string;
}

/**
 * activity: pages opened per day, for quests. celebrated: what was already
 * celebrated. pauses: streak pauses. dailyHistory: when the daily habits
 * changed. loopIntro: the intro to the daily loop was dismissed. username:
 * the name chosen after the quiz, for greetings and reminders. plusDev:
 * '1' makes a dev build act as a Plus member where no store is set up.
 * dropsSpent: the log of Drops spent (freezes, Peeks). streakRepairs: the
 * Plus streak repairs used. plusMoments: which Plus moments were shown.
 * plusCache: the last Plus entitlement from the store, for offline starts.
 * avatar: the pixel avatar's parts, as JSON.
 * nunioCare: the last two weeks of Nunio rescues. nunioCareOff: habits left
 * out of rescues. nunioCareOn: '0' when rescues on opening the app are off.
 */
export type SettingKey =
  | 'language'
  | 'units'
  | 'reminders'
  | 'trackingStart'
  | 'lastBackup'
  | 'activity'
  | 'celebrated'
  | 'pauses'
  | 'dailyHistory'
  | 'loopIntro'
  | 'username'
  | 'plusDev'
  | 'dropsSpent'
  | 'streakRepairs'
  | 'plusMoments'
  | 'plusCache'
  | 'avatar'
  | 'weeklyCheckIns'
  | 'rankTasks'
  | 'taskDays'
  | 'planProgram'
  | 'plusWelcomed'
  | 'rewardsCollected'
  | 'nunioAsked'
  | 'nunioCare'
  | 'nunioCareOff'
  | 'nunioCareOn';

/** One day's estimate after the check-ins were applied, with what drove it. */
export interface Snapshot {
  day: string;
  lifeExpectancy: Percentiles;
  /** Years gained against the quiz answers, paired per run. */
  gain: Percentiles;
  /** The check-ins behind the point: days and mean per habit in the window. */
  basis: { habit: HabitId; days: number; mean: number | null; counts: boolean }[];
}

/** Everything the app keeps, for the encrypted backup file. */
export interface BackupData {
  format: 1;
  exportedAt: string;
  answers: Record<string, number | string>;
  consents: ConsentRecord[];
  settings: Partial<Record<SettingKey, string>>;
  checkIns: CheckIn[];
  snapshots: Snapshot[];
}

export interface Store {
  recordConsent(record: ConsentRecord): Promise<void>;
  latestConsent(kind: ConsentKind): Promise<ConsentRecord | null>;
  consentHistory(): Promise<ConsentRecord[]>;
  /** The quiz answers, saved as one record. */
  saveAnswers(answers: Record<string, number | string>): Promise<void>;
  loadAnswers(): Promise<Record<string, number | string> | null>;
  getSetting(key: SettingKey): Promise<string | null>;
  setSetting(key: SettingKey, value: string): Promise<void>;
  saveCheckIn(checkIn: CheckIn): Promise<void>;
  deleteCheckIn(day: string, habit: HabitId): Promise<void>;
  loadCheckIns(): Promise<CheckIn[]>;
  saveSnapshot(snapshot: Snapshot): Promise<void>;
  loadSnapshots(): Promise<Snapshot[]>;
  /** Everything in the store, for a backup. */
  exportAll(): Promise<BackupData>;
  /** Replaces everything in the store with a backup. */
  importAll(data: BackupData): Promise<void>;
  /** Removes the database file and its key. Nothing is left on the device. */
  deleteEverything(): Promise<void>;
}
