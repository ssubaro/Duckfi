-- Seed ficticio (repo público): NADA de datos reales.
-- Corre en `supabase db reset` (local) y con `psql -f` en qa (db-migrate.yml, solo
-- si auth.users está vacía; ahí se rota la contraseña del demo al terminar).
-- SQL plano (sin meta-comandos de psql). Reejecutable: no duplica filas.
--
-- Usuario demo: demo@duckfi.test / demo-duckfi-local (DEMO_PASSWORD de .env.example).

begin;
-- Sin datos iniciales del trigger handle_new_user: este seed trae los suyos.
set local duckfi.skip_defaults = 'on';

-- ---------------------------------------------------------------------------
-- Usuario demo en Auth (+ identidad email para que el login con contraseña funcione).
-- Los tokens van como '' (no null): GoTrue falla al escanear nulls en esas columnas.
-- ---------------------------------------------------------------------------
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  email_change_token_current, phone_change, phone_change_token, reauthentication_token
) values (
  '00000000-0000-0000-0000-000000000000',
  'd0c0f1d0-0000-4000-8000-000000000001',
  'authenticated', 'authenticated', 'demo@duckfi.test',
  extensions.crypt('demo-duckfi-local', extensions.gen_salt('bf')),
  now(),
  '{"provider":"email","providers":["email"]}',
  '{"display_name":"Demo"}',
  now(), now(),
  '', '', '', '', '', '', '', ''
) on conflict (id) do nothing;

insert into auth.identities (
  id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
) values (
  'd0c0f1d0-0000-4000-8000-000000000001',
  'd0c0f1d0-0000-4000-8000-000000000001',
  'd0c0f1d0-0000-4000-8000-000000000001',
  'email',
  '{"sub":"d0c0f1d0-0000-4000-8000-000000000001","email":"demo@duckfi.test","email_verified":true}',
  now(), now(), now()
) on conflict do nothing;

-- ---------------------------------------------------------------------------
-- Cuentas (efectivo, débito, crédito). user_id explícito: aquí auth.uid() es null.
-- ---------------------------------------------------------------------------
insert into public.accounts (id, user_id, name, type, initial_balance_cents) values
  ('d0c0f1d0-0000-4000-8000-0000000000a1', 'd0c0f1d0-0000-4000-8000-000000000001', 'Efectivo', 'cash', 150000),
  ('d0c0f1d0-0000-4000-8000-0000000000a2', 'd0c0f1d0-0000-4000-8000-000000000001', 'Débito Banco Pato', 'debit', 1200000),
  ('d0c0f1d0-0000-4000-8000-0000000000a3', 'd0c0f1d0-0000-4000-8000-000000000001', 'Crédito Laguna', 'credit', 0)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Rubros: 6 de gasto (color_index 0–5) y 2 de ingreso.
-- ---------------------------------------------------------------------------
insert into public.categories (id, user_id, name, kind, color_index, icon) values
  ('d0c0f1d0-0000-4000-8000-0000000000c1', 'd0c0f1d0-0000-4000-8000-000000000001', 'Comida', 'expense', 0, 'utensils'),
  ('d0c0f1d0-0000-4000-8000-0000000000c2', 'd0c0f1d0-0000-4000-8000-000000000001', 'Transporte', 'expense', 1, 'bus'),
  ('d0c0f1d0-0000-4000-8000-0000000000c3', 'd0c0f1d0-0000-4000-8000-000000000001', 'Súper', 'expense', 2, 'shopping-cart'),
  ('d0c0f1d0-0000-4000-8000-0000000000c4', 'd0c0f1d0-0000-4000-8000-000000000001', 'Casa', 'expense', 3, 'home'),
  ('d0c0f1d0-0000-4000-8000-0000000000c5', 'd0c0f1d0-0000-4000-8000-000000000001', 'Salidas', 'expense', 4, 'party-popper'),
  ('d0c0f1d0-0000-4000-8000-0000000000c6', 'd0c0f1d0-0000-4000-8000-000000000001', 'Salud', 'expense', 5, 'heart-pulse'),
  ('d0c0f1d0-0000-4000-8000-0000000000c7', 'd0c0f1d0-0000-4000-8000-000000000001', 'Sueldo', 'income', 0, 'briefcase'),
  ('d0c0f1d0-0000-4000-8000-0000000000c8', 'd0c0f1d0-0000-4000-8000-000000000001', 'Extras', 'income', 1, 'sparkles')
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Perfil (después de las cuentas: default_account_id apunta a Débito). El trigger
-- on_auth_user_created ya creó la fila, por eso el upsert.
-- ---------------------------------------------------------------------------
insert into public.profiles (user_id, display_name, default_account_id, private_on_open, period_budget_cents, onboarded_at) values
  ('d0c0f1d0-0000-4000-8000-000000000001', 'Demo', 'd0c0f1d0-0000-4000-8000-0000000000a2', false, 600000, now())
