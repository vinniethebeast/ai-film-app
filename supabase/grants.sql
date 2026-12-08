-- Rechten voor de website (nodig bij nieuwe Supabase-projecten).
grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.votes, public.ratings, public.saves, public.follows to anon, authenticated;
grant update (handle, name, bio, avatar_url) on public.profiles to authenticated;
grant insert, update, delete on public.votes, public.ratings, public.saves, public.follows to authenticated;
