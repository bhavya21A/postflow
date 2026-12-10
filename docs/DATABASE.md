# Database setup

The first migration is `packages/database/migrations/0001_initial_schema.sql`.

## Apply safely

1. Create a separate Supabase development project.
2. Review the migration and apply it through the Supabase SQL Editor or CLI.
3. Confirm RLS is enabled on every public user-owned table.
4. Test with two separate users: neither user may read or mutate the other's records.
5. Confirm the `private` schema and `provider_credentials` table are not exposed through the Data API.
6. Only the Worker/service role should access encrypted provider credentials.

The migration intentionally keeps OAuth credentials out of browser-readable tables. Provider tokens must be encrypted by the Worker before being stored. The Worker must also verify ownership before privileged writes.

Do not apply this first migration to production without reviewing the foreign-key behavior, RLS policies, Supabase schema exposure settings, and service-role access model.
