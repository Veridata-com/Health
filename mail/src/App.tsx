import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, ApiError } from './api';
import type { Folder, Mailbox, Message, Page, Session, Summary } from './api';
import { Composer } from './Composer';
import type { ComposeState } from './Composer';
import { hue, initial, local, shortDate } from './format';
import { Icon } from './icons';
import { Login } from './Login';
import { Reader } from './Reader';
import { Review } from './Review';
import type { Action } from './Reader';

type View = Folder | 'starred' | 'review';
const FOLDERS: { id: View; label: string }[] = [
  { id: 'inbox', label: 'Inbox' },
  { id: 'starred', label: 'Starred' },
  { id: 'sent', label: 'Sent' },
  { id: 'drafts', label: 'Drafts' },
  { id: 'archive', label: 'Archive' },
  { id: 'spam', label: 'Spam' },
  { id: 'trash', label: 'Trash' },
];

const reSubject = (s: string) => (/^\s*re\s*:/i.test(s) ? s : `Re: ${s}`);
const fwdSubject = (s: string) => (/^\s*fwd?\s*:/i.test(s) ? s : `Fwd: ${s}`);

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const load = useCallback(() => api.session().then(setSession).catch(() => setSession({ signedIn: false })), []);
  useEffect(() => void load(), [load]);
  if (!session) return <div className="splash" />;
  if (!session.signedIn) return <Login onDone={load} needsCode={Boolean(session.needsCode)} />;
  return <Inbox session={session} onLogout={() => api.logout().then(load)} />;
}

