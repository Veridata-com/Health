/**
 * The web version stores nothing: no cookies, no local storage, no server.
 * Records live in memory and are gone when the tab closes.
 */
import type { ConsentRecord, Store } from './types';

let records: ConsentRecord[] = [];
let saved: Record<string, number | string> | null = null;

export const store: Store = {
  async recordConsent(record) {
    records.push(record);
  },
  async latestConsent(kind) {
    return [...records].reverse().find((r) => r.kind === kind) ?? null;
  },
  async consentHistory() {
    return [...records];
  },
  async saveAnswers(answers) {
    saved = { ...answers };
  },
  async loadAnswers() {
    return saved ? { ...saved } : null;
  },
  async deleteEverything() {
    records = [];
    saved = null;
  },
};
