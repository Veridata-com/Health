/**
 * After checkout: confirms with Stripe that the session is paid and matches
 * these answers, records the purchase and returns the full report.
 */
import { db } from '../server/db';
import { geo, HttpError, readJson, route, send, visitor } from '../server/http';
import { answersHash, cleanAnswers, compute } from '../server/model';
import { getSession } from '../server/stripe';

export default route(['POST'], async (req, res) => {
  const body = await readJson<{ answers?: unknown; sessionId?: string }>(req, 8000);
  const answers = cleanAnswers(body.answers);
  const id = String(body.sessionId ?? '');
  if (!answers) throw new HttpError(400, 'Your answers were not found in this browser. Open the link on the device you took the quiz on.');
  const hash = answersHash(answers);
  const demo = process.env.DEMO_UNLOCK === '1' && !process.env.VERCEL && id === `cs_demo_${hash.slice(0, 12)}`;
  if (!demo) {
    const session = await getSession(id);
    if (session.payment_status !== 'paid') throw new HttpError(402, 'The payment has not gone through yet. Refresh in a moment.');
    if (session.metadata.answers_hash !== hash) throw new HttpError(403, 'This payment belongs to different answers.');
    const { country, region } = geo(req);
    await db()
      .insertIgnore('purchases', { stripe_session: session.id, amount: session.amount_total ?? 0, currency: session.currency ?? 'usd', country, region, visitor: visitor(req) }, 'stripe_session')
      .catch((e) => console.error('purchase not recorded', e));
  }
  const { paid } = compute(answers);
  send(res, 200, { report: paid });
});
