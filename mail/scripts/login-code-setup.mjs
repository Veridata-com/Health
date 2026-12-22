// Makes the secret for login codes. Run once:  node scripts/login-code-setup.mjs
// Put the key in your authenticator app (Google Authenticator, 1Password,
// Authy, Microsoft Authenticator: "enter a setup key"), and the same key in
// Vercel as MAIL_TOTP_SECRET.
import { randomBytes } from 'node:crypto';

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const bytes = randomBytes(20);
let bits = '';
for (const b of bytes) bits += b.toString(2).padStart(8, '0');
let key = '';
for (let i = 0; i < bits.length; i += 5) key += B32[parseInt(bits.slice(i, i + 5).padEnd(5, '0'), 2)];

const label = encodeURIComponent('Nunio Mail');
console.log(`
Setup key (type it into your authenticator app, time-based, 6 digits):

  ${key.match(/.{1,4}/g).join(' ')}

Or open this link on your phone to add it in one tap:

  otpauth://totp/${label}?secret=${key}&issuer=${label}&digits=6&period=30

Then add it in Vercel as MAIL_TOTP_SECRET = ${key}
Keep it private, like a password.
`);
