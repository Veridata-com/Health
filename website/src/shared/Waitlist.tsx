/**
 * The app waitlist: a simple pop-up for the landing page, and the gate that
 * shows once over the results with a big red button to skip it.
 */
import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { joinWaitlist, track } from './api';
import { LAUNCH } from './brand';
import { Nunio } from './Nunio';
import { CareSnippet, Phone, QuestSnippet } from './Snippets';

const KEY = 'nunio.waitlist';

export const onWaitlist = (): boolean => {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function WaitlistForm({ source, onDone, dark = false, compact = false }: { source: string; onDone?: () => void; dark?: boolean; compact?: boolean }) {
  const id = useId();
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>(onWaitlist() ? 'done' : 'idle');
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = email.trim();
    if (!EMAIL.test(value)) {
      setError('That email address looks incomplete.');
      setState('error');
      return;
    }
    setState('sending');
    setError('');
    try {
      await joinWaitlist(value, source);
      try {
        localStorage.setItem(KEY, '1');
      } catch {
        // Private mode: the signup still counts.
      }
      setState('done');
      onDone?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again in a moment.');
      setState('error');
    }
  };

  if (state === 'done') {
    return (
      <div className="wl-done" role="status" style={{ color: dark ? '#fff' : 'var(--text)' }}>
        <span className="wl-check" aria-hidden>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <span>
          <strong>You're on the list.</strong> We'll email you when Nunio launches in {LAUNCH}.
        </span>
      </div>
    );
  }

  return (
    <form className={`wl-form ${compact ? 'compact' : ''}`} onSubmit={submit} noValidate>
      <label htmlFor={id} className="sr-only">
        Email address
      </label>
      <input
        id={id}
        className="field"
        type="email"
        inputMode="email"
        autoComplete="email"
        placeholder="you@email.com"
        value={email}
        onChange={(e) => {
          setEmail(e.target.value);
          if (state === 'error') setState('idle');
        }}
        aria-invalid={state === 'error'}
        aria-describedby={error ? `${id}-err` : undefined}
      />
      <button className={`btn ${compact ? '' : 'btn-lg'} btn-teal`} type="submit" disabled={state === 'sending'}>
        {state === 'sending' ? 'Joining…' : 'Join the waitlist'}
      </button>
      {error ? (
        <p id={`${id}-err`} className="wl-error" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}

function useEscape(onClose: () => void) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', key);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
}

function Close({ onClose, label = 'Close' }: { onClose: () => void; label?: string }) {
  return (
    <button className="modal-close" onClick={onClose} aria-label={label}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
        <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </svg>
    </button>
  );
}

export function Points({ items }: { items: ReactNode[] }) {
  return (
    <ul className="wl-points">
      {items.map((item, i) => (
        <li key={i}>
          <span aria-hidden className="wl-dot" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

/** The plain waitlist pop-up for the landing page and roadmap. */
export function WaitlistModal({ source, onClose }: { source: string; onClose: () => void }) {
  useEscape(onClose);
  const titleId = useId();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    track('waitlist_open', { source });
    ref.current?.querySelector('input')?.focus();
  }, [source]);
  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby={titleId} ref={ref}>
        <Close onClose={onClose} />
        <div className="wl-head">
          <Nunio pose="gift" width={150} />
        </div>
        <p className="eyebrow" style={{ textAlign: 'center' }}>
          Launching around {LAUNCH}
        </p>
        <h2 id={titleId} className="display" style={{ fontSize: 32, textAlign: 'center', margin: '8px 0 12px' }}>
          Get Nunio <em>first</em>
        </h2>
        <p className="wl-copy">The Nunio app turns your number into small daily habits, with a 190 year old tortoise who keeps you going.</p>
        <Points items={[<>One email on launch day, then only news you'd want.</>, <>Free. Unsubscribe in one click.</>, <>We never sell or share your email.</>]} />
        <WaitlistForm source={source} />
        <p className="wl-fine">
          By joining you agree to our <a href="/privacy">privacy note</a>.
        </p>
      </div>
    </div>
  );
}

/**
 * The pop-up that greets people on the results page, before the number. It
 * asks once, shows what the app is like, and has a big red button to go
 * straight to the result.
 */
export function ResultsGate({ onClose }: { onClose: (signedUp: boolean) => void }) {
  const [signed, setSigned] = useState(false);
  const close = () => {
    track('gate_closed', { signed_up: signed });
    onClose(signed);
  };
  useEscape(close);
  const titleId = useId();
  useEffect(() => {
    track('gate_shown');
  }, []);
  return (
    <div className="modal-backdrop gate-backdrop">
      <div className="modal gate" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="gate-stage" aria-hidden>
          <div className="gate-phone gate-phone-l">
            <Phone scale={0.5}>
              <CareSnippet />
            </Phone>
          </div>
          <div className="gate-phone gate-phone-r">
            <Phone scale={0.5}>
              <QuestSnippet />
            </Phone>
          </div>
          <div className="gate-nunio">
            <div className="bubble tail-down gate-bubble">Your number is ready!</div>
            <Nunio pose="proud" width={150} />
          </div>
        </div>
        <p className="eyebrow" style={{ textAlign: 'center' }}>
          The Nunio app · around {LAUNCH}
        </p>
        <h2 id={titleId} className="display" style={{ fontSize: 'clamp(26px, 6vw, 32px)', textAlign: 'center', margin: '8px 0 10px' }}>
          Want to <em>add</em> years, not just count them?
        </h2>
        <p className="wl-copy">
          In the app, Nunio turns your result into daily quests. Skip your habits and he gets tired. Keep them and you both stay bright. Free to join the waitlist.
        </p>
        <WaitlistForm source="results_gate" onDone={() => setSigned(true)} />
        <button className="btn btn-red btn-lg btn-block gate-close" onClick={close} autoFocus={false}>
          {signed ? 'Show my result' : 'No thanks, show my result'}
        </button>
      </div>
    </div>
  );
}
