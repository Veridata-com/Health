export type ConsentKind = 'healthProcessing' | 'age18';

export interface ConsentRecord {
  kind: ConsentKind;
  /** Version of the consent text the user agreed to. */
  version: string;
  granted: boolean;
  /** ISO 8601 time of the answer. */
  at: string;
}

export type SettingKey = 'language' | 'units';

export interface Store {
  recordConsent(record: ConsentRecord): Promise<void>;
  latestConsent(kind: ConsentKind): Promise<ConsentRecord | null>;
  consentHistory(): Promise<ConsentRecord[]>;
  /** The quiz answers, saved as one record. */
  saveAnswers(answers: Record<string, number | string>): Promise<void>;
  loadAnswers(): Promise<Record<string, number | string> | null>;
  getSetting(key: SettingKey): Promise<string | null>;
  setSetting(key: SettingKey, value: string): Promise<void>;
  /** Removes the database file and its key. Nothing is left on the device. */
  deleteEverything(): Promise<void>;
}
