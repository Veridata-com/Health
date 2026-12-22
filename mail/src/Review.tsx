import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';
import type { ReviewData, Stat } from './api';
import { local, longDate, shortDate } from './format';
import { Icon } from './icons';

type DraftItem = ReviewData['drafts'][number];

/**
 * Everything waiting for you in one place: Claude's drafts to edit and send,
 * replies Claude sent to rate, and what Claude has learned from you.
 */
export function Review({ onChange, say, onMenu }: { onChange: () => void; say: (t: string) => void; onMenu: () => void }) {
  const [data, setData] = useState<ReviewData | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setData(await api.review());
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => void load(), [load]);

  const done = (text: string) => {
    say(text);
    onChange();
    void load();
  };

  if (!data) return <div className="review">{error ? <p className="error pad">{error}</p> : <div className="pane-empty"><span className="spinner" /></div>}</div>;

  const label = (c: string) => data.categories[c] ?? c;

  return (
    <div className="review">
      <header className="review-head">
        <button className="icon-btn only-narrow" onClick={onMenu} aria-label="Addresses and folders">
          <Icon name="menu" />
        </button>
        <div>
          <h1>Review</h1>
          <p>
            {data.drafts.length ? `${data.drafts.length} ${data.drafts.length === 1 ? 'draft waits' : 'drafts wait'} for you.` : 'Nothing waits for you.'} Edit freely: Claude
            learns from what you change.
          </p>
        </div>
      </header>

      <section className="review-section" aria-label="Drafts to review">
        {data.drafts.length === 0 && (
          <div className="empty">
            <img src="/favicon.svg" alt="" width={56} height={56} />
            <p>All caught up. New drafts from Claude land here.</p>
          </div>
        )}
        {data.drafts.map((d) => (
          <DraftCard key={d.draft.id} item={d} label={label(d.category)} onDone={done} />
        ))}
      </section>

      {data.autoSent.length > 0 && (
        <section className="review-section">
          <h2>Sent by Claude</h2>
          <p className="section-sub">Replies Claude sent itself in the last two weeks. A thumbs down sends that type of email back to drafts at once.</p>
          {data.autoSent.map((a) => (
            <AutoCard key={a.reviewId} item={a} label={label(a.category)} onDone={done} />
          ))}
        </section>
      )}

      <Learning stats={data.stats} promote={data.promote} onDone={done} />

      <section className="review-section">
        <h2>Lessons Claude has written down</h2>
        <p className="section-sub">Claude reads these before every email. Delete any that are wrong.</p>
        {data.lessons.length === 0 ? (
          <p className="muted">None yet. They appear as Claude notices patterns in your edits.</p>
        ) : (
          <ul className="lessons">
            {data.lessons.map((l) => (
              <li key={l.id}>
                <span>
                  {l.category && <span className="pill small">{label(l.category)}</span>} {l.text}
                </span>
                <button className="icon-btn" aria-label="Delete this lesson" title="Delete" onClick={() => api.reviewAction({ action: 'deleteLesson', id: l.id }).then(() => done('Lesson deleted'))}>
                  <Icon name="trash" size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function DraftCard({ item, label, onDone }: { item: DraftItem; label: string; onDone: (t: string) => void }) {
  const { draft, original } = item;
  const [subject, setSubject] = useState(draft.subject);
  const [text, setText] = useState(draft.text_body ?? '');
  const [to, setTo] = useState(draft.to_addrs.map((a) => a.address).join(', '));
  const [showAll, setShowAll] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const [why, setWhy] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const box = useRef<HTMLTextAreaElement>(null);
  const edited = text !== (draft.text_body ?? '') || subject !== draft.subject;

  // The box grows with the text, so the whole draft is in view.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [text]);

  async function run(kind: 'send' | 'save' | 'discard') {
    setBusy(kind);
    setError('');
    try {
      if (kind === 'discard') {
        await api.reviewAction({ action: 'discard', id: draft.id, comment: why });
        onDone('Draft discarded. Claude will learn from your reason.');
      } else {
        const [kindOf, id] = (draft.draft_of ?? '').split(':');
        await api.send(
          {
            from: draft.mailbox,
            to: to.split(/[,;\s]+/).filter(Boolean),
            cc: draft.cc_addrs.map((a) => a.address),
            bcc: [],
            subject,
            text,
            replyTo: kindOf === 'reply' ? id : null,
            forwardOf: kindOf === 'forward' ? id : null,
            draftId: draft.id,
          },
          kind === 'save',
        );
        onDone(kind === 'save' ? 'Edits saved' : edited ? 'Sent. Claude will learn from your edits.' : 'Sent as Claude wrote it');
      }
    } catch (e) {
      setError((e as Error).message);
      setBusy('');
    }
  }

  const body = original?.text_body ?? '';
  const long = body.length > 600 || body.split('\n').length > 10;

  return (
    <article className="review-card">
      <div className="review-original">
        <div className="review-meta">
          <span className="pill small">{local(draft.mailbox)}@</span>
          <span className="pill small cat">{label}</span>
          {original && <time dateTime={original.sent_at}>{shortDate(original.sent_at)}</time>}
        </div>
        {original ? (
          <>
            <h3>{original.subject || '(no subject)'}</h3>
            <p className="from">
              {original.from_name ? `${original.from_name} · ` : ''}
              {original.from_addr}
            </p>
            <pre className={`mail-text ${long && !showAll ? 'clamped' : ''}`}>{body}</pre>
            {long && (
              <button className="link-btn" onClick={() => setShowAll(!showAll)}>
                {showAll ? 'Show less' : 'Show all'}
              </button>
            )}
          </>
        ) : (
          <p className="muted">The email this answers is gone.</p>
        )}
      </div>

      <form
        className="review-draft"
        onSubmit={(e) => {
          e.preventDefault();
          void run('send');
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            void run('send');
          }
        }}
      >
        {draft.note && (
          <p className="claude-note">
            <Icon name="sparkle" size={16} /> <span>{draft.note}</span>
          </p>
        )}
        <label className="mini">
          <span>To</span>
          <input value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        <label className="mini">
          <span>Subject</span>
          <input value={subject} onChange={(e) => setSubject(e.target.value)} />
        </label>
        <textarea ref={box} value={text} onChange={(e) => setText(e.target.value)} aria-label="Reply" />
        {error && <p className="error">{error}</p>}
        {discarding ? (
          <div className="discard-row">
            <input value={why} onChange={(e) => setWhy(e.target.value)} placeholder="Why? For example: wrong facts, too long, I'll call them (optional)" autoFocus />
            <button type="button" className="btn btn-soft danger-text" disabled={Boolean(busy)} onClick={() => void run('discard')}>
              {busy === 'discard' ? 'Discarding…' : 'Discard'}
            </button>
            <button type="button" className="btn btn-quiet" onClick={() => setDiscarding(false)}>
              Keep
            </button>
          </div>
        ) : (
          <div className="review-actions">
            <button className="btn btn-primary" disabled={Boolean(busy)}>
              {busy === 'send' ? 'Sending…' : edited ? 'Send with my edits' : 'Send'}
            </button>
            {edited && (
              <button type="button" className="btn btn-soft" disabled={Boolean(busy)} onClick={() => void run('save')}>
                {busy === 'save' ? 'Saving…' : 'Save for later'}
              </button>
            )}
            <button type="button" className="btn btn-quiet" onClick={() => setDiscarding(true)}>
              Discard
            </button>
            <span className="hint">Ctrl + Enter sends · {longDate(draft.sent_at)}</span>
          </div>
        )}
      </form>
    </article>
  );
}

function AutoCard({ item, label, onDone }: { item: ReviewData['autoSent'][number]; label: string; onDone: (t: string) => void }) {
  const [open, setOpen] = useState(false);
  const [flagging, setFlagging] = useState(false);
  const [why, setWhy] = useState('');
  const m = item.message;
  const rate = (ok: boolean) =>
    api.reviewAction({ action: 'rate', id: item.reviewId, ok, comment: why }).then(() => onDone(ok ? 'Thanks. Claude keeps going.' : 'Noted. That type goes back to drafts.'));
  return (
    <article className="auto-card">
      <button className="auto-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="pill small">{local(m.mailbox)}@</span>
        <span className="pill small cat">{label}</span>
        <strong>{m.subject}</strong>
        <small>to {m.to.join(', ')}</small>
        <time dateTime={m.sent_at}>{shortDate(m.sent_at)}</time>
      </button>
      {open && <pre className="mail-text auto-body">{m.text_body}</pre>}
      {flagging ? (
        <div className="discard-row">
          <input value={why} onChange={(e) => setWhy(e.target.value)} placeholder="What was wrong? (optional, helps Claude learn)" autoFocus />
          <button className="btn btn-soft danger-text" onClick={() => void rate(false)}>
            Not OK
          </button>
          <button className="btn btn-quiet" onClick={() => setFlagging(false)}>
            Cancel
          </button>
        </div>
      ) : (
        <div className="auto-actions">
          <button className="btn btn-soft" onClick={() => void rate(true)}>
            👍 Good
          </button>
          <button className="btn btn-soft" onClick={() => setFlagging(true)}>
            👎 Not OK
          </button>
        </div>
      )}
    </article>
  );
}

function Learning({ stats, promote, onDone }: { stats: Stat[]; promote: ReviewData['promote']; onDone: (t: string) => void }) {
  const [all, setAll] = useState(false);
  const rows = all ? stats : stats.filter((s) => s.drafts || s.autoSent || s.modes.some((m) => m.mode === 'auto'));
  const setMode = (mailbox: string, category: string, mode: 'auto' | 'draft') =>
    api.reviewAction({ action: 'mode', mailbox, category, mode }).then(() => onDone(mode === 'auto' ? `Claude now sends these from ${local(mailbox)}@ itself` : `These wait for you again on ${local(mailbox)}@`));
  const pct = (n: number) => `${Math.round(n * 100)}%`;

  return (
    <section className="review-section">
      <h2>What Claude may send itself</h2>
      <p className="section-sub">
        Click an address to switch between <b>sends itself</b> and <b>drafts for you</b>. Once {promote.minDrafts} or more drafts of one type were sent unchanged at least{' '}
        {Math.round(promote.unchangedShare * 100)}% of the time, including the last {promote.recent}, it's marked ready to hand over. Money, privacy, health and complaints always wait for you.
      </p>
      <div className="learn-table" role="table">
        <div className="learn-row head" role="row">
          <span role="columnheader">Type of email</span>
          <span role="columnheader">Drafts</span>
          <span role="columnheader">Sent as is</span>
          <span role="columnheader">Edited</span>
          <span role="columnheader">Discarded</span>
          <span role="columnheader">Sent itself</span>
          <span role="columnheader">Per address</span>
        </div>
        {rows.map((s) => (
          <div key={s.category} className={`learn-row ${s.ready ? 'ready' : ''}`} role="row">
            <span role="cell" className="learn-name">
              {s.label}
              {s.ready && <em className="ready-tag">Ready to hand over</em>}
            </span>
            <span role="cell">{s.drafts}</span>
            <span role="cell">
              {s.sentUnchanged} {s.unchangedShare !== null && <small>{pct(s.unchangedShare)}</small>}
            </span>
            <span role="cell">{s.sentEdited}</span>
            <span role="cell">{s.discarded}</span>
            <span role="cell">
              {s.autoSent}
              {s.autoFlagged ? <small className="danger-text"> {s.autoFlagged} not OK</small> : null}
            </span>
            <span role="cell" className="modes">
              {s.locked ? (
                <span className="mode-chip locked">🔒 Always waits for you</span>
              ) : (
                s.modes.map((m) => (
                  <button
                    key={m.mailbox}
                    className={`mode-chip ${m.mode === 'auto' ? 'auto' : ''}`}
                    title={m.mode === 'auto' ? 'Claude sends these itself. Click to have them wait for you.' : 'Claude drafts these for you. Click to let Claude send them.'}
                    onClick={() => void setMode(m.mailbox, s.category, m.mode === 'auto' ? 'draft' : 'auto')}
                  >
                    {local(m.mailbox)}@ {m.mode === 'auto' ? <Icon name="sparkle" size={11} filled /> : null}
                  </button>
                ))
              )}
            </span>
          </div>
        ))}
      </div>
      <button className="link-btn" onClick={() => setAll(!all)}>
        {all ? 'Show only types with mail' : 'Show every type'}
      </button>
    </section>
  );
}
