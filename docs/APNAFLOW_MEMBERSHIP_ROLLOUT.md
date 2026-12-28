# ApnaFlow membership, channel ownership and shared storage — staging only

This is a coordinated database/Worker/frontend change. **Do not merge or deploy to production yet.** Both `SUBSCRIPTION_GATE_ENABLED` and `MEDIA_RETENTION_ENABLED` default to false. The current Worker must not be used with the new channel and reservation rules: deploy together in an isolated test project and bucket first.

## Product rules

* Verified Google login identifies the ApnaFlow user. The two approved owner accounts receive a permanent server-side entitlement (no recurring payment). The owner grants are not hardcoded in public source.
* A regular user's seven-day trial starts on their first access after the subscription gate is enabled. It does not start during preview or reset after disconnecting a channel. Payment integration is not implemented; never enable the gate until checkout and verified renewal/cancellation webhooks are complete.
* One Instagram Professional account, YouTube channel and Facebook Page per user. Users can disconnect or replace any slot. A provider account ID remains claimed by its original ApnaFlow user after disconnection; support can handle verified legitimate transfers through a separate audited admin process, without a new trial. Owners follow the same channel limits.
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
4. Run database integration checks (not covered by Worker mocks): owner forever access, signed-in non-owner preview access, concurrent first trial requests, trial expiry after 7 days, channel A -> B -> A, second user claiming A after disconnect, multi-channel selection and expired selection, two concurrent claims, expired/revoked slots, failed OAuth replacement rolls back old channel, pending publishing blocks switching/deletion, RLS and direct RPC privilege checks, concurrent reserve near cap, upload mismatch, storage usage reconciliation, manual delete plus retry after R2/DB failure, 29 vs 30-day expiration, no cleanup on publish. Verify all test data and actual OAuth flows in a non-production project. Check if cleanup backlog could delay expiry (100 items per hour per current implementation).
5. Implement billing provider checkout, signed idempotent webhooks and renewal/cancellation/expiry, pricing screen and recovery support. Only then enable gate following owner verification and end-to-end tests. Enable retention separately after publishing existing-media notice; ensure old media is backed up as needed. The isolated entitlement foundation and the two owner grants have already been installed and verified in the production database. The later coordinated migration preserves them. No channel enforcement, storage policy, live billing or R2 deletion has been activated.

## Known staging limitations
The actual provider callbacks and SQL migration have not yet been integration-tested. Expired accounts are shown a subscription message but purchasing is not wired up. Run the owner SQL in the isolated test project; in production verify the two existing grants instead of resetting them. Verify R2/DB reservation cleanup and account-transfer support before public launch.
