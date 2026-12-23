/**
 * Emails the owner when someone buys the full report. The website records the
 * purchase and then names its Stripe session here; the purchase itself is read
 * from the database, and each one is emailed at most once.
 */
import { DOMAIN } from './config';
import { store } from './db';
import type { Row } from './db';
import { HttpError } from './http';
import { send, startOfDay } from './mail';

export const SALES_DAILY_LIMIT = 30;

function price(row: Row): string {
  const currency = String(row.currency ?? 'usd').toUpperCase();
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(Number(row.amount) / 100);
}

function countryName(code: unknown): string {
  if (typeof code !== 'string' || !/^[A-Z]{2}$/.test(code) || code === 'XX') return 'an unknown country';
  return new Intl.DisplayNames(['en'], { type: 'region' }).of(code) ?? code;
}

export async function notifySale(session: string): Promise<'sent' | 'already_sent' | 'limit' | 'off'> {
  const to = process.env.SALES_NOTIFY_TO?.trim();
  if (!to) return 'off';
  const db = store();
  const purchase = { stripe_session: `eq.${session}` };
  if (!(await db.select('purchases', purchase, { limit: 1 })).length) throw new HttpError(404, 'No such purchase.');

  // Claim it first, so a repeated or simultaneous call can't send a second email.
  const [row] = await db.patchRows('purchases', { ...purchase, notified_at: 'is.null' }, { notified_at: new Date().toISOString() });
  if (!row) return 'already_sent';
  const release = () => db.patchRows('purchases', purchase, { notified_at: null });

  try {
    // Counted after claiming, so sales at the same moment can't go over the limit together.
    const today = await db.countRows('purchases', { notified_at: `gte.${startOfDay()}` });
    if (today > SALES_DAILY_LIMIT) {
      await release();
      return 'limit';
    }
    const last = today === SALES_DAILY_LIMIT ? `\n\nThis is notification ${SALES_DAILY_LIMIT} of ${SALES_DAILY_LIMIT} for today. Later sales today won't be emailed; see the dashboard. It resets at midnight UTC.` : '';
    await send({
      from: `billing@${DOMAIN}`,
      to: [to],
      subject: `New Nunio sale: ${price(row)}`,
      text: `Someone in ${countryName(row.country)} bought the full report for ${price(row)}.\n\nPayments: https://dashboard.stripe.com/payments\nDashboard: https://${DOMAIN}/trynunioadminlogin${last}`,
      author: 'you',
    });
    return 'sent';
  } catch (e) {
    await release().catch((err) => console.error('Sale left marked as emailed', err));
    throw e;
  }
}
