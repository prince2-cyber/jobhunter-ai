-- ===========================================================================
-- JOBHUNTER AI — initial schema
-- Run in the Supabase SQL editor, or with: supabase db push
-- ===========================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null default '',
  location text not null default 'Victoria Falls, Zimbabwe',
  primary_career text not null default 'Product Designer',
  additional_careers text[] not null default '{}',
  skills text[] not null default '{}',
  experience_level text not null default 'Entry-level / Junior',
  education text not null default '',
  portfolio_url text default 'https://princemwanda.vercel.app/',
  portfolio_path text,
  phone text,
  summary text,
  links jsonb not null default '{}'::jsonb,
  timezone text not null default 'Africa/Harare',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- job_preferences
-- ---------------------------------------------------------------------------
create table if not exists public.job_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  role_keywords text[] not null default array['Product Designer','UI/UX Designer','Graphic Designer','Junior Visual Designer','IT Support'],
  excluded_keywords text[] not null default array[]::text[],
  remote_only boolean not null default false,
  allow_onsite_zimbabwe boolean not null default true,
  allowed_locations text[] not null default array['Remote','Worldwide','Africa','Zimbabwe','Anywhere'],
  max_experience_years integer not null default 2 check (max_experience_years between 0 and 30),
  max_job_age_days integer not null default 14 check (max_job_age_days between 1 and 90),
  min_score integer not null default 70 check (min_score between 0 and 100),
  excluded_companies text[] not null default array[]::text[],
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- automation_settings
-- ---------------------------------------------------------------------------
create table if not exists public.automation_settings (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  auto_send boolean not null default true,
  daily_limit integer not null default 5 check (daily_limit between 0 and 50),
  delay_seconds integer not null default 90 check (delay_seconds between 0 and 3600),
  paused boolean not null default false,
  pause_reason text,
  notify_email text,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- discovered_jobs
-- ---------------------------------------------------------------------------
create table if not exists public.discovered_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  source text not null check (source in ('remotive','remoteok','weworkremotely','himalayas','company_feed','linkedin','wellfound','indeed','behance','dribbble','manual')),
  source_job_id text not null,
  source_url text not null,
  company text not null,
  company_normalized text not null,
  title text not null,
  title_normalized text not null,
  location text not null default '',
  is_remote boolean not null default false,
  employment_type text,
  salary_text text,
  published_at timestamptz,
  application_method text not null default 'unknown' check (application_method in ('email','url','form','unknown')),
  application_url text,
  application_email text,
  description_text text not null default '',
  raw jsonb not null default '{}'::jsonb,
  dedupe_hash text not null,
  first_seen_at timestamptz not null default now(),
  constraint discovered_jobs_source_unique unique (user_id, source, source_job_id),
  constraint discovered_jobs_dedupe_unique unique (user_id, dedupe_hash)
);

create index if not exists discovered_jobs_user_seen_idx on public.discovered_jobs (user_id, first_seen_at desc);
create index if not exists discovered_jobs_user_company_title_idx on public.discovered_jobs (user_id, company_normalized, title_normalized);
create index if not exists discovered_jobs_user_published_idx on public.discovered_jobs (user_id, published_at desc nulls last);

-- ---------------------------------------------------------------------------
-- job_scores
-- ---------------------------------------------------------------------------
create table if not exists public.job_scores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  job_id uuid not null unique references public.discovered_jobs (id) on delete cascade,
  score integer not null check (score between 0 and 100),
  verdict text not null check (verdict in ('qualified','review','rejected')),
  reasons text[] not null default array[]::text[],
  rejection_reasons text[] not null default array[]::text[],
  breakdown jsonb not null default '[]'::jsonb,
  prompt_version text not null default 'rules-v1',
  evaluated_at timestamptz not null default now()
);

create index if not exists job_scores_user_verdict_idx on public.job_scores (user_id, verdict, score desc);

-- ---------------------------------------------------------------------------
-- applications
-- ---------------------------------------------------------------------------
create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  job_id uuid not null references public.discovered_jobs (id) on delete cascade,
  status text not null default 'queued' check (status in ('queued','sent','failed','action_required','skipped','interview','rejected_by_employer')),
  mode text not null default 'auto' check (mode in ('auto','manual')),
  recipient_email text,
  subject text,
  body text,
  sent_at timestamptz,
  gmail_message_id text,
  gmail_thread_id text,
  error text,
  action_required_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint applications_job_unique unique (job_id)
);

create index if not exists applications_user_status_idx on public.applications (user_id, status, created_at desc);
create index if not exists applications_user_sent_idx on public.applications (user_id, sent_at desc nulls last);

-- ---------------------------------------------------------------------------
-- application_documents
-- ---------------------------------------------------------------------------
create table if not exists public.application_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  application_id uuid not null references public.applications (id) on delete cascade,
  kind text not null check (kind in ('cover_letter','cv_summary','portfolio_reference')),
  title text not null,
  content text not null,
  created_at timestamptz not null default now()
);

create index if not exists application_documents_app_idx on public.application_documents (application_id);

