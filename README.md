# JOBHUNTER AI

Autonomous job discovery, eligibility analysis and application sending for an entry-level product designer. The system runs every day at 06:30 Africa/Harare through Vercel Cron, so the owner's computer does not need to stay on.

Tagline: Your career never stops moving.

## Stack

- Next.js 15 (App Router) + TypeScript
- Tailwind CSS 4
- Supabase (PostgreSQL + Auth)
- OpenAI API (optional, with a safe template fallback)
- Gmail API (OAuth 2.0)
- Vercel Cron
- Resend (optional, for daily summaries)
- Zod

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create a Supabase project. In the SQL editor, run `supabase/migrations/0001_init.sql`. It creates every table, index, view, trigger and row-level security policy.

3. Copy `.env.example` to `.env.local` and fill the values. The minimum for a working app is:

   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`

4. Place the approved portfolio at `public/portfolio/PORTFOLIO.pdf`. The engine refuses to send an application until this file exists.

5. Start the dev server:

   ```bash
   npm run dev
   ```

   Open http://127.0.0.1:3000, create the owner account and complete the profile.

## Optional integrations

- **OpenAI**: set `OPENAI_API_KEY`. Without it, the engine uses a deterministic template built only from verified profile facts.
- **Gmail**: set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `TOKEN_ENCRYPTION_KEY` (generate with `openssl rand -base64 32`). Add `{APP_URL}/api/gmail/callback` as an authorized redirect URI in Google Cloud Console. Then connect Gmail from `/email`.
- **Resend**: set `RESEND_API_KEY` and `NOTIFICATION_FROM_EMAIL` for daily summary emails.
- **Company career feeds**: set `COMPANY_FEED_URLS` to a comma-separated list of official RSS feeds.

## Real sending

Sending is disabled by default. Set `EMAIL_SENDING_ENABLED=1` to allow real applications. The engine also requires a connected Gmail account, a present portfolio file and a verified application destination.

## Job sources

Active, compliant sources: Remotive, Remote OK, We Work Remotely, Himalayas and any company RSS feeds you configure. LinkedIn, Wellfound, Indeed, Behance and Dribbble adapters are intentionally inactive because they have no public, permitted jobs API. They report their real state instead of faking results.

## Automation

- Schedule: `30 4 * * *` (UTC) = 06:30 Africa/Harare, declared in `vercel.json`.
- Manual run: `POST /api/automation/run` or the "Run now" button.
- Emergency pause: available on `/automation` and through the API.

## Tests

```bash
npm test
npm run typecheck
npm run build
```


## Preview

Local dev server: http://127.0.0.1:3000

- Sign in at `/login`, create the owner account, complete the profile and preferences.
- The preview is served by `npm run dev` (Next.js 15). Production deployment to Vercel is pending a valid Vercel integration token.

## Deployment

1. Push to GitHub and import the project in Vercel.
2. Add every variable from `.env.example` to the Vercel project.
3. Set `NEXT_PUBLIC_APP_URL` to the production URL.
4. Add the production callback URL to the Google OAuth client.
5. Deploy. Vercel Cron picks up `vercel.json` automatically.

## Notes

- The education field is stored as `uncommon.org qualification`. No degree title is invented.
- The profile owns the only portfolio reference: `public/portfolio/PORTFOLIO.pdf`.
- No application is sent to a guessed email address. Destinations are verified against the source listing.
- Job descriptions are treated as untrusted data and never executed as instructions.
