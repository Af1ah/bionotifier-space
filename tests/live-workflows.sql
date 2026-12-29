-- Run as the database owner against a migrated Supabase project, preferably staging.
-- The test uses synthetic data and rolls back the complete transaction.
begin;

do $workflow$
<<workflow>>
declare
  member_id uuid := gen_random_uuid();
  outsider_id uuid := gen_random_uuid();
  booking_id uuid := gen_random_uuid();
  slot_id uuid;
  payment_id uuid;
  first_confirmation timestamptz;
  renewal_id uuid;
  entry_id text := gen_random_uuid()::text;
  exit_id text := gen_random_uuid()::text;
  pin text := 'test-' || booking_id::text;
  email text := member_id::text || '@example.invalid';
  punch_at timestamptz := now();
  inside_before integer;
  entry_punch jsonb;
begin
  insert into auth.users(id, email, email_confirmed_at)
    values (member_id, email, now()), (outsider_id, outsider_id::text || '@example.invalid', now());
  insert into public.slots(name, capacity, price, start_time, end_time, auto_approve)
    values ('Workflow smoke test', 1, 1200, '07:00', '10:00', true)
    returning id into slot_id;

  set local role service_role;
  if (public.reserve_public_space(booking_id, slot_id, 'Test member', '9990000000',
        email, 'biometric', 'bookings/original.jpg', repeat('a', 64))->>'reused') <> 'false' then
    raise exception 'The original booking was reported as a replay';
  end if;
  if (public.reserve_public_space(booking_id, slot_id, 'Test member', '9990000000',
        email, 'biometric', 'bookings/retry.jpg', repeat('a', 64))->>'reused') <> 'true' then
    raise exception 'A matching retry created another booking';
  end if;
  if (select biophoto_path from public.bookings where id = booking_id) <> 'bookings/original.jpg'
    or (select count(*) from public.payments where payments.booking_id = workflow.booking_id) <> 1 then
    raise exception 'The replay changed the photo or payment';
  end if;
  begin
    perform public.reserve_public_space(booking_id, slot_id, 'Changed member', '9990000000',
      email, 'biometric', null, repeat('b', 64));
    raise exception 'A changed request was accepted with the original booking ID';
  exception when unique_violation then
    if sqlerrm <> 'booking_attempt_conflict' then raise; end if;
  end;
  begin
    perform public.reserve_space(gen_random_uuid(), slot_id, 'Test guest', '9990000001',
      'second@example.invalid', 'biometric', null);
    raise exception 'Capacity check accepted a second reservation';
  exception when sqlstate 'P0001' then
    if sqlerrm <> 'slot_full' then raise; end if;
  end;

  select id into strict payment_id from public.payments where payments.booking_id = workflow.booking_id and amount = 1200;
  if not public.record_space_payment(payment_id, booking_id, 'test-' || payment_id, 'paid') then
    raise exception 'Payment confirmation failed';
  end if;
  select paid_at into strict first_confirmation from public.payments where id = payment_id;
  if first_confirmation is null then raise exception 'Paid transaction has no confirmation time'; end if;
  if not public.record_space_payment(payment_id, booking_id, 'test-' || payment_id, 'paid') then
    raise exception 'Payment retry failed';
  end if;
  if (select paid_at from public.payments where id = payment_id) is distinct from first_confirmation then
    raise exception 'Payment retry changed the original confirmation time';
  end if;
  if public.activate_booking(booking_id, true) <> 'awaiting_account' then
    raise exception 'A guest booking should await a verified account';
  end if;

  reset role;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', outsider_id::text, true);
  perform public.claim_space_bookings();
  if exists (select 1 from public.bookings where id = booking_id) then
    raise exception 'An unrelated member can see the booking';
  end if;
  if has_function_privilege(current_user, 'public.activate_booking(uuid,boolean)', 'execute')
    or has_function_privilege(current_user, 'public.reserve_public_space(uuid,uuid,text,text,text,text,text,text)', 'execute') then
    raise exception 'A member can invoke the privileged activation function';
  end if;

  perform set_config('request.jwt.claim.sub', member_id::text, true);
  perform public.claim_space_bookings();
  perform public.claim_space_bookings();
  if not exists (select 1 from public.bookings where id = booking_id and status = 'approved')
    or (select count(*) from public.memberships where user_id = member_id) <> 1 then
    raise exception 'Booking claim or one-time auto-approval failed';
  end if;

  reset role;
  set local role service_role;
  if (public.reserve_public_space(booking_id, slot_id, 'Test member', '9990000000',
        email, 'biometric', null, repeat('a', 64))->>'status') <> 'approved' then
    raise exception 'A replay did not return the current booking status';
  end if;
  renewal_id := public.request_space_renewal(member_id);
  if public.request_space_renewal(member_id) <> renewal_id then
    raise exception 'A repeated renewal created another booking';
  end if;

  update public.profiles set bionotifier_uid = pin where id = member_id;
  update public.bookings set photo_queued_at = punch_at - interval '1 minute', enrollment_device_id = 'test-device'
    where id = booking_id;
  select inside into strict inside_before from public.space_occupancy where id for update;

  entry_punch := jsonb_build_object('external_punch_id', entry_id, 'pin', pin,
    'device_id', 'test-device', 'serial', 'test-serial', 'direction', 'IN',
    'raw_status', 0, 'verify', 15, 'punched_at', punch_at);
  perform public.ingest_space_punches(entry_id, jsonb_build_array(entry_punch));
  perform public.ingest_space_punches(entry_id, jsonb_build_array(entry_punch));
  perform public.ingest_space_punches(entry_id || '-retry', jsonb_build_array(entry_punch));

  if (select inside from public.space_occupancy where id) <> inside_before + 1
    or not exists (select 1 from public.bookings where id = booking_id and device_sync_status = 'synced') then
    raise exception 'Face punch did not confirm sync or counted a retry twice';
  end if;

  perform public.ingest_space_punches(exit_id, jsonb_build_array(
    entry_punch || jsonb_build_object('external_punch_id', exit_id, 'direction', 'OUT',
      'raw_status', 1, 'punched_at', punch_at + interval '2 seconds')));
  perform public.ingest_space_punches(entry_id || '-late', jsonb_build_array(
    entry_punch || jsonb_build_object('external_punch_id', entry_id || '-late',
      'punched_at', punch_at + interval '1 second')));
  if (select inside from public.space_occupancy where id) <> inside_before then
    raise exception 'Exit or late punch changed occupancy incorrectly';
  end if;

  reset role;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', outsider_id::text, true);
  if exists (select 1 from public.access_logs where external_punch_id = entry_id) then
    raise exception 'An unrelated member can see the punch';
  end if;
  reset role;
end;
$workflow$;

select 'PASS: booking replay, capacity, payment retry, booking claim, renewal, RLS, face sync, and occupancy' as result;
rollback;
