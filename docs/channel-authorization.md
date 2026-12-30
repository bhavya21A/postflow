# ApnaFlow channel authorization lifecycle

Updated 30 December 2026. Source of truth: Meta's live app dashboard for app 1639633614150517 and [Unified Login documentation](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login), [setup](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/get-started) and [troubleshooting](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/eligibility-and-troubleshooting).

## Account and grant architecture

ApnaFlow login is a verified Google identity through Supabase. A workspace is an authenticated user ID. Provider grants are independent of the app session; a Facebook login is not proof of ownership of an Instagram account or of another ApnaFlow workspace. Creator has one verified provider asset per platform. Reservation survives disconnect; new asset IDs require reviewed transfer. No mutation on denied or failed authorization.

```mermaid
flowchart TD
  A[Google sign-in] --> B[Supabase verified workspace and access gate]
  B --> C{Channel}
  C -->|Instagram recommended| D[Meta Unified Login: Instagram or Facebook]
  C -->|Instagram legacy fallback| E[Facebook-linked professional Page]
  C -->|Facebook| F[Facebook Page authorization]
  C -->|YouTube| G[Same Google identity and YouTube consent]
  D --> H[Verify app token, client business ID, assigned Instagram assets and publishing access]
  E --> I[Verify user token, granted Pages and linked Instagram publishing access]
  F --> I
  G --> J[Verify Google subject, channel and offline grant]
  H --> K{Eligible asset exists?}
  I --> K
  J --> K
  K -->|No| L[Clear attempt state; preserve saved connection]
  K -->|Yes| M{Reserved asset matches?}
  M -->|No| L
  M -->|Yes or first connection| N[Confirm eligible asset; single verified YouTube asset may auto-confirm]
  N --> O[Atomic DB claim and encrypted credential update]
  O --> P[Connected: publish or schedule]
```

```mermaid
flowchart TD
  A[Authenticated workspace] --> B{Action}
  B -->|Sign out| C[End Supabase session; keep provider grants]
  B -->|Disconnect channel| D[Remove stored credentials; retain reservation and history]
  B -->|Reconnect| E[Start fresh provider OAuth without disconnect]
  D --> E
  E --> F{Verified original asset and permissions?}
  F -->|No or cancelled| G[Keep original status and saved credentials]
  F -->|Yes and confirmed| H[Atomically replace credentials for original asset]
  H --> I[Connected]
```

## Meta setup and callback contract

- Current app dashboard explicitly states older Instagram Login isn't available for newer apps. Do not advertise that older flow unless separately configured. Unified Login supports either Instagram or Facebook sign-in with a professional Instagram account and business portfolio; a Facebook Page is not required.
- Use Meta's generated Instagram-compatible configuration login URL: `https://www.facebook.com/dialog/oauth`, config ID 1149156084573574, exact Worker callback `/oauth/instagram/callback`, `response_type=code`, `display=popup`, `override_default_response_type=true`, `prompt=login`, and a fresh signed state. No manual scope parameter in Unified Login.
- Meta returns a code; exchange server-side. Verify app/token/scopes, then `/me?fields=client_business_id` and `/me/assigned_instagram_accounts?fields=id,username`. Check publishing access for granted assets; never match accounts by username or infer human Facebook identity from system-user credentials.
- New Unified Login credentials include the encrypted token, business ID and configuration ID. Existing encrypted token-only records remain readable. The database slot/claim RPC is authoritative; selection is authenticated and restricted to the original asset when reserved.
- Existing Facebook-linked authorization remains a fallback for verified Page-linked profiles. The legacy Page grant is verified separately; only IDs returned by the provider or explicitly granted may be queried. Missing Page task metadata requires a publishing-limit preflight.
- Disconnect removes ApnaFlow's stored credentials, not necessarily the provider's entire business integration. To revoke provider access, remove the integration in provider settings. It does not release the slot. Expired/revoked provider credentials require reauthorization; do not blindly retry publishing. No automatic migration of identities.
- App is unpublished and relevant permissions are Ready for testing, not approved for public use. Use accepted Instagram Tester/app-role identities, confirm professional status and portfolio access. Provider-side restrictions cannot be bypassed by backend code.

## Live release acceptance

- New user Google sign-in: no implicit social connection. Sign out/in: same workspace and reserved slots.
- First-time Instagram-only professional profile: Unified Login → Instagram login → owning portfolio → selected profile → confirmation → connected; no Facebook Page required.
- Facebook-linked professional profile: Unified Login with Facebook and Page-linked fallback tested separately.
- Healthy reconnect without prior disconnect; disconnected reserved reconnect; wrong Instagram selection denied; consent declined/expired state preserves old connection.
- Facebook-only reconnect and YouTube reconnect; sign-out doesn't revoke either; disconnected channel cannot publish; scheduled jobs fail safely if authorization absent.
- Regular non-tester access requires Meta Live mode and Advanced Access. Never mark live tests passed solely from mocked tests.
