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

## Deployment (Vercel)

1. Open https://vercel.com/new/clone?repository-url=https://github.com/prince2-cyber/jobhunter-ai and import the repository. Framework is detected as Next.js. Keep the default build settings.
2. Add these environment variables in the import screen (copy the values from `.env.vercel.local` in the local project, which is never committed):

   | Key | Notes |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public anon key |
   | `SUPABASE_SERVICE_ROLE_KEY` | Server only |
   | `TOKEN_ENCRYPTION_KEY` | 32-byte base64 key |
   | `EMAIL_SENDING_ENABLED` | `0` until Gmail is connected |
   | `CRON_SECRET` | Random string sent by Vercel Cron |
   | `NEXT_PUBLIC_APP_URL` | The production URL, e.g. `https://jobhunter-ai.vercel.app` |
   | `OPENAI_MODEL` | Optional. Model name for OpenAI. Default `gpt-4o-mini` |
   | `COMPANY_FEED_URLS` | Optional. Comma-separated RSS feeds of target companies |

3. Click **Deploy**. `vercel.json` sets the build command to `npm run typecheck && npm test && npm run build`, so a failing check fails the build and that version is not served. If you turn on the **Build Command** override in the project settings, put the same command there so both agree.
4. Open the production URL and create the owner account.

   Keep **Settings → Build and Deployment → Install Command** empty, or set it to `npm ci`. The build runs `npm test`, and `vitest` is a devDependency. An install that drops devDependencies breaks the build. The log then says `vitest: not found` (or `sh: 1: vitest: not found`), the build exits with code 1, and that version is not served. Do not use `npm ci --omit=dev` or `--production`, and do not set `NPM_CONFIG_PRODUCTION` or `NODE_ENV=production` for the build.
5. Optional: set `OPENAI_API_KEY`, `RESEND_API_KEY` and `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` in Project Settings, then redeploy.
6. Check the deploy wiring at `{NEXT_PUBLIC_APP_URL}/api/health`. Without a token it returns only `{ "ok": true|false }`. With `Authorization: Bearer <CRON_SECRET>` it also lists which environment variables are set (names only), and says if Supabase answers and if `public/portfolio/PORTFOLIO.pdf` can be read. Test it with:

   ```bash
   curl -s -H "Authorization: Bearer $CRON_SECRET" {NEXT_PUBLIC_APP_URL}/api/health
   ```

   It returns 200 when every required variable is set and both checks pass, 503 otherwise.
7. For Gmail, add `{NEXT_PUBLIC_APP_URL}/api/gmail/callback` as an authorized redirect URI in Google Cloud Console.
8. Vercel Cron reads `vercel.json` and runs `/api/cron/daily` at 06:30 Africa/Harare. No extra setting is needed.

## Notes

- The education field is stored as `uncommon.org qualification`. No degree title is invented.
- The profile owns the only portfolio reference: `public/portfolio/PORTFOLIO.pdf`.
- No application is sent to a guessed email address. Destinations are verified against the source listing.
- Job descriptions are treated as untrusted data and never executed as instructions.
