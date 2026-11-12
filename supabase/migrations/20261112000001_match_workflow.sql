alter table public.matches add column preview_name text;
alter table public.matches add column preview_location text;

create or replace function public.respond_to_match(p_match_id uuid, p_decision boolean)
returns public.matches
language plpgsql
security definer set search_path = public
as $$
declare
  own_business_id uuid;
  match_row public.matches;
  updated_match public.matches;
begin
  select id into own_business_id from public.businesses where owner_id = auth.uid() limit 1;
  if own_business_id is null then raise exception 'No business belongs to this account'; end if;
  select * into match_row from public.matches where id = p_match_id for update;
  if match_row.id is null then raise exception 'Match not found'; end if;
  if match_row.buyer_business_id = own_business_id then
    update public.matches set buyer_decision = p_decision where id = p_match_id;
  elsif match_row.seller_business_id = own_business_id then
    update public.matches set seller_decision = p_decision where id = p_match_id;
  else
    raise exception 'You cannot respond to this match';
  end if;
  update public.matches
  set status = case when buyer_decision = false or seller_decision = false then 'passed'::public.match_status when buyer_decision = true and seller_decision = true then 'approved'::public.match_status else 'waiting'::public.match_status end
  where id = p_match_id
  returning * into updated_match;
  return updated_match;
end;
$$;

revoke all on function public.respond_to_match(uuid, boolean) from public;
grant execute on function public.respond_to_match(uuid, boolean) to authenticated;
