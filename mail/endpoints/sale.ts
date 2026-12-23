// POST from the website's Stripe webhook: { session } once it has recorded a
// purchase. Needs no secret: only a recorded purchase that hasn't been emailed
// yet does anything, and the email goes to the owner alone.
import { HttpError, readJson, route, send } from '../server/http';
import { notifySale } from '../server/sales';

export default route(['POST'], async (req, res) => {
  const { session } = await readJson<{ session?: unknown }>(req, 2_000);
  if (typeof session !== 'string' || !/^cs_[A-Za-z0-9_]{1,250}$/.test(session)) throw new HttpError(400, 'Need the checkout session.');
  await notifySale(session);
  send(res, 200, { ok: true });
});
