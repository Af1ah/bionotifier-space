-- BioNotifier Space — Initial Schema & RLS
-- Covers: profiles, slots, bookings, memberships, payments, access_logs
-- Plus idempotent tracking tables: device_commands & webhook_batches

create extension if not exists "pgcrypto";

-- 1. Profiles (linked to auth.users, preserves exact BioNotifier terminal PIN)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'client' check (role in ('owner', 'client')),
  full_name text not null,
  phone text not null,
  bionotifier_uid text unique,
  created_at timestamptz not null default now()
);

-- 2. Slots / Plans
create table if not exists public.slots (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  capacity integer not null check (capacity > 0),
  price integer not null check (price >= 0),
  start_time time not null,
  end_time time not null,
  duration_days integer not null default 30,
  auto_approve boolean not null default false,
  description text default '',
  created_at timestamptz not null default now()
);

-- 3. Bookings
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete set null,
  slot_id uuid not null references public.slots (id) on delete restrict,
  full_name text not null,
  phone text not null,
  biophoto_path text,
  qr_token text not null unique,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  device_sync_status text not null default 'pending' check (device_sync_status in ('pending', 'synced', 'failed')),
  created_at timestamptz not null default now()
);

-- 4. Memberships (drives active access & expiry block scheduling)
create table if not exists public.memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  slot_id uuid not null references public.slots (id) on delete restrict,
  valid_from timestamptz not null,
  valid_until timestamptz not null,
  status text not null default 'active' check (status in ('active', 'expiring_soon', 'expired', 'revoked')),
  device_blocked boolean not null default false,
  expiry_block_command_id text,
  created_at timestamptz not null default now()
);

-- 5. Payments
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete set null,
  amount integer not null check (amount >= 0),
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed')),
  provider_ref text,
  created_at timestamptz not null default now()
);

-- 6. Access Logs (populated by signed BioNotifier webhooks)
create table if not exists public.access_logs (
  id uuid primary key default gen_random_uuid(),
  external_punch_id text not null unique,
  user_id uuid references public.profiles (id) on delete set null,
  device_id text not null,
  serial text not null,
  pin text not null,
  direction text not null check (direction in ('IN', 'OUT')),
  raw_status integer not null,
  verify integer not null default 0,
  punched_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_access_logs_punched_at on public.access_logs (punched_at desc);
create index if not exists idx_access_logs_pin_punched on public.access_logs (pin, punched_at desc);

-- 7. Idempotent Webhook Batch Ledger
create table if not exists public.webhook_batches (
  batch_id text primary key,
  event text not null,
  punch_count integer not null default 0,
  received_at timestamptz not null default now()
);

-- 8. BioNotifier Device Command Tracking (prevents duplicate calls & tracks terminal states)
create table if not exists public.device_commands (
  id text primary key,
  device_id text not null,
  operation text not null,
  idempotency_key text not null unique,
  state text not null check (state in ('queued', 'delivered', 'awaiting_data', 'acknowledged', 'failed', 'expired', 'cancelled', 'outcome_unknown')),
  target_pin text,
  return_code integer,
  error_code text,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Enable Row Level Security on EVERY table
alter table public.profiles enable row level security;
alter table public.slots enable row level security;
alter table public.bookings enable row level security;
alter table public.memberships enable row level security;
alter table public.payments enable row level security;
alter table public.access_logs enable row level security;
alter table public.webhook_batches enable row level security;
alter table public.device_commands enable row level security;

-- Helper: check if current authenticated user is an owner
create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'owner'
  );
$$;

-- RLS Policies
create policy "owners_manage_profiles" on public.profiles
  for all using (public.is_owner()) with check (public.is_owner());
create policy "users_read_own_profile" on public.profiles
  for select using (id = auth.uid());

create policy "public_read_slots" on public.slots
  for select using (true);
create policy "owners_manage_slots" on public.slots
  for all using (public.is_owner()) with check (public.is_owner());

create policy "owners_manage_bookings" on public.bookings
  for all using (public.is_owner()) with check (public.is_owner());
create policy "users_read_own_bookings" on public.bookings
  for select using (user_id = auth.uid());

create policy "owners_manage_memberships" on public.memberships
  for all using (public.is_owner()) with check (public.is_owner());
create policy "users_read_own_memberships" on public.memberships
  for select using (user_id = auth.uid());

create policy "owners_manage_payments" on public.payments
  for all using (public.is_owner()) with check (public.is_owner());
create policy "users_read_own_payments" on public.payments
  for select using (user_id = auth.uid());

create policy "owners_read_access_logs" on public.access_logs
  for select using (public.is_owner());
create policy "users_read_own_access_logs" on public.access_logs
  for select using (user_id = auth.uid());

create policy "owners_read_webhook_batches" on public.webhook_batches
  for select using (public.is_owner());

create policy "owners_read_device_commands" on public.device_commands
  for select using (public.is_owner());

-- Private Storage bucket for member biophotos (signed URLs or server-side base64 only)
insert into storage.buckets (id, name, public)
values ('biophotos', 'biophotos', false)
on conflict (id) do nothing;

-- Storage RLS for private 'biophotos' bucket
create policy "owners_manage_biophotos" on storage.objects
  for all
  using (bucket_id = 'biophotos' and public.is_owner())
  with check (bucket_id = 'biophotos' and public.is_owner());

create policy "users_upload_own_biophoto" on storage.objects
  for insert
  with check (
    bucket_id = 'biophotos'
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "users_read_own_biophoto" on storage.objects
  for select
  using (
    bucket_id = 'biophotos'
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
