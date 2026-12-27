# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Tech for Palestine Website** - A community platform showcasing projects, events, and resources for tech workers supporting Palestine. Built with Astro, React, Svelte, TypeScript, and Notion API integration.

- **Repository**: https://github.com/techforpalestine/website.git
- **Main Branch**: `main`
- **Tech Stack**: Astro v5 (SSR, `output: "server"`), React 19, Svelte 5, TypeScript, Tailwind CSS, Material-UI v6, Notion API
- **Deployment**: Cloudflare Pages (via `@astrojs/cloudflare` adapter, `nodejs_compat`)
- **Package Manager**: `pnpm` (v9+, required by `packageManager` field — do not use `yarn` or `npx astro` directly)

## Common Commands

```bash
pnpm install         # Install dependencies
pnpm dev              # Start dev server at http://localhost:4321 (alias: pnpm start)
pnpm build            # Build for production (outputs to dist/)
pnpm preview           # Preview the production build locally
pnpm check             # Type-check via `astro check`
pnpm lint              # ESLint (errors fail CI; warnings such as `any` are tracked, not blocking)
pnpm test              # Run Vitest suites once (`pnpm test:watch` to watch)
pnpm format            # Format with Prettier (writes)
pnpm format:check      # Format check only (not run in CI: the repo is not fully formatted yet)
```

CI and reproducible installs use `pnpm install --frozen-lockfile`. `pnpm-lock.yaml` is the only lockfile; `package-lock.json` was removed because it had drifted far out of sync (do not regenerate it).

Tests use Vitest (`vitest.config.ts`, node environment), colocated as `*.test.ts(x)` next to the code. CI runs `pnpm lint`, `pnpm check`, `pnpm test` and `pnpm build`; a husky pre-commit hook runs lint-staged (ESLint + Prettier on staged files). Before opening a PR run `pnpm lint && pnpm check && pnpm test`, and run `pnpm format` only on files you changed (the repo is not fully formatted; do not reformat wholesale). Dependabot (`.github/dependabot.yml`) opens weekly grouped npm and GitHub Actions updates; major versions are ignored and need a manual bump.

## Architecture

### Rendering model

Astro runs in `output: "server"` mode on the Cloudflare adapter — nearly every page is SSR'd per-request, not statically prebuilt. React/Svelte components are client-side islands, typically mounted with `client:only="react"` (they render nothing at build/SSR time and hydrate fully in-browser).

### Request pipeline (middleware)

`src/middleware/index.ts` chains four middlewares via `sequence()`, in this order:

```ts
export const onRequest = sequence(sentryInit, securityHeaders, cacheControl, csp);
```

1. `sentry-init.ts`: configures the Sentry client so every later middleware and `reportError()` call reports correctly
2. `security-headers.ts`: sets `nosniff`, `Referrer-Policy` and `Permissions-Policy` (`public/_headers` does not reach SSR responses)
3. `cache-control.ts`: sets `Cache-Control` headers (API routes and non-GET requests get `no-store`)
4. `csp.ts`: injects a per-request CSP nonce into inline `<script>`/`<style>` tags via Cloudflare `HTMLRewriter`, and may rewrite the response

Requests flow in through 1 to 4; responses flow back out 4 to 1. Because `csp` can replace the response object, `cacheControl` and `securityHeaders` must sit before it in the chain so their headers survive the rewrite. There must only ever be one middleware entry point (`src/middleware/index.ts`); a parallel `src/middleware.ts` would silently shadow it.

`HTMLRewriter` does not exist in `pnpm dev`, so nonce injection and the CSP header are skipped locally. CSP can only be verified in a production (or Cloudflare preview) deployment.

### The abandoned "-new" redesign

**Do not build on `-new` pages, and do not create new ones.** All design work targets the live pages.

A redesign wave once duplicated most routes as `about-new.astro`, `events-new.astro` and so on. It was shelved in #524 when the homepage A/B test closed in favour of the control. Of the 26 `-new` page files in `src/pages/`, 24 are dead: every one of those URLs 301s to its live counterpart in `public/_redirects`, so they are unreachable. Treat them as deleted; they are kept only to avoid a large deletion diff.

