import { track } from './api';
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, LAUNCH } from './brand';
import { Wordmark } from './Nunio';

export function InstagramIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="5.5" stroke="currentColor" strokeWidth="2.2" />
      <circle cx="12" cy="12" r="4.2" stroke="currentColor" strokeWidth="2.2" />
      <circle cx="17.4" cy="6.6" r="1.3" fill="currentColor" />
    </svg>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <Wordmark />
        <p className="footer-copy">
          Results are averages for people with similar habits. They are not a personal prediction, a diagnosis or medical advice.
        </p>
        <nav className="footer-links">
          <a href="/quiz">Take the quiz</a>
          <a href="/privacy">Privacy</a>
          <a href={INSTAGRAM_URL} target="_blank" rel="noopener" onClick={() => track('instagram_click', { button: 'footer' })}>
            Instagram {INSTAGRAM_HANDLE}
          </a>
        </nav>
        <p className="footer-fine">© 2026 Nunio · App launching around {LAUNCH}</p>
      </div>
    </footer>
  );
}
