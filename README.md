# Sahaay — private sales agent MVP

A mobile-first React prototype for a very simple sales-agent experience:

- A business owner describes what they sell and the buyer they want.
- Their agent finds and verifies possible matches.
- A person only sees a plain-language suggestion and chooses **yes** or **not for me**.
- Contact information stays private until both sides approve.

## Run locally

```bash
npm install
npm run dev
```

Build the production site with `npm run build`.

The first demo stores its sample business and decisions in the browser, so it needs no account, database, or paid service to try. To reset it, clear this site's browser storage.

## Mobile-number login

The app has passwordless mobile login and sign-up in one flow. A mobile number can only belong to one Supabase Auth identity. Before Supabase is connected, it uses an explicitly labelled local demo flow; enter any 10-digit number and then `123456`.

For real OTPs, create a `.env.local` file (never commit it):

```bash
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your-key
```

In Supabase, enable Phone authentication and configure an SMS provider. Run the schema after that. The service-role key must stay server-side; it is never placed in the browser.

This repository already includes an empty `.env.local` file for you. Fill its two Supabase values, then stop and restart the dev server. When both values are present, the login screen automatically uses real Supabase SMS OTP instead of the local `123456` demo code.

To keep building without an SMS provider, leave `VITE_DEMO_AUTH=true` in `.env.local`. Any valid mobile number will then use the local demo code `123456`. Change it to `false` only after configuring an SMS provider in Supabase.

When demo auth is on and Supabase values are configured, the app creates a real Supabase anonymous session after `123456` is entered. This keeps business details, targets, agent updates, and matches in the database while avoiding SMS costs. In Supabase Dashboard, enable **Authentication → Settings → Allow anonymous sign-ins**. An anonymous session stays on the same browser; clearing browser data or using a new device creates a new demo account.

## Create database tables by command

The initial schema is a migration at `supabase/migrations/20261112000000_initial_schema.sql`. Run this once from the project folder:

```bash
npm install
npm run db:init
npx supabase login
npm run db:link
npm run db:push
```

`db:link` asks you to select or enter your Supabase project. `db:push` creates the tables, security policies, and trigger in the linked remote project. Use `npm run db:check` first if you only want to preview the database changes.

## Lowest-cost launch path

1. Deploy this frontend to Vercel, Netlify, or Cloudflare Pages free tier.
2. Create a free Supabase project and run `supabase/schema.sql` in its SQL editor.
3. Add Supabase Auth (phone OTP is friendlier than passwords) and replace the browser demo data with the signed-in user's rows.
4. Start with human-assisted matching: an admin or a scheduled Supabase Edge Function creates `matches` after basic checks.
5. Add WhatsApp only after people actively use the product. For launch, notifications inside the web app or a message containing a magic link is enough.

## Important product rules

- Never expose phone numbers, email addresses, or names before both sides approve.
- Let an agent recommend and explain; let the user make the final decision.
- Show a short reason for every match and a clear “not for me” action.
- Keep statuses plain: **checking**, **needs you**, **connected**, **passed**.

## What needs credentials before it can be real

This repository does not send WhatsApp messages or talk to external sales leads. Those need a real provider account, opt-in policy, verification process, and server-side secrets. The UI is intentionally honest about that while keeping the user flow ready for it.
