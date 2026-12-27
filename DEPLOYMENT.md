# Deployment

## Website

The site deploys automatically to Cloudflare Pages on push to `main`.

- Build command: `pnpm build`
- Output directory: `dist/`

## Environment Variables

Set the following in the Cloudflare Pages dashboard (Production and Preview are separate — set both). See `.env.example` for the canonical list; grouped here by subsystem (docs in parens). For how `.env`/`.dev.vars`/the dashboard interact locally, and a full audit of what's actually wired up, see [docs/ENVIRONMENT.md](docs/ENVIRONMENT.md).

**Events** ([docs/EVENTS.md](docs/EVENTS.md))

- `EVENTS_ICS_URL` — public ICS calendar feed URL (includes an auth token as a query param); fetched server-side only

**Notion** ([docs/NOTION.md](docs/NOTION.md))

- `NOTION_SECRET` — shared integration token
- `NOTION_SIGNATORIES_DB_ID`, `NOTION_FAQ_DB_ID`, `NOTION_IDEAS_DB_ID`, `NOTION_AGENDA_DB_ID`, `NOTION_ENDORSEMENTS_DB_ID`, `NOTION_COMMUNITY_CALLS_DB_ID`
- `NOTION_SPEAKERS_DB_ID` — listed for completeness; not currently read by any route

**Hub project feed / generic proxy** ([docs/PROJECTS.md](docs/PROJECTS.md))

- `PROJECTHUB_API_KEY` — for `/api/projects`
- `PUBLIC_API_URL`, `PUBLIC_SECRET_KEY` — for `/api/project-proxy` (volunteer/incubator forms)

**Donations & membership** ([docs/DONATIONS.md](docs/DONATIONS.md))

- `HUB_API_URL`, `HUB_API_KEY` — membership invite on completion
- `EO_API_KEY` — EmailOctopus donor/member sync
- `QGIV_API_TOKEN` — Qgiv reporting API token used to verify completed transactions server-side. Permanent token, scoped to the membership, supporting-member and donation forms. **Required:** without it both completion endpoints fail closed and no member is invited.
- `PLAUSIBLE_API_KEY` — Stats API for the admin conversion dashboard
- `NAV_ASSIGNMENT_SECRET` — random string (e.g. `openssl rand -hex 32`) keying the daily, cookie-free visitor hash for server-side A/B tests, currently the homepage hero photo test and the /membership projects link test (`src/lib/visitorAssignment.ts`). Without it nobody is assigned (everyone sees the control) and a warning is logged. The name dates from the first test, the navbar label test.
- `ADMIN_USERNAME`, `ADMIN_PASSWORD` — HTTP Basic Auth for `/admin/conversions`

**Sentry**

- `SENTRY_DSN`, `SENTRY_ENVIRONMENT` (server), `PUBLIC_SENTRY_DSN`, `PUBLIC_SENTRY_ENVIRONMENT` (client)
- `SENTRY_AUTH_TOKEN` — source map upload; must be set at **build** time, not just runtime
- `SENTRY_WEBHOOK_SECRET`, `MATTERMOST_URL`, `MATTERMOST_BOT_TOKEN`, `MATTERMOST_CHANNEL_ID` — Sentry → Mattermost alert relay (`/api/sentry-webhook`)

**Feature flags**

- `MEMBERSHIP_LIVE` — **dead, safe to remove.** Read only by `HomeLayout` and the `-new` pages, which are unreachable since the redesign was shelved in #524. No live page reads it.

For local development, copy `.env.example` to `.env`, and see [docs/ENVIRONMENT.md](docs/ENVIRONMENT.md) for why most secrets should actually go in `.dev.vars` instead.
