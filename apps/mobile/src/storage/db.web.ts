/**
 * The web version stores nothing: no cookies, no local storage, no server.
 * Records live in memory and are gone when the tab closes.
 */
import type { CheckIn } from '../tracking/habits';
import type { ConsentRecord, SettingKey, Snapshot, Store } from './types';
import { demoFrom } from '../dev/demo';

let records: ConsentRecord[] = [];
let saved: Record<string, number | string> | null = null;
let settings: Partial<Record<SettingKey, string>> = {};
let checkIns: CheckIn[] = [];
let snapshots: Snapshot[] = [];

// The local dev build can start from a demo profile (see dev/demo.ts).
if (__DEV__ && typeof location !== 'undefined') {
  const demo = demoFrom(location.search);
  if (demo) {
    records = demo.consents;
    saved = demo.answers as Record<string, number | string>;
    settings = demo.settings;
    checkIns = demo.checkIns;
  }
}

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
  async getSetting(key) {
    return settings[key] ?? null;
  },
  async setSetting(key, value) {
    settings[key] = value;
  },
  async saveCheckIn(c) {
    checkIns = [...checkIns.filter((x) => !(x.day === c.day && x.habit === c.habit)), c].sort((a, b) => a.day.localeCompare(b.day));
  },
  async deleteCheckIn(day, habit) {
    checkIns = checkIns.filter((x) => !(x.day === day && x.habit === habit));
  },
  async loadCheckIns() {
    return [...checkIns];
  },
  async saveSnapshot(s) {
    snapshots = [...snapshots.filter((x) => x.day !== s.day), s].sort((a, b) => a.day.localeCompare(b.day));
  },
  async loadSnapshots() {
    return [...snapshots];
  },
  async exportAll() {
    return {
      format: 1,
      exportedAt: new Date().toISOString(),
      answers: saved ? { ...saved } : {},
      consents: [...records],
      settings: { ...settings },
      checkIns: [...checkIns],
      snapshots: [...snapshots],
    };
  },
  async importAll(data) {
    records = [...data.consents];
    saved = { ...data.answers };
    settings = { ...data.settings };
    checkIns = [...data.checkIns];
    snapshots = [...data.snapshots];
  },
  async deleteEverything() {
    checkIns = [];
    snapshots = [];
    settings = {};
    records = [];
    saved = null;
  },
};
