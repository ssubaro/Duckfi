-- F2 · Inicio: preferencias de UI por pantalla, presupuesto por quincena y
-- modo privado por defecto.

-- ---------------------------------------------------------------------------
-- ui_prefs: orden y ventanas minimizadas por pantalla.
-- ---------------------------------------------------------------------------
create table public.ui_prefs (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  screen text not null check (screen in ('inicio')),
  window_order text[] not null default '{}',
  minimized text[] not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (user_id, screen)
);

alter table public.ui_prefs enable row level security;

create policy "ui_prefs: solo el dueño" on public.ui_prefs
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on table public.ui_prefs from anon;
grant select, insert, update, delete on table public.ui_prefs to authenticated;
grant all on table public.ui_prefs to service_role;

-- ---------------------------------------------------------------------------
-- Presupuesto por quincena (el mes usa el doble). Centavos, hasta $1,000,000.
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column period_budget_cents bigint
  check (period_budget_cents between 1 and 100000000);

-- ---------------------------------------------------------------------------
-- Modo privado por defecto (spec §2). Es seguro poner true a todos los perfiles
-- existentes: hasta hoy no había UI para cambiar private_on_open.
-- ---------------------------------------------------------------------------
alter table public.profiles alter column private_on_open set default true;
update public.profiles set private_on_open = true;
