-- Pagos programados (PR 2): RPC de acciones del usuario y trigger de borrado de movimiento.
-- Toda escritura de scheduled_payments / scheduled_occurrences pasa por aquí (security definer,
-- siempre filtrando por auth.uid()); la app solo tiene select en las tablas.
-- Errores estables (campo message): occurrence_not_found, occurrence_not_pending,
-- payment_not_found, payment_has_paid, start_in_past.

-- ---------------------------------------------------------------------------
-- save_scheduled_payment: alta (p_id null) o edición.
-- Edición: solo nombre, monto (no MSI), días, cuenta, rubro y modo; el resto se ignora.
-- ---------------------------------------------------------------------------
create function public.save_scheduled_payment(
  p_id uuid,
  p_name text,
  p_kind text,
  p_type text,
  p_amount_cents bigint,
  p_days smallint[],
  p_account_id uuid,
  p_category_id uuid,
  p_mode text,
  p_starts_on date,
  p_installments_total int,
  p_installments_paid_before int,
  p_total_cents bigint
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_today date := (now() at time zone 'America/Mexico_City')::date;
  v_starts date;
  v_amount bigint;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  if p_id is null then
    v_starts := coalesce(p_starts_on, v_today);
    if v_starts < v_today then
      raise exception 'start_in_past';
    end if;
    v_amount := case
      when p_type = 'installment' then p_total_cents / nullif(p_installments_total, 0)
      else p_amount_cents
    end;
    insert into public.scheduled_payments
      (user_id, kind, type, name, amount_cents, days, account_id, category_id, mode, starts_on,
       generated_through, installments_total, installments_paid_before, total_cents)
    values
      (v_uid, p_kind, p_type, p_name, v_amount, p_days, p_account_id, p_category_id,
       coalesce(p_mode, 'manual'), v_starts, greatest(v_starts - 1, v_today),
       p_installments_total, p_installments_paid_before, p_total_cents)
    returning id into v_id;
    return v_id;
  end if;

  update public.scheduled_payments sp
  set name = coalesce(p_name, sp.name),
      amount_cents = case
        when sp.type = 'installment' then sp.amount_cents
        else coalesce(p_amount_cents, sp.amount_cents)
      end,
      days = coalesce(p_days, sp.days),
      account_id = coalesce(p_account_id, sp.account_id),
      category_id = coalesce(p_category_id, sp.category_id),
      mode = coalesce(p_mode, sp.mode),
      -- Desde mañana para lo nuevo, pero sin perder el cobro de hoy si el cron aún no corre.
      generated_through = greatest(sp.generated_through, v_today - 1)
  where sp.id = p_id
    and sp.user_id = v_uid
    and sp.status in ('active', 'paused')
  returning sp.id into v_id;
  if v_id is null then
    raise exception 'payment_not_found';
  end if;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- pay_scheduled_occurrence: "Ya lo pagué". Bloquea la ocurrencia: el doble toque
-- (o dos llamadas en paralelo) crea un solo movimiento.
-- ---------------------------------------------------------------------------
create function public.pay_scheduled_occurrence(p_occurrence_id uuid, p_amount_cents bigint default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_occ public.scheduled_occurrences%rowtype;
  v_pay public.scheduled_payments%rowtype;
  v_amount bigint;
  v_tx uuid;
  v_done integer;
  v_pid uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  -- Orden de bloqueos: primero el pago y luego la ocurrencia, igual que
  -- cancelar, borrar y generar, para no caer en deadlock.
  select o.scheduled_payment_id into v_pid
  from public.scheduled_occurrences o
  where o.id = p_occurrence_id and o.user_id = v_uid;
  if not found then
    raise exception 'occurrence_not_found';
  end if;

  select * into v_pay
  from public.scheduled_payments sp
  where sp.id = v_pid and sp.user_id = v_uid
  for update;

  select * into v_occ
  from public.scheduled_occurrences o
  where o.id = p_occurrence_id and o.user_id = v_uid
  for update;
  if not found then
    raise exception 'occurrence_not_found';
  end if;
  if v_occ.status = 'paid' then
    return jsonb_build_object('status', 'already_paid', 'transaction_id', v_occ.transaction_id);
  end if;
  if v_occ.status <> 'pending' then
    raise exception 'occurrence_not_pending';
  end if;

  v_amount := coalesce(p_amount_cents, v_occ.amount_cents);
  if v_amount <= 0 then
    raise exception 'invalid_amount';
  end if;

  insert into public.transactions
    (user_id, account_id, category_id, amount_cents, kind, occurred_at, note, source, idempotency_key)
  values
    (v_uid, v_pay.account_id, v_pay.category_id, v_amount, v_pay.kind,
     (v_occ.due_date + time '09:00') at time zone 'America/Mexico_City', v_pay.name,
     'web', 'sched:' || v_occ.id)
  returning id into v_tx;

  update public.scheduled_occurrences
  set status = 'paid', transaction_id = v_tx
  where id = v_occ.id;

  if v_pay.type = 'installment' and v_pay.status = 'active' then
    select v_pay.installments_paid_before + count(*)
    into v_done
    from public.scheduled_occurrences o
    where o.scheduled_payment_id = v_pay.id and o.status = 'paid';
    if v_done >= v_pay.installments_total then
      update public.scheduled_payments set status = 'finished' where id = v_pay.id;
    end if;
  end if;

  return jsonb_build_object('status', 'paid', 'transaction_id', v_tx);
end;
$$;

-- ---------------------------------------------------------------------------
-- skip_scheduled_occurrence: "No este mes".
-- ---------------------------------------------------------------------------
create function public.skip_scheduled_occurrence(p_occurrence_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_status text;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  select o.status into v_status
  from public.scheduled_occurrences o
  where o.id = p_occurrence_id and o.user_id = v_uid
  for update;
  if not found then
    raise exception 'occurrence_not_found';
  end if;
  if v_status = 'paid' then
    raise exception 'occurrence_not_pending';
  end if;
  update public.scheduled_occurrences set status = 'skipped' where id = p_occurrence_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- pause / resume / cancel / delete
-- ---------------------------------------------------------------------------
create function public.pause_scheduled_payment(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  update public.scheduled_payments set status = 'paused'
  where id = p_id and user_id = v_uid and status = 'active';
  if not found then
    raise exception 'payment_not_found';
  end if;
end;
$$;

-- Reanudar empieza desde hoy: los días en pausa no se generan.
create function public.resume_scheduled_payment(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  update public.scheduled_payments
  -- Empieza desde hoy: los días en pausa no se generan, el de hoy sí.
  set status = 'active',
      generated_through = (now() at time zone 'America/Mexico_City')::date - 1
  where id = p_id and user_id = v_uid and status = 'paused';
  if not found then
    raise exception 'payment_not_found';
  end if;
end;
$$;

create function public.cancel_scheduled_payment(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  update public.scheduled_payments set status = 'cancelled'
  where id = p_id and user_id = v_uid and status in ('active', 'paused');
  if not found then
    raise exception 'payment_not_found';
  end if;
  update public.scheduled_occurrences set status = 'skipped'
  where scheduled_payment_id = p_id and user_id = v_uid and status = 'pending';
end;
$$;

create function public.delete_scheduled_payment(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_found uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  select sp.id into v_found
  from public.scheduled_payments sp
  where sp.id = p_id and sp.user_id = v_uid
  for update;
  if v_found is null then
    raise exception 'payment_not_found';
  end if;
  if exists (
    select 1 from public.scheduled_occurrences o
    where o.scheduled_payment_id = p_id and o.status = 'paid'
  ) then
    raise exception 'payment_has_paid';
  end if;
  delete from public.scheduled_payments where id = p_id and user_id = v_uid;
end;
$$;

-- ---------------------------------------------------------------------------
-- Permisos: solo usuarios con sesión.
-- ---------------------------------------------------------------------------
revoke execute on function public.save_scheduled_payment(uuid, text, text, text, bigint, smallint[], uuid, uuid, text, date, int, int, bigint) from public, anon;
revoke execute on function public.pay_scheduled_occurrence(uuid, bigint) from public, anon;
revoke execute on function public.skip_scheduled_occurrence(uuid) from public, anon;
revoke execute on function public.pause_scheduled_payment(uuid) from public, anon;
revoke execute on function public.resume_scheduled_payment(uuid) from public, anon;
revoke execute on function public.cancel_scheduled_payment(uuid) from public, anon;
revoke execute on function public.delete_scheduled_payment(uuid) from public, anon;

grant execute on function public.save_scheduled_payment(uuid, text, text, text, bigint, smallint[], uuid, uuid, text, date, int, int, bigint) to authenticated;
grant execute on function public.pay_scheduled_occurrence(uuid, bigint) to authenticated;
grant execute on function public.skip_scheduled_occurrence(uuid) to authenticated;
grant execute on function public.pause_scheduled_payment(uuid) to authenticated;
grant execute on function public.resume_scheduled_payment(uuid) to authenticated;
grant execute on function public.cancel_scheduled_payment(uuid) to authenticated;
grant execute on function public.delete_scheduled_payment(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Borrar un movimiento anotado por un pago programado: la ocurrencia pasa a skipped (el usuario
-- dijo que no hubo cobro) y un MSI `finished` vuelve a `active` (la deuda sigue). Es BEFORE DELETE
-- a propósito: el `on delete set null` de la FK corre después y no debe ganarle.
-- ---------------------------------------------------------------------------
create function public.scheduled_occurrences_on_transaction_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  with skipped as (
    update public.scheduled_occurrences
    set status = 'skipped', transaction_id = null
    where transaction_id = old.id and user_id = old.user_id
    returning scheduled_payment_id
  )
  update public.scheduled_payments sp
  set status = 'active'
  where sp.id in (select scheduled_payment_id from skipped)
    and sp.type = 'installment'
    and sp.status = 'finished';
  return old;
end;
$$;

revoke execute on function public.scheduled_occurrences_on_transaction_delete() from public, anon, authenticated;

create trigger scheduled_occurrences_on_transaction_delete
  before delete on public.transactions
  for each row execute function public.scheduled_occurrences_on_transaction_delete();
