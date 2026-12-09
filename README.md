# PostFlow

A multi-user video publishing platform for Instagram Reels, YouTube videos/Shorts, and optional Facebook Page Reels.

## Product scope

- Public registration with Google sign-in.
- Each user connects their own Instagram Professional and YouTube accounts.
- Facebook Page connection is optional.
- Single-platform and multi-platform publishing.
- Independent titles, captions, descriptions, hashtags, tags, and platform settings.
- Drafts, previews, publishing history, and per-platform job status.

## Planned stack

- Frontend: React, Vite, JavaScript.
- API: Cloudflare Workers.
- Authentication and database: Supabase Auth + PostgreSQL.
- Video storage: Cloudflare R2.
- Background processing: Cloudflare Queues.
- Integrations: Instagram Platform API, YouTube Data API v3, Meta Graph API.

## Repository layout

- `apps/web` — React frontend.
- `apps/api` — Cloudflare Worker API and queue consumers.
- `packages/shared` — shared constants and validation.
- `packages/database` — SQL migrations.
- `docs` — architecture and setup documentation.

## Development status

Foundation stage. Social publishing must not be represented as working until the relevant OAuth permissions, provider integrations, and real-account tests are complete.

See [Development setup](docs/DEVELOPMENT.md) and [Architecture](docs/ARCHITECTURE.md).
