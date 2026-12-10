# PostFlow

A multi-user video publishing platform for Instagram Reels, YouTube videos/Shorts, and optional Facebook Page Reels.

## Product scope

- Public registration with Google sign-in.
- Each user connects their own Instagram Professional and YouTube accounts.
- Facebook Page connection is optional.
- Single-platform and multi-platform publishing.
- Independent titles, captions, descriptions, hashtags, tags, and platform settings.
- Drafts, previews, publishing history, and per-platform job status.

## Stack

- Frontend: React, Vite, JavaScript.
- API: Cloudflare Workers.
- Authentication and database: Supabase Auth + PostgreSQL.
- Video storage: private Cloudflare R2.
- Background processing: Cloudflare Queues.
- Integrations: Instagram Platform API, YouTube Data API v3, Meta Graph API.

## Repository layout

- `apps/web` — React frontend.
- `apps/api` — Cloudflare Worker API.
- `packages/shared` — shared constants and validation.
- `packages/database` — SQL migrations.
- `docs` — architecture and setup documentation.

## Run locally

```bash
npm install
npm run dev:web
```

In another terminal run `npm run dev:api`.

## Development status
PostFlow configuration updated.

**Milestone 01 — foundation UI and API skeleton.** The frontend currently provides a landing page, workspace dashboard, composer preview, channel setup screen, library/history empty states, and settings shell. Video selection is local-only; there is no real upload or publishing yet.

See [Development setup](docs/DEVELOPMENT.md), [Architecture](docs/ARCHITECTURE.md), [Database](docs/DATABASE.md), [API integrations](docs/API_INTEGRATIONS.md), and [Deployment](docs/DEPLOYMENT.md).
