-- Semilla solo para local/CI (db reset): usuario prefs de las pruebas e2e.
-- NO va en seed.sql: el job qa corre seed.sql y esta contraseña es pública.
begin;
-- Sin datos iniciales del trigger handle_new_user: este seed trae los suyos.
set local duckfi.skip_defaults = 'on';

-- ---------------------------------------------------------------------------
-- Usuario prefs: prefs@duckfi.test / prefs-duckfi-local. Lo usan las pruebas e2e
-- que mutan perfil o ui_prefs (el demo queda de solo lectura). Sin movimientos.
-- ---------------------------------------------------------------------------
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  email_change_token_current, phone_change, phone_change_token, reauthentication_token
) values (
  '00000000-0000-0000-0000-000000000000',
  'd0c0f1d0-0000-4000-8000-000000000002',
  'authenticated', 'authenticated', 'prefs@duckfi.test',
  extensions.crypt('prefs-duckfi-local', extensions.gen_salt('bf')),
  now(),
  '{"provider":"email","providers":["email"]}',
  '{"display_name":"Prefs"}',
  now(), now(),
  '', '', '', '', '', '', '', ''
) on conflict (id) do nothing;

insert into auth.identities (
  id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
) values (
  'd0c0f1d0-0000-4000-8000-000000000002',
  'd0c0f1d0-0000-4000-8000-000000000002',
  'd0c0f1d0-0000-4000-8000-000000000002',
  'email',
  '{"sub":"d0c0f1d0-0000-4000-8000-000000000002","email":"prefs@duckfi.test","email_verified":true}',
  now(), now(), now()
) on conflict do nothing;

insert into public.accounts (id, user_id, name, type, initial_balance_cents) values
  ('d0c0f1d0-0000-4000-8000-0000000000b1', 'd0c0f1d0-0000-4000-8000-000000000002', 'Débito', 'debit', 0)
on conflict (id) do nothing;

insert into public.categories (id, user_id, name, kind, color_index, icon) values
  ('d0c0f1d0-0000-4000-8000-0000000000d1', 'd0c0f1d0-0000-4000-8000-000000000002', 'Comida', 'expense', 0, 'utensils'),
  ('d0c0f1d0-0000-4000-8000-0000000000d2', 'd0c0f1d0-0000-4000-8000-000000000002', 'Sueldo', 'income', 1, 'briefcase')
on conflict (id) do nothing;

insert into public.profiles (user_id, display_name, default_account_id, private_on_open, period_budget_cents, onboarded_at) values
  ('d0c0f1d0-0000-4000-8000-000000000002', 'Prefs', 'd0c0f1d0-0000-4000-8000-0000000000b1', false, 600000, now())
on conflict (user_id) do update set
  onboarded_at = coalesce(public.profiles.onboarded_at, excluded.onboarded_at),
  display_name = excluded.display_name,
  default_account_id = excluded.default_account_id,
  private_on_open = excluded.private_on_open,
  period_budget_cents = excluded.period_budget_cents;

-- ---------------------------------------------------------------------------
-- Usuario vales: vales@duckfi.test / prefs-duckfi-local. Cuenta de vales con rubros
-- permitidos Comida/Súper/Salidas y movimientos de la quincena en curso (occurred_at = now()).
-- ---------------------------------------------------------------------------
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  email_change_token_current, phone_change, phone_change_token, reauthentication_token
) values (
  '00000000-0000-0000-0000-000000000000',
  'd0c0f1d0-0000-4000-8000-000000000003',
  'authenticated', 'authenticated', 'vales@duckfi.test',
  extensions.crypt('prefs-duckfi-local', extensions.gen_salt('bf')),
  now(),
  '{"provider":"email","providers":["email"]}',
  '{"display_name":"Vales"}',
  now(), now(),
  '', '', '', '', '', '', '', ''
) on conflict (id) do nothing;

insert into auth.identities (
  id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
) values (
  'd0c0f1d0-0000-4000-8000-000000000003',
  'd0c0f1d0-0000-4000-8000-000000000003',
  'd0c0f1d0-0000-4000-8000-000000000003',
  'email',
  '{"sub":"d0c0f1d0-0000-4000-8000-000000000003","email":"vales@duckfi.test","email_verified":true}',
  now(), now(), now()
) on conflict do nothing;

