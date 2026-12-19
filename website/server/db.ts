/**
 * Storage: Supabase through its REST API with the service key, so the
 * browser never talks to the database. Without Supabase settings, local
 * development keeps rows in a JSON file instead.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { HttpError } from './http';

export type Table = 'events' | 'waitlist' | 'purchases';
export type Row = Record<string, unknown>;

interface Store {
  insert(table: Table, row: Row): Promise<void>;
  /** Inserts unless a row with the same value in this column exists. */
  insertIgnore(table: Table, row: Row, unique: string): Promise<void>;
  /** Rows created since this time, oldest first, only these columns. */
  since(table: Table, sinceIso: string, columns: string): Promise<Row[]>;
}

const url = process.env.SUPABASE_URL?.replace(/\/$/, '');
// Either the new secret key (sb_secret_...) or the older service_role key.
const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
// Only the older key is a JWT and goes in Authorization too; the new
// secret key belongs in the apikey header alone.
const authHeaders = (): Record<string, string> => (key?.startsWith('eyJ') ? { apikey: key, authorization: `Bearer ${key}` } : { apikey: key ?? '' });

const supabase: Store = {
  async insert(table, row) {
    await call(`${table}`, { method: 'POST', body: JSON.stringify(row), headers: { prefer: 'return=minimal' } });
  },
  async insertIgnore(table, row, unique) {
    await call(`${table}?on_conflict=${unique}`, { method: 'POST', body: JSON.stringify(row), headers: { prefer: 'return=minimal,resolution=ignore-duplicates' } });
  },
  async since(table, sinceIso, columns) {
    const out: Row[] = [];
    const page = 1000;
    for (let offset = 0; offset < 200_000; offset += page) {
      const res = await call(`${table}?select=${columns}&created_at=gte.${encodeURIComponent(sinceIso)}&order=created_at.asc`, {
        method: 'GET',
        headers: { range: `${offset}-${offset + page - 1}`, 'range-unit': 'items' },
      });
      const rows = (await res.json()) as Row[];
      out.push(...rows);
      if (rows.length < page) break;
    }
    return out;
  },
};

async function call(pathAndQuery: string, init: RequestInit & { headers?: Record<string, string> }): Promise<Response> {
  const res = await fetch(`${url}/rest/v1/${pathAndQuery}`, {
    ...init,
    headers: { ...authHeaders(), 'content-type': 'application/json', ...init.headers },
  });
  if (!res.ok && res.status !== 206) {
    const text = await res.text().catch(() => '');
    console.error('Supabase', res.status, text);
    throw new HttpError(502, 'The database did not answer. Try again in a moment.');
  }
  return res;
}

/** A JSON file per table under .data/, for local development only. */
function fileStore(dir: string): Store {
  const file = (t: Table) => path.join(dir, `${t}.json`);
  const read = (t: Table): Row[] => (existsSync(file(t)) ? (JSON.parse(readFileSync(file(t), 'utf8')) as Row[]) : []);
  const write = (t: Table, rows: Row[]) => {
    mkdirSync(dir, { recursive: true });
    writeFileSync(file(t), JSON.stringify(rows));
  };
  return {
    async insert(t, row) {
      const rows = read(t);
      rows.push({ id: rows.length + 1, created_at: new Date().toISOString(), ...row });
      write(t, rows);
    },
    async insertIgnore(t, row, unique) {
      const rows = read(t);
      if (rows.some((r) => r[unique] === row[unique])) return;
      rows.push({ id: rows.length + 1, created_at: new Date().toISOString(), ...row });
      write(t, rows);
    },
    async since(t, sinceIso) {
      return read(t).filter((r) => String(r.created_at) >= sinceIso);
    },
  };
}

export function db(): Store {
  if (url && key) return supabase;
  if (process.env.LOCAL_STORE) return fileStore(process.env.LOCAL_STORE);
  throw new HttpError(503, 'Signups are not switched on yet. Please try again soon.');
}

export const dbReady = () => Boolean((url && key) || process.env.LOCAL_STORE);
