-- Run in the Supabase SQL editor. All data is private by default.
create extension if not exists "pgcrypto";

create type public.match_status as enum ('reviewing', 'waiting', 'approved', 'passed', 'connected');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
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
  request_description text not null,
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

create table public.target_media (
  id uuid primary key default gen_random_uuid(),
  target_id uuid not null references public.targets(id) on delete cascade,
  storage_path text not null unique,
  file_name text not null,
  media_type text not null check (media_type in ('image', 'video')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.businesses enable row level security;
alter table public.targets enable row level security;
alter table public.matches enable row level security;
alter table public.agent_updates enable row level security;
alter table public.target_media enable row level security;

create policy "own profile" on public.profiles for all using (id = auth.uid()) with check (id = auth.uid());
create policy "own business" on public.businesses for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "own target" on public.targets for all using (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid())) with check (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()));
create policy "party sees a match" on public.matches for select using (exists (select 1 from public.businesses b where b.id in (buyer_business_id, seller_business_id) and b.owner_id = auth.uid()));
create policy "party sees own updates" on public.agent_updates for select using (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()));
create policy "owners manage own target media" on public.target_media for all using (exists (select 1 from public.targets t join public.businesses b on b.id = t.business_id where t.id = target_id and b.owner_id = auth.uid())) with check (exists (select 1 from public.targets t join public.businesses b on b.id = t.business_id where t.id = target_id and b.owner_id = auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('business-files', 'business-files', false, 26214400, array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm', 'video/quicktime'])
on conflict (id) do nothing;

create policy "users upload own business media" on storage.objects for insert to authenticated with check (bucket_id = 'business-files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "users view own business media" on storage.objects for select to authenticated using (bucket_id = 'business-files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "users delete own business media" on storage.objects for delete to authenticated using (bucket_id = 'business-files' and (storage.foldername(name))[1] = auth.uid()::text);

-- Use a server-side Edge Function with the service role to create matches and
-- update decisions. Do not expose the service role key in this web application.
