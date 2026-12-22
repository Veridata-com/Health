import { track } from './api';
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, LAUNCH, SUPPORT_URL } from './brand';
import { href, S, switchLanguage } from './i18n';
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

/** Switches the page between English and Spanish. */
export function LanguageLink({ className }: { className?: string }) {
  return (
    <a
      href="#"
      className={className}
      title={S.langSwitch.title}
      onClick={(e) => {
        e.preventDefault();
        switchLanguage();
      }}
    >
      {S.langSwitch.label}
    </a>
  );
}

/** A small "Help" link for the top bars: opens an email to support. */
export function SupportLink({ where }: { where: string }) {
  return (
    <a className="support-link" href={SUPPORT_URL} onClick={() => track('support_click', { button: where })}>
      {S.footer.help}
    </a>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <Wordmark />
        <p className="footer-copy">{S.footer.copy}</p>
        <nav className="footer-links">
          <a href={href('/quiz')}>{S.footer.quiz}</a>
          <a href={href('/privacy')}>{S.footer.privacy}</a>
          <a href={SUPPORT_URL} onClick={() => track('support_click', { button: 'footer' })}>
            {S.footer.support}
          </a>
          <a href={INSTAGRAM_URL} target="_blank" rel="noopener" onClick={() => track('instagram_click', { button: 'footer' })}>
            Instagram {INSTAGRAM_HANDLE}
          </a>
          <LanguageLink />
        </nav>
        <p className="footer-fine">{S.footer.fine(LAUNCH)}</p>
      </div>
    </footer>
  );
}
