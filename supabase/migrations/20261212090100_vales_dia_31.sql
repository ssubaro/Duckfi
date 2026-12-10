-- Vales: el día de renovación acepta 1–31 (antes 1–28). En un mes sin ese día, la app usa el
-- último, igual que los pagos programados. No toca datos; los permisos de save_account se conservan.
alter table public.accounts
  drop constraint accounts_renewal_day_check,
  add constraint accounts_renewal_day_check check (renewal_day between 1 and 31);

create or replace function public.save_account(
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
    if p_renewal_day is null or p_renewal_day not between 1 and 31 then
      raise exception 'el día de renovación va del 1 al 31'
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
