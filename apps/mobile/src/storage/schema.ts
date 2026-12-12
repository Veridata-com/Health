/** Database migrations, applied in order; PRAGMA user_version counts how many ran. */
export const MIGRATIONS: string[] = [
  `CREATE TABLE consent (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     kind TEXT NOT NULL,
     version TEXT NOT NULL,
     granted INTEGER NOT NULL,
     at TEXT NOT NULL
   );`,
  `CREATE TABLE answers (
     id INTEGER PRIMARY KEY CHECK (id = 1),
     json TEXT NOT NULL,
     updated_at TEXT NOT NULL
   );`,
  `CREATE TABLE settings (
     key TEXT PRIMARY KEY,
     value TEXT NOT NULL
   );`,
];

/** Bump when the consent wording changes, so users are asked again. */
export const CONSENT_VERSION = '2026-12-12';
