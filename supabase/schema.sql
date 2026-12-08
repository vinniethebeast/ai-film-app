-- Deepreel database. Plak dit in Supabase > SQL Editor > New query > Run.

-- Profielen (1 per account)
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  handle text unique check (handle ~ '^[a-z0-9_]{3,20}$'),
  name text check (char_length(name) <= 50),
  bio text check (char_length(bio) <= 300),
  level text not null default 'Rookie',
  avatar_url text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
create policy "Profielen zijn openbaar" on public.profiles for select using (true);
create policy "Eigen profiel bewerken" on public.profiles for update using (auth.uid() = id)
  with check (auth.uid() = id and level = (select p.level from public.profiles p where p.id = auth.uid()));

-- Maak automatisch een profiel aan bij registratie
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name) values (new.id, coalesce(new.raw_user_meta_data->>'name', ''));
  return new;
end; $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Interacties (worden in een volgende stap gekoppeld)
create table if not exists public.votes (
  user_id uuid references auth.users on delete cascade,
  video_id text not null,
  value smallint not null check (value in (-1, 1)),
  primary key (user_id, video_id)
);
create table if not exists public.ratings (
  user_id uuid references auth.users on delete cascade,
  video_id text not null,
  cijfer smallint not null check (cijfer between 1 and 10),
  deel jsonb not null default '{}',
  created_at timestamptz not null default now(),
  primary key (user_id, video_id)
);
create table if not exists public.saves (
  user_id uuid references auth.users on delete cascade,
  video_id text not null,
  primary key (user_id, video_id)
);
create table if not exists public.follows (
  user_id uuid references auth.users on delete cascade,
  maker_handle text not null,
  primary key (user_id, maker_handle)
);

do $$ declare t text; begin
  foreach t in array array['votes','ratings','saves','follows'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "Lezen" on public.%I for select using (true)', t);
    execute format('create policy "Eigen rijen" on public.%I for all using (auth.uid() = user_id) with check (auth.uid() = user_id)', t);
  end loop;
end $$;

-- Rechten voor de website
grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.votes, public.ratings, public.saves, public.follows to anon, authenticated;
grant update (handle, name, bio, avatar_url) on public.profiles to authenticated;
grant insert, update, delete on public.votes, public.ratings, public.saves, public.follows to authenticated;