on conflict (user_id) do update set
  onboarded_at = coalesce(public.profiles.onboarded_at, excluded.onboarded_at),
  display_name = excluded.display_name,
  default_account_id = excluded.default_account_id,
  private_on_open = excluded.private_on_open,
  period_budget_cents = excluded.period_budget_cents;

-- ---------------------------------------------------------------------------
-- Movimientos: los últimos 6 meses (del día 1 de hace 5 meses a hoy, hora de
-- America/Mexico_City). Deterministas (sin random()) para que el demo sea estable.
-- Solo si el demo aún no tiene movimientos (reejecutable).
-- ---------------------------------------------------------------------------
with
  demo as (
    select 'd0c0f1d0-0000-4000-8000-000000000001'::uuid as user_id
    where not exists (
      select 1 from public.transactions
      where user_id = 'd0c0f1d0-0000-4000-8000-000000000001'
    )
  ),
  today as (
    select (now() at time zone 'America/Mexico_City')::date as d
  ),
  days as (
    select gs::date as d, (row_number() over (order by gs))::int as n
    from today,
      generate_series(
        (date_trunc('month', today.d) - interval '5 months')::date,
        today.d,
        interval '1 day'
      ) as gs
  ),
  -- Quincena: sueldo los días 1 y 16 en Débito.
  income as (
    select
      'd0c0f1d0-0000-4000-8000-0000000000a2'::uuid as account_id,
      'd0c0f1d0-0000-4000-8000-0000000000c7'::uuid as category_id,
      1450000::bigint as amount_cents,
      'income' as kind,
      days.d + time '09:00' as local_ts,
      'Quincena' as note
    from days
    where extract(day from days.d) in (1, 16)
    union all
    -- Extras ocasionales (cada ~3 semanas).
    select
      'd0c0f1d0-0000-4000-8000-0000000000a1'::uuid,
      'd0c0f1d0-0000-4000-8000-0000000000c8'::uuid,
      (80000 + (days.n * 7919) % 120000)::bigint,
      'income',
      days.d + time '18:30',
      'Venta de cosas usadas'
    from days
    where days.n % 21 = 10
  ),
  -- Gastos diarios: 1 a 3 por día, rubro, cuenta y monto variados.
  expense as (
    select
      case (days.n + slot) % 3
        when 0 then 'd0c0f1d0-0000-4000-8000-0000000000a1'::uuid
        when 1 then 'd0c0f1d0-0000-4000-8000-0000000000a2'::uuid
        else 'd0c0f1d0-0000-4000-8000-0000000000a3'::uuid
      end as account_id,
      cat.id as category_id,
      (cat.min_cents + ((days.n * 37 + slot * 101) * 7919) % cat.spread_cents)::bigint as amount_cents,
      'expense' as kind,
      days.d + make_interval(hours => 8 + slot * 5, mins => (days.n * 13 + slot * 7) % 60) as local_ts,
      cat.note
    from days
    cross join generate_series(0, 2) as slot
    join (
      values
        (0, 'd0c0f1d0-0000-4000-8000-0000000000c1'::uuid, 4500, 25000, 'Comida corrida'),
        (1, 'd0c0f1d0-0000-4000-8000-0000000000c2'::uuid, 1100, 9000, 'Metro y camión'),
        (2, 'd0c0f1d0-0000-4000-8000-0000000000c3'::uuid, 25000, 120000, 'Súper de la semana'),
        (3, 'd0c0f1d0-0000-4000-8000-0000000000c4'::uuid, 20000, 90000, 'Servicios de la casa'),
        (4, 'd0c0f1d0-0000-4000-8000-0000000000c5'::uuid, 8000, 60000, 'Cine con amigos'),
        (5, 'd0c0f1d0-0000-4000-8000-0000000000c6'::uuid, 6000, 50000, 'Farmacia')
    ) as cat (idx, id, min_cents, spread_cents, note)
      on cat.idx = case
        -- Comida casi diario; Transporte entre semana; el resto rota.
        when slot = 0 then 0
        when slot = 1 then 1
        else 2 + (days.n % 4)
      end
    where slot = 0
      or (slot = 1 and extract(isodow from days.d) between 1 and 5)
      or (slot = 2 and days.n % 3 = 0)
  ),
  all_rows as (
    select * from income
    union all
    select * from expense
  )
