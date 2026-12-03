-- Vales de despensa. Seguro de correr una vez sobre qa/prod: aditivo.
-- Tipo de cuenta 'voucher' con rubros permitidos (account_categories), validación de gastos
-- (trigger + Atajo) y saldo de vales.

-- ---------------------------------------------------------------------------
-- accounts.type acepta 'voucher'
-- ---------------------------------------------------------------------------
alter table public.accounts drop constraint accounts_type_check;
alter table public.accounts
  add constraint accounts_type_check check (type in ('cash', 'debit', 'credit', 'voucher'));

-- ---------------------------------------------------------------------------
-- account_categories: rubros de gasto permitidos en una cuenta de vales.
-- ---------------------------------------------------------------------------
create table public.account_categories (
  account_id uuid not null,
  category_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  primary key (account_id, category_id),
  foreign key (account_id, user_id) references public.accounts (id, user_id) on delete cascade,
  foreign key (category_id, user_id) references public.categories (id, user_id) on delete cascade
);

create index account_categories_category_id_idx on public.account_categories (category_id);

alter table public.account_categories enable row level security;

create policy "account_categories: solo el dueño" on public.account_categories
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on table public.account_categories from anon;
grant select, insert, update, delete on table public.account_categories to authenticated;
grant all on table public.account_categories to service_role;

-- ---------------------------------------------------------------------------
-- voucher_allowed_names: nombres de los rubros permitidos, ordenados (es) y unidos con ", ".
-- Lo comparten el trigger y capture_transaction para que el mensaje sea idéntico.
-- ---------------------------------------------------------------------------
create function public.voucher_allowed_names(p_account_id uuid)
returns text
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(string_agg(c.name, ', ' order by c.name collate "es-x-icu"), '')
  from public.account_categories ac
  join public.categories c on c.id = ac.category_id and c.user_id = ac.user_id
  where ac.account_id = p_account_id and not c.archived;
$$;

