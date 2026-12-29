alter table public.bookings
  add column email text,
  add column pass_type text not null default 'biometric' check (pass_type in ('biometric', 'qr'));
alter table public.memberships
  add column booking_id uuid unique references public.bookings(id) on delete set null;

create index bookings_open_slot_idx on public.bookings(slot_id) where status = 'pending';
create index bookings_guest_email_idx on public.bookings(email) where user_id is null;
create index bookings_user_id_idx on public.bookings(user_id);
create index payments_user_id_idx on public.payments(user_id);
create index payments_booking_id_idx on public.payments(booking_id);
create index memberships_slot_valid_idx on public.memberships(slot_id, valid_until);
create index memberships_user_valid_idx on public.memberships(user_id, valid_until);
create index access_logs_user_id_idx on public.access_logs(user_id);

grant select on public.slots to anon, authenticated;
grant insert, update on public.slots to authenticated;
grant select on public.profiles, public.bookings, public.memberships, public.payments,
  public.access_logs, public.webhook_batches, public.device_commands to authenticated;
grant all on public.profiles, public.slots, public.bookings, public.memberships, public.payments,
  public.access_logs, public.webhook_batches, public.device_commands to service_role;

update storage.buckets
set file_size_limit = 2097152, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'biophotos';

-- Lock per slot so simultaneous bookings cannot oversell it. The price always comes from the slot.
create function public.reserve_space(
  p_id uuid, p_slot uuid, p_name text, p_phone text, p_email text,
  p_pass_type text, p_photo text, p_user uuid default null
) returns uuid
language plpgsql set search_path = '' as $$
declare
  plan public.slots;
  reserved integer;
begin
  select * into strict plan from public.slots where id = p_slot for update;
  select (
    (select count(*) from public.bookings where slot_id = p_slot and status = 'pending'
      and created_at > now() - interval '1 day')
    + (select count(distinct user_id) from public.memberships
      where slot_id = p_slot and valid_until > now() and status in ('active', 'expiring_soon'))
  ) into reserved;
  if reserved >= plan.capacity and not exists (
    select 1 from public.memberships where user_id = p_user and slot_id = p_slot
      and status in ('active', 'expiring_soon') and valid_until > now()
  ) then
    raise exception 'slot_full' using errcode = 'P0001';
  end if;
  insert into public.bookings(id, slot_id, user_id, full_name, phone, email, pass_type, biophoto_path, qr_token)
  values (p_id, p_slot, p_user, p_name, p_phone, lower(p_email), p_pass_type, p_photo, gen_random_uuid()::text);
  insert into public.payments(booking_id, user_id, amount) values (p_id, p_user, plan.price);
  return p_id;
end;
$$;

create function public.activate_booking(p_booking uuid, p_auto_only boolean default false) returns text
language plpgsql set search_path = '' as $$
declare
  booking public.bookings;
  plan public.slots;
  starts timestamptz;
  renewal_until timestamptz;
begin
  select * into strict booking from public.bookings where id = p_booking;
  select * into strict plan from public.slots where id = booking.slot_id for update;
  select * into strict booking from public.bookings where id = p_booking for update;
  if booking.status = 'approved' then return 'approved'; end if;
  if booking.status = 'rejected' then return 'rejected'; end if;
  if p_auto_only and not plan.auto_approve then return 'pending'; end if;
  if not exists (select 1 from public.payments where booking_id = p_booking and status = 'paid') then
    return 'awaiting_payment';
  end if;
  if booking.user_id is null then return 'awaiting_account'; end if;

  select max(valid_until) into renewal_until from public.memberships
    where user_id = booking.user_id and slot_id = booking.slot_id and status in ('active', 'expiring_soon');
  if coalesce(renewal_until, now()) <= now() and
    (select count(distinct user_id) from public.memberships where slot_id = plan.id
      and valid_until > now() and status in ('active', 'expiring_soon')) >= plan.capacity then
    return 'slot_full';
  end if;
  starts := greatest(now(), renewal_until);

  insert into public.memberships(user_id, slot_id, booking_id, valid_from, valid_until)
    values (booking.user_id, booking.slot_id, booking.id, starts,
      starts + make_interval(days => plan.duration_days));
  update public.bookings set status = 'approved' where id = p_booking;
  return 'approved';
