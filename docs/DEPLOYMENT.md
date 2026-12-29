# Deployment

## Frontend

1. Install dependencies from the repository root with Node.js 20 or newer.
2. Run `npm run dev:web` for local development.
3. Set the frontend environment values from `apps/web/.env.example`.
4. Build with `npm run build:web`; deploy the generated `apps/web/dist` directory to a static hosting provider.

## API Worker

1. Install dependencies from the repository root.
2. Create the Cloudflare Worker named `postflow-api`.
3. Configure production `APP_URL`, `ALLOWED_ORIGIN` and `APP_ENV` values. The canonical application origin is `https://apnaflow.creovis.co`.
4. Add secrets using `wrangler secret put`; never commit real values or put secrets in frontend variables.
5. Configure Supabase JWT verification, database access, token encryption, private R2 bucket, Queues, and a dead-letter queue before enabling upload or publishing routes.
6. Deploy with `npm run deploy:api`.

The current Worker exposes only `GET /health`; all application API routes return 501 until implemented. R2 and Queue bindings are intentionally placeholders.

## Production authentication URLs

- Supabase Auth Site URL: `https://apnaflow.creovis.co`.
- Allow the app root and its Channels return URLs (including `?page=accounts&connection=...`) on that same origin in Supabase Auth Redirect URLs. Remove retired domain entries after the migration.
- Google sign-in still uses the Supabase project `/auth/v1/callback`; YouTube and Meta linking continue to use the existing Worker `/oauth/.../callback` endpoints. Do not replace these provider callback URLs with the frontend domain.
- Update provider website/homepage and policy URLs to `https://apnaflow.creovis.co`, `/privacy-policy`, and `/terms-of-service` as applicable.
