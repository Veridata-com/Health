export type Folder = 'inbox' | 'sent' | 'drafts' | 'archive' | 'spam' | 'trash';
export const FOLDERS: Folder[] = ['inbox', 'sent', 'drafts', 'archive', 'spam', 'trash'];

export interface Address {
  address: string;
  name?: string | null;
}

export interface Attachment {
  id: string;
  name: string;
  type: string;
  size: number;
  /** Where the file is kept in storage. */
  path: string;
  /** Content-ID, for pictures shown inside the HTML. */
  cid?: string | null;
}

export interface Message {
  id: string;
  created_at: string;
  /** Our address this message belongs to, like support@trynunio.app. */
  mailbox: string;
  direction: 'in' | 'out';
  folder: Folder;
  thread_id: string;
  /** The RFC Message-ID, with angle brackets. */
  message_id: string | null;
  in_reply_to: string | null;
  refs: string | null;
  /** Subject without Re:/Fwd:, lower case, to find a thread when headers are missing. */
  subject_key: string;
  from_addr: string;
  from_name: string | null;
  to_addrs: Address[];
  cc_addrs: Address[];
  reply_to: string | null;
  subject: string;
  text_body: string | null;
  html_body: string | null;
  snippet: string;
  sent_at: string;
  is_read: boolean;
  is_starred: boolean;
  attachments: Attachment[];
  /** The original .eml file, for received mail. */
  raw_path: string | null;
  resend_id: string | null;
  /** Who wrote an outgoing message or draft: you or Claude. */
  author: 'you' | 'claude' | null;
  /** Claude's note on a draft: why it waits for you. */
  note: string | null;
  /** For a draft: `reply:<id>` or `forward:<id>`, the message it answers. */
  draft_of: string | null;
}

/** The columns a list needs: everything but the bodies. */
export const SUMMARY_COLUMNS =
  'id,created_at,mailbox,direction,folder,thread_id,from_addr,from_name,to_addrs,cc_addrs,subject,snippet,sent_at,is_read,is_starred,attachments,author,note';

export type Summary = Omit<Message, 'text_body' | 'html_body' | 'message_id' | 'in_reply_to' | 'refs' | 'subject_key' | 'reply_to' | 'raw_path' | 'resend_id' | 'draft_of'>;

export interface ListFilter {
  mailbox?: string;
  /** A folder, or 'starred' for starred mail outside the trash. */
  folder?: Folder | 'starred';
  q?: string;
  unread?: boolean;
  limit?: number;
  offset?: number;
}

export interface Count {
  mailbox: string;
  folder: Folder;
  unread: number;
  total: number;
}