insert into public.accounts (id, user_id, name, type, initial_balance_cents, monthly_amount_cents, renewal_day) values
  ('d0c0f1d0-0000-4000-8000-000000000101', 'd0c0f1d0-0000-4000-8000-000000000003', 'Débito', 'debit', 0, null, null),
  ('d0c0f1d0-0000-4000-8000-000000000102', 'd0c0f1d0-0000-4000-8000-000000000003', 'Vales', 'voucher', 0, 200000, 1)
on conflict (id) do nothing;

insert into public.categories (id, user_id, name, kind, color_index, icon) values
  ('d0c0f1d0-0000-4000-8000-000000000111', 'd0c0f1d0-0000-4000-8000-000000000003', 'Comida', 'expense', 0, 'utensils'),
  ('d0c0f1d0-0000-4000-8000-000000000112', 'd0c0f1d0-0000-4000-8000-000000000003', 'Súper', 'expense', 1, 'shopping-cart'),
  ('d0c0f1d0-0000-4000-8000-000000000113', 'd0c0f1d0-0000-4000-8000-000000000003', 'Salidas', 'expense', 2, 'beer'),
  ('d0c0f1d0-0000-4000-8000-000000000114', 'd0c0f1d0-0000-4000-8000-000000000003', 'Transporte', 'expense', 3, 'bus'),
  ('d0c0f1d0-0000-4000-8000-000000000115', 'd0c0f1d0-0000-4000-8000-000000000003', 'Sueldo', 'income', 4, 'briefcase'),
  ('d0c0f1d0-0000-4000-8000-000000000116', 'd0c0f1d0-0000-4000-8000-000000000003', 'Vales de despensa', 'income', 5, 'ticket')
on conflict (id) do nothing;

insert into public.account_categories (account_id, category_id, user_id) values
  ('d0c0f1d0-0000-4000-8000-000000000102', 'd0c0f1d0-0000-4000-8000-000000000111', 'd0c0f1d0-0000-4000-8000-000000000003'),
  ('d0c0f1d0-0000-4000-8000-000000000102', 'd0c0f1d0-0000-4000-8000-000000000112', 'd0c0f1d0-0000-4000-8000-000000000003'),
  ('d0c0f1d0-0000-4000-8000-000000000102', 'd0c0f1d0-0000-4000-8000-000000000113', 'd0c0f1d0-0000-4000-8000-000000000003')
on conflict do nothing;

insert into public.profiles (user_id, display_name, default_account_id, private_on_open, onboarded_at) values
  ('d0c0f1d0-0000-4000-8000-000000000003', 'Vales', 'd0c0f1d0-0000-4000-8000-000000000101', false, now())
on conflict (user_id) do update set
  onboarded_at = coalesce(public.profiles.onboarded_at, excluded.onboarded_at),
  display_name = excluded.display_name,
  default_account_id = excluded.default_account_id,
  private_on_open = excluded.private_on_open;

insert into public.transactions (id, user_id, account_id, category_id, amount_cents, kind, occurred_at) values
  ('d0c0f1d0-0000-4000-8000-000000000121', 'd0c0f1d0-0000-4000-8000-000000000003', 'd0c0f1d0-0000-4000-8000-000000000101', 'd0c0f1d0-0000-4000-8000-000000000115', 1000000, 'income', now()),
  ('d0c0f1d0-0000-4000-8000-000000000122', 'd0c0f1d0-0000-4000-8000-000000000003', 'd0c0f1d0-0000-4000-8000-000000000102', 'd0c0f1d0-0000-4000-8000-000000000116', 200000, 'income', now()),
  ('d0c0f1d0-0000-4000-8000-000000000123', 'd0c0f1d0-0000-4000-8000-000000000003', 'd0c0f1d0-0000-4000-8000-000000000102', 'd0c0f1d0-0000-4000-8000-000000000111', 30000, 'expense', now()),
  ('d0c0f1d0-0000-4000-8000-000000000124', 'd0c0f1d0-0000-4000-8000-000000000003', 'd0c0f1d0-0000-4000-8000-000000000101', 'd0c0f1d0-0000-4000-8000-000000000111', 15000, 'expense', now()),
  ('d0c0f1d0-0000-4000-8000-000000000125', 'd0c0f1d0-0000-4000-8000-000000000003', 'd0c0f1d0-0000-4000-8000-000000000101', 'd0c0f1d0-0000-4000-8000-000000000114', 10000, 'expense', now())
