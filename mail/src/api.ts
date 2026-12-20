import type { Count, Folder, Message, Summary } from '../server/types';

export type { Count, Folder, Message, Summary };

export interface Mailbox {
  address: string;
  name: string;
  purpose: string;
  claude: 'send' | 'draft' | 'off';
}

export interface Session {
  signedIn: boolean;
  domain?: string;
  mailboxes?: Mailbox[];
  ready?: { storage: boolean; sending: boolean };
}

export interface Page {
  messages: Summary[];
  counts: Count[];
  sentToday: number;
  sentByClaudeToday: number;
  dailyLimit: number;
  claudeLimit: number;
}

export interface Draft {
  from: string;
  to: string[];
  cc: string[];
  bcc: string[];
  subject: string;
  text: string;
  replyTo?: string | null;
  forwardOf?: string | null;
  files?: { name: string; type: string; content: string }[];
  draftId?: string | null;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, { ...init, headers: { 'content-type': 'application/json', ...init?.headers }, credentials: 'same-origin' });
  const body = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new ApiError(res.status, body.error ?? 'Something went wrong. Try again in a moment.');
  return body;
}

export const api = {
  session: () => call<Session>('/api/session'),
  login: (password: string) => call<{ ok: true }>('/api/session', { method: 'POST', body: JSON.stringify({ password }) }),
  logout: () => call<{ ok: true }>('/api/session', { method: 'DELETE' }),
  list: (p: { mailbox?: string; folder: string; q?: string; offset?: number }) => {
    const q = new URLSearchParams({ folder: p.folder });
    if (p.mailbox) q.set('mailbox', p.mailbox);
    if (p.q) q.set('q', p.q);
    if (p.offset) q.set('offset', String(p.offset));
    return call<Page>(`/api/messages?${q}`);
  },
  thread: (id: string) => call<{ id: string; thread: Message[] }>(`/api/thread?id=${encodeURIComponent(id)}`),
  update: (ids: string[], patch: { folder?: Folder; is_read?: boolean; is_starred?: boolean; forever?: boolean }) =>
    call<{ ok: true }>('/api/update', { method: 'POST', body: JSON.stringify({ ids, ...patch }) }),
  send: (d: Draft, draft = false) => call<{ message: Message }>('/api/send', { method: 'POST', body: JSON.stringify({ ...d, draft }) }),
};

export const fileUrl = (messageId: string, attId: string, inline = false) =>
  `/api/attachment?m=${encodeURIComponent(messageId)}&a=${encodeURIComponent(attId)}${inline ? '&inline=1' : ''}`;
