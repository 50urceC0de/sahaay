-- Demo authentication accepts the same fixed OTP for everyone. Do not enforce
-- a unique phone number until real SMS phone verification is enabled.
alter table public.profiles drop constraint if exists profiles_phone_key;
create index if not exists profiles_phone_idx on public.profiles(phone);
