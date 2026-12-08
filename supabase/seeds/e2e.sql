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


-- Código de invitación SOLO local/CI (este archivo no corre en qa): DUCKFI-LOCAL.
insert into public.invite_codes (code_hash, note)
values (encode(extensions.digest('DUCKFI-LOCAL', 'sha256'), 'hex'), 'solo local/CI')
on conflict (code_hash) do nothing;

commit;
