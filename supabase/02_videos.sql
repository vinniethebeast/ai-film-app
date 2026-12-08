-- Deepreel stap 2: eigen video's van makers. Plak in SQL Editor > Run.

create table if not exists public.videos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  theme text not null,
  description text check (char_length(description) <= 500),
  prompt text not null check (char_length(prompt) <= 1500),
  model text not null,
  status text not null default 'bezig' check (status in ('bezig', 'klaar', 'mislukt')),
  fal_request_id text,
  video_url text,
  views integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.videos enable row level security;
create policy "Klare video's zijn openbaar" on public.videos for select
  using (status = 'klaar' or auth.uid() = user_id);
grant select on public.videos to anon, authenticated;
-- Schrijven gebeurt alleen door de server (met de geheime sleutel).

-- Weergave tellen
create or replace function public.add_view(vid uuid) returns void
language sql security definer set search_path = '' as $$
  update public.videos set views = views + 1 where id = vid and status = 'klaar';
$$;
grant execute on function public.add_view(uuid) to anon, authenticated;

-- Opslag voor videobestanden
insert into storage.buckets (id, name, public) values ('videos', 'videos', true)
  on conflict (id) do nothing;
