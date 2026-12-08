-- Deepreel prijzen: Film of the Day/Week/Month, Series of the Month. Plak in SQL Editor > Run.
create table if not exists public.awards (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('day', 'week', 'month', 'series_month')),
  period text not null check (char_length(period) <= 12), -- 2026-12-08 / 2026-W50 / 2026-12
  video_id uuid references public.videos on delete cascade,
  series_id uuid references public.series on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  picked_by text not null default 'auto' check (picked_by in ('auto', 'admin')),
  created_at timestamptz not null default now(),
  unique (kind, period)
);
create index if not exists awards_user_idx on public.awards (user_id);

alter table public.awards enable row level security;
drop policy if exists "Prijzen zijn openbaar" on public.awards;
create policy "Prijzen zijn openbaar" on public.awards for select using (true);

grant select on public.awards to anon, authenticated;
grant all on public.awards to service_role;
