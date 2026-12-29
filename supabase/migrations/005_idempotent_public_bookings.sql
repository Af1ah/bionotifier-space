alter table public.bookings add column request_fingerprint text;

create function public.reserve_public_space(
  p_id uuid, p_slot uuid, p_name text, p_phone text, p_email text,
  p_pass_type text, p_photo text, p_fingerprint text
) returns jsonb
language plpgsql set search_path = '' as $$
declare
  existing public.bookings;
begin
  if p_fingerprint is null or p_fingerprint !~ '^[a-f0-9]{64}$' then
    raise exception 'invalid_booking_fingerprint' using errcode = '22023';
  end if;
  -- Serialize retries of an attempt even if a caller changes the submitted slot.
  perform pg_advisory_xact_lock(hashtextextended(p_id::text, 0));
  select * into existing from public.bookings where id = p_id;
  if found then
    if existing.request_fingerprint is distinct from p_fingerprint then
      raise exception 'booking_attempt_conflict' using errcode = '23505';
    end if;
    return jsonb_build_object('id', existing.id, 'status', existing.status, 'reused', true);
  end if;

  perform public.reserve_space(p_id, p_slot, p_name, p_phone, p_email, p_pass_type, p_photo);
  update public.bookings set request_fingerprint = p_fingerprint where id = p_id;
  return jsonb_build_object('id', p_id, 'status', 'pending', 'reused', false);
end;
$$;

revoke execute on function public.reserve_public_space(uuid, uuid, text, text, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.reserve_public_space(uuid, uuid, text, text, text, text, text, text)
  to service_role;
