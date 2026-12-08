-- Deepreel: langere films met meerdere scènes en kwaliteitskeuze. Plak in SQL Editor > Run.
alter table public.videos add column if not exists scenes jsonb not null default '[]';
alter table public.videos add column if not exists quality text not null default 'snel';
alter table public.videos add column if not exists cost_usd numeric(8,2) not null default 0;
