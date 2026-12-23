# Nunio Mail

A private web inbox at **mail.trynunio.app** for your own addresses: `hello@`, `support@`, `privacy@`, `billing@` and `manasse@`. Read, reply, forward, search and switch between addresses, in Nunio's style. Claude can answer the simple support mail for you and draft the rest for your approval.

It runs on free plans only, and you don't run a mail server:

| Part | Service | Free plan limit that matters (checked December 2026) |
| --- | --- | --- |
| Receiving | Cloudflare Email Routing to a Worker (`worker/`) | Unlimited incoming mail, 25 MiB per message, 200 rules. The Worker uses the free Workers plan (100,000 calls a day) |
| Sending | Resend | 100 emails a day, 3,000 a month, 1 domain needed of 3 |
| Storage | Supabase (the same project as the website) | 500 MB database, 1 GB files |
| The inbox page and API | Vercel, its own project with root directory `mail` | Hobby plan |

Why Cloudflare receives instead of Resend: Resend now counts received mail against the same 100-a-day quota as sending. Cloudflare's receiving is unlimited, so all of Resend's 100 a day stay free for replies.

Two things to know about the free plans:

- **The 100 emails a day are shared** by you and Claude. Claude gets at most 40 of them a day (`CLAUDE_DAILY_SEND_LIMIT`). The sidebar shows how many are used. Resend's paid plan starts at $20 a month for 50,000 if you ever need more.
- **Vercel's Hobby plan is for non-commercial use.** The website already runs there; once Nunio earns money, Vercel expects the Pro plan for both. Nothing here depends on Vercel specifically.

The domain itself is the only cost: a `.app` domain is about $15 a year.

## How mail flows

```
Someone writes to support@trynunio.app
  → Cloudflare Email Routing (catch-all rule)
  → Worker: keeps the original .eml in Supabase Storage, calls /api/inbound
  → the inbox reads it, finds its conversation, stores attachments
  → you (or Claude) reply in the inbox → Resend sends it from support@trynunio.app
```

If the inbox can't be reached, the Worker forwards a copy to `BACKUP_TO` (your Gmail, for example), so nothing is lost. Any address on the domain works: mail to an address you haven't named shows under the sidebar's extra addresses.

## The addresses

Set in `MAILBOXES` as `local:Display name`, separated by `|`. The default is:

| Address | Shown as | For | Claude |
| --- | --- | --- | --- |
| hello@ | Nunio | General questions, partners and press | Drafts for approval |
| support@ | Nunio Support | Help with the app, the quiz and the report | Sends the simple replies itself, drafts the rest |
| privacy@ | Nunio Privacy | Data requests (GDPR, deletion) | Drafts for approval |
| billing@ | Nunio Billing | Payments, receipts and refunds | Drafts for approval |
| manasse@ | Manasse from Nunio | Personal | Off limits |
| nuniougc1@ to nuniougc5@ | Nunio UGC 1 to 5 | Creator (UGC) account sign-ups | Off limits |

To change them, set `MAILBOXES` in Vercel, for example `hello:Nunio|support:Nunio Support|privacy:Nunio Privacy|billing:Nunio Billing|manasse:Manasse from Nunio`. Any address not in the first four rows is personal: Claude never reads or answers it through the connector.

## Security

