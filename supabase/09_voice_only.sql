-- Deepreel: personages die alleen een stem zijn (bijv. een AI of verteller). Plak in SQL Editor > Run.
alter table public.characters add column if not exists voice_only boolean not null default false;
drop policy if exists "Eigen personages bijwerken" on public.characters;
create policy "Eigen personages bijwerken" on public.characters for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant update (voice_only, look, voice) on public.characters to authenticated;
