-- F1 · Endurecimiento del esquema (pendientes de F0).
-- Seguro de correr una vez sobre una BD con datos (qa/prod): no borra datos.

-- ---------------------------------------------------------------------------
-- 1. Perfil al dar de alta un usuario (+ backfill de usuarios existentes).
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

insert into public.profiles (user_id) select id from auth.users on conflict do nothing;

-- ---------------------------------------------------------------------------
-- 2. Idempotencia por usuario (no global).
-- ---------------------------------------------------------------------------
alter table public.transactions
  drop constraint transactions_idempotency_key_key,
  add constraint transactions_user_idempotency_key unique (user_id, idempotency_key);

-- ---------------------------------------------------------------------------
-- 3. transactions.kind debe coincidir con categories.kind.
-- ---------------------------------------------------------------------------
create or replace function public.check_transaction_kind()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.kind is distinct from (
    select c.kind from public.categories c
    where c.id = new.category_id and c.user_id = new.user_id
  ) then
    raise exception 'transactions.kind must match categories.kind'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke execute on function public.check_transaction_kind() from public, anon;

create trigger transactions_check_kind
  before insert or update of kind, category_id on public.transactions
  for each row execute function public.check_transaction_kind();

-- ---------------------------------------------------------------------------
-- 4. Grants explícitos: anon sin acceso; authenticated con CRUD (RLS filtra).
-- ---------------------------------------------------------------------------
revoke all on table public.profiles, public.accounts, public.categories, public.transactions
  from anon;
grant select, insert, update, delete
  on table public.profiles, public.accounts, public.categories, public.transactions
  to authenticated;
grant all
  on table public.profiles, public.accounts, public.categories, public.transactions
  to service_role;

alter default privileges in schema public revoke all on tables from anon;
