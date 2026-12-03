-- Vales mensuales: la cuenta de vales tiene un monto mensual y un día de renovación en lugar
-- de un saldo acumulado. Seguro de correr una vez sobre qa/prod.

-- ---------------------------------------------------------------------------
-- Columnas nuevas (nulables mientras se rellenan las cuentas existentes).
-- ---------------------------------------------------------------------------
alter table public.accounts
  add column monthly_amount_cents bigint,
  add column renewal_day smallint check (renewal_day between 1 and 28);

-- backfill:start
-- Monto mensual = saldo inicial si es > 0; si no, el último ingreso de la cuenta; si no, 0.
-- Día de renovación 1. El saldo inicial pasa a 0 (los lados derechos usan los valores previos).
update public.accounts a
set monthly_amount_cents = case
      when a.initial_balance_cents > 0 then a.initial_balance_cents
      else coalesce((
        select t.amount_cents
        from public.transactions t
        where t.account_id = a.id and t.user_id = a.user_id and t.kind = 'income'
        order by t.occurred_at desc, t.created_at desc
        limit 1
      ), 0)
    end,
    renewal_day = 1,
    initial_balance_cents = 0
where a.type = 'voucher' and a.monthly_amount_cents is null;
-- backfill:end

alter table public.accounts
  add constraint accounts_voucher_monthly_check
  check (type <> 'voucher' or (monthly_amount_cents is not null and renewal_day is not null));

-- ---------------------------------------------------------------------------
-- save_account: ahora con monto mensual y día de renovación (solo vales).
-- ---------------------------------------------------------------------------
drop function public.save_account(uuid, text, text, bigint, uuid[]);

create function public.save_account(
  p_id uuid,
  p_name text,
  p_type text,
  p_initial_balance_cents bigint,
  p_category_ids uuid[],
  p_monthly_amount_cents bigint,
  p_renewal_day smallint
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_ids uuid[] := coalesce(
    (select array_agg(distinct x) from unnest(p_category_ids) as x), '{}');
  v_initial bigint := p_initial_balance_cents;
  v_monthly bigint := null;
  v_day smallint := null;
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
    if p_monthly_amount_cents is null or p_monthly_amount_cents <= 0 then
      raise exception 'las cuentas de vales necesitan un monto mensual mayor a 0'
        using errcode = '22023';
    end if;
    if p_renewal_day is null or p_renewal_day not between 1 and 28 then
      raise exception 'el día de renovación va del 1 al 28'
        using errcode = '22023';
    end if;
    v_initial := 0;
    v_monthly := p_monthly_amount_cents;
    v_day := p_renewal_day;
  else
    v_ids := '{}';
  end if;

  if p_id is null then
    insert into public.accounts
      (name, type, initial_balance_cents, monthly_amount_cents, renewal_day)
    values (p_name, p_type, v_initial, v_monthly, v_day)
    returning id into v_id;
  else
    update public.accounts
    set name = p_name, type = p_type, initial_balance_cents = v_initial,
        monthly_amount_cents = v_monthly, renewal_day = v_day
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

revoke execute on function public.save_account(uuid, text, text, bigint, uuid[], bigint, smallint)
  from public, anon;
grant execute on function public.save_account(uuid, text, text, bigint, uuid[], bigint, smallint)
  to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- El saldo acumulado de vales deja de existir.
-- ---------------------------------------------------------------------------
drop function public.voucher_balance_cents();