The exceptions:

- `membership-new` and `supporting-member-new` are live `noindex` pages (excluded from the sitemap). They use `HomeLayout`, `design-system.css` and the `home/` sections they need, so do not remove those.
- `ProjectsNew.tsx`, despite its name, is imported by the live `/projects` page.

The live design system is documented in [DESIGN.md](DESIGN.md), derived from `/membership` as the canonical page. `AdminLayout` and `HomeLayout` are the only consumers of `design-system.css`; `Layout.astro` never imports it, so `ts-*` classes and `font-serif` on a public page silently render unstyled.

Experimental or orphan pages must still be added to the sitemap `filter` exclude list in `sitemap()` in `astro.config.mjs` so Google does not index unreachable pages.

### Island directives

| Directive             | Use for                                                     | Count |
| --------------------- | ----------------------------------------------------------- | ----- |
| `client:only="react"` | Islands that touch `window` or are MUI-only (no SSR output) | ~24   |
| `client:load`         | Everything else (SSR-rendered, then hydrated)               | ~12   |

Do not convert one to the other without testing: `client:only` islands render nothing at SSR, so changing them alters the HTML, and MUI islands can break under SSR.

### Data sources

- **Events ICS feed** (`src/store/eventsClient.ts`) — `fetchEvents()` fetches and hand-parses a public ICS calendar feed (`EVENTS_ICS_URL`, Mattermost Events Calendar plugin), server-side only since the URL carries an auth token. Consumed by `/api/events` and grouped into category sections (`src/utils/eventSections.ts`) by `events.astro`/`Events.tsx`. See `docs/EVENTS.md`.
- **Notion API** (`src/store/notionClient.ts`) — FAQ, ideas, agenda/speakers, E4P signatories, endorsements, and community calls (events no longer come from Notion). Images are direct Notion-hosted URLs (no proxy/cache — that worker was removed), expire after ~1hr, client falls back to `/images/default.jpg` on load error. See `docs/NOTION.md`.
- **T4P Hub project feed** (external service) — `src/pages/api/projects.ts` calls `hub.techforpalestine.org/api/public/projects` directly and is fetched client-side via `/api/projects` by `ProjectsNew.tsx` (the live `/projects` directory, despite the name). `src/pages/api/project-proxy.ts` is unrelated — it's a generic authenticated proxy used only by the volunteer/incubator application forms. See `docs/PROJECTS.md`.
- **Cloudflare KV** — `DROPPED_CONVERSIONS` namespace (bound in `wrangler.toml`) is used for conversion tracking, surfaced at `src/pages/admin/conversions.astro` and `src/pages/api/admin/conversion-stats.ts`.
- **Content collections** (`src/content/config.ts`) — currently empty (`collections = {}`); older docs referencing `content/ideas` and `content/projects` markdown collections are stale — check `src/content/` before relying on this.

### Environment variables

Always resolve env vars through `getEnv(name, locals)` (`src/utils/getEnv.ts`), which falls back across Cloudflare runtime env → `import.meta.env` → `process.env` in that order. Never read `process.env` directly in code that runs on the Cloudflare Pages runtime. For local dev, `.dev.vars` populates the first tier (matches production), `.env` only reaches the second/third — see `docs/ENVIRONMENT.md` for the full mechanism and a variable-by-variable audit.

## Security Model

This project has undergone multiple rounds of security auditing (see `security_audit/`). These rules come directly from findings that were fixed — do not regress them.

