import { useEffect, useRef, useState } from 'react';
import { api } from './api';
import type { Draft, Mailbox } from './api';
import { fileToBase64, size } from './format';
import { Icon } from './icons';

export interface ComposeState extends Draft {
  /** Shown above the form: what this answers, or Claude's note on a draft. */
  context?: string;
  claudeNote?: string | null;
}

const split = (s: string) =>
  s
    .split(/[,;\s]+/)
    .map((x) => x.replace(/^.*</, '').replace(/>.*$/, '').trim())
    .filter(Boolean);

const MAX_FILES = 15 * 1024 * 1024;

export function Composer({
  initial,
  mailboxes,
  onClose,
  onSent,
}: {
  initial: ComposeState;
  mailboxes: Mailbox[];
  onClose: () => void;
  onSent: (message: string) => void;
}) {
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to.join(', '));
  const [cc, setCc] = useState(initial.cc.join(', '));
  const [bcc, setBcc] = useState(initial.bcc.join(', '));
  const [showCc, setShowCc] = useState(initial.cc.length > 0 || initial.bcc.length > 0);
  const [subject, setSubject] = useState(initial.subject);
  const [text, setText] = useState(initial.text);
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState<'' | 'send' | 'draft'>('');
  const [error, setError] = useState('');
  const body = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (initial.to.length) {
      body.current?.focus();
      body.current?.setSelectionRange(0, 0);
    }
  }, [initial.to.length]);

  const total = files.reduce((n, f) => n + f.size, 0);
  const fromOptions = mailboxes.some((m) => m.address === from) ? mailboxes : [...mailboxes, { address: from, name: from, purpose: '', claude: 'off' as const }];

  async function go(draft: boolean) {
    setError('');
    if (total > MAX_FILES) return setError(`Attachments add up to ${size(total)}. Keep them under 15 MB.`);
    if (draft && files.length) return setError('Drafts keep the text only. Send it now, or remove the files and save.');
    setBusy(draft ? 'draft' : 'send');
    try {
      const payload: Draft = {
        from,
        to: split(to),
        cc: split(cc),
        bcc: split(bcc),
        subject,
        text,
        replyTo: initial.replyTo,
        forwardOf: initial.forwardOf,
        draftId: initial.draftId,
        files: await Promise.all(files.map(async (f) => ({ name: f.name, type: f.type, content: await fileToBase64(f) }))),
      };
      await api.send(payload, draft);
      onSent(draft ? 'Draft saved' : 'Sent');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="composer-wrap" role="dialog" aria-label="Write an email">
      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault();
          void go(false);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            void go(false);
          }
          if (e.key === 'Escape') onClose();
        }}
      >
        <header className="composer-head">
          <strong>{initial.replyTo ? 'Reply' : initial.forwardOf ? 'Forward' : initial.draftId ? 'Draft' : 'New email'}</strong>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="close" size={18} />
          </button>
        </header>
        {initial.claudeNote && (
          <p className="claude-note">
            <Icon name="sparkle" size={16} /> <span>Claude drafted this and is waiting for you: {initial.claudeNote}</span>
          </p>
        )}
        {initial.context && <p className="composer-context">{initial.context}</p>}
        <label className="row">
          <span>From</span>
          <select value={from} onChange={(e) => setFrom(e.target.value)}>
            {fromOptions.map((m) => (
              <option key={m.address} value={m.address}>
                {m.name} &lt;{m.address}&gt;
              </option>
            ))}
          </select>
        </label>
        <label className="row">
          <span>To</span>
          <input value={to} onChange={(e) => setTo(e.target.value)} placeholder="name@example.com" autoFocus={!initial.to.length} inputMode="email" />
          {!showCc && (
            <button type="button" className="link-btn" onClick={() => setShowCc(true)}>
              Cc Bcc
            </button>
          )}
        </label>
        {showCc && (
          <>
            <label className="row">
              <span>Cc</span>
              <input value={cc} onChange={(e) => setCc(e.target.value)} inputMode="email" />
            </label>
            <label className="row">
              <span>Bcc</span>
              <input value={bcc} onChange={(e) => setBcc(e.target.value)} inputMode="email" />
            </label>
          </>
        )}
        <label className="row">
          <span>Subject</span>
          <input value={subject} onChange={(e) => setSubject(e.target.value)} />
        </label>
        <textarea ref={body} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write your message" aria-label="Message" />
        {files.length > 0 && (
          <ul className="file-chips">
            {files.map((f, i) => (
              <li key={`${f.name}-${i}`}>
                <Icon name="clip" size={14} /> {f.name} <small>{size(f.size)}</small>
                <button type="button" aria-label={`Remove ${f.name}`} onClick={() => setFiles(files.filter((_, j) => j !== i))}>
                  <Icon name="close" size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <footer className="composer-foot">
          <button className="btn btn-primary" disabled={Boolean(busy)}>
            {busy === 'send' ? 'Sending…' : 'Send'}
          </button>
          <button type="button" className="btn btn-quiet" disabled={Boolean(busy)} onClick={() => void go(true)}>
            {busy === 'draft' ? 'Saving…' : 'Save draft'}
          </button>
          <label className="icon-btn attach" title="Attach files">
            <Icon name="clip" size={18} />
            <input type="file" multiple onChange={(e) => setFiles([...files, ...Array.from(e.target.files ?? [])])} />
          </label>
          <span className="hint">Ctrl + Enter sends</span>
        </footer>
      </form>
    </div>
  );
}