-- ---------------------------------------------------------------------------
-- connected_accounts
-- ---------------------------------------------------------------------------
create table if not exists public.connected_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  provider text not null default 'gmail' check (provider in ('gmail')),
  account_email text,
  access_token_encrypted text not null,
  refresh_token_encrypted text,
  token_expiry timestamptz,
  scopes text[] not null default array[]::text[],
  status text not null default 'active' check (status in ('active','revoked','error')),
  connected_at timestamptz not null default now(),
  constraint connected_accounts_provider_unique unique (user_id, provider)
);

-- ---------------------------------------------------------------------------
-- automation_runs
-- ---------------------------------------------------------------------------
create table if not exists public.automation_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete cascade,
  run_key text not null,
  trigger text not null default 'cron' check (trigger in ('cron','manual')),
  status text not null default 'running' check (status in ('running','succeeded','failed','partial')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  stats jsonb not null default '{}'::jsonb,
  error text,
  constraint automation_runs_key_unique unique (run_key)
);

create index if not exists automation_runs_user_started_idx on public.automation_runs (user_id, started_at desc);

-- ---------------------------------------------------------------------------
-- email_logs
-- ---------------------------------------------------------------------------
create table if not exists public.email_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  application_id uuid references public.applications (id) on delete set null,
  to_email text not null,
  subject text not null,
  status text not null check (status in ('sent','failed','dry_run')),
  provider text not null default 'gmail' check (provider in ('gmail','none')),
  provider_message_id text,
  error text,
  created_at timestamptz not null default now()
);

create index if not exists email_logs_user_created_idx on public.email_logs (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- recruiter_contacts (verified destinations only)
-- ---------------------------------------------------------------------------
create table if not exists public.recruiter_contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  company text not null,
  email text not null,
  name text,
  role text,
  source_url text,
  verified boolean not null default false,
  verification_method text,
  created_at timestamptz not null default now(),
  constraint recruiter_contacts_email_unique unique (user_id, email)
);

create index if not exists recruiter_contacts_company_idx on public.recruiter_contacts (user_id, lower(company));

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists job_preferences_set_updated_at on public.job_preferences;
create trigger job_preferences_set_updated_at before update on public.job_preferences
for each row execute function public.set_updated_at();

drop trigger if exists applications_set_updated_at on public.applications;
create trigger applications_set_updated_at before update on public.applications
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- new user bootstrap
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, location, primary_career, additional_careers, skills, education, portfolio_url, summary)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    'Victoria Falls, Zimbabwe',
    'Product Designer',
    array['UI/UX Designer','Graphic Designer','Junior Visual Designer','IT Support'],
    array['Figma','Adobe Photoshop','Canva','CapCut','AI-assisted design and productivity','UI/UX design','Branding and visual communication'],
    'uncommon.org qualification',
    'https://princemwanda.vercel.app/',
    null
  )
  on conflict (id) do nothing;

  insert into public.job_preferences (user_id) values (new.id) on conflict (user_id) do nothing;
  insert into public.automation_settings (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- row level security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.job_preferences enable row level security;
alter table public.automation_settings enable row level security;
alter table public.discovered_jobs enable row level security;
alter table public.job_scores enable row level security;
alter table public.applications enable row level security;
alter table public.application_documents enable row level security;
alter table public.connected_accounts enable row level security;
alter table public.automation_runs enable row level security;
alter table public.email_logs enable row level security;
alter table public.recruiter_contacts enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles for select using (auth.uid() = id);
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "job_preferences_own" on public.job_preferences;
create policy "job_preferences_own" on public.job_preferences for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "automation_settings_own" on public.automation_settings;
create policy "automation_settings_own" on public.automation_settings for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "discovered_jobs_own" on public.discovered_jobs;
create policy "discovered_jobs_own" on public.discovered_jobs for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "job_scores_own" on public.job_scores;
create policy "job_scores_own" on public.job_scores for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "applications_own" on public.applications;
create policy "applications_own" on public.applications for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "application_documents_own" on public.application_documents;
create policy "application_documents_own" on public.application_documents for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- OAuth tokens are never readable from the browser: select is denied, the UI
-- reads only account_email and status through a security-definer view below.
drop policy if exists "connected_accounts_own" on public.connected_accounts;
create policy "connected_accounts_own" on public.connected_accounts
  for select using (false);
drop policy if exists "connected_accounts_delete_own" on public.connected_accounts;
create policy "connected_accounts_delete_own" on public.connected_accounts
  for delete using (auth.uid() = user_id);

-- Safe projection: token columns never leave the database. The view is owned
-- by the migration role, so it can read the rows the caller owns without
-- exposing the encrypted tokens.
create or replace view public.connected_accounts_safe as
select id, user_id, provider, account_email, status, connected_at
from public.connected_accounts
where user_id = auth.uid();

grant select on public.connected_accounts_safe to authenticated;

drop policy if exists "automation_runs_select_own" on public.automation_runs;
create policy "automation_runs_select_own" on public.automation_runs for select using (auth.uid() = user_id);

drop policy if exists "email_logs_select_own" on public.email_logs;
create policy "email_logs_select_own" on public.email_logs for select using (auth.uid() = user_id);

drop policy if exists "recruiter_contacts_own" on public.recruiter_contacts;
create policy "recruiter_contacts_own" on public.recruiter_contacts for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
