---
name: supabase-rls
description: Use when adding new tables, columns, indexes, or Storage buckets to the BioNotifier Space Supabase schema.
---

# Supabase RLS Skill

Every table in BioNotifier Space must have Row Level Security (RLS) enabled from day one.

## Standard Pattern

1. Use `private.is_owner()` (moved into the private schema by `003_private_database_helpers.sql`) for owner write/manage access.
2. Clients only read their own rows (`user_id = auth.uid()`).
3. Keep `biophotos` Storage bucket **private** (`public = false`). Serve member selfies via short-lived signed URLs or server-side base64 for eSSL enrollment.
4. Keep `SUPABASE_SERVICE_ROLE_KEY` strictly inside server-side API routes (`lib/supabase/admin.ts`) — never import it into Client Components.
5. Add unique constraints for webhook idempotency (`external_punch_id`, `batch_id`, `idempotency_key`).

## Template

```sql
alter table public.new_table enable row level security;

create policy "owners_manage_new_table" on public.new_table
  for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));

create policy "users_read_own_new_table" on public.new_table
  for select to authenticated using (user_id = (select auth.uid()));
```
