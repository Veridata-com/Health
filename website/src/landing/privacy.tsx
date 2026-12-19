import { createRoot } from 'react-dom/client';
import '../shared/styles.css';
import '../shared/components.css';
import './landing.css';
import { Footer } from '../shared/Chrome';
import { Wordmark } from '../shared/Nunio';
import { applyDocumentLanguage, href, S } from '../shared/i18n';

function Privacy() {
  return (
    <>
      <header className="nav">
        <a href={href('/')} aria-label={S.home}>
          <Wordmark />
        </a>
      </header>
      <main className="legal">
        <h1 className="display">{S.privacy.title}</h1>
        <p>{S.privacy.updated}</p>
        {S.privacy.sections.map(([title, body]) => (
          <section key={title}>
            <h2>{title}</h2>
            <p>{body}</p>
          </section>
        ))}
      </main>
      <Footer />
    </>
  );
}

applyDocumentLanguage(S.meta.privacyTitle);
createRoot(document.getElementById('root')!).render(<Privacy />);
