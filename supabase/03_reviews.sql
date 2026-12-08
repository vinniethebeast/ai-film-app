-- Deepreel stap 3: beoordelingen worden 0-5 sterren met verplichte onderbouwing. Plak in SQL Editor > Run.
delete from public.ratings;
alter table public.ratings drop constraint if exists ratings_cijfer_check;
alter table public.ratings add constraint ratings_cijfer_check check (cijfer between 0 and 5);
alter table public.ratings add column if not exists comment text not null default '';
alter table public.ratings drop constraint if exists ratings_comment_check;
alter table public.ratings add constraint ratings_comment_check check (char_length(comment) between 20 and 1000);
alter table public.ratings drop constraint if exists ratings_user_profile_fk;
alter table public.ratings add constraint ratings_user_profile_fk foreign key (user_id) references public.profiles (id) on delete cascade;
