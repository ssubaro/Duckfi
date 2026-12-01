-- Esquema inicial F0/F1 (spec §8): profiles, accounts, categories, transactions,
-- RLS en todas las tablas y period_bounds (spec §7 "Reglas de negocio").
-- Montos en centavos (bigint). Toda fila pertenece a un usuario (user_id).

-- ---------------------------------------------------------------------------
-- accounts
-- ---------------------------------------------------------------------------
create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  type text not null check (type in ('cash', 'debit', 'credit')),
  initial_balance_cents bigint not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  -- Destino de FKs compuestas: impide ligar filas a cuentas de otro usuario.
  unique (id, user_id)
);

-- ---------------------------------------------------------------------------
-- categories (rubros)
-- ---------------------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  kind text not null check (kind in ('income', 'expense')),
  color_index smallint not null default 0 check (color_index between 0 and 5),
  icon text,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

-- ---------------------------------------------------------------------------
-- profiles (1 fila por usuario)
-- ---------------------------------------------------------------------------
create table public.profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 60),
  theme text not null default 'auto' check (theme in ('light', 'dark', 'auto')),
  default_period text not null default 'quincena' check (default_period in ('quincena', 'mes')),
  private_on_open boolean not null default false,
  ticker_paused boolean not null default false,
  ant_threshold_cents bigint not null default 5000 check (ant_threshold_cents >= 0),
  -- Cuenta por defecto del Atajo iOS (§9). Solo puede ser una cuenta propia.
  default_account_id uuid,
  created_at timestamptz not null default now(),
  foreign key (default_account_id, user_id)
    references public.accounts (id, user_id) on delete set null (default_account_id)
);

-- ---------------------------------------------------------------------------
-- transactions (movimientos)
-- ---------------------------------------------------------------------------
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  account_id uuid not null,
  category_id uuid not null,
  amount_cents bigint not null check (amount_cents > 0),
  kind text not null check (kind in ('income', 'expense')),
  occurred_at timestamptz not null default now(),
  note text check (char_length(note) <= 280),
  source text not null default 'web' check (source in ('web', 'api')),
  idempotency_key text unique,
  created_at timestamptz not null default now(),
  foreign key (account_id, user_id) references public.accounts (id, user_id) on delete restrict,
  foreign key (category_id, user_id) references public.categories (id, user_id) on delete restrict
);

create index transactions_user_id_occurred_at_idx
  on public.transactions (user_id, occurred_at desc);
-- Índices de FKs (borrados/joins).
create index transactions_account_id_idx on public.transactions (account_id);
create index transactions_category_id_idx on public.transactions (category_id);
create index accounts_user_id_idx on public.accounts (user_id);
create index categories_user_id_idx on public.categories (user_id);
create index profiles_default_account_id_idx on public.profiles (default_account_id);

-- ---------------------------------------------------------------------------
-- RLS: cada usuario solo ve y escribe sus filas. `(select auth.uid())` se
-- evalúa una vez por consulta (patrón recomendado por Supabase).
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.accounts enable row level security;
alter table public.categories enable row level security;
alter table public.transactions enable row level security;

create policy "profiles: solo el dueño" on public.profiles
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "accounts: solo el dueño" on public.accounts
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "categories: solo el dueño" on public.categories
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "transactions: solo el dueño" on public.transactions
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- period_bounds(d, period_type): límites del periodo que contiene `d`.
--   quincena: días 1–15 y 16–fin de mes; mes: mes calendario.
-- `d` ya es una fecha local (America/Mexico_City); aquí no hay conversión de
-- zona horaria, por eso es immutable. period_type inválido → 0 filas.
-- ---------------------------------------------------------------------------
create function public.period_bounds(d date, period_type text)
returns table (start_date date, end_date date)
language sql
immutable
strict
set search_path = ''
as $$
  with b as (
    select
      d - (extract(day from d)::int - 1) as month_start,
      (d - (extract(day from d)::int - 1) + interval '1 month')::date - 1 as month_end
  )
  select
    case
      when period_type = 'quincena' and extract(day from d) > 15 then b.month_start + 15
      else b.month_start
    end,
    case
      when period_type = 'quincena' and extract(day from d) <= 15 then b.month_start + 14
      else b.month_end
    end
  from b
  where period_type in ('quincena', 'mes');
$$;

revoke execute on function public.period_bounds(date, text) from public, anon;
grant execute on function public.period_bounds(date, text) to authenticated, service_role;
