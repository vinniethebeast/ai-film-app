-- Gekoppelde Seedreel-accounts (Instagram, later YouTube/TikTok) voor automatisch posten.
-- Alleen de server leest/schrijft (sleutels blijven geheim). Plak in Supabase > SQL Editor > Run.
create table if not exists public.social_accounts (
  platform text primary key check (platform in ('instagram', 'youtube', 'tiktok')),
  account_id text not null,
  username text,
  token text not null,
  expires_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.social_accounts enable row level security;
grant all on public.social_accounts to service_role;