revoke execute on function public.voucher_allowed_names(uuid) from public, anon;
grant execute on function public.voucher_allowed_names(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Trigger: un gasto en una cuenta de vales solo puede ser de un rubro permitido.
-- Los ingresos a vales aceptan cualquier rubro de ingreso.
-- ---------------------------------------------------------------------------
create function public.check_voucher_category()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  -- Al editar solo se revalida si cambia cuenta, rubro o tipo: un gasto que quedó fuera de
  -- rubro (porque se desmarcó después) puede seguir cambiando nota o monto.
  if tg_op = 'UPDATE'
    and (new.account_id, new.category_id, new.kind) is not distinct from
        (old.account_id, old.category_id, old.kind)
  then
    return new;
  end if;
  if new.kind = 'expense'
    and exists (
      select 1 from public.accounts a
      where a.id = new.account_id and a.user_id = new.user_id and a.type = 'voucher'
    )
    and not exists (
      select 1 from public.account_categories ac
      join public.categories c on c.id = ac.category_id and c.user_id = ac.user_id
      where ac.account_id = new.account_id and ac.category_id = new.category_id
        and not c.archived
    )
  then
    raise exception '%', 'Vales solo para: ' || public.voucher_allowed_names(new.account_id) || '.'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke execute on function public.check_voucher_category() from public, anon;

create trigger transactions_check_voucher_category
  before insert or update of account_id, category_id, kind on public.transactions
  for each row execute function public.check_voucher_category();

-- ---------------------------------------------------------------------------
-- save_account: crea o edita una cuenta y reemplaza sus rubros permitidos.
-- Devuelve el id, o null si p_id no existe o no es del usuario (RLS).
-- ---------------------------------------------------------------------------
create function public.save_account(
  p_id uuid,
  p_name text,
  p_type text,
  p_initial_balance_cents bigint,
  p_category_ids uuid[]
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_ids uuid[] := coalesce(
    (select array_agg(distinct x) from unnest(p_category_ids) as x), '{}');
  v_id uuid;
begin
  if p_type = 'voucher' then
    if cardinality(v_ids) = 0 then
      raise exception 'las cuentas de vales necesitan al menos un rubro'
        using errcode = '22023';
    end if;
    if (
      select count(*) from public.categories c
      where c.id = any (v_ids) and c.kind = 'expense' and c.user_id = (select auth.uid())
    ) <> cardinality(v_ids) then
      raise exception 'los vales solo se vinculan a rubros de gasto'
        using errcode = '22023';
    end if;
  else
    v_ids := '{}';
  end if;

  if p_id is null then
    insert into public.accounts (name, type, initial_balance_cents)
    values (p_name, p_type, p_initial_balance_cents)
    returning id into v_id;
  else
    update public.accounts
    set name = p_name, type = p_type, initial_balance_cents = p_initial_balance_cents
    where id = p_id
    returning id into v_id;
    if v_id is null then
      return null;
    end if;
  end if;

  delete from public.account_categories ac
  where ac.account_id = v_id and ac.category_id <> all (v_ids);

  insert into public.account_categories (account_id, category_id)
  select v_id, unnest(v_ids)
  on conflict do nothing;

  return v_id;
end;
$$;

revoke execute on function public.save_account(uuid, text, text, bigint, uuid[]) from public, anon;
grant execute on function public.save_account(uuid, text, text, bigint, uuid[])
  to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- voucher_balance_cents: saldo total de las cuentas de vales activas del usuario.
-- ---------------------------------------------------------------------------
create function public.voucher_balance_cents()
returns bigint
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(sum(
    a.initial_balance_cents + coalesce((
      select sum(case when t.kind = 'income' then t.amount_cents else -t.amount_cents end)
      from public.transactions t
      where t.account_id = a.id and t.user_id = a.user_id
    ), 0)
  ), 0)::bigint
  from public.accounts a
  where a.type = 'voucher' and not a.archived and a.user_id = (select auth.uid());
$$;

revoke execute on function public.voucher_balance_cents() from public, anon;
grant execute on function public.voucher_balance_cents() to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- capture_transaction: igual que en 20261202090000_capture_account.sql, más el status
-- voucher_category (con los rubros permitidos ya unidos) antes del insert.
-- ---------------------------------------------------------------------------
create or replace function public.capture_transaction(
  p_token_hash text,
  p_amount_cents bigint,
  p_category text,
  p_note text,
  p_idempotency_key text,
  p_account text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token_id uuid;
  v_user_id uuid;
  v_hits int;
  v_category_id uuid;
  v_kind text;
  v_account_id uuid;
  v_account text := nullif(btrim(p_account), '');
  v_inserted_id uuid;
  v_row jsonb;
begin
  select t.id, t.user_id into v_token_id, v_user_id
  from public.api_tokens t
  where t.token_hash = p_token_hash and t.revoked_at is null;
  if v_token_id is null then
    return jsonb_build_object('status', 'unauthorized');
  end if;

  -- Rate limit: cuenta toda llamada autorizada (también duplicados).
  insert into public.api_token_hits as h (token_id, minute, hits)
  values (v_token_id, date_trunc('minute', now()), 1)
  on conflict (token_id, minute) do update set hits = h.hits + 1
  returning h.hits into v_hits;

  delete from public.api_token_hits
  where token_id = v_token_id and minute < now() - interval '1 hour';

  update public.api_tokens set last_used_at = now() where id = v_token_id;

  if v_hits > 30 then
    return jsonb_build_object('status', 'rate_limited');
  end if;

  -- Idempotencia: misma llave → misma respuesta, sin duplicar.
  select jsonb_build_object(
           'status', 'duplicate',
           'category_name', c.name,
           'amount_cents', tx.amount_cents,
           'kind', tx.kind,
           'account_name', a.name)
    into v_row
  from public.transactions tx
  join public.categories c on c.id = tx.category_id
  join public.accounts a on a.id = tx.account_id
  where tx.user_id = v_user_id and tx.idempotency_key = p_idempotency_key;
  if v_row is not null then
    return v_row;
  end if;

  if p_amount_cents is null or p_amount_cents <= 0 or p_amount_cents > 10000000 then
    return jsonb_build_object('status', 'invalid_amount');
  end if;

  select c.id, c.kind into v_category_id, v_kind
  from public.categories c
  where c.user_id = v_user_id
    and not c.archived
    and lower(c.name) = lower(btrim(p_category))
  order by c.created_at
  limit 1;
  if v_category_id is null then
    return jsonb_build_object('status', 'unknown_category');
  end if;

  if v_account is not null then
    -- Cuenta elegida en el Atajo: por nombre, sin distinguir mayúsculas.
    select a.id into v_account_id
    from public.accounts a
    where a.user_id = v_user_id
      and not a.archived
      and lower(a.name) = lower(v_account)
    order by a.created_at
    limit 1;
    if v_account_id is null then
      return jsonb_build_object('status', 'unknown_account');
    end if;
  else
    select a.id into v_account_id
    from public.profiles p
    join public.accounts a on a.id = p.default_account_id and a.user_id = p.user_id
    where p.user_id = v_user_id and not a.archived;
    if v_account_id is null then
      return jsonb_build_object('status', 'no_default_account');
    end if;
  end if;

  -- Cuenta de vales: el gasto debe ser de un rubro permitido (mismo texto que el trigger).
  if v_kind = 'expense'
    and exists (
      select 1 from public.accounts a where a.id = v_account_id and a.type = 'voucher'
    )
    and not exists (
      select 1 from public.account_categories ac
      where ac.account_id = v_account_id and ac.category_id = v_category_id
    )
  then
    return jsonb_build_object(
      'status', 'voucher_category',
      'allowed', public.voucher_allowed_names(v_account_id));
  end if;

  insert into public.transactions
    (user_id, account_id, category_id, amount_cents, kind, occurred_at, note, source, idempotency_key)
  values
    (v_user_id, v_account_id, v_category_id, p_amount_cents, v_kind, now(), p_note, 'api',
     p_idempotency_key)
  on conflict (user_id, idempotency_key) do nothing
  returning id into v_inserted_id;

  -- Relee: si otra llamada con la misma llave ganó la carrera, devuelve su fila.
  select jsonb_build_object(
           'status', case when v_inserted_id is null then 'duplicate' else 'ok' end,
           'category_name', c.name,
           'amount_cents', tx.amount_cents,
           'kind', tx.kind,
           'account_name', a.name)
    into v_row
  from public.transactions tx
  join public.categories c on c.id = tx.category_id
  join public.accounts a on a.id = tx.account_id
  where tx.user_id = v_user_id and tx.idempotency_key = p_idempotency_key;

  return v_row;
end;
$$;

revoke execute on function public.capture_transaction(text, bigint, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.capture_transaction(text, bigint, text, text, text, text)
  to service_role;
