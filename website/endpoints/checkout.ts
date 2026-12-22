/** Opens Stripe Checkout for the $4.99 report, tied to these answers by a hash. */
import { cleanAnswers, answersHash } from '../server/model';
import { geo, HttpError, origin, readJson, route, send } from '../server/http';
import { createCheckout } from '../server/stripe';
import { langOf } from '../server/messages';

export default route(['POST'], async (req, res) => {
  const body = await readJson<{ answers?: unknown; utm?: Record<string, unknown> }>(req, 8000);
  const answers = cleanAnswers(body.answers);
  if (!answers) throw new HttpError(400, 'Finish the quiz first.');
  if (process.env.DEMO_UNLOCK === '1' && !process.env.VERCEL) {
    // Local preview only: skip Stripe and come straight back as paid.
    const quiz = langOf(req) === 'es' ? '/es/quiz' : '/quiz';
    return send(res, 200, { url: `${quiz}?paid=cs_demo_${answersHash(answers).slice(0, 12)}` });
  }
  const session = await createCheckout({ origin: origin(req), answersHash: answersHash(answers), country: geo(req).country, home: String(answers.country), lang: langOf(req), utm: body.utm });
  if (!session.url) throw new HttpError(502, 'Checkout could not open. Try again in a moment.');
  send(res, 200, { url: session.url });
});