insert into public.transactions (
  user_id, account_id, category_id, amount_cents, kind, occurred_at, note, source
)
select
  demo.user_id,
  all_rows.account_id,
  all_rows.category_id,
  all_rows.amount_cents,
  all_rows.kind,
  all_rows.local_ts at time zone 'America/Mexico_City',
  all_rows.note,
  -- Algunos gastos simulan capturas del Atajo iOS.
  case when all_rows.kind = 'expense' and extract(day from all_rows.local_ts) % 5 = 0
    then 'api' else 'web' end
from demo, all_rows
-- Nada en el futuro (hoy solo hasta la hora actual).
where all_rows.local_ts at time zone 'America/Mexico_City' <= now();

commit;

-- ---------------------------------------------------------------------------
-- F3 · Hábitos del demo (bloque aparte: no toca lo anterior).
-- Racha hasta ayer: Cocinar 5, Caminar 12, Leer 0, Registrar 3. Hoy: Cocinar y Caminar.
-- Logs deterministas de los últimos 90 días (n = días antes de hoy, 1 = ayer).
-- ---------------------------------------------------------------------------
begin;

insert into public.habits (id, user_id, name, active, sort_order, created_at)
select v.id, 'd0c0f1d0-0000-4000-8000-000000000001', v.name, v.active, v.sort_order,
  (now() at time zone 'America/Mexico_City')::date::timestamp at time zone 'America/Mexico_City'
    - interval '100 days'
from (values
  ('d0c0f1d0-0000-4000-8000-0000000000e1'::uuid, 'Cocinar en casa', true, 0),
  ('d0c0f1d0-0000-4000-8000-0000000000e2'::uuid, 'Caminar 30 min', true, 1),
  ('d0c0f1d0-0000-4000-8000-0000000000e3'::uuid, 'Leer 20 min', true, 2),
  ('d0c0f1d0-0000-4000-8000-0000000000e4'::uuid, 'Registrar gastos', true, 3),
  ('d0c0f1d0-0000-4000-8000-0000000000e5'::uuid, 'Meditar 10 min', false, 4)
) as v (id, name, active, sort_order)
on conflict do nothing;

insert into public.habit_categories (habit_id, category_id, user_id)
select v.habit_id, v.category_id, 'd0c0f1d0-0000-4000-8000-000000000001'
from (values
  ('d0c0f1d0-0000-4000-8000-0000000000e1'::uuid, 'd0c0f1d0-0000-4000-8000-0000000000c1'::uuid),
  ('d0c0f1d0-0000-4000-8000-0000000000e2'::uuid, 'd0c0f1d0-0000-4000-8000-0000000000c2'::uuid)
) as v (habit_id, category_id)
on conflict do nothing;

insert into public.habit_logs (habit_id, user_id, date, done)
select h.id, 'd0c0f1d0-0000-4000-8000-000000000001',
  (now() at time zone 'America/Mexico_City')::date - d.n, true
from public.habits h
cross join generate_series(0, 90) as d (n)
where h.user_id = 'd0c0f1d0-0000-4000-8000-000000000001'
  and case h.id
    -- Cocinar: racha de 5, hueco en n = 6, después casi siempre salvo cada 3.º día.
    when 'd0c0f1d0-0000-4000-8000-0000000000e1' then
      d.n <= 5 or (d.n > 6 and d.n % 3 <> 0)
    -- Caminar: racha de 12, hueco en n = 13, después días pares.
    when 'd0c0f1d0-0000-4000-8000-0000000000e2' then
      d.n <= 12 or (d.n > 13 and d.n % 2 = 0)
    -- Leer: ayer no (racha 0); antes, salvo cada 4.º día.
    when 'd0c0f1d0-0000-4000-8000-0000000000e3' then
      d.n >= 2 and d.n % 4 <> 0
    -- Registrar: racha de 3, hueco en n = 4, después salvo cada 5.º día.
    when 'd0c0f1d0-0000-4000-8000-0000000000e4' then
      (d.n between 1 and 3) or (d.n > 4 and d.n % 5 <> 0)
    -- Meditar (inactivo): algo de historia.
    else d.n >= 1 and d.n % 3 = 0
  end
  -- Hoy (n = 0): solo Cocinar y Caminar.
  and (d.n >= 1 or h.id in (
    'd0c0f1d0-0000-4000-8000-0000000000e1', 'd0c0f1d0-0000-4000-8000-0000000000e2'))
on conflict do nothing;

commit;

