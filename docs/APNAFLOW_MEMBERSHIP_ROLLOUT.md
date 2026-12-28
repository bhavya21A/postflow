# ApnaFlow membership, channel ownership and shared storage — controlled rollout on main

This is a coordinated database/Worker/frontend change. Main can deploy with `APNAFLOW_ACCESS_RULES_ENABLED=false` (legacy behavior) while we prepare the migration. The new implementation is in membership.js. The separate subscription and retention flags default to false. Do not run the coordinated SQL or enable the new rules while legacy jobs are active; the SQL enforces verified identities for new publishing jobs. The existing owner entitlement endpoint can be read with the rollout switch off and never starts a trial.

## Product rules

* Verified Google login identifies the ApnaFlow user. The two approved owner accounts receive a permanent server-side entitlement (no recurring payment). The owner grants are not hardcoded in public source.
* A regular user's seven-day trial starts on their first access after the subscription gate is enabled. It does not start during preview or reset after disconnecting a channel. Payment integration is not implemented; never enable the gate until checkout and verified renewal/cancellation webhooks are complete.
* One Google identity is the permanent ApnaFlow membership identity. YouTube must use the same verified Google `sub` returned by OAuth UserInfo, including when reconnecting. An account chooser or matching email address alone is not proof. Users may choose only an eligible channel authorized by that Google account; a new offline refresh token is required to avoid reusing unverified legacy credentials.
* One Meta personal/Facebook login is permanently bound to that ApnaFlow user after their first confirmed Instagram or Facebook asset selection. The app-scoped Meta user ID (plus Meta app ID) is unique across ApnaFlow users. Connecting or changing either platform must prove that same Meta user access token. Disconnecting both does not release the binding. There is no self-service Meta-login replacement, even for Lifetime Premium owners.
* One eligible Instagram Professional account and one Facebook Page from the bound Meta login's authorized assets, plus one eligible YouTube channel from the original Google login. Channel replacement/disconnection is permitted, but neither the Meta binding nor the ApnaFlow trial history changes. Individual provider channel IDs remain claimed after disconnection.
* The new Meta connection flow needs a Facebook Login for Business configuration that returns a **User access token**. The verified User access token configuration ID is 30341427768776962, set in Wrangler. Do not reuse the old Instagram system-user configuration. Configure the Meta callback URL and needed permissions: `public_profile`, `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `instagram_basic`, and `instagram_content_publish`. Depending on asset/business setup, business permissions may also be required. Use authorized app testers until public permissions and review are complete. Test the eligibility of Page-linked Instagram Professional accounts; the new common Facebook Login asset discovery reads the Page's `instagram_business_account` rather than the old system-user assigned-assets list.
* On deployment, existing channel rows have no proven login identity; they remain intact in history but become reconnect-required until each channel is freshly authorized. Before deploying, let all legacy active publishing jobs finish. The confirmation step must show the correct Meta login name, including for a single eligible asset. A mismatch must not disconnect or alter the existing channel.

* A user with multiple authorized channels selects exactly one. No OAuth secrets leave the Worker; short-lived candidate records contain encrypted tokens only.
* Shared limit is 100 GiB (107,374,182,400 bytes) across all users; no individual quota. The application checks actual bucket usage and reserves DB storage before an upload. R2 billing is separate; reconcile orphaned objects and unresolved pending reservations before launch and periodically thereafter. Cloudflare request size limits still apply.
* Published videos stay in storage until manually deleted or until the 30-day cleanup runs. Cleanup is hourly and only runs when explicitly enabled. Active publishing prevents deletion and channel replacement; eligible cleanup retries at the next run. Publishing history and media metadata are preserved. Never treat cloud copies as the sole backup.

## Deployment order
1. Create/choose an isolated Supabase and R2 staging environment. Apply existing migrations and the new migration. Before rollout, verify every pre-existing social ID belongs to only one Google account and no user has more than one non-revoked channel per platform. The new migration deliberately fails if it detects either conflict; reconcile explicitly, do not silently choose.
2. Grant the two owner accounts in the staging database (and later production) by verified Google UUID. Run this restricted SQL in the Supabase SQL Editor after replacing both placeholders with the two approved exact Gmail addresses. Never expose this operation to a client or commit private email addresses.

```sql
do $$
declare
  owner_emails text[] := array['OWNER_ONE_EMAIL', 'OWNER_TWO_EMAIL'];
  matched_count integer;
