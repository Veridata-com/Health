# trynunio.app

The Nunio website: a landing page, the web quiz with a $4.99 full report, the app waitlist and an owner dashboard at `/trynunioadminlogin`. It is its own project in this folder and deploys to Vercel on its own.

It reuses the app's code directly, so the website and the app give the same number for the same answers:

- the model engine (`packages/engine`) and its evidence and baseline data
- the quiz questions and answer mapping (`apps/mobile/src/quiz`)
- Nunio's drawing (`apps/mobile/src/brand/nunio.ts`) and the design tokens

## Languages

The site is in English and Spanish. Spanish lives under `/es` (`/es`, `/es/quiz`, `/es/privacy`). On the bare paths the last choice from the language link wins, then the browser's language. The website's own words are in `src/shared/strings.ts`; the quiz questions and report labels come from the app's `en.json` and `es.json`. Waitlist signups and analytics events record the page language, and Stripe Checkout opens in Spanish for Spanish visitors.

If you set up Supabase before the language column existed, run `supabase/schema.sql` again: it adds `waitlist.lang` and changes nothing else. Signups keep working without it.

## The home page

For now `/` and `/es` open the quiz itself, because visitors come for the quiz. Its first screen (`src/quiz/FirstScreen.tsx`) says what the quiz does and already asks the first question. `/quiz` shows the same page. The full landing page, with the app waitlist, lives at `/about` and `/es/about`.

To put the landing page back on the home page, point the script in `index.html` and `es/index.html` at `/src/landing/main.tsx` again.

## What runs where

| Part | Where |
| --- | --- |
| Pages (landing, quiz, privacy, dashboard) | Static files built by Vite |
| `/api/estimate` | Works out the free number. Answers are used once and not stored |
| `/api/checkout`, `/api/unlock`, `/api/stripe-webhook` | Stripe Checkout for the $4.99 report, tied to the answers by a hash |
| `/api/waitlist`, `/api/event` | Waitlist emails and anonymous analytics, into Supabase |
| `/api/admin/*` | Password login and the dashboard numbers |

The paid report is worked out on the server only after Stripe confirms the payment, so it is not in the page for anyone to read.

Analytics use no cookies: each visit gets a code made from a secret, the date, the IP address and the browser, so a person is counted once a day. The IP address is never stored.

## Run it locally

```bash
cd website
npm install
npm run dev            # http://localhost:3000, dashboard password: nunio-local
node scripts/seed-demo.mjs   # optional: made-up visits for the local dashboard
```

Locally, rows go to `website/.data/` instead of Supabase, and the unlock button skips Stripe so you can see the full report.

## Go live

1. **Domain.** Buy `trynunio.app` and add it to the Vercel project under Settings, Domains.
2. **Supabase.** Create a project, open the SQL editor, paste all of `supabase/schema.sql` and press Run. The last result should list `events`, `purchases` and `waitlist` with `rls_on` true. Then copy the project URL and a secret key (`sb_secret_...`) from Project Settings, API Keys. The older `service_role` key also works.
3. **Stripe.** In the Stripe dashboard, copy the secret key. Add a webhook endpoint `https://trynunio.app/api/stripe-webhook` for the event `checkout.session.completed` and copy its signing secret.
4. **Vercel.** Import the repository, set **Root Directory** to `website`, leave the framework as "Other" (the build writes `.vercel/output` itself), and add these environment variables:

| Variable | Value |
| --- | --- |
| `SUPABASE_URL` | `https://<project>.supabase.co` |
| `SUPABASE_SECRET_KEY` | the `sb_secret_...` key (server only, never in the browser). `SUPABASE_SERVICE_ROLE_KEY` with the older key works too |
| `STRIPE_SECRET_KEY` | `sk_live_...` (or `sk_test_...` to try it first) |
| `STRIPE_WEBHOOK_SECRET` | `whsec_...` |
| `ADMIN_PASSWORD` | a long password for `/trynunioadminlogin` |
| `ANALYTICS_SALT` | any long random text |
| `SITE_ORIGIN` | `https://trynunio.app` |

Under Settings, General, keep "Include files outside the root directory" on: the build reads the app's engine and data from the rest of the repository.

Until Supabase and Stripe are set, the quiz and the free number still work. Waitlist signups and the unlock button show a friendly "not switched on yet" message.

## Checks

```bash
npm run typecheck
npm run build
```
