-- A temporary session registry for the shared 123456 demo flow. It ensures a
-- phone has one active browser session and moves its demo workspace to the
-- newest session. Real SMS OTP does not use this table.
create table public.demo_sessions (
  phone text primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  updated_at timestamptz not null default now()
);

alter table public.demo_sessions enable row level security;

create or replace function public.claim_demo_session(p_phone text)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Sign in is required'; end if;

  -- Move saved workspace ownership to the latest browser session, then remove
  -- old profile rows so Table Editor has a single visible profile per phone.
  update public.profiles
  set full_name = coalesce(full_name, (select full_name from public.profiles where phone = p_phone and id <> auth.uid() and full_name is not null order by created_at desc limit 1))
  where id = auth.uid();

  update public.businesses
  set owner_id = auth.uid()
  where owner_id in (select id from public.profiles where phone = p_phone and id <> auth.uid());

  delete from public.profiles where phone = p_phone and id <> auth.uid();

  insert into public.demo_sessions (phone, owner_id, updated_at)
  values (p_phone, auth.uid(), now())
  on conflict (phone) do update set owner_id = excluded.owner_id, updated_at = now();
end;
$$;

create or replace function public.is_current_demo_session(p_phone text)
returns boolean
language sql
security definer set search_path = public
as $$
  select coalesce((select owner_id = auth.uid() from public.demo_sessions where phone = p_phone), false);
$$;

create or replace function public.release_demo_session(p_phone text)
returns void
language sql
security definer set search_path = public
as $$
  delete from public.demo_sessions where phone = p_phone and owner_id = auth.uid();
$$;

revoke all on function public.claim_demo_session(text) from public;
revoke all on function public.is_current_demo_session(text) from public;
revoke all on function public.release_demo_session(text) from public;
grant execute on function public.claim_demo_session(text) to authenticated;
grant execute on function public.is_current_demo_session(text) to authenticated;
grant execute on function public.release_demo_session(text) to authenticated;
