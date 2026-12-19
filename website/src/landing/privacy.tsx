import { createRoot } from 'react-dom/client';
import '../shared/styles.css';
import '../shared/components.css';
import './landing.css';
import { Footer } from '../shared/Chrome';
import { Wordmark } from '../shared/Nunio';

function Privacy() {
  return (
    <>
      <header className="nav">
        <a href="/" aria-label="Nunio home">
          <Wordmark />
        </a>
      </header>
      <main className="legal">
        <h1 className="display">Privacy, in plain words</h1>
        <p>Updated 19 December 2026.</p>
        <h2>Your quiz answers</h2>
        <p>Your answers are sent to our server once to work out your number, and once more if you buy the full report. They are not stored there. Your browser keeps a copy so you can come back to your result; “Retake the quiz” clears it.</p>
        <h2>The waitlist</h2>
        <p>If you join the waitlist we keep your email address, which button you used and the country your visit came from. We use it to tell you when the Nunio app launches and to send occasional news about it. We never sell or share it. Reply to any email or write to us on Instagram to be removed.</p>
        <h2>Visit statistics</h2>
        <p>We count visits without cookies. Each visit gets a code made from a daily changing secret, your IP address and browser type, so we can count people without knowing who they are. The IP address itself is never stored, and the code changes every day. We also keep the country and region of the visit, the device type and which buttons were used.</p>
        <h2>Payments</h2>
        <p>Payments are handled by Stripe. We receive only whether the payment went through and the amount, never your card details.</p>
        <h2>Not medical advice</h2>
        <p>Results are averages for people with similar habits, built from published studies and official life tables. They are not a personal prediction, a diagnosis or medical advice. The quiz is for people aged 18 and over.</p>
      </main>
      <Footer />
    </>
  );
}

createRoot(document.getElementById('root')!).render(<Privacy />);
