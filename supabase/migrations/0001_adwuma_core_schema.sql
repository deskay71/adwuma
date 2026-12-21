-- Adwuma core schema
-- Run in the Supabase SQL editor (or `npx supabase db push`).

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  headline text,
  portfolio_url text,
  location text not null default 'Accra, Ghana',
  job_type text not null default 'remote',
  keywords text[] not null default '{}',
  years_experience int not null default 0,
  cv_text text,
  cv_file_path text,
  cv_file_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  send_method text not null default 'gmail-compose',
  gmail_address text,
  gmail_app_password text,
  daily_cap int not null default 10,
  auto_apply boolean not null default false,
  rapidapi_key text,
  openai_key text,
  tone text not null default 'warm',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  external_id text,
  source text not null,
  title text not null,
  company text not null,
  company_url text,
  location text,
  country text,
  remote boolean not null default false,
  employment_type text,
  url text,
  description text,
  salary text,
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  unique(source, external_id)
);
create index if not exists jobs_remote_idx on public.jobs(remote);
create index if not exists jobs_created_idx on public.jobs(created_at desc);

create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  status text not null default 'draft',
  email_to text,
  email_subject text,
  email_body text,
  match_score int,
  match_reasons jsonb not null default '[]'::jsonb,
  sent_at timestamptz,
  replied_at timestamptz,
  interview_at timestamptz,
  last_action_at timestamptz,
  follow_up_due timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, job_id)
);
create index if not exists applications_user_idx on public.applications(user_id, created_at desc);
create index if not exists applications_status_idx on public.applications(user_id, status);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  application_id uuid references public.applications(id) on delete set null,
  kind text not null,
  message text,
  created_at timestamptz not null default now()
);
create index if not exists events_user_idx on public.events(user_id, created_at desc);

alter table public.profiles enable row level security;
alter table public.settings enable row level security;
alter table public.jobs enable row level security;
alter table public.applications enable row level security;
alter table public.events enable row level security;

create policy "profiles_select_own" on public.profiles for select to authenticated using (id = auth.uid());
create policy "profiles_update_own" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "profiles_insert_own" on public.profiles for insert to authenticated with check (id = auth.uid());

create policy "settings_select_own" on public.settings for select to authenticated using (user_id = auth.uid());
create policy "settings_insert_own" on public.settings for insert to authenticated with check (user_id = auth.uid());
create policy "settings_update_own" on public.settings for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "jobs_select_auth" on public.jobs for select to authenticated using (true);

create policy "applications_select_own" on public.applications for select to authenticated using (user_id = auth.uid());
create policy "applications_insert_own" on public.applications for insert to authenticated with check (user_id = auth.uid());
create policy "applications_update_own" on public.applications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "applications_delete_own" on public.applications for delete to authenticated using (user_id = auth.uid());

create policy "events_select_own" on public.events for select to authenticated using (user_id = auth.uid());
create policy "events_insert_own" on public.events for insert to authenticated with check (user_id = auth.uid());

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  insert into public.settings (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

insert into storage.buckets (id, name, public) values ('cvs', 'cvs', false) on conflict (id) do nothing;

create policy "cv_upload_own" on storage.objects for insert to authenticated with check (bucket_id = 'cvs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "cv_read_own" on storage.objects for select to authenticated using (bucket_id = 'cvs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "cv_update_own" on storage.objects for update to authenticated using (bucket_id = 'cvs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "cv_delete_own" on storage.objects for delete to authenticated using (bucket_id = 'cvs' and (storage.foldername(name))[1] = auth.uid()::text);
