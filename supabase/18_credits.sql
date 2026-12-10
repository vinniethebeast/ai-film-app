-- Studio-credits (Stripe). Elke aankoop = een regel; saldo = aankopen min uitgaven in de Studio.
-- Plak in Supabase > SQL Editor > Run.
create table if not exists public.credit_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  usd numeric(10,2) not null,
  eur_paid numeric(10,2),
  reason text not null check (char_length(reason) <= 60),
  stripe_session text unique,
  created_at timestamptz not null default now()
);
create index if not exists credit_ledger_user_idx on public.credit_ledger (user_id);
alter table public.credit_ledger enable row level security;
drop policy if exists "Eigen credits zien" on public.credit_ledger;
create policy "Eigen credits zien" on public.credit_ledger for select using (auth.uid() = user_id);
grant select on public.credit_ledger to authenticated;
grant all on public.credit_ledger to service_role;
