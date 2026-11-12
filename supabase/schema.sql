-- Run in the Supabase SQL editor. All data is private by default.
create extension if not exists "pgcrypto";

create type public.match_status as enum ('reviewing', 'waiting', 'approved', 'passed', 'connected');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text unique,
  created_at timestamptz not null default now()
);

-- Supabase Auth itself keeps phone identities unique. This trigger mirrors the
-- verified phone into the application profile as soon as a person signs in.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (new.id, new.raw_user_meta_data ->> 'full_name', new.phone)
  on conflict (id) do update set phone = excluded.phone;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  product_description text not null,
  verified boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.targets (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  buyer_description text not null,
  desired_volume text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- A match is owned by two businesses. Keep any contact information out of this table.
create table public.matches (
  id uuid primary key default gen_random_uuid(),
  buyer_business_id uuid not null references public.businesses(id) on delete cascade,
  seller_business_id uuid not null references public.businesses(id) on delete cascade,
  fit_score smallint not null check (fit_score between 0 and 100),
  reason text not null,
  buyer_decision boolean,
  seller_decision boolean,
  status public.match_status not null default 'reviewing',
  created_at timestamptz not null default now(),
  check (buyer_business_id <> seller_business_id)
);

create table public.agent_updates (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  message text not null,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.businesses enable row level security;
alter table public.targets enable row level security;
alter table public.matches enable row level security;
alter table public.agent_updates enable row level security;

create policy "own profile" on public.profiles for all using (id = auth.uid()) with check (id = auth.uid());
create policy "own business" on public.businesses for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "own target" on public.targets for all using (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid())) with check (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()));
create policy "party sees a match" on public.matches for select using (exists (select 1 from public.businesses b where b.id in (buyer_business_id, seller_business_id) and b.owner_id = auth.uid()));
create policy "party sees own updates" on public.agent_updates for select using (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()));

-- Use a server-side Edge Function with the service role to create matches and
-- update decisions. Do not expose the service role key in this web application.
