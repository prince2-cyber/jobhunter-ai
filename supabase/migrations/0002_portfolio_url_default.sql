-- Backfill the website portfolio URL for existing profiles.
update public.profiles
set portfolio_url = 'https://princemwanda.vercel.app/'
where portfolio_url is null;

alter table public.profiles
  alter column portfolio_url set default 'https://princemwanda.vercel.app/';
