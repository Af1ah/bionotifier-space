alter table public.payments add column paid_at timestamptz;

create or replace function public.record_space_payment(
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
  update public.payments set
    provider_ref = p_reference,
    status = p_status,
    paid_at = case when p_status = 'paid' then clock_timestamp() else null end
  where id = p_payment;
  return true;
end;
$$;