end;
$$;

create function public.record_space_payment(
  p_payment uuid, p_booking uuid, p_reference text, p_status text
) returns boolean language plpgsql set search_path = '' as $$
declare
  payment public.payments;
begin
  select * into payment from public.payments
    where id = p_payment and booking_id = p_booking for update;
  if not found then return false; end if;
  if payment.status = 'paid' then
    return p_status = 'failed' or payment.provider_ref = p_reference;
  end if;
  update public.payments set provider_ref = p_reference, status = p_status where id = p_payment;
  return true;
end;
$$;

-- Called with a verified Supabase session. A guest booking is claimed by verified email only.
create function public.claim_space_bookings() returns void
language plpgsql security definer set search_path = '' as $$
declare
  who uuid := (select auth.uid());
  address text;
  claimed uuid[];
  booking uuid;
begin
  select lower(email) into address from auth.users where id = who and email_confirmed_at is not null;
  if address is null then return; end if;
  insert into public.profiles(id, full_name, phone)
    values (who, address, '') on conflict (id) do nothing;
  perform id from public.slots where id in (
    select slot_id from public.bookings where email = address and user_id is null
  ) order by id for update;
  with linked as (
    update public.bookings set user_id = who where email = address and user_id is null returning id
  ) select array_agg(id) into claimed from linked;
  update public.payments set user_id = who where booking_id = any(claimed);
  for booking in select unnest(claimed) loop
    perform public.activate_booking(booking, true);
  end loop;
end;
$$;

revoke execute on function public.reserve_space(uuid, uuid, text, text, text, text, text, uuid),
  public.record_space_payment(uuid, uuid, text, text), public.activate_booking(uuid, boolean),
  public.claim_space_bookings() from public, anon, authenticated;
grant execute on function public.reserve_space(uuid, uuid, text, text, text, text, text, uuid),
  public.record_space_payment(uuid, uuid, text, text), public.activate_booking(uuid, boolean) to service_role;
grant execute on function public.claim_space_bookings() to authenticated;

-- Realtime exposes a count to members. Individual punch data remains behind the existing RLS.
create table public.space_occupancy (
  id boolean primary key default true check (id),
  inside integer not null default 0 check (inside >= 0)
);
alter table public.space_occupancy enable row level security;
grant select on public.space_occupancy to authenticated;
create policy "members_read_occupancy" on public.space_occupancy for select to authenticated using (true);
alter publication supabase_realtime add table public.space_occupancy, public.bookings,
  public.memberships, public.payments, public.slots;

create schema if not exists private;
create table private.latest_space_punch (
  pin text primary key,
  direction text not null,
  punched_at timestamptz not null
);
insert into private.latest_space_punch
  select distinct on (pin) pin, direction, punched_at from public.access_logs
  order by pin, punched_at desc, external_punch_id desc;
insert into public.space_occupancy(inside)
  select count(*) from private.latest_space_punch where direction = 'IN';

create function private.update_space_occupancy() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  previous private.latest_space_punch;
begin
  -- The singleton lock also orders simultaneous inserts for a previously unknown PIN.
  perform id from public.space_occupancy where id for update;
  select * into previous from private.latest_space_punch where pin = new.pin;
  if previous.punched_at >= new.punched_at then return new; end if;
  insert into private.latest_space_punch values (new.pin, new.direction, new.punched_at)
    on conflict (pin) do update set direction = excluded.direction, punched_at = excluded.punched_at;
  update public.space_occupancy
    set inside = inside + (new.direction = 'IN')::int - coalesce((previous.direction = 'IN')::int, 0)
    where id;
  return new;
end;
$$;
revoke execute on function private.update_space_occupancy() from public;
create trigger update_space_occupancy after insert on public.access_logs
  for each row execute function private.update_space_occupancy();