function Inbox({ session, onLogout }: { session: Session; onLogout: () => void }) {
  const mailboxes = session.mailboxes ?? [];
  const [mailbox, setMailbox] = useState('');
  const [folder, setFolder] = useState<View>('inbox');
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState<Page | null>(null);
  const [more, setMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [thread, setThread] = useState<Message[] | null>(null);
  const [compose, setCompose] = useState<ComposeState | null>(null);
  const [toast, setToast] = useState('');
  const [menu, setMenu] = useState(false);
  const listKey = `${mailbox}|${folder}|${search}`;
  const latestKey = useRef(listKey);
  latestKey.current = listKey;

  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast((t) => (t === text ? '' : t)), 3200);
  };

  const refresh = useCallback(
    async (quiet = false) => {
      if (!quiet) setLoading(true);
      try {
        const key = listKey;
        const next = await api.list({ mailbox: mailbox || undefined, folder: folder === 'review' ? 'inbox' : folder, q: search || undefined });
        if (latestKey.current !== key) return;
        setPage(next);
        setMore(next.messages.length === 50);
        setError('');
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return onLogout();
        setError((e as Error).message);
      } finally {
        setLoading(false);
      }
    },
    [mailbox, folder, search, listKey, onLogout],
  );

  useEffect(() => {
    setPage(null);
    void refresh();
  }, [refresh]);

  // New mail shows up on its own: every 30 seconds and when you come back to the tab.
  useEffect(() => {
    const tick = () => document.visibilityState === 'visible' && void refresh(true);
    const id = window.setInterval(tick, 30_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [refresh]);

  const openThread = useCallback(async (id: string) => {
    setSelected(id);
    setThread(null);
    try {
      const { thread: t } = await api.thread(id);
      setThread(t);
      setPage((p) => p && { ...p, messages: p.messages.map((m) => (t.some((x) => x.id === m.id) ? { ...m, is_read: true } : m)) });
    } catch (e) {
      say((e as Error).message);
      setSelected(null);
    }
  }, []);

  async function loadMore() {
    if (!page) return;
    const next = await api.list({ mailbox: mailbox || undefined, folder, q: search || undefined, offset: page.messages.length });
    setPage({ ...next, messages: [...page.messages, ...next.messages] });
    setMore(next.messages.length === 50);
  }

  const unread = useMemo(() => {
    const by = new Map<string, number>();
    for (const c of page?.counts ?? []) {
      if (c.folder !== 'inbox') continue;
      by.set(c.mailbox, (by.get(c.mailbox) ?? 0) + c.unread);
      by.set('', (by.get('') ?? 0) + c.unread);
    }
    return by;
  }, [page?.counts]);

  const folderCount = (f: View) => {
    if (f === 'starred' || f === 'sent' || f === 'archive' || f === 'trash' || f === 'review') return 0;
    return (page?.counts ?? []).filter((c) => c.folder === f && (!mailbox || c.mailbox === mailbox)).reduce((n, c) => n + (f === 'drafts' ? c.total : c.unread), 0);
  };

  // Addresses that got mail but are not in MAILBOXES (the catch-all), so nothing hides.
  const others = useMemo(() => {
    const known = new Set(mailboxes.map((m) => m.address));
    return [...new Set((page?.counts ?? []).map((c) => c.mailbox))].filter((a) => !known.has(a)).sort();
  }, [page?.counts, mailboxes]);

  const current = mailboxes.find((m) => m.address === mailbox);
  const defaultFrom = mailbox || mailboxes.find((m) => m.address.startsWith('hello@'))?.address || mailboxes[0]?.address || `hello@${session.domain}`;

  const fromFor = (m: Message) => (m.direction === 'in' ? m.mailbox : m.from_addr);

  async function act(action: Action, m: Message) {
    const t = thread ?? [m];
    const sameFolder = t.filter((x) => x.folder === m.folder).map((x) => x.id);
    try {
      switch (action) {
        case 'reply':
        case 'replyAll': {
          const to = m.direction === 'in' ? [m.reply_to || m.from_addr] : m.to_addrs.map((a) => a.address);
          const ours = new Set([m.mailbox, ...mailboxes.map((b) => b.address)]);
          const cc = action === 'replyAll' ? [...m.to_addrs, ...m.cc_addrs].map((a) => a.address).filter((a) => !ours.has(a) && !to.includes(a)) : [];
          setCompose({ from: fromFor(m), to, cc, bcc: [], subject: reSubject(m.subject), text: '', replyTo: m.id, context: `Replying to ${m.from_name || m.from_addr}. Their message is quoted below what you write.` });
          return;
        }
        case 'forward':
          setCompose({ from: fromFor(m), to: [], cc: [], bcc: [], subject: fwdSubject(m.subject), text: '', forwardOf: m.id, context: `Forwarding "${m.subject}" with its attachments.` });
          return;
        case 'openDraft': {
          const [kind, id] = (m.draft_of ?? '').split(':');
          setCompose({
            from: m.mailbox,
            to: m.to_addrs.map((a) => a.address),
            cc: m.cc_addrs.map((a) => a.address),
            bcc: [],
            subject: m.subject,
            text: m.text_body ?? '',
            replyTo: kind === 'reply' ? id : null,
            forwardOf: kind === 'forward' ? id : null,
            draftId: m.id,
            claudeNote: m.author === 'claude' ? m.note : null,
          });
          return;
        }
        case 'star': {
          const on = !t.some((x) => x.is_starred);
          await api.update(on ? [m.id] : t.filter((x) => x.is_starred).map((x) => x.id), { is_starred: on });
          setThread(t.map((x) => (on ? (x.id === m.id ? { ...x, is_starred: true } : x) : { ...x, is_starred: false })));
          break;
        }
        case 'unread':
          await api.update([m.id], { is_read: false });
          setSelected(null);
          setThread(null);
          break;
        case 'forever':
          await api.update(m.folder === 'drafts' ? [m.id] : sameFolder, { forever: true });
          setSelected(null);
          setThread(null);
          say(m.folder === 'drafts' ? 'Draft discarded' : 'Deleted for good');
          break;
        default: {
          const target = action as Folder;
          await api.update(sameFolder, { folder: target, ...(target === 'archive' || target === 'spam' ? { is_read: true } : {}) });
          setSelected(null);
          setThread(null);
          say({ archive: 'Archived', inbox: 'Moved to the inbox', spam: 'Marked as spam', trash: 'Moved to the trash' }[target as string] ?? 'Done');
        }
      }
      void refresh(true);
    } catch (e) {
      say((e as Error).message);
    }
  }

  // Keyboard: c writes, / searches, e archives, # deletes, s stars, u marks unread, Esc closes.
  const selectedMsg = thread?.find((m) => m.id === selected) ?? null;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (compose || el.closest('input, textarea, select, [contenteditable]') || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'c') {
        e.preventDefault();
        setCompose({ from: defaultFrom, to: [], cc: [], bcc: [], subject: '', text: '' });
      } else if (e.key === '/') {
        e.preventDefault();
        document.getElementById('search')?.focus();
      } else if (e.key === 'Escape') {
        setSelected(null);
        setThread(null);
      } else if (selectedMsg && selectedMsg.folder !== 'drafts') {
        if (e.key === 'e') void act(selectedMsg.folder === 'archive' ? 'inbox' : 'archive', selectedMsg);
        if (e.key === '#') void act('trash', selectedMsg);
        if (e.key === 's') void act('star', selectedMsg);
        if (e.key === 'u') void act('unread', selectedMsg);
        if (e.key === 'r') void act('reply', [...(thread ?? [])].reverse().find((m) => m.direction === 'in') ?? selectedMsg);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const choose = (box: string, f: View = 'inbox') => {
    setMailbox(box);
    setFolder(f);
    setSelected(null);
    setThread(null);
    setMenu(false);
  };

  const title = search ? `Search: ${search}` : `${FOLDERS.find((f) => f.id === folder)?.label ?? 'Review'}${current ? ` · ${local(current.address)}@` : mailbox ? ` · ${mailbox}` : ''}`;

  return (
    <div className={`app ${selected ? 'reading' : ''} ${menu ? 'menu-open' : ''} ${folder === 'review' ? 'reviewing' : ''}`}>
      <aside className="side" aria-label="Addresses and folders">
        <div className="brand">
          <img src="/favicon.svg" alt="" width={34} height={34} />
          <span>
            Nunio <b>Mail</b>
          </span>
        </div>
        <button className="btn btn-primary compose-btn" onClick={() => setCompose({ from: defaultFrom, to: [], cc: [], bcc: [], subject: '', text: '' })}>
          <Icon name="compose" size={18} /> Write
        </button>
        <button className={`side-item review-item ${folder === 'review' ? 'on' : ''}`} onClick={() => choose('', 'review')}>
          <Icon name="sparkle" size={18} /> <span>To review</span>
          {page?.toReview ? <em>{page.toReview}</em> : null}
        </button>

        <nav className="side-group">
          <h3>Addresses</h3>
          <button className={`side-item ${mailbox === '' ? 'on' : ''}`} onClick={() => choose('')}>
            <Icon name="at" size={18} /> <span>All addresses</span>
            {unread.get('') ? <em>{unread.get('')}</em> : null}
          </button>
          {mailboxes.map((m) => (
            <button key={m.address} className={`side-item ${mailbox === m.address ? 'on' : ''}`} onClick={() => choose(m.address)} title={m.purpose}>
              <span className="dot" style={{ background: `oklch(0.72 0.14 ${hue(m.address)})` }} />
              <span>
                {local(m.address)}@
                {m.claude === 'send' && (
                  <i className="mode" title="Claude answers the simple questions here and drafts the rest">
                    <Icon name="sparkle" size={10} filled /> replies
                  </i>
                )}
                {m.claude === 'draft' && (
                  <i className="mode soft" title="Claude drafts replies here for you to approve">
                    <Icon name="sparkle" size={10} /> drafts
                  </i>
                )}
              </span>
              {unread.get(m.address) ? <em>{unread.get(m.address)}</em> : null}
            </button>
          ))}
          {others.map((a) => (
            <button key={a} className={`side-item ${mailbox === a ? 'on' : ''}`} onClick={() => choose(a)} title="Mail to an address you have not named">
              <span className="dot other" />
              <span>{a}</span>
              {unread.get(a) ? <em>{unread.get(a)}</em> : null}
            </button>
          ))}
        </nav>

        <nav className="side-group">
          <h3>Folders</h3>
          {FOLDERS.map((f) => (
            <button
              key={f.id}
              className={`side-item ${folder === f.id && !search ? 'on' : ''}`}
              onClick={() => {
                setQ('');
                setSearch('');
                choose(mailbox, f.id);
              }}
            >
              <Icon name={f.id} size={18} /> <span>{f.label}</span>
              {folderCount(f.id) ? <em className={f.id === 'drafts' ? 'quiet' : ''}>{folderCount(f.id)}</em> : null}
            </button>
          ))}
        </nav>

        <div className="side-foot">
          {page && (
            <p className="quota" title="Resend's free plan sends 100 emails a day; it resets at midnight UTC">
              <span className="bar">
                <span style={{ width: `${Math.min(100, (page.sentToday / page.dailyLimit) * 100)}%` }} />
              </span>
              {page.sentToday} of {page.dailyLimit} sent today
              {page.sentByClaudeToday ? ` · ${page.sentByClaudeToday} by Claude` : ''}
            </p>
          )}
          {session.ready && !session.ready.sending && <p className="warn">Sending is off until RESEND_API_KEY is set.</p>}
          <a className="side-item" href="https://trynunio.app/trynunioadminlogin" target="_blank" rel="noopener noreferrer">
            <Icon name="chart" size={18} /> <span>Site analytics</span>
          </a>
          <button className="side-item" onClick={onLogout}>
            <Icon name="logout" size={18} /> <span>Log out</span>
          </button>
        </div>
      </aside>
      <button className="scrim" aria-label="Close menu" onClick={() => setMenu(false)} />

      {folder === 'review' && <Review onChange={() => void refresh(true)} say={say} onMenu={() => setMenu(true)} />}
      <section className="list" aria-label={title}>
        <header className="list-head">
          <button className="icon-btn only-narrow" onClick={() => setMenu(true)} aria-label="Addresses and folders">
            <Icon name="menu" />
          </button>
          <form
            className="search"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              setSelected(null);
              setThread(null);
              setSearch(q.trim());
            }}
          >
            <Icon name="search" size={18} />
            <input id="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${current ? local(current.address) + '@' : 'all mail'}`} type="search" aria-label="Search mail" />
            {search && (
              <button
                type="button"
                className="icon-btn"
                aria-label="Clear search"
                onClick={() => {
                  setQ('');
                  setSearch('');
                }}
              >
                <Icon name="close" size={16} />
              </button>
            )}
          </form>
          <button className="icon-btn" onClick={() => void refresh()} aria-label="Check for new mail" title="Check for new mail">
            <Icon name="refresh" size={18} />
          </button>
        </header>
        <h1 className="list-title">{title}</h1>
        {error && <p className="error pad">{error}</p>}
        {!page && loading && <ListSkeleton />}
        {page && page.messages.length === 0 && <Empty folder={folder} searching={Boolean(search)} />}
        <ul className="rows">
          {page?.messages.map((m) => (
            <Row key={m.id} m={m} on={m.id === selected} showBox={!mailbox} onOpen={() => void openThread(m.id)} />
          ))}
        </ul>
        {page && more && page.messages.length > 0 && (
          <button className="btn btn-quiet more" onClick={() => void loadMore()}>
            Show older mail
          </button>
        )}
      </section>

      <main className="pane">
        {selected && thread && selectedMsg ? (
          <Reader key={selected} thread={thread} selected={selectedMsg} folder={folder === 'review' ? 'inbox' : folder} onAction={(a, m) => void act(a, m)} onBack={() => { setSelected(null); setThread(null); }} />
        ) : selected ? (
          <div className="pane-empty"><span className="spinner" /></div>
        ) : (
          <div className="pane-empty">
            <img src="/favicon.svg" alt="" width={72} height={72} />
            <p>{unread.get(mailbox) ? `${unread.get(mailbox)} unread in ${current ? local(current.address) + '@' : 'your inboxes'}.` : 'All caught up.'}</p>
            <small>Press c to write, / to search.</small>
          </div>
        )}
      </main>

      {compose && (
        <Composer
          key={`${compose.draftId ?? ''}${compose.replyTo ?? ''}${compose.forwardOf ?? ''}`}
          initial={compose}
          mailboxes={mailboxes}
          onClose={() => setCompose(null)}
          onSent={(text) => {
            setCompose(null);
            say(text);
            void refresh(true);
            if (selected) void openThread(selected);
          }}
        />
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

function Row({ m, on, showBox, onOpen }: { m: Summary; on: boolean; showBox: boolean; onOpen: () => void }) {
  const out = m.direction === 'out';
  const who = out ? `To ${m.to_addrs.map((a) => a.name || a.address).join(', ') || 'nobody yet'}` : m.from_name || m.from_addr;
  const key = out ? m.to_addrs[0]?.address ?? m.from_addr : m.from_addr;
  return (
    <li>
      <button className={`row ${m.is_read ? '' : 'unread'} ${on ? 'on' : ''}`} onClick={onOpen}>
        <span className="avatar" style={{ background: `oklch(0.9 0.06 ${hue(key)})`, color: `oklch(0.38 0.12 ${hue(key)})` }}>
          {out ? <Icon name="sent" size={16} /> : initial(m.from_name, m.from_addr)}
        </span>
        <span className="row-main">
          <span className="row-top">
            <strong className="row-who">{m.folder === 'drafts' ? <span className="draft-tag">Draft</span> : null}{who}</strong>
            <time dateTime={m.sent_at}>{shortDate(m.sent_at)}</time>
          </span>
          <span className="row-subject">{m.subject || '(no subject)'}</span>
          <span className="row-snippet">{m.note && m.author === 'claude' ? `Claude: ${m.note}` : m.snippet}</span>
          <span className="row-tags">
            {showBox && <span className="pill small">{local(m.mailbox)}@</span>}
            {m.author === 'claude' && (
              <span className="badge claude">
                <Icon name="sparkle" size={11} /> Claude
              </span>
            )}
            {m.attachments.length > 0 && <Icon name="clip" size={14} />}
            {m.is_starred && <span className="star"><Icon name="starred" size={14} filled /></span>}
          </span>
        </span>
      </button>
    </li>
  );
}

function ListSkeleton() {
  return (
    <ul className="rows skeleton" aria-hidden="true">
      {Array.from({ length: 7 }, (_, i) => (
        <li key={i}>
          <span />
        </li>
      ))}
    </ul>
  );
}

function Empty({ folder, searching }: { folder: View; searching: boolean }) {
  const text = searching
    ? 'Nothing matches that search.'
    : ({ inbox: 'No mail here. Nunio is guarding the door.', starred: 'Star mail you want to come back to.', sent: 'Nothing sent from here yet.', drafts: 'No drafts. When Claude drafts a reply for you, it waits here.', archive: 'Archived mail lands here.', spam: 'No spam. Lovely.', trash: 'The trash is empty.' } as Record<View, string>)[folder];
  return (
    <div className="empty">
      <img src="/favicon.svg" alt="" width={56} height={56} />
      <p>{text}</p>
    </div>
  );
}

export type { Mailbox };
