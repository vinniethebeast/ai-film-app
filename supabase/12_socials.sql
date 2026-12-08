-- Studio-socials per maker (TikTok, Instagram, YouTube handles). Plak in SQL Editor > Run.
alter table public.profiles add column if not exists socials jsonb not null default '{}'
  check (pg_column_size(socials) < 1000);
