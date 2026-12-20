# Nunio Mail

A private web inbox for your own addresses on trynunio.app: `hello@`, `support@`, `privacy@`, `billing@` and a personal one. Read, reply, forward, search and switch between addresses, in Nunio's style. Claude can answer the simple support mail for you and draft the rest for your approval.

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

Add your personal address the same way, for example `MAILBOXES=hello:Nunio|support:Nunio Support|privacy:Nunio Privacy|billing:Nunio Billing|yourname:Your Name`. Any address not in the table above is personal: Claude never reads or answers it through the connector.

## Claude and your support mail

The inbox has a connector for Claude (an MCP server at `/mcp/<MCP_TOKEN>`). With it, Claude can:

- list and search mail, and read conversations
- **send a reply** to the person who wrote, from the address they wrote to, but only on addresses in "send" mode (support@) and only for cases [the playbook](support-playbook.md) lists as safe
- **draft a reply** for everything else, with a one-line note on why it waits for you. Drafts show in **Drafts** with a purple "Claude draft" badge; open one, edit it if you like, and press **Review and send**
- mark mail read, star it, archive it or mark it as spam

It can't write to anyone new, add people to a reply, send from hello@, privacy@, billing@ or a personal address, or delete anything. These rules are checked by the server, not left to Claude. Replies Claude sends carry a short line saying an assistant helped and that a person is one reply away, in English or Spanish. Every one shows in **Sent** with a "Sent by Claude" badge and the reason Claude gave.

To change what Claude may send, edit [support-playbook.md](support-playbook.md) and redeploy. To change which addresses it may send from, edit `PURPOSE` in `server/config.ts`.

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
   # edit wrangler.toml: SUPABASE_URL, and BACKUP_TO = your verified Gmail
   npx wrangler secret put INBOUND_SECRET        # the same long random text as in Vercel
   npx wrangler secret put SUPABASE_SECRET_KEY   # sb_secret_... from Supabase
   npx wrangler deploy
   ```

4. Back in Email Routing, open **Routing rules**, set the **Catch-all address** action to **Send to a Worker**, choose `nunio-mail`, and turn it on. Every address on the domain now reaches the inbox.

### 3. Sending: Resend

1. Make a free account at resend.com, open **Domains**, **Add domain** and enter `trynunio.app`. Pick the region closest to you (EU for the Netherlands).
2. Resend shows three or four records. Add each in Cloudflare DNS exactly as shown, proxy off. They sit on the `send` subdomain and `resend._domainkey`, so they don't clash with Cloudflare's records at the root:

   | Type | Name | Content |
   | --- | --- | --- |
   | MX | `send` | `feedback-smtp.<region>.amazonses.com`, priority 10 |
   | TXT | `send` | `v=spf1 include:amazonses.com ~all` |
   | TXT | `resend._domainkey` | the DKIM key Resend shows |

3. Add a DMARC record so Gmail and Outlook trust mail from the domain:

   | Type | Name | Content |
   | --- | --- | --- |
   | TXT | `_dmarc` | `v=DMARC1; p=none; rua=mailto:hello@trynunio.app` |

   After a few weeks without problems, change `p=none` to `p=quarantine`.
4. Press **Verify** in Resend. When it says Verified, open **API Keys**, create a key with **Sending access** for this domain, and copy it.

### 4. Storage: Supabase

Use the website's Supabase project (the free plan allows two projects; this keeps one free). Open the SQL editor, paste all of `mail/supabase/schema.sql` and press **Run**. The last row should show `rls_on` true and `bucket_ready` 1. The URL and secret key are the same ones the website uses.

### 5. The inbox: Vercel

1. In Vercel, **Add New**, **Project**, import this repository again, and set **Root Directory** to `mail`. Leave the framework as "Other"; the build writes `.vercel/output` itself.
2. Add these environment variables:

   | Variable | Value |
   | --- | --- |
   | `MAIL_PASSWORD` | a long password: it opens your inbox |
   | `SESSION_SECRET` | any long random text |
   | `MAIL_DOMAIN` | `trynunio.app` |
   | `MAILBOXES` | your addresses (see above); leave out for the default four |
   | `SUPABASE_URL` | `https://<project>.supabase.co` |
   | `SUPABASE_SECRET_KEY` | the `sb_secret_...` key |
   | `RESEND_API_KEY` | `re_...` from step 3 |
   | `INBOUND_SECRET` | long random text, the same as the Worker's |
   | `MCP_TOKEN` | long random text, for Claude's connector |
   | `CLAUDE_DAILY_SEND_LIMIT` | optional, default 40 |

   Make random text with `openssl rand -base64 32`.
3. Deploy, then under **Settings**, **Domains** add `mail.trynunio.app`, and add the CNAME Vercel shows to Cloudflare DNS (proxy off).
4. Open https://mail.trynunio.app, log in, and send yourself a test email from your phone to `hello@trynunio.app`. It should appear within a few seconds. Reply to it, and check the reply lands in your phone's inbox, not in spam.

Then connect Claude (above).

## Run it locally

```bash
cd mail
npm install
npm run dev                    # http://localhost:3100, password: nunio-local
node scripts/seed-demo.mjs     # a few made-up emails
npm test                       # end-to-end checks, with npm run dev running
```

Locally, mail is kept in `mail/.data/`, sending only pretends (nothing leaves your computer), and the connector is at `http://localhost:3100/mcp/local-mcp`.

## Checks

```bash
npm run typecheck
npm run build
cd worker && npm run typecheck
```

## Keyboard

`c` write · `/` search · `r` reply · `e` archive · `s` star · `u` mark unread · `#` delete · `Esc` close · `Ctrl+Enter` send
