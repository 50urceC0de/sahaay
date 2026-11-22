create table public.target_media (
  id uuid primary key default gen_random_uuid(),
  target_id uuid not null references public.targets(id) on delete cascade,
  storage_path text not null unique,
  file_name text not null,
  media_type text not null check (media_type in ('image', 'video')),
  created_at timestamptz not null default now()
);

alter table public.target_media enable row level security;

create policy "owners manage own target media" on public.target_media
  for all
  using (exists (
    select 1 from public.targets t
    join public.businesses b on b.id = t.business_id
    where t.id = target_id and b.owner_id = auth.uid()
  ))
  with check (exists (
    select 1 from public.targets t
    join public.businesses b on b.id = t.business_id
    where t.id = target_id and b.owner_id = auth.uid()
  ));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'business-files',
  'business-files',
  false,
  26214400,
  array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm', 'video/quicktime']
)
on conflict (id) do nothing;

create policy "users upload own business media" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'business-files'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "users view own business media" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'business-files'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "users delete own business media" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'business-files'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
