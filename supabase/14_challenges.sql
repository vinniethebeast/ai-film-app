-- Deepreel Episode Challenge: elke maand één open serie. Week 1-3 inzenden, laatste week stemmen.
-- De winnaar wordt de canon-aflevering van de serie. Plak in Supabase > SQL Editor > Run.

create table if not exists public.challenges (
  id uuid primary key default gen_random_uuid(),
  month text not null unique check (month ~ '^[0-9]{4}-[0-9]{2}$'),
  series_id uuid not null references public.series on delete cascade,
  brief text not null check (char_length(brief) between 10 and 1500),
  season smallint not null default 1 check (season between 1 and 99),
  episode smallint not null check (episode between 1 and 999),
  starts_at timestamptz not null,
  submit_until timestamptz not null,
  vote_until timestamptz not null,
  vetoed uuid[] not null default '{}',
  winner_video_id uuid references public.videos on delete set null,
  picked_by text check (picked_by in ('auto', 'admin')),
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  check (starts_at < submit_until and submit_until < vote_until)
);

alter table public.challenges enable row level security;
drop policy if exists "Challenges zijn openbaar" on public.challenges;
create policy "Challenges zijn openbaar" on public.challenges for select using (true);

grant select on public.challenges to anon, authenticated;
grant all on public.challenges to service_role;

-- Inzendingen zijn gewone films met een challenge_id (de winnaar krijgt daarna de serie).
alter table public.videos add column if not exists challenge_id uuid references public.challenges on delete set null;
create index if not exists videos_challenge_idx on public.videos (challenge_id);
