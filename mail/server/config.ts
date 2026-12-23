/**
 * The addresses the inbox knows by name. Mail to any other address on the
 * domain still arrives (Cloudflare's catch-all) and shows under "Other".
 *
 * MAILBOXES lists them as `local:Display name`, separated by `|`, for example
 * `hello:Nunio|support:Nunio Support|manasse:Manasse from Nunio`.
 */
export const DOMAIN = (process.env.MAIL_DOMAIN ?? 'trynunio.app').toLowerCase();

export interface Mailbox {
  address: string;
  name: string;
  /** What this address is for, shown in the app and to Claude. */
  purpose: string;
  /** Whether Claude may answer this address's mail on its own (see playbook). */
  claude: 'send' | 'draft' | 'off';
}

const DEFAULTS =
  'hello:Nunio|support:Nunio Support|privacy:Nunio Privacy|billing:Nunio Billing|manasse:Manasse from Nunio' +
  '|nuniougc1:Nunio UGC 1|nuniougc2:Nunio UGC 2|nuniougc3:Nunio UGC 3|nuniougc4:Nunio UGC 4|nuniougc5:Nunio UGC 5';

const PURPOSE: Record<string, { purpose: string; claude: Mailbox['claude'] }> = {
  hello: { purpose: 'General questions, partners and press', claude: 'draft' },
  support: { purpose: 'Help with the app, the quiz and the report', claude: 'send' },
  privacy: { purpose: 'Data requests and privacy questions (GDPR, deletion)', claude: 'draft' },
  billing: { purpose: 'Payments, receipts and refunds', claude: 'draft' },
};

export function mailboxes(): Mailbox[] {
  const raw = process.env.MAILBOXES?.trim() || DEFAULTS;
  return raw
    .split('|')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const [local, ...name] = part.split(':');
      const key = local!.trim().toLowerCase();
      // nuniougc1@ and up: sign-ups for creator (UGC) accounts. Their codes stay private, so Claude stays off.
      const known = PURPOSE[key] ?? (/^nuniougc\d+$/.test(key) ? { purpose: 'Creator (UGC) account sign-ups', claude: 'off' as const } : undefined);
      return {
        address: `${key}@${DOMAIN}`,
        name: name.join(':').trim() || 'Nunio',
        purpose: known?.purpose ?? 'Personal',
        // Personal addresses are never answered by Claude.
        claude: known?.claude ?? 'off',
      };
    });
}

export const mailboxFor = (address: string) => mailboxes().find((m) => m.address === address.toLowerCase());

/** `hello+news@trynunio.app` and `Hello@...` both belong to hello@. */
export function normalizeAddress(address: string): string {
  const [local = '', domain = ''] = address.trim().toLowerCase().split('@');
  return `${local.split('+')[0]}@${domain}`;
}

export const isOurs = (address: string) => normalizeAddress(address).endsWith(`@${DOMAIN}`);

/** Resend's free plan allows 100 emails a day; Claude gets a share of it. */
export const DAILY_SEND_LIMIT = Number(process.env.DAILY_SEND_LIMIT ?? 100);
export const CLAUDE_DAILY_LIMIT = Number(process.env.CLAUDE_DAILY_SEND_LIMIT ?? 40);
