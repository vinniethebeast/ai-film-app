-- Deepreel moderatie: gebruikers blokkeren, films en reviews verbergen (terug te zetten).
-- Plak in Supabase > SQL Editor > Run.

alter table public.profiles add column if not exists banned_at timestamptz;
alter table public.videos add column if not exists hidden_at timestamptz;
alter table public.ratings add column if not exists hidden_at timestamptz;

-- Verborgen films en reviews zijn voor niemand meer zichtbaar (de beheerder kan ze terugzetten).
drop policy if exists "Klare video's zijn openbaar" on public.videos;
create policy "Klare video's zijn openbaar" on public.videos for select
  using (hidden_at is null and (status = 'klaar' or auth.uid() = user_id));
drop policy if exists "Lezen" on public.ratings;
create policy "Lezen" on public.ratings for select using (hidden_at is null);

-- Gebruikers mogen hun review bewerken, maar niet zelf "hidden_at" terugzetten.
revoke update on public.ratings from authenticated;
grant update (user_id, video_id, cijfer, deel, comment, created_at) on public.ratings to authenticated;

-- Fix: studio-accounts (socials) en herkomst (ref) mogen door de gebruiker zelf worden opgeslagen.
grant update (socials, ref, ref_by) on public.profiles to authenticated;

-- Geblokkeerde gebruikers kunnen niets meer posten, beoordelen, liken, volgen of bewerken.
create or replace function public.is_banned(uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = uid and p.banned_at is not null);
$$;
grant execute on function public.is_banned(uuid) to anon, authenticated, service_role;

do $$
declare t text;
begin
  foreach t in array array['ratings', 'votes', 'saves', 'follows', 'series', 'characters'] loop
    execute format('drop policy if exists "Niet geblokkeerd (insert)" on public.%I', t);
    execute format('create policy "Niet geblokkeerd (insert)" on public.%I as restrictive for insert to authenticated with check (not public.is_banned(auth.uid()))', t);
    execute format('drop policy if exists "Niet geblokkeerd (update)" on public.%I', t);
    execute format('create policy "Niet geblokkeerd (update)" on public.%I as restrictive for update to authenticated using (not public.is_banned(auth.uid())) with check (not public.is_banned(auth.uid()))', t);
  end loop;
end $$;

drop policy if exists "Niet geblokkeerd (profiel)" on public.profiles;
create policy "Niet geblokkeerd (profiel)" on public.profiles as restrictive for update to authenticated
  using (not public.is_banned(auth.uid())) with check (not public.is_banned(auth.uid()));

grant all on public.profiles, public.videos, public.ratings to service_role;
