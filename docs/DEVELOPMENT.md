# Development setup

## Prerequisites

- Node.js 20 or newer
- npm
- Git
- Supabase project
- Cloudflare account with Workers, R2, and Queues
- Google Cloud project for YouTube API
- Meta developer app for Instagram and optional Facebook publishing

## Local setup

1. Clone the repository.
2. Run `npm install`.
3. Copy each `.env.example` / `.dev.vars.example` file to its local counterpart when added.
4. Configure Supabase URL and public anon key in the web app.
5. Configure Worker secrets locally; never commit secrets.
6. Apply SQL migrations to a development Supabase project.
7. Run the web and API development commands from the root package scripts.

## Provider setup

### Google / YouTube

- Enable YouTube Data API v3.
- Configure OAuth consent and authorized redirect URIs.
- Request only the scopes required for sign-in and video upload.
- Store refresh tokens encrypted in the backend.
- Complete applicable verification and policy requirements before public launch.

### Meta / Instagram

- Configure Instagram Login for eligible Professional accounts.
- Request the minimum permissions required for account identification and content publishing.
- Configure OAuth redirect URIs and app review.
- Keep Facebook Page publishing optional and separately authorized.

## Security checklist

- [ ] RLS enabled on all user-owned tables.
- [ ] Cross-user access tests pass.
- [ ] Provider credentials encrypted at rest.
- [ ] No secrets in browser bundles or Git history.
- [ ] OAuth state and redirect validation implemented.
- [ ] Upload authorization is short-lived and object-scoped.
- [ ] Rate limits and upload quotas configured.
- [ ] Account disconnect and deletion flows implemented.
- [ ] Publishing idempotency and retry behavior tested.

## Current status

This repository currently contains planning and workspace scaffolding. Provider publishing is not implemented yet.