on conflict (id) do nothing;

insert into public.budgets (id, user_id, category_id, period_type, limit_cents) values
  ('d0c0f1d0-0000-4000-8000-000000000131', 'd0c0f1d0-0000-4000-8000-000000000003', 'd0c0f1d0-0000-4000-8000-000000000111', 'quincena', 100000),
  ('d0c0f1d0-0000-4000-8000-000000000132', 'd0c0f1d0-0000-4000-8000-000000000003', 'd0c0f1d0-0000-4000-8000-000000000114', 'quincena', 50000)
on conflict (id) do nothing;

-- BEGIN pagos
-- ---------------------------------------------------------------------------
-- Usuario pagos: pagos@duckfi.test / prefs-duckfi-local. Pagos programados para
-- pagos.spec.ts, que es el ÚNICO que lo muta (paga, salta y crea pagos). Fechas relativas
-- a hoy en CDMX. Efectivo (default) y Débito; rubros Comida/Otros/Suscripciones/Sueldo;
-- presupuesto de la quincena $10,000.
--   Netflix        suscripción manual, hoy, pending $199
--   Spotify        suscripción automática, en 3 días, sin ocurrencia aún
--   Tele Liverpool MSI $12,000 a 12 meses, 3 hechos antes, manual, pending vencida hace 2 días
--   Sueldo         automático días 15 y 31, ya anotado hoy (movimiento scheduled + ocurrencia paid)
-- ---------------------------------------------------------------------------
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  email_change_token_current, phone_change, phone_change_token, reauthentication_token
) values (
  '00000000-0000-0000-0000-000000000000',
  'd0c0f1d0-0000-4000-8000-000000000004',
  'authenticated', 'authenticated', 'pagos@duckfi.test',
  extensions.crypt('prefs-duckfi-local', extensions.gen_salt('bf')),
  now(),
  '{"provider":"email","providers":["email"]}',
  '{"display_name":"Pagos"}',
  now(), now(),
  '', '', '', '', '', '', '', ''
) on conflict (id) do nothing;

insert into auth.identities (
  id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
) values (
  'd0c0f1d0-0000-4000-8000-000000000004',
  'd0c0f1d0-0000-4000-8000-000000000004',
  'd0c0f1d0-0000-4000-8000-000000000004',
  'email',
  '{"sub":"d0c0f1d0-0000-4000-8000-000000000004","email":"pagos@duckfi.test","email_verified":true}',
  now(), now(), now()
) on conflict do nothing;

insert into public.accounts (id, user_id, name, type, initial_balance_cents) values
  ('d0c0f1d0-0000-4000-8000-000000000201', 'd0c0f1d0-0000-4000-8000-000000000004', 'Efectivo', 'cash', 0),
  ('d0c0f1d0-0000-4000-8000-000000000202', 'd0c0f1d0-0000-4000-8000-000000000004', 'Débito', 'debit', 0)
on conflict (id) do nothing;

insert into public.categories (id, user_id, name, kind, color_index, icon) values
  ('d0c0f1d0-0000-4000-8000-000000000211', 'd0c0f1d0-0000-4000-8000-000000000004', 'Comida', 'expense', 0, 'utensils'),
  ('d0c0f1d0-0000-4000-8000-000000000212', 'd0c0f1d0-0000-4000-8000-000000000004', 'Otros', 'expense', 1, 'tag'),
  ('d0c0f1d0-0000-4000-8000-000000000213', 'd0c0f1d0-0000-4000-8000-000000000004', 'Suscripciones', 'expense', 2, 'repeat'),
  ('d0c0f1d0-0000-4000-8000-000000000214', 'd0c0f1d0-0000-4000-8000-000000000004', 'Sueldo', 'income', 3, 'briefcase')
on conflict (id) do nothing;

