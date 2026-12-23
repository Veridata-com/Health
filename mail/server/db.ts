/**
 * Storage: Supabase through its REST and Storage APIs with the secret key, so
 * the browser never talks to the database. Without Supabase settings, local
 * development keeps everything in .data/ instead.
 */
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { HttpError } from './http';
import { SUMMARY_COLUMNS } from './types';
import type { Count, ListFilter, Message, Summary } from './types';

export interface Store {
  list(filter: ListFilter): Promise<Summary[]>;
  get(id: string): Promise<Message | null>;
  thread(threadId: string): Promise<Message[]>;
  /** Messages with any of these RFC Message-IDs. */
  byMessageIds(ids: string[]): Promise<Message[]>;
  /** Recent messages in a mailbox with this subject key, to join a thread when headers are missing. */
  bySubject(mailbox: string, subjectKey: string, sinceIso: string): Promise<Message[]>;
  insert(row: Partial<Message>): Promise<Message>;
  update(id: string, patch: Partial<Message>): Promise<Message>;
  remove(id: string): Promise<void>;
  counts(): Promise<Count[]>;
  /** Outgoing mail actually sent since this time, optionally only Claude's. */
  sentSince(sinceIso: string, author?: 'claude'): Promise<number>;
  putFile(filePath: string, bytes: Uint8Array, type: string): Promise<void>;
  getFile(filePath: string): Promise<Uint8Array | null>;
  removeFiles(paths: string[]): Promise<void>;
  /** Plain table access for the smaller tables, with PostgREST filters like `eq.x` or `gte.<iso>`. */
  select(table: Table, filter: Filter, opts?: { order?: string; limit?: number }): Promise<Row[]>;
  insertRow(table: Table, row: Row): Promise<Row>;
  upsertRow(table: Table, row: Row, onConflict: string): Promise<void>;
  /** Changes the matching rows and returns them. */
  patchRows(table: Table, filter: Filter, patch: Row): Promise<Row[]>;
  deleteRows(table: Table, filter: Filter): Promise<void>;
  countRows(table: Table, filter: Filter): Promise<number>;
}

export type Table = 'mail_reviews' | 'mail_autonomy' | 'mail_lessons' | 'mail_auth' | 'purchases';
export type Row = Record<string, unknown>;
export type Filter = Record<string, string>;

export const BUCKET = 'mail';

const url = process.env.SUPABASE_URL?.replace(/\/$/, '');
// Either the new secret key (sb_secret_...) or the older service_role key.
const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
// Only the older key is a JWT and goes in Authorization too.
const authHeaders = (): Record<string, string> => (key?.startsWith('eyJ') ? { apikey: key, authorization: `Bearer ${key}` } : { apikey: key ?? '' });

