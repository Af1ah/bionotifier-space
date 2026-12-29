-- Keep privileged implementations outside PostgREST's exposed schemas.
grant usage on schema private to authenticated;

alter function public.is_owner() set schema private;
alter function private.is_owner() set search_path = '';
revoke execute on function private.is_owner() from public, anon;
grant execute on function private.is_owner() to authenticated;

-- Policy references retain the function's identity when its schema changes.
alter policy "owners_manage_profiles" on public.profiles to authenticated;
alter policy "owners_manage_slots" on public.slots to authenticated;
alter policy "owners_manage_bookings" on public.bookings to authenticated;
alter policy "owners_manage_memberships" on public.memberships to authenticated;
alter policy "owners_manage_payments" on public.payments to authenticated;
alter policy "owners_read_access_logs" on public.access_logs to authenticated;
alter policy "owners_read_webhook_batches" on public.webhook_batches to authenticated;
alter policy "owners_read_device_commands" on public.device_commands to authenticated;
alter policy "owners_manage_biophotos" on storage.objects to authenticated;

alter function public.claim_space_bookings() set schema private;
create function public.claim_space_bookings() returns void
language sql security invoker set search_path = '' as $$
  select private.claim_space_bookings();
$$;
revoke execute on function public.claim_space_bookings() from public, anon;
grant execute on function public.claim_space_bookings() to authenticated;