create function public.ingest_space_punches(p_batch text, p_punches jsonb) returns void
language plpgsql set search_path = '' as $$
begin
  insert into public.webhook_batches(batch_id, event, punch_count)
    values (p_batch, 'punch.created', jsonb_array_length(p_punches))
    on conflict (batch_id) do nothing;
  if not found then return; end if;

  -- Every writer acquires the occupancy lock before inserting punches.
  perform id from public.space_occupancy where id for update;
  insert into public.access_logs(external_punch_id, user_id, pin, device_id, serial, direction, raw_status, verify, punched_at)
    select p.external_punch_id, u.id, p.pin, p.device_id, p.serial, p.direction, p.raw_status, p.verify, p.punched_at
    from jsonb_to_recordset(p_punches) as p(external_punch_id text, pin text, device_id text,
      serial text, direction text, raw_status int, verify int, punched_at timestamptz)
    left join public.profiles u on u.bionotifier_uid = p.pin
    order by p.punched_at, p.external_punch_id
    on conflict (external_punch_id) do nothing;
end;
$$;
grant select, update on public.space_occupancy to service_role;
revoke execute on function public.ingest_space_punches(text, jsonb) from public, anon, authenticated;
grant execute on function public.ingest_space_punches(text, jsonb) to service_role;

-- Reserve 800000–899999 for this starter on the connected eSSL device.
create sequence public.space_terminal_pin minvalue 800000 maxvalue 899999;
grant usage on sequence public.space_terminal_pin to service_role;
alter table public.profiles add column device_lease_until timestamptz;
alter table public.bookings add column enrollment_batch_id text,
  add column photo_queued_at timestamptz, add column device_job_after timestamptz,
  add column enrollment_device_id text;
alter table public.memberships add column access_timer_id text;
create index bookings_device_jobs_idx on public.bookings(device_job_after, created_at)
  where status = 'approved' and pass_type = 'biometric' and device_sync_status = 'pending';

create function public.reserve_terminal_pin(p_user uuid) returns text
language plpgsql set search_path = '' as $$
declare
  pin text;
begin
  update public.profiles
    set bionotifier_uid = coalesce(bionotifier_uid, nextval('public.space_terminal_pin')::text)
    where id = p_user returning bionotifier_uid into strict pin;
  return pin;
end;
$$;
revoke execute on function public.reserve_terminal_pin(uuid) from public, anon, authenticated;
grant execute on function public.reserve_terminal_pin(uuid) to service_role;

-- Confirm biometric sync only once the terminal reports a face punch after the photo was queued.
create function private.confirm_space_face() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.bookings set device_sync_status = 'synced'
    where user_id = new.user_id and enrollment_device_id = new.device_id and photo_queued_at <= new.punched_at
      and device_sync_status = 'pending';
  return new;
end;
$$;
revoke execute on function private.confirm_space_face() from public;
create trigger confirm_space_face after insert on public.access_logs
  for each row when (new.verify = 15 and new.user_id is not null)
  execute function private.confirm_space_face();

alter table public.memberships add column revoked_at timestamptz, add column revoke_timer_id text;

create function public.request_space_renewal(p_user uuid) returns uuid
language plpgsql set search_path = '' as $$
declare
  source public.bookings;
  existing uuid;
  new_id uuid := gen_random_uuid();
begin
  select b.* into strict source from public.memberships m join public.bookings b on b.id = m.booking_id
    where m.user_id = p_user and m.status <> 'revoked' order by m.valid_until desc limit 1;
  perform id from public.slots where id = source.slot_id for update;
  select id into existing from public.bookings where user_id = p_user and slot_id = source.slot_id
    and status = 'pending' and created_at > now() - interval '1 day' order by created_at desc limit 1;
  if existing is not null then return existing; end if;
  perform public.reserve_space(new_id, source.slot_id, source.full_name, source.phone,
    source.email, source.pass_type, source.biophoto_path, p_user);
  return new_id;
end;
$$;
revoke execute on function public.request_space_renewal(uuid) from public, anon, authenticated;
grant execute on function public.request_space_renewal(uuid) to service_role;