- **Two steps to log in:** your password and a 6-digit code from an authenticator app (Google Authenticator, 1Password, Authy, Microsoft Authenticator). The live inbox refuses to open without the code set up. Each code works once.
- **Lockout:** 5 wrong tries from one network address pause logins from it for 15 minutes; 30 wrong tries in total pause all logins for 15 minutes. Logins are kept 30 days, with the network address only as a salted hash.
- **Sessions** last 14 days in a cookie scripts can't read, only sent to this site. Changing `MAIL_PASSWORD` or `SESSION_SECRET` logs every device out.
- **Requests from other sites are refused**, so a page elsewhere can't act on your inbox while you're logged in.
- **Strong secrets enforced:** the live inbox won't start with a password under 12 characters or a session secret, Worker secret or Claude token under 32.
- **Emails can't run code:** an email's HTML shows in a locked-down frame with no scripts or forms, pictures from the web are blocked until you allow them (so senders can't track opens), and attachments download instead of opening as pages.
- **The data is closed off:** the database tables have row level security on with no public access, files are in a private bucket, and only the server holds the secret key.
- **Strict browser rules** on every page: HTTPS only (HSTS), no framing, a content security policy, and no search engine indexing.
- **Mail authenticity:** SPF, DKIM and DMARC records (below) stop others from sending mail that pretends to be from trynunio.app.

## An email for every sale

When someone buys the full report, the website's Stripe webhook records the purchase and calls `/api/sale` here, which emails `SALES_NOTIFY_TO` from `billing@` with the price and country. Each sale is emailed once, 30 a day at most (counted from midnight UTC); the 30th says it's the last. If an email fails, Stripe calls the webhook again later and it's retried. The emails show in **Sent** and count towards Resend's 100 a day. Remove `SALES_NOTIFY_TO` in Vercel and redeploy to turn them off.

## Review page and learning

**To review** at the top of the sidebar is where everything waiting for you sits. Each draft from Claude shows next to the email it answers, with Claude's note on why it waits. Edit the text right there and press **Send** (or Ctrl + Enter), or **Discard** with a short reason.

Every draft is logged with what you did: sent as written, sent with edits (and exactly which words you took out and put in), or discarded (and why). Claude reads this log at the start of each session, writes what it learns as short **lessons** you can see and delete on the same page, and writes the next drafts that way. Draft texts are kept 90 days; after that only the numbers stay.

Claude earns more freedom one type of email at a time. The table on the Review page shows, per type, how many drafts you sent unchanged. Once a type has 8 or more drafts sent unchanged at least 85% of the time, including the last 5, it's marked **ready to hand over**, and one click lets Claude send that type itself from that address. Replies Claude sent itself appear on the page for a thumbs up or down; a thumbs down hands that type back to drafts at once. Payments, privacy requests, health worries and complaints always wait for you, whatever the numbers say.

## Claude and your support mail

The inbox has a connector for Claude (an MCP server at `/mcp/<MCP_TOKEN>`). With it, Claude can:

- list and search mail, and read conversations
- **send a reply** to the person who wrote, from the address they wrote to, but only for types of email you've let it send there (at the start: launch date, how it works, report access and thank-yous on support@), as [the playbook](support-playbook.md) describes
- **draft a reply** for everything else, with a one-line note on why it waits for you. Drafts show on the **To review** page
- read what you did with its earlier drafts and save **lessons**
- mark mail read, star it, archive it or mark it as spam

It can't write to anyone new, add people to a reply, send a type of email you haven't handed over, touch a personal address, or delete anything. These rules are checked by the server, not left to Claude. Replies Claude sends carry a short line saying an assistant helped and that a person is one reply away, in English or Spanish. Every one shows in **Sent** with a "Sent by Claude" badge and the reason Claude gave.

To change what Claude knows, edit [support-playbook.md](support-playbook.md) and redeploy. What it may send by itself you change on the Review page.

### Connect it

1. In claude.ai, open Settings, Connectors, **Add custom connector**.
2. Name it "Nunio inbox" and paste `https://mail.trynunio.app/mcp/<MCP_TOKEN>` with your token from Vercel.
3. In the Health App project, ask Claude to "go through the support inbox". To have it done on a schedule, ask Claude in the project to set up a task that checks support mail every few hours.

Keep the token secret: anyone with that link can read the mail on Claude's addresses. To revoke it, change `MCP_TOKEN` in Vercel and reconnect.

## Set it up

Do these once the domain is bought. Steps 1 to 3 are DNS; the rest are accounts and settings.

### 1. Put the domain on Cloudflare

Email Routing needs Cloudflare to run the domain's DNS.

- **Easiest:** buy `trynunio.app` at Cloudflare Registrar (sold at cost). DNS is on Cloudflare from the start.
- **Bought elsewhere:** add the domain in the Cloudflare dashboard (free plan) and change the nameservers at your registrar to the two Cloudflare gives you. It takes from minutes to a day.

Then point the website at Vercel: in Vercel, add `trynunio.app` and `www.trynunio.app` to the website project and copy the records Vercel shows into Cloudflare DNS, with the proxy (orange cloud) **off** ("DNS only").

### 2. Receiving: Cloudflare Email Routing

1. In Cloudflare, open the domain, then **Email**, **Email Routing**, and press **Get started** / **Enable**. Let it add its records. You should then see:

   | Type | Name | Content |
   | --- | --- | --- |
   | MX | `trynunio.app` | `route1.mx.cloudflare.net` (and route2, route3) |
   | TXT | `trynunio.app` | `v=spf1 include:_spf.mx.cloudflare.net ~all` |
   | TXT | `cf2024-1._domainkey` | the key Cloudflare adds |

2. Under **Destination addresses**, add your own Gmail (or any mailbox you already have) and confirm the email it sends. This is the backup.
3. Deploy the Worker (needs Node on your computer):

   ```bash
   cd mail/worker
   npm install
   npx wrangler login
   npx wrangler secret put INBOUND_SECRET        # the same long random text as in Vercel
   npx wrangler secret put SUPABASE_SECRET_KEY   # sb_secret_... from Supabase
   npx wrangler secret put BACKUP_TO             # your Gmail from step 2, for a copy if the inbox is down
   npx wrangler deploy
   ```

4. Back in Email Routing, open **Routing rules**, set the **Catch-all address** action to **Send to a Worker**, choose `nunio-mail`, and turn it on. Every address on the domain now reaches the inbox.

### 3. Sending: Resend

Done already (December 22, 2026): `trynunio.app` is added in Resend (region Ireland, click and open tracking off, receiving off), and these records are in Cloudflare DNS, all DNS only:

| Type | Name | Content |
| --- | --- | --- |
| CNAME | `send` | `send.forge.rmta.net` |
| CNAME | `rsend` | `rsend-euw1.forge.rmta.net` |
| TXT | `resend._domainkey` | the DKIM key Resend shows |

An API key named `nunio-mail` exists with **Sending access** for `trynunio.app` only. Resend shows a key once; if it is lost, delete it and make a new one the same way. A sending-only key can't read emails back, so the app gives each sent email its own Message-ID for threading.

Still to do:

1. Wait until Resend says **Verified** (it checks by itself once the nameservers point to Cloudflare).
2. DMARC: GoDaddy's record `_dmarc` (`p=quarantine`, reports to GoDaddy) came along in the import. Once sending works, replace it with your own:

   | Type | Name | Content |
   | --- | --- | --- |
   | TXT | `_dmarc` | `v=DMARC1; p=quarantine; rua=mailto:hello@trynunio.app` |

### 4. Storage: Supabase

**Done already (December 20, 2026):** the tables and the private `mail` bucket are set up in the website's Supabase project, whose address is in `worker/wrangler.toml`. To redo it, for example in a new project, open the SQL editor, paste all of `mail/supabase/schema.sql` and press **Run**. The result should list five `mail_` tables, each with `rls_on` true and `bucket_ready` 1. The secret key is the same one the website uses.

### 5. The inbox: Vercel

1. In Vercel, **Add New**, **Project**, import this repository again, and set **Root Directory** to `mail`. Leave the framework as "Other"; the build writes `.vercel/output` itself.
2. Add these environment variables:

   | Variable | Value |
   | --- | --- |
   | `MAIL_PASSWORD` | a long password (12 characters or more) that you use nowhere else |
   | `SESSION_SECRET` | random text, 32 characters or more |
   | `MAIL_DOMAIN` | `trynunio.app` |
   | `MAILBOXES` | only to change the addresses (see above) |
   | `SUPABASE_URL` | `https://<project>.supabase.co` |
   | `SUPABASE_SECRET_KEY` | the `sb_secret_...` key |
   | `RESEND_API_KEY` | `re_...` from step 3 |
   | `INBOUND_SECRET` | random text, 32 characters or more, the same as the Worker's |
   | `MCP_TOKEN` | random text, 32 characters or more, for Claude's connector |
   | `MAIL_TOTP_SECRET` | the key for login codes: run `node scripts/login-code-setup.mjs`, add the key to your authenticator app, and paste the same key here |
   | `MAIL_LOGIN_CODE` | optional: `off` pauses the login code so the password alone signs in. Remove it to turn codes back on with the same authenticator entry. |
   | `CLAUDE_DAILY_SEND_LIMIT` | optional, default 40 |
   | `SALES_NOTIFY_TO` | optional: where to email you when someone buys the report (see below) |

   Make random text with `openssl rand -base64 32`.
3. Deploy, then under **Settings**, **Domains** add `mail.trynunio.app`, and add the CNAME Vercel shows to Cloudflare DNS (proxy off).
4. Open https://mail.trynunio.app, log in with your password and the code from your app, and send yourself a test email from your phone to `hello@trynunio.app`. It should appear within a few seconds. Reply to it, and check the reply lands in your phone's inbox, not in spam.

Then connect Claude (above).

## Run it locally

```bash
cd mail
npm install
npm run dev                    # http://localhost:3100, password: nunio-local
node scripts/code.mjs          # the login code for the local test key
npm test                       # end-to-end checks, with npm run dev running
```

Locally, mail is kept in `mail/.data/`, sending only pretends (nothing leaves your computer), and the connector is at `http://localhost:3100/mcp/local-mcp`. The tests put their own made-up emails there; delete `mail/.data/` to start empty. None of it reaches the live inbox.

## Checks

```bash
npm run typecheck
npm run build
cd worker && npm run typecheck
```

## Keyboard

`c` write · `/` search · `r` reply · `e` archive · `s` star · `u` mark unread · `#` delete · `Esc` close · `Ctrl+Enter` send
