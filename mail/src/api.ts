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
  needsCode?: boolean;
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
  toReview: number;
}

export interface Stat {
  category: string;
  label: string;
  drafts: number;
  sentUnchanged: number;
  sentEdited: number;
  discarded: number;
  waiting: number;
  autoSent: number;
  autoFlagged: number;
  unchangedShare: number | null;
  recentClean: boolean;
  locked: boolean;
  modes: { mailbox: string; mode: 'auto' | 'draft' | 'off' }[];
  ready: boolean;
}

export interface ReviewData {
  drafts: {
    draft: Message;
    category: string;
    original: { id: string; from_addr: string; from_name: string | null; subject: string; text_body: string; sent_at: string; mailbox: string } | null;
  }[];
  autoSent: { reviewId: string; category: string; message: { id: string; to: string[]; subject: string; text_body: string | null; sent_at: string; mailbox: string; note: string | null } }[];
  stats: Stat[];
  lessons: { id: string; text: string; category: string | null; created_at: string }[];
  categories: Record<string, string>;
  promote: { minDrafts: number; unchangedShare: number; recent: number };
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
  login: (password: string, code: string) => call<{ ok: true }>('/api/session', { method: 'POST', body: JSON.stringify({ password, code }) }),
  review: () => call<ReviewData>('/api/review'),
  reviewAction: (body: { action: 'discard' | 'rate' | 'mode' | 'deleteLesson'; id?: string; comment?: string; ok?: boolean; mailbox?: string; category?: string; mode?: string }) =>
    call<{ ok: true }>('/api/review', { method: 'POST', body: JSON.stringify(body) }),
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
