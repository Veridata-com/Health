import { useState } from 'react';
import { fileUrl } from './api';
import type { Folder, Message } from './api';
import { hue, initial, longDate, size } from './format';
import { Icon } from './icons';
import { MailBody } from './MailBody';

export type Action = 'reply' | 'replyAll' | 'forward' | 'archive' | 'inbox' | 'spam' | 'trash' | 'forever' | 'star' | 'unread' | 'openDraft';

const people = (m: Message) => [...m.to_addrs, ...m.cc_addrs].map((a) => a.name || a.address).join(', ');

function Avatar({ name, address }: { name: string | null; address: string }) {
  return (
    <span className="avatar" style={{ background: `oklch(0.9 0.06 ${hue(address)})`, color: `oklch(0.38 0.12 ${hue(address)})` }}>
      {initial(name, address)}
    </span>
  );
}

export function Reader({
  thread,
  selected,
  folder,
  onAction,
  onBack,
}: {
  thread: Message[];
  selected: Message;
  folder: Folder | 'starred';
  onAction: (a: Action, m: Message) => void;
  onBack: () => void;
}) {
  const last = thread[thread.length - 1]?.id;
  const [open, setOpen] = useState<Set<string>>(() => new Set([selected.id, last ?? '', ...thread.filter((m) => m.folder === 'drafts').map((m) => m.id)]));
  const subject = thread[0]?.subject || selected.subject || '(no subject)';
  const lastReceived = [...thread].reverse().find((m) => m.direction === 'in') ?? selected;
  const isTrash = selected.folder === 'trash';
  const isSpam = selected.folder === 'spam';
  const starred = thread.some((m) => m.is_starred);

  return (
    <article className="reader" aria-label={subject}>
      <div className="reader-bar">
        <button className="icon-btn only-narrow" onClick={onBack} aria-label="Back to the list">
          <Icon name="back" />
        </button>
        <div className="reader-actions">
          {selected.folder !== 'drafts' && selected.folder !== 'sent' && (
            <>
              {selected.folder === 'archive' || isSpam || isTrash ? (
                <button className="tool" onClick={() => onAction('inbox', selected)} title="Move to inbox">
                  <Icon name="inbox" size={18} /> <span>Inbox</span>
                </button>
              ) : (
                <button className="tool" onClick={() => onAction('archive', selected)} title="Archive (e)">
                  <Icon name="archive" size={18} /> <span>Archive</span>
                </button>
              )}
              {!isSpam && (
                <button className="tool" onClick={() => onAction('spam', selected)} title="Spam">
                  <Icon name="spam" size={18} /> <span>Spam</span>
                </button>
              )}
              <button className="tool" onClick={() => onAction('unread', selected)} title="Mark unread (u)">
                <Icon name="unread" size={18} /> <span>Unread</span>
              </button>
              <button className={`tool ${starred ? 'on' : ''}`} onClick={() => onAction('star', selected)} title="Star (s)">
                <Icon name="starred" size={18} filled={starred} /> <span>{starred ? 'Starred' : 'Star'}</span>
              </button>
            </>
          )}
          <button className="tool danger" onClick={() => onAction(isTrash || selected.folder === 'drafts' ? 'forever' : 'trash', selected)} title={isTrash ? 'Delete forever' : 'Delete (#)'}>
            <Icon name="trash" size={18} /> <span>{isTrash ? 'Delete forever' : selected.folder === 'drafts' ? 'Discard' : 'Delete'}</span>
          </button>
        </div>
      </div>

      <h2 className="reader-subject">{subject}</h2>
      <p className="reader-meta">
        <span className="pill">{selected.mailbox}</span>
        {folder === 'starred' && <span className="pill">{selected.folder}</span>}
      </p>

      <ol className="thread">
        {thread.map((m) => {
          const expanded = open.has(m.id);
          const isDraft = m.folder === 'drafts';
          return (
            <li key={m.id} className={`msg ${expanded ? 'open' : ''} ${isDraft ? 'draft' : ''}`}>
              <button
                className="msg-head"
                onClick={() => setOpen((s) => {
                  const n = new Set(s);
                  if (n.has(m.id)) n.delete(m.id);
                  else n.add(m.id);
                  return n;
                })}
                aria-expanded={expanded}
              >
                <Avatar name={m.from_name} address={m.from_addr} />
                <span className="msg-who">
                  <strong>{isDraft ? 'Draft' : m.from_name || m.from_addr}</strong>
                  {expanded ? <small>{m.from_name && !isDraft ? `${m.from_addr} · ` : ''}to {people(m) || 'nobody yet'}</small> : <small>{m.snippet}</small>}
                </span>
                {m.author === 'claude' && (
                  <span className="badge claude">
                    <Icon name="sparkle" size={12} /> {isDraft ? 'Claude draft' : 'Sent by Claude'}
                  </span>
                )}
                <time dateTime={m.sent_at}>{longDate(m.sent_at)}</time>
              </button>
              {expanded && (
                <div className="msg-body">
                  {m.note && (
                    <p className="claude-note">
                      <Icon name="sparkle" size={16} /> <span>{isDraft ? `Waiting for you: ${m.note}` : `Claude: ${m.note}`}</span>
                    </p>
                  )}
                  {isDraft ? <pre className="mail-text">{m.text_body}</pre> : <MailBody message={m} />}
                  {m.attachments.filter((a) => !a.cid || !m.html_body?.includes(a.cid)).length > 0 && (
                    <ul className="attachments">
                      {m.attachments
                        .filter((a) => !a.cid || !m.html_body?.includes(a.cid))
                        .map((a) => (
                          <li key={a.id}>
                            <a href={fileUrl(m.id, a.id, true)} target="_blank" rel="noreferrer">
                              <Icon name="clip" size={16} /> <span>{a.name}</span> <small>{size(a.size)}</small>
                            </a>
                            <a href={fileUrl(m.id, a.id)} aria-label={`Download ${a.name}`} className="icon-btn">
                              <Icon name="download" size={16} />
                            </a>
                          </li>
                        ))}
                    </ul>
                  )}
                  {isDraft ? (
                    <div className="msg-foot">
                      <button className="btn btn-primary" onClick={() => onAction('openDraft', m)}>
                        Review and send
                      </button>
                    </div>
                  ) : (
                    m.raw_path && (
                      <a className="raw-link" href={fileUrl(m.id, 'raw')}>
                        Download original
                      </a>
                    )
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>

      {selected.folder !== 'drafts' && (
        <div className="reply-bar">
          <button className="btn btn-soft" onClick={() => onAction('reply', lastReceived)}>
            <Icon name="reply" size={18} /> Reply
          </button>
          {[...lastReceived.to_addrs, ...lastReceived.cc_addrs].length > 1 && (
            <button className="btn btn-soft" onClick={() => onAction('replyAll', lastReceived)}>
              <Icon name="replyAll" size={18} /> Reply all
            </button>
          )}
          <button className="btn btn-soft" onClick={() => onAction('forward', thread[thread.length - 1] ?? selected)}>
            <Icon name="forward" size={18} /> Forward
          </button>
        </div>
      )}
    </article>
  );
}
