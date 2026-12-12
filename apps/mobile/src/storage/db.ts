/**
 * On-device storage: SQLite encrypted with SQLCipher. The key is random,
 * made on first launch and kept in the secure keystore with
 * this-device-only access, so a restored backup cannot open the database.
 */
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import * as SQLite from 'expo-sqlite';
import { excludeFromBackup } from '../../modules/backup-exclusion';
import { MIGRATIONS } from './schema';
import type { CheckIn, HabitId } from '../tracking/habits';
import type { BackupData, SettingKey, Snapshot, Store } from './types';

const DB_NAME = 'vitalic.db';
const KEY_NAME = 'vitalic.db.key';
const KEY_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

async function databaseKey(): Promise<string> {
  const existing = await SecureStore.getItemAsync(KEY_NAME, KEY_OPTIONS);
  if (existing) return existing;
  const bytes = await Crypto.getRandomBytesAsync(32);
  const key = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  await SecureStore.setItemAsync(KEY_NAME, key, KEY_OPTIONS);
  return key;
}

let opening: Promise<SQLite.SQLiteDatabase> | null = null;

function open(): Promise<SQLite.SQLiteDatabase> {
  opening ??= (async () => {
    // The folder holding the database is kept out of iCloud and device backups before
    // anything is written. If that cannot be done, the app refuses to store health data.
    const dir = String(SQLite.defaultDatabaseDirectory).replace(/^file:\/\//, '');
    if (!excludeFromBackup(decodeURIComponent(dir))) throw new Error('Could not exclude the database folder from backups');
    const db = await SQLite.openDatabaseAsync(DB_NAME);
    const key = await databaseKey();
    await db.execAsync(`PRAGMA key = "x'${key}'";`);
    await db.execAsync('PRAGMA journal_mode = WAL;');
    const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version;');
    for (let v = row?.user_version ?? 0; v < MIGRATIONS.length; v++) {
      await db.withTransactionAsync(async () => {
        await db.execAsync(MIGRATIONS[v] as string);
        await db.execAsync(`PRAGMA user_version = ${v + 1};`);
      });
    }
    return db;
  })();
  return opening;
}

export const store: Store = {
  async recordConsent(record) {
    const db = await open();
    await db.runAsync('INSERT INTO consent (kind, version, granted, at) VALUES (?, ?, ?, ?)', [
      record.kind,
      record.version,
      record.granted ? 1 : 0,
      record.at,
    ]);
  },
  async latestConsent(kind) {
    const db = await open();
    const row = await db.getFirstAsync<{ kind: string; version: string; granted: number; at: string }>(
      'SELECT kind, version, granted, at FROM consent WHERE kind = ? ORDER BY id DESC LIMIT 1',
      [kind],
    );
    return row ? { kind: row.kind as typeof kind, version: row.version, granted: row.granted === 1, at: row.at } : null;
  },
  async consentHistory() {
    const db = await open();
    const rows = await db.getAllAsync<{ kind: string; version: string; granted: number; at: string }>(
      'SELECT kind, version, granted, at FROM consent ORDER BY id',
    );
    return rows.map((r) => ({ kind: r.kind as 'healthProcessing' | 'age18', version: r.version, granted: r.granted === 1, at: r.at }));
  },
  async saveAnswers(answers) {
    const db = await open();
    await db.runAsync('INSERT OR REPLACE INTO answers (id, json, updated_at) VALUES (1, ?, ?)', [JSON.stringify(answers), new Date().toISOString()]);
  },
  async loadAnswers() {
    const db = await open();
    const row = await db.getFirstAsync<{ json: string }>('SELECT json FROM answers WHERE id = 1');
    return row ? (JSON.parse(row.json) as Record<string, number | string>) : null;
  },
  async getSetting(key) {
    const db = await open();
    const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key]);
    return row?.value ?? null;
  },
  async setSetting(key, value) {
    const db = await open();
    await db.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [key, value]);
  },
  async saveCheckIn(c) {
    const db = await open();
    await db.runAsync('INSERT OR REPLACE INTO check_ins (day, habit, value, at) VALUES (?, ?, ?, ?)', [c.day, c.habit, c.value, c.at]);
  },
  async deleteCheckIn(day, habit) {
    const db = await open();
    await db.runAsync('DELETE FROM check_ins WHERE day = ? AND habit = ?', [day, habit]);
  },
  async loadCheckIns() {
    const db = await open();
    const rows = await db.getAllAsync<{ day: string; habit: string; value: number; at: string }>('SELECT day, habit, value, at FROM check_ins ORDER BY day');
    return rows.map((r) => ({ day: r.day, habit: r.habit as HabitId, value: r.value, at: r.at }));
  },
  async saveSnapshot(snapshot) {
    const db = await open();
    await db.runAsync('INSERT OR REPLACE INTO snapshots (day, json) VALUES (?, ?)', [snapshot.day, JSON.stringify(snapshot)]);
  },
  async loadSnapshots() {
    const db = await open();
    const rows = await db.getAllAsync<{ json: string }>('SELECT json FROM snapshots ORDER BY day');
    return rows.map((r) => JSON.parse(r.json) as Snapshot);
  },
  async exportAll() {
    const db = await open();
    const settingRows = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM settings');
    const data: BackupData = {
      format: 1,
      exportedAt: new Date().toISOString(),
      answers: (await this.loadAnswers()) ?? {},
      consents: await this.consentHistory(),
      settings: Object.fromEntries(settingRows.map((r) => [r.key, r.value])) as BackupData['settings'],
      checkIns: await this.loadCheckIns(),
      snapshots: await this.loadSnapshots(),
    };
    return data;
  },
  async importAll(data) {
    const db = await open();
    await db.withTransactionAsync(async () => {
      for (const table of ['consent', 'answers', 'settings', 'check_ins', 'snapshots']) await db.execAsync(`DELETE FROM ${table};`);
      for (const c of data.consents) {
        await db.runAsync('INSERT INTO consent (kind, version, granted, at) VALUES (?, ?, ?, ?)', [c.kind, c.version, c.granted ? 1 : 0, c.at]);
      }
      await db.runAsync('INSERT INTO answers (id, json, updated_at) VALUES (1, ?, ?)', [JSON.stringify(data.answers), data.exportedAt]);
      for (const [key, value] of Object.entries(data.settings) as [SettingKey, string][]) {
        await db.runAsync('INSERT INTO settings (key, value) VALUES (?, ?)', [key, value]);
      }
      for (const c of data.checkIns as CheckIn[]) {
        await db.runAsync('INSERT INTO check_ins (day, habit, value, at) VALUES (?, ?, ?, ?)', [c.day, c.habit, c.value, c.at]);
      }
      for (const s of data.snapshots) await db.runAsync('INSERT INTO snapshots (day, json) VALUES (?, ?)', [s.day, JSON.stringify(s)]);
    });
  },
  async deleteEverything() {
    const db = await open();
    await db.closeAsync();
    opening = null;
    await SQLite.deleteDatabaseAsync(DB_NAME);
    await SecureStore.deleteItemAsync(KEY_NAME, KEY_OPTIONS);
  },
};
