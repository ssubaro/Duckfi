-- Semilla solo para local/CI (db reset): usuario prefs de las pruebas e2e.
-- NO va en seed.sql: el job qa corre seed.sql y esta contraseña es pública.
begin;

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

insert into public.profiles (user_id, display_name, default_account_id, private_on_open, period_budget_cents) values
  ('d0c0f1d0-0000-4000-8000-000000000002', 'Prefs', 'd0c0f1d0-0000-4000-8000-0000000000b1', false, 600000)
on conflict (user_id) do update set
  display_name = excluded.display_name,
  default_account_id = excluded.default_account_id,
  private_on_open = excluded.private_on_open,
  period_budget_cents = excluded.period_budget_cents;

commit;
