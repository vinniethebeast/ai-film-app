-- Deepreel: series met seizoenen en afleveringen. Plak in SQL Editor > Run.
create table if not exists public.series (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  description text check (char_length(description) <= 500),
  created_at timestamptz not null default now()
);
alter table public.series enable row level security;
create policy "Series zijn openbaar" on public.series for select using (true);
create policy "Eigen series" on public.series for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select on public.series to anon, authenticated;
grant insert, update, delete on public.series to authenticated;
grant all on public.series to service_role;

alter table public.videos add column if not exists series_id uuid references public.series on delete set null;
alter table public.videos add column if not exists season smallint check (season between 1 and 99);
alter table public.videos add column if not exists episode smallint check (episode between 1 and 999);

-- Makers mogen hun eigen films verplaatsen naar een eigen serie
create policy "Eigen film in serie zetten" on public.videos for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id and (series_id is null or exists (
    select 1 from public.series s where s.id = series_id and s.user_id = auth.uid())));
grant update (series_id, season, episode) on public.videos to authenticated;