insert into public.profiles (user_id, display_name, default_account_id, private_on_open, period_budget_cents, onboarded_at) values
  ('d0c0f1d0-0000-4000-8000-000000000004', 'Pagos', 'd0c0f1d0-0000-4000-8000-000000000201', false, 1000000, now())
on conflict (user_id) do update set
  onboarded_at = coalesce(public.profiles.onboarded_at, excluded.onboarded_at),
  display_name = excluded.display_name,
  default_account_id = excluded.default_account_id,
  private_on_open = excluded.private_on_open,
  period_budget_cents = excluded.period_budget_cents;

do $$
declare
  v_today date := (now() at time zone 'America/Mexico_City')::date;
  v_user constant uuid := 'd0c0f1d0-0000-4000-8000-000000000004';
begin
  insert into public.scheduled_payments
    (id, user_id, kind, type, name, amount_cents, days, account_id, category_id, mode, status,
     starts_on, generated_through, installments_total, installments_paid_before, total_cents)
  values
    ('d0c0f1d0-0000-4000-8000-000000000221', v_user, 'expense', 'subscription', 'Netflix', 19900,
     array[extract(day from v_today)::smallint], 'd0c0f1d0-0000-4000-8000-000000000201',
     'd0c0f1d0-0000-4000-8000-000000000213', 'manual', 'active', v_today - 30, v_today, null, null, null),
    ('d0c0f1d0-0000-4000-8000-000000000222', v_user, 'expense', 'subscription', 'Spotify', 11500,
     array[extract(day from v_today + 3)::smallint], 'd0c0f1d0-0000-4000-8000-000000000202',
     'd0c0f1d0-0000-4000-8000-000000000213', 'auto', 'active', v_today - 30, v_today, null, null, null),
    ('d0c0f1d0-0000-4000-8000-000000000223', v_user, 'expense', 'installment', 'Tele Liverpool', 100000,
     array[extract(day from v_today - 2)::smallint], 'd0c0f1d0-0000-4000-8000-000000000202',
     'd0c0f1d0-0000-4000-8000-000000000212', 'manual', 'active', v_today - 90, v_today, 12, 3, 1200000),
    ('d0c0f1d0-0000-4000-8000-000000000224', v_user, 'income', 'salary', 'Sueldo', 1000000,
     array[15, 31]::smallint[], 'd0c0f1d0-0000-4000-8000-000000000202',
     'd0c0f1d0-0000-4000-8000-000000000214', 'auto', 'active', v_today - 30, v_today, null, null, null)
  on conflict (id) do nothing;

  insert into public.transactions
    (id, user_id, account_id, category_id, amount_cents, kind, occurred_at, note, source, idempotency_key)
  values
    ('d0c0f1d0-0000-4000-8000-000000000231', v_user, 'd0c0f1d0-0000-4000-8000-000000000202',
     'd0c0f1d0-0000-4000-8000-000000000214', 1000000, 'income',
     (v_today + time '09:00') at time zone 'America/Mexico_City', 'Sueldo', 'scheduled',
     'sched:d0c0f1d0-0000-4000-8000-000000000243')
  on conflict (id) do nothing;

  insert into public.scheduled_occurrences
    (id, user_id, scheduled_payment_id, due_date, amount_cents, status, transaction_id)
  values
    ('d0c0f1d0-0000-4000-8000-000000000241', v_user, 'd0c0f1d0-0000-4000-8000-000000000221',
     v_today, 19900, 'pending', null),
    ('d0c0f1d0-0000-4000-8000-000000000242', v_user, 'd0c0f1d0-0000-4000-8000-000000000223',
     v_today - 2, 100000, 'pending', null),
    ('d0c0f1d0-0000-4000-8000-000000000243', v_user, 'd0c0f1d0-0000-4000-8000-000000000224',
     v_today, 1000000, 'paid', 'd0c0f1d0-0000-4000-8000-000000000231')
  on conflict (id) do nothing;
end $$;
-- END pagos

-- Código de invitación SOLO local/CI (este archivo no corre en qa): DUCKFI-LOCAL.
insert into public.invite_codes (code_hash, note)
values (encode(extensions.digest('DUCKFI-LOCAL', 'sha256'), 'hex'), 'solo local/CI')
on conflict (code_hash) do nothing;

commit;
