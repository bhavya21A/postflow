# PostFlow architecture

## Request flow

1. The React client authenticates with Supabase Auth.
2. The client calls the Cloudflare Worker API with its Supabase access token.
3. The Worker verifies the user and authorizes access to the requested resource.
4. Video bytes upload directly to a private R2 bucket using short-lived, scoped upload authorization.
5. A publish request creates one batch and one independent job per selected destination.
6. Cloudflare Queues process jobs independently through provider adapters.
7. Job state and provider identifiers are persisted for the dashboard.

## Trust boundaries

- Browser code never receives provider access tokens, refresh tokens, encryption keys, or Supabase service-role credentials.
- Provider tokens are encrypted before persistence and decrypted only in the Worker.
- R2 objects are private. Signed URLs are short-lived and scoped to a specific object and operation.
- Every user-owned resource is checked against the authenticated user.
- Publishing requests use idempotency keys. A retry must not repeat a completed provider publish operation.

## Provider adapters

Each provider adapter owns its OAuth scopes, token refresh, media constraints, upload protocol, status polling, publish call, and provider error normalization.

- Instagram: Instagram Login for eligible Professional accounts and Reel publishing.
- YouTube: Google OAuth and YouTube Data API resumable video upload.
- Facebook: optional Page connection and Page Reel publishing.

Provider API versions, permission names, limits, and review requirements must be verified against current official documentation before implementation and release.

## Publishing state

A batch represents one user action. Each platform job has its own lifecycle. A failure on one platform must not roll back successful posts on another platform.

Suggested job states: queued, uploading, processing, published, failed, cancelled.

## Data isolation

Supabase RLS protects user-facing tables. Sensitive credential storage is backend-only. The Worker must enforce ownership even when using privileged database credentials.