begin
  select count(*) into matched_count
  from auth.users u
  where lower(u.email) = any(owner_emails)
    and u.email_confirmed_at is not null
    and exists (select 1 from auth.identities i where i.user_id=u.id
      and i.provider='google' and i.identity_data->>'email_verified'='true');
  if matched_count <> 2 then raise exception 'Expected exactly two verified Google owners'; end if;
  insert into private.apnaflow_entitlements(user_id,lifetime_owner)
    select u.id,true from auth.users u
    where lower(u.email)=any(owner_emails) and u.email_confirmed_at is not null
      and exists(select 1 from auth.identities i where i.user_id=u.id
        and i.provider='google' and i.identity_data->>'email_verified'='true')
  on conflict (user_id) do update set lifetime_owner=true;
end $$;
```

3. Deploy staged Worker and frontend against staging services. Keep flags false. Run `node --test apps/api/test/access.test.js` and frontend build.
4. Run database integration checks (not covered by Worker mocks), including concurrent Meta A vs Meta B claims across Instagram/Facebook; two Google users trying the same Meta identity; disconnect both channels then reject a new Meta login; change assets under the same Meta login; verify existing claims and history remain; same-Google YouTube authorization, different-Google denial and Brand Account/channel choice where supported; legacy channel reauthorization without old refresh-token reuse. Also test: owner forever access, signed-in non-owner preview access, concurrent first trial requests, trial expiry after 7 days, channel A -> B -> A, second user claiming A after disconnect, multi-channel selection and expired selection, two concurrent claims, expired/revoked slots, failed OAuth replacement rolls back old channel, pending publishing blocks switching/deletion, RLS and direct RPC privilege checks, concurrent reserve near cap, upload mismatch, storage usage reconciliation, manual delete plus retry after R2/DB failure, 29 vs 30-day expiration, no cleanup on publish. Verify all test data and actual OAuth flows in a non-production project. Check if cleanup backlog could delay expiry (100 items per hour per current implementation).
5. Implement billing provider checkout, signed idempotent webhooks and renewal/cancellation/expiry, pricing screen and recovery support. Only then enable gate following owner verification and end-to-end tests. Enable retention separately after publishing existing-media notice; ensure old media is backed up as needed. The isolated entitlement foundation and the two owner grants have already been installed and verified in the production database. The later coordinated migration preserves them. No channel enforcement, storage policy, live billing or R2 deletion has been activated.

## Known staging limitations
The actual provider callbacks and SQL migration have not yet been integration-tested. The Meta User-token configuration was created and its five publishing/discovery scopes were verified; real OAuth testing and callback validation remain pending. The staging Worker mocks exercise same/different Google login and Meta user-token, asset choice and binding-error handling, not the remote providers or database locking. Expired accounts are shown a subscription message but purchasing is not wired up. Run the owner SQL in the isolated test project; in production verify the two existing grants instead of resetting them. Verify R2/DB reservation cleanup and account-transfer support before public launch.

## Main rollout safeguard
The new code is on main with the access-rule switch off. Legacy API paths and publishing remain selected; the frontend shows new account controls only when the API returns a Meta binding status. An unavailable membership read must not block dashboard load while the gate is off. Do not run the SQL as part of deployment automation. Before enabling the access-rule switch check active publishing jobs, complete the database migration and validate provider callback URLs. The two flags remain independently off. Remove legacy.js once the coordinated cutover is validated.
