/**
 * Stripe calls this when a checkout completes, so a purchase is recorded
 * even if the buyer closes the tab before coming back. Then the mail app
 * emails the owner about the sale.
 */
import { db } from '../server/db';
import { readRaw, route, send } from '../server/http';
import { notifySale } from '../server/notify';
import { verifyWebhook } from '../server/stripe';

export default route(['POST'], async (req, res) => {
  const payload = await readRaw(req);
  const sig = req.headers['stripe-signature'];
  if (!verifyWebhook(payload, Array.isArray(sig) ? sig[0] : sig)) return send(res, 400, { error: 'Bad signature' });
  const event = JSON.parse(payload) as { type: string; data: { object: { id: string; payment_status: string; amount_total: number | null; currency: string | null; metadata?: Record<string, string> } } };
  if (event.type === 'checkout.session.completed' && event.data.object.payment_status === 'paid' && event.data.object.metadata?.answers_hash) {
    const s = event.data.object;
    await db().insertIgnore('purchases', { stripe_session: s.id, amount: s.amount_total ?? 0, currency: s.currency ?? 'usd', country: s.metadata?.country ?? null, region: null, visitor: null }, 'stripe_session');
    // An error here makes Stripe call again later; both steps are safe to repeat.
    await notifySale(s.id);
  }
  send(res, 200, { received: true });
});
