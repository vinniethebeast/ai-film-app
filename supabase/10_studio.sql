-- Deepreel Studio: films als concept opbouwen (stills -> animatie -> muziek -> publiceren). Plak in SQL Editor > Run.
alter table public.videos drop constraint if exists videos_status_check;
alter table public.videos add constraint videos_status_check check (status in ('concept', 'bezig', 'klaar', 'mislukt'));
alter table public.videos add column if not exists studio jsonb not null default '{}';
