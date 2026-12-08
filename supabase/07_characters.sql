-- Deepreel: vaste personages per serie. Plak in SQL Editor > Run.
create table if not exists public.characters (
  id uuid primary key default gen_random_uuid(),
  series_id uuid not null references public.series on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  look text not null check (char_length(look) between 10 and 600),
  voice text check (char_length(voice) <= 300),
  image_url text,
  created_at timestamptz not null default now()
);
alter table public.characters enable row level security;
create policy "Personages zijn openbaar" on public.characters for select using (true);
create policy "Eigen personages verwijderen" on public.characters for delete using (auth.uid() = user_id);
grant select on public.characters to anon, authenticated;
grant delete on public.characters to authenticated;
grant all on public.characters to service_role;