/** Search words, stripped of the characters PostgREST filters treat as syntax. */
const clean = (q: string) => q.replace(/[,()"*\\:.%]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100);

async function call(pathAndQuery: string, init: RequestInit & { headers?: Record<string, string> } = {}): Promise<Response> {
  const res = await fetch(`${url}/rest/v1/${pathAndQuery}`, {
    ...init,
    headers: { ...authHeaders(), 'content-type': 'application/json', ...init.headers },
  });
  if (!res.ok && res.status !== 206) {
    console.error('Supabase', res.status, await res.text().catch(() => ''));
    throw new HttpError(502, 'The database did not answer. Try again in a moment.');
  }
  return res;
}

const supabase: Store = {
  async list({ mailbox, folder = 'inbox', q, unread, limit = 50, offset = 0 }) {
    const p = new URLSearchParams({ select: SUMMARY_COLUMNS, order: 'sent_at.desc', limit: String(limit), offset: String(offset) });
    if (mailbox) p.set('mailbox', `eq.${mailbox}`);
    if (folder === 'starred') {
      p.set('is_starred', 'eq.true');
      p.set('folder', 'neq.trash');
    } else if (!q) p.set('folder', `eq.${folder}`);
    else p.set('folder', folder === 'trash' || folder === 'spam' ? `eq.${folder}` : 'not.in.(trash,spam)');
    if (unread) p.set('is_read', 'eq.false');
    const words = q ? clean(q) : '';
    if (words) {
      const like = `*${words}*`;
      p.set('or', `(search.wfts(simple)."${words}",subject.ilike."${like}",from_addr.ilike."${like}",from_name.ilike."${like}")`);
    }
    return (await (await call(`mail_messages?${p}`)).json()) as Summary[];
  },
  async get(id) {
    const rows = (await (await call(`mail_messages?id=eq.${encodeURIComponent(id)}&limit=1`)).json()) as Message[];
    return rows[0] ?? null;
  },
  async thread(threadId) {
    return (await (await call(`mail_messages?thread_id=eq.${encodeURIComponent(threadId)}&order=sent_at.asc&limit=200`)).json()) as Message[];
  },
  async byMessageIds(ids) {
    if (!ids.length) return [];
    const list = ids.slice(0, 50).map((i) => `"${i.replace(/["\\]/g, '')}"`).join(',');
    return (await (await call(`mail_messages?message_id=in.(${encodeURIComponent(list)})&limit=50`)).json()) as Message[];
  },
  async bySubject(mailbox, subjectKey, sinceIso) {
    const p = new URLSearchParams({ mailbox: `eq.${mailbox}`, subject_key: `eq.${subjectKey}`, sent_at: `gte.${sinceIso}`, order: 'sent_at.desc', limit: '20' });
    return (await (await call(`mail_messages?${p}`)).json()) as Message[];
  },
  async insert(row) {
    const res = await call('mail_messages', { method: 'POST', body: JSON.stringify(row), headers: { prefer: 'return=representation' } });
    return ((await res.json()) as Message[])[0]!;
  },
  async update(id, patch) {
    const res = await call(`mail_messages?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(patch), headers: { prefer: 'return=representation' } });
    const row = ((await res.json()) as Message[])[0];
    if (!row) throw new HttpError(404, 'That message is gone.');
    return row;
  },
  async remove(id) {
    await call(`mail_messages?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  async counts() {
    const rows = (await (await call('rpc/mail_counts', { method: 'POST', body: '{}' })).json()) as Count[];
    return rows.map((r) => ({ ...r, unread: Number(r.unread), total: Number(r.total) }));
  },
  async sentSince(sinceIso, author) {
    const p = new URLSearchParams({ select: 'id', direction: 'eq.out', folder: 'not.in.(drafts)', sent_at: `gte.${sinceIso}`, resend_id: 'not.is.null' });
    if (author) p.set('author', `eq.${author}`);
    const res = await call(`mail_messages?${p}`, { headers: { prefer: 'count=exact', range: '0-0', 'range-unit': 'items' } });
    return Number(res.headers.get('content-range')?.split('/')[1] ?? 0);
  },
  async putFile(filePath, bytes, type) {
    const res = await fetch(`${url}/storage/v1/object/${BUCKET}/${filePath}`, {
      method: 'POST',
      headers: { ...authHeaders(), 'content-type': type || 'application/octet-stream', 'x-upsert': 'true' },
      body: new Blob([bytes as Uint8Array<ArrayBuffer>]),
    });
    if (!res.ok) {
      console.error('Supabase storage', res.status, await res.text().catch(() => ''));
      throw new HttpError(502, 'A file could not be saved. Try again in a moment.');
    }
  },
  async getFile(filePath) {
    const res = await fetch(`${url}/storage/v1/object/${BUCKET}/${filePath}`, { headers: authHeaders() });
    if (res.status === 400 || res.status === 404) return null;
    if (!res.ok) throw new HttpError(502, 'A file could not be read. Try again in a moment.');
    return new Uint8Array(await res.arrayBuffer());
  },
  async removeFiles(paths) {
    if (!paths.length) return;
    await fetch(`${url}/storage/v1/object/${BUCKET}`, {
      method: 'DELETE',
      headers: { ...authHeaders(), 'content-type': 'application/json' },
      body: JSON.stringify({ prefixes: paths }),
    });
  },
  async select(table, filter, opts = {}) {
    const p = new URLSearchParams(filter);
    if (opts.order) p.set('order', opts.order);
    p.set('limit', String(opts.limit ?? 500));
    return (await (await call(`${table}?${p}`)).json()) as Row[];
  },
  async insertRow(table, row) {
    const res = await call(table, { method: 'POST', body: JSON.stringify(row), headers: { prefer: 'return=representation' } });
    return ((await res.json()) as Row[])[0]!;
  },
  async upsertRow(table, row, onConflict) {
    await call(`${table}?on_conflict=${onConflict}`, { method: 'POST', body: JSON.stringify(row), headers: { prefer: 'return=minimal,resolution=merge-duplicates' } });
  },
  async patchRows(table, filter, patch) {
    const res = await call(`${table}?${new URLSearchParams(filter)}`, { method: 'PATCH', body: JSON.stringify(patch), headers: { prefer: 'return=representation' } });
    return (await res.json()) as Row[];
  },
  async deleteRows(table, filter) {
    if (!Object.keys(filter).length) throw new Error('Refusing to delete a whole table');
    await call(`${table}?${new URLSearchParams(filter)}`, { method: 'DELETE' });
  },
  async countRows(table, filter) {
    const p = new URLSearchParams({ select: 'id', ...filter });
    const res = await call(`${table}?${p}`, { headers: { prefer: 'count=exact', range: '0-0', 'range-unit': 'items' } });
    return Number(res.headers.get('content-range')?.split('/')[1] ?? 0);
  },
};

/** The few PostgREST filters the local store understands. */
function matches(row: Row, filter: Filter): boolean {
  return Object.entries(filter).every(([col, cond]) => {
    const v = row[col];
    const [op, ...rest] = cond.split('.');
    const arg = rest.join('.');
    if (op === 'eq') return String(v) === arg;
    if (op === 'neq') return String(v) !== arg;
    if (op === 'gte') return String(v ?? '') >= arg;
    if (op === 'lt') return String(v ?? '') < arg;
    if (op === 'is') return arg === 'null' ? v == null : String(v) === arg;
    if (op === 'not' && arg === 'is.null') return v != null;
    if (op === 'in') return arg.replace(/^\(|\)$/g, '').split(',').includes(String(v));
    throw new Error(`Local store: unsupported filter ${cond}`);
  });
}

/** Everything in one JSON file plus a folder of files, for local development only. */
function fileStore(dir: string): Store {
  const file = path.join(dir, 'mail.json');
  const files = path.join(dir, 'files');
  const read = (): Message[] => (existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Message[]) : []);
  const write = (rows: Message[]) => {
    mkdirSync(dir, { recursive: true });
    writeFileSync(file, JSON.stringify(rows, null, 1));
  };
  const byDate = (a: Message, b: Message) => b.sent_at.localeCompare(a.sent_at);
  const tableFile = (t: Table) => path.join(dir, `${t}.json`);
  const readTable = (t: Table): Row[] => (existsSync(tableFile(t)) ? (JSON.parse(readFileSync(tableFile(t), 'utf8')) as Row[]) : []);
  const writeTable = (t: Table, rows: Row[]) => {
    mkdirSync(dir, { recursive: true });
    writeFileSync(tableFile(t), JSON.stringify(rows, null, 1));
  };
  const summary = (m: Message): Summary => Object.fromEntries(SUMMARY_COLUMNS.split(',').map((c) => [c, m[c as keyof Message]])) as Summary;
  return {
    async list({ mailbox, folder = 'inbox', q, unread, limit = 50, offset = 0 }) {
      const words = q ? clean(q).toLowerCase() : '';
      return read()
        .filter((m) => !mailbox || m.mailbox === mailbox)
        .filter((m) => {
          if (folder === 'starred') return m.is_starred && m.folder !== 'trash';
          if (!words) return m.folder === folder;
          return folder === 'trash' || folder === 'spam' ? m.folder === folder : m.folder !== 'trash' && m.folder !== 'spam';
        })
        .filter((m) => !unread || !m.is_read)
        .filter((m) => !words || [m.subject, m.from_addr, m.from_name, m.text_body, JSON.stringify(m.to_addrs)].join(' ').toLowerCase().includes(words))
        .sort(byDate)
        .slice(offset, offset + limit)
        .map(summary);
    },
    async get(id) {
      return read().find((m) => m.id === id) ?? null;
    },
    async thread(threadId) {
      return read()
        .filter((m) => m.thread_id === threadId)
        .sort((a, b) => a.sent_at.localeCompare(b.sent_at));
    },
    async byMessageIds(ids) {
      return read().filter((m) => m.message_id && ids.includes(m.message_id));
    },
    async bySubject(mailbox, subjectKey, sinceIso) {
      return read()
        .filter((m) => m.mailbox === mailbox && m.subject_key === subjectKey && m.sent_at >= sinceIso)
        .sort(byDate);
    },
    async insert(row) {
      const rows = read();
      const now = new Date().toISOString();
      const m = { id: randomUUID(), created_at: now, sent_at: now, is_read: false, is_starred: false, attachments: [], to_addrs: [], cc_addrs: [], ...row } as Message;
      rows.push(m);
      write(rows);
      return m;
    },
    async update(id, patch) {
      const rows = read();
      const i = rows.findIndex((m) => m.id === id);
      if (i < 0) throw new HttpError(404, 'That message is gone.');
      rows[i] = { ...rows[i]!, ...patch };
      write(rows);
      return rows[i]!;
    },
    async remove(id) {
      write(read().filter((m) => m.id !== id));
    },
    async counts() {
      const out = new Map<string, Count>();
      for (const m of read()) {
        const k = `${m.mailbox}|${m.folder}`;
        const c = out.get(k) ?? { mailbox: m.mailbox, folder: m.folder, unread: 0, total: 0 };
        c.total += 1;
        if (!m.is_read) c.unread += 1;
        out.set(k, c);
      }
      return [...out.values()];
    },
    async sentSince(sinceIso, author) {
      return read().filter((m) => m.direction === 'out' && m.folder !== 'drafts' && m.resend_id && m.sent_at >= sinceIso && (!author || m.author === author)).length;
    },
    async putFile(filePath, bytes) {
      const target = path.join(files, filePath);
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(target, bytes);
    },
    async getFile(filePath) {
      const target = path.join(files, filePath);
      return existsSync(target) ? new Uint8Array(readFileSync(target)) : null;
    },
    async removeFiles(paths) {
      for (const p of paths) rmSync(path.join(files, p), { force: true });
    },
    async select(t, filter, opts = {}) {
      let rows = readTable(t).filter((r) => matches(r, filter));
      if (opts.order) {
        const [col, dir] = opts.order.split('.');
        rows = rows.sort((a, b) => String(a[col!] ?? '').localeCompare(String(b[col!] ?? '')) * (dir === 'desc' ? -1 : 1));
      }
      return rows.slice(0, opts.limit ?? 500);
    },
    async insertRow(t, row) {
      const rows = readTable(t);
      const r = { id: randomUUID(), created_at: new Date().toISOString(), ...row };
      rows.push(r);
      writeTable(t, rows);
      return r;
    },
    async upsertRow(t, row, onConflict) {
      const keys = onConflict.split(',');
      const rows = readTable(t);
      const i = rows.findIndex((r) => keys.every((k) => r[k] === row[k]));
      if (i >= 0) rows[i] = { ...rows[i], ...row };
      else rows.push({ created_at: new Date().toISOString(), ...row });
      writeTable(t, rows);
    },
    async patchRows(t, filter, patch) {
      const changed: Row[] = [];
      const rows = readTable(t).map((r) => {
        if (!matches(r, filter)) return r;
        const next = { ...r, ...patch };
        changed.push(next);
        return next;
      });
      writeTable(t, rows);
      return changed;
    },
    async deleteRows(t, filter) {
      writeTable(t, readTable(t).filter((r) => !matches(r, filter)));
    },
    async countRows(t, filter) {
      return readTable(t).filter((r) => matches(r, filter)).length;
    },
  };
}

export const configured = Boolean(url && key);

export function store(): Store {
  if (configured) return supabase;
  if (process.env.LOCAL_STORE) return fileStore(process.env.LOCAL_STORE);
  throw new HttpError(503, 'The inbox is not connected yet: set SUPABASE_URL and SUPABASE_SECRET_KEY.');
}
