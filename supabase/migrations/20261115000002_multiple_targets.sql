-- Each target is an independent request. The business-level product field remains
-- for backwards compatibility, while this field stores the request for each target.
alter table public.targets
  add column if not exists request_description text;

update public.targets t
set request_description = b.product_description
from public.businesses b
where t.business_id = b.id
  and (t.request_description is null or trim(t.request_description) = '');

alter table public.targets
  alter column request_description set not null;

create index if not exists targets_business_created_idx
  on public.targets (business_id, created_at desc);
