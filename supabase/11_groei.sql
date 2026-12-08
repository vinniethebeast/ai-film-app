-- Deepreel groei-tracking: bezoeken, bronnen (?ref=), shares, aanmeldingen.
-- Plak in Supabase > SQL Editor > Run.

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  type text not null check (char_length(type) <= 30),
  anon_id text check (char_length(anon_id) <= 40),
  user_id uuid default auth.uid(),
  path text check (char_length(path) <= 200),
  ref text check (char_length(ref) <= 40),
  by_handle text check (char_length(by_handle) <= 20),
  target text check (char_length(target) <= 80),
  platform text check (char_length(platform) <= 20)
);
create index if not exists events_created_idx on public.events (created_at desc);
create index if not exists events_by_idx on public.events (by_handle);

alter table public.events enable row level security;
drop policy if exists "Iedereen mag events loggen" on public.events;
create policy "Iedereen mag events loggen" on public.events for insert
  with check (user_id is null or user_id = auth.uid());
drop policy if exists "Beheerder en makers zien events" on public.events;
create policy "Beheerder en makers zien events" on public.events for select using (
  auth.uid() = '7422ca1f-696f-46e9-a5e7-2cefc8f4e686'
  or by_handle = (select p.handle from public.profiles p where p.id = auth.uid())
);

grant insert, select on public.events to anon, authenticated;
grant all on public.events to service_role;

-- Waar komt een nieuwe gebruiker vandaan?
alter table public.profiles add column if not exists ref text check (char_length(ref) <= 40);
alter table public.profiles add column if not exists ref_by text check (char_length(ref_by) <= 20);