-- ---------------------------------------------------------------------------
-- F4 · Presupuestos y metas del demo (bloque aparte: no toca lo anterior).
-- Comida queda excedida (~115%) y Transporte cerca (~88%) según el gasto real de la
-- quincena actual (o la anterior si va en 0). Casa solo tiene límite mensual.
-- Aportes: días 2 y 17 de las 6 quincenas cerradas más recientes.
-- ---------------------------------------------------------------------------
begin;

with cur as (
  select case when extract(day from d) <= 15
    then date_trunc('month', d)::date
    else (date_trunc('month', d) + interval '15 days')::date end as s
  from (select (now() at time zone 'America/Mexico_City')::date as d) t
),
bounds as (
  select s as cur_start,
    case when extract(day from s) = 16
      then date_trunc('month', s)::date
      else (date_trunc('month', s) - interval '1 month' + interval '15 days')::date end as prev_start
  from cur
),
spent as (
  select c.id as category_id,
    coalesce(sum(t.amount_cents) filter (
      where (t.occurred_at at time zone 'America/Mexico_City')::date >= b.cur_start), 0) as cur_spent,
    coalesce(sum(t.amount_cents) filter (
      where (t.occurred_at at time zone 'America/Mexico_City')::date >= b.prev_start
        and (t.occurred_at at time zone 'America/Mexico_City')::date < b.cur_start), 0) as prev_spent
  from (values
    ('d0c0f1d0-0000-4000-8000-0000000000c1'::uuid),
    ('d0c0f1d0-0000-4000-8000-0000000000c2'::uuid)) as c (id)
  cross join bounds b
  left join public.transactions t
    on t.category_id = c.id
    and t.user_id = 'd0c0f1d0-0000-4000-8000-000000000001'
    and t.kind = 'expense'
  group by c.id
),
base as (
  select category_id,
    case when cur_spent > 0 then cur_spent else prev_spent end as base_cents
  from spent
)
insert into public.budgets (user_id, category_id, period_type, limit_cents)
select 'd0c0f1d0-0000-4000-8000-000000000001', v.category_id, v.period_type, v.limit_cents
from (
  select category_id, 'quincena'::text as period_type,
    greatest(round(base_cents * 100 / 115.0), 1)::bigint as limit_cents
  from base where category_id = 'd0c0f1d0-0000-4000-8000-0000000000c1'
  union all
  select category_id, 'quincena',
    greatest(round(base_cents * 100 / 88.0), 1)::bigint
  from base where category_id = 'd0c0f1d0-0000-4000-8000-0000000000c2'
  union all
  select 'd0c0f1d0-0000-4000-8000-0000000000c3'::uuid, 'quincena', 400000::bigint
  union all
  select 'd0c0f1d0-0000-4000-8000-0000000000c4'::uuid, 'mes', 600000::bigint
) as v (category_id, period_type, limit_cents)
on conflict do nothing;

insert into public.goals (id, user_id, name, target_cents, target_date, created_at)
select v.id, 'd0c0f1d0-0000-4000-8000-000000000001', v.name, v.target_cents,
  (now() at time zone 'America/Mexico_City')::date + v.days,
  (now() at time zone 'America/Mexico_City')::date::timestamp at time zone 'America/Mexico_City'
    - interval '100 days'
from (values
  ('d0c0f1d0-0000-4000-8000-0000000000f1'::uuid, 'Fondo de emergencia', 3000000, 300),
  ('d0c0f1d0-0000-4000-8000-0000000000f2'::uuid, 'Viaje a Oaxaca', 1000000, 90)
) as v (id, name, target_cents, days)
on conflict do nothing;

with cur as (
  select case when extract(day from d) <= 15
    then date_trunc('month', d)::date
    else (date_trunc('month', d) + interval '15 days')::date end as s
  from (select (now() at time zone 'America/Mexico_City')::date as d) t
),
days as (
  select gs::date as day
  from cur, generate_series(cur.s - 100, cur.s - 1, interval '1 day') as gs
  where extract(day from gs) in (2, 17)
  order by gs desc
  limit 6
)
insert into public.goal_contributions (user_id, goal_id, amount_cents, contributed_at)
select 'd0c0f1d0-0000-4000-8000-000000000001', g.id, g.amount_cents, days.day
from (values
  ('d0c0f1d0-0000-4000-8000-0000000000f1'::uuid, 160000),
  ('d0c0f1d0-0000-4000-8000-0000000000f2'::uuid, 50000)
) as g (id, amount_cents)
cross join days
where exists (select 1 from public.goals x where x.id = g.id)
  and not exists (select 1 from public.goal_contributions c where c.goal_id = g.id);

commit;
