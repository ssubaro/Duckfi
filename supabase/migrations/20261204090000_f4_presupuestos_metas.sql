-- F4 · Presupuestos y metas (spec §8). Solo crea objetos nuevos.

-- ---------------------------------------------------------------------------
-- budgets: un límite por rubro y tipo de periodo.
-- ---------------------------------------------------------------------------
create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category_id uuid not null,
  period_type text not null check (period_type in ('quincena', 'mes')),
  limit_cents bigint not null check (limit_cents > 0 and limit_cents <= 100000000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (category_id, period_type),
  foreign key (category_id, user_id) references public.categories (id, user_id) on delete cascade
);

create index budgets_user_id_idx on public.budgets (user_id);

-- ---------------------------------------------------------------------------
-- goals: metas de ahorro.
-- ---------------------------------------------------------------------------
create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  target_cents bigint not null check (target_cents > 0 and target_cents <= 1000000000),
  target_date date not null,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create index goals_user_id_archived_idx on public.goals (user_id, archived);

-- ---------------------------------------------------------------------------
-- goal_contributions: aportes (fecha local; no son movimientos ni mueven saldos).
-- ---------------------------------------------------------------------------
create table public.goal_contributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  goal_id uuid not null,
  amount_cents bigint not null check (amount_cents > 0 and amount_cents <= 1000000000),
  contributed_at date not null default ((now() at time zone 'America/Mexico_City')::date),
  created_at timestamptz not null default now(),
  foreign key (goal_id, user_id) references public.goals (id, user_id) on delete cascade
);

create index goal_contributions_user_id_contributed_at_idx
  on public.goal_contributions (user_id, contributed_at);
create index goal_contributions_goal_id_contributed_at_idx
  on public.goal_contributions (goal_id, contributed_at);

-- ---------------------------------------------------------------------------
-- RLS y grants
-- ---------------------------------------------------------------------------
alter table public.budgets enable row level security;
alter table public.goals enable row level security;
alter table public.goal_contributions enable row level security;

create policy "budgets: solo el dueño" on public.budgets
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "goals: solo el dueño" on public.goals
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "goal_contributions: solo el dueño" on public.goal_contributions
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on table public.budgets, public.goals, public.goal_contributions from anon;
grant select, insert, update, delete
  on table public.budgets, public.goals, public.goal_contributions
  to authenticated;
grant all
  on table public.budgets, public.goals, public.goal_contributions
  to service_role;