- **Secrets** live only in the Cloudflare Pages dashboard env vars, never hardcoded in `wrangler.toml`, `astro.config.mjs`, or source. Resolve via `getEnv()`. Never import/reference secrets in client-executed code (e.g. `src/store/api.ts`) — add a server-side proxy route under `src/pages/api/` instead.
- **Webhooks** authenticate via header (`X-Webhook-Secret` or `Authorization: Bearer`), never a URL query param (those leak into access logs).
- **Secret comparison** must use `constantTimeEqual(a, b)` from `src/utils/crypto.ts`, never `===`.
- **Proxy routes** (`src/pages/api/project-proxy.ts` is the existing example) must normalize the upstream path with `new URL(path, "http://localhost").pathname` before checking it against an explicit allowed prefix, and must build an explicit header allowlist rather than forwarding all incoming headers (which would leak `Cookie`, `X-Forwarded-For`, etc.).
- **CORS**: never `Access-Control-Allow-Origin: *` on write endpoints (POST/PUT/PATCH/DELETE) — use `https://techforpalestine.org` explicitly. Read-only GET endpoints serving public data may use `*`.
- **CSP**: managed only in `src/middleware/csp.ts` via per-request nonces (HTMLRewriter). Never add `'unsafe-inline'` to `script-src`/`style-src`, never use `style=""` inline attributes (silently blocked in prod, appears to work in devtools), and don't add new external script origins without review.
- **Public POST endpoints** must validate required fields, email format, URL format (`try { new URL(value) } catch`), cap free-text at 2000 chars, and reject if `Origin !== "https://techforpalestine.org"` before parsing the body.
- **Payment-triggered side effects must be verified against the payment processor.** An Origin header is set freely by any HTTP client and is never access control. /api/membership-complete and /api/donation-complete read the transaction back from Qgiv (src/utils/qgivVerify.ts) and derive email, names and tier from that record, never from the request body.
- **Errors**: never return raw error objects/stack traces to clients — generic message + `console.error` server-side only. Never log full secrets or PII (emails: `[redacted]@${domain}` only).

## Routing & Redirects

- When removing or renaming a page, add a 301 redirect in `public/_redirects` pointing to the closest equivalent page.
- Custom 404 lives at `src/pages/404.astro`, using the standard `Layout.astro` (keep site nav visible).
- Any test/staging/orphan page must be added to the sitemap `filter` exclude list in `astro.config.mjs`.

## Directory Structure

```
src/
├── components/       # React/Astro/Svelte components (events/, home/, hook-form/, projects/, ui/, membership/, london-gathering/)
├── content/          # Content collections config (currently empty, see Data sources)
├── layouts/          # Layout.astro (public pages), AdminLayout.astro, HomeLayout.astro (see -new note above)
├── lib/              # report-error.ts (Sentry wrapper), sentry-scrub.ts
├── middleware/        # index.ts (sequence entry point), sentry-init.ts, security-headers.ts, cache-control.ts, csp.ts
├── pages/             # File-based routes; api/ for endpoints, admin/ for internal tools
├── store/             # notionClient.ts, eventsClient.ts (ICS), projectsClient.ts (Hub project feed + Workers cache), api.ts
├── structures/         # Reusable Astro structural components (forms, buttons)
├── styles/            # Tailwind entry (base.css)
├── types/             # Shared TypeScript types
└── utils/             # getEnv.ts, crypto.ts (constantTimeEqual), origin.ts (Origin allowlist + CORS headers), qgivVerify.ts, transactionReplay.ts, basicAuth.ts, helpers.ts, plus event/project helpers
```

## File Naming

- Pages: `kebab-case.astro`
- Components: `PascalCase.tsx/jsx/astro/svelte` (exception: files inside `src/components/hook-form/` use kebab-case `rhf-*.tsx`, mirroring react-hook-form naming)
- Utilities: `camelCase.ts`
- Content: `kebab-case.md`

## Documentation

Full index: [docs/README.md](docs/README.md). Highlights: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) (middleware chain, data sources, the abandoned `-new` redesign), [docs/API.md](docs/API.md) (every route's auth/upstream), [docs/SECURITY.md](docs/SECURITY.md) (audit-derived rules with the incident behind each), [DEPLOYMENT.md](DEPLOYMENT.md) (full env var list).

## Branch Management

Always verify the working branch hasn't been merged before committing. Use `git log --oneline main..HEAD` to check for unmerged commits before starting new work on a branch.

- When I say "ship it" I want you to create a new branch (if we're on main or a previously merged feature branch), stage and commit new edits, push it to github and open a PR.
