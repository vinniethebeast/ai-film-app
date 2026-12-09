-- Meldingen (web push) bij een nieuwe aflevering of film. Plak in Supabase > SQL Editor > Run.
create table if not exists public.push_subs (
  endpoint text primary key check (char_length(endpoint) < 1000),
  p256dh text not null,
  auth text not null,
  user_id uuid references auth.users on delete cascade,
  series_ids uuid[] not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists push_subs_user_idx on public.push_subs (user_id);
create index if not exists push_subs_series_idx on public.push_subs using gin (series_ids);
-- Alleen de server (service_role) leest en schrijft; geen regels voor anon/authenticated.
alter table public.push_subs enable row level security;
grant all on public.push_subs to service_role;
