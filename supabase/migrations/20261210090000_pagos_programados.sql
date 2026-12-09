-- Pagos programados (PR 2): scheduled_payments, scheduled_occurrences, generación idempotente
-- y cron diario. La app solo LEE estas tablas; toda escritura pasa por RPC (migración siguiente).

-- ---------------------------------------------------------------------------
-- transactions: nuevo origen 'scheduled' y destino de FK compuesta (id, user_id)
-- ---------------------------------------------------------------------------
alter table public.transactions
  drop constraint transactions_source_check,
  add constraint transactions_source_check check (source in ('web', 'api', 'scheduled')),
  add constraint transactions_id_user_id_key unique (id, user_id);

-- ---------------------------------------------------------------------------
-- scheduled_payments
-- ---------------------------------------------------------------------------
create table public.scheduled_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('income', 'expense')),
  type text not null check (type in ('salary', 'subscription', 'installment', 'other')),
  name text not null check (char_length(name) between 1 and 60),
  amount_cents bigint not null check (amount_cents between 1 and 100000000),
  days smallint[] not null check (
    cardinality(days) between 1 and 2
    and days <@ array[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31]::smallint[]
    and (cardinality(days) = 1 or days[1] < days[2])
  ),
  account_id uuid not null,
  category_id uuid not null,
  mode text not null default 'manual' check (mode in ('auto', 'manual')),
  status text not null default 'active' check (status in ('active', 'paused', 'cancelled', 'finished')),
  starts_on date not null default (now() at time zone 'America/Mexico_City')::date,
  -- Cursor: última fecha ya generada. La generación avanza desde aquí.
  generated_through date not null,
  installments_total int,
  installments_paid_before int,
  total_cents bigint,
  created_at timestamptz not null default now(),
  foreign key (account_id, user_id) references public.accounts (id, user_id) on delete restrict,
  foreign key (category_id, user_id) references public.categories (id, user_id) on delete restrict,
  unique (id, user_id),
  check (type <> 'salary' or kind = 'income'),
  check (type not in ('subscription', 'installment') or kind = 'expense'),
  check (
    (type = 'installment'
      and installments_total is not null and total_cents is not null
      and installments_paid_before is not null
      and installments_total between 2 and 60
      and total_cents between 1 and 1000000000
      and installments_paid_before between 0 and installments_total - 1
      and cardinality(days) = 1)
    or (type <> 'installment'
      and installments_total is null
      and installments_paid_before is null
      and total_cents is null)
  )
);

create index scheduled_payments_user_status_idx on public.scheduled_payments (user_id, status);
create index scheduled_payments_account_id_idx on public.scheduled_payments (account_id);
create index scheduled_payments_category_id_idx on public.scheduled_payments (category_id);

-- Mismas validaciones que transactions: rubro del mismo tipo y rubros permitidos en Vales.
create trigger scheduled_payments_check_kind
  before insert or update of category_id, kind on public.scheduled_payments
  for each row execute function public.check_transaction_kind();

create trigger scheduled_payments_check_voucher_category
  before insert or update of account_id, category_id, kind on public.scheduled_payments
  for each row execute function public.check_voucher_category();

-- ---------------------------------------------------------------------------
-- scheduled_occurrences
-- ---------------------------------------------------------------------------
create table public.scheduled_occurrences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  scheduled_payment_id uuid not null,
  due_date date not null,
  amount_cents bigint not null check (amount_cents >= 0),
  status text not null default 'pending' check (status in ('pending', 'paid', 'skipped')),
  transaction_id uuid,
  created_at timestamptz not null default now(),
  foreign key (scheduled_payment_id, user_id)
    references public.scheduled_payments (id, user_id) on delete cascade,
  foreign key (transaction_id, user_id)
    references public.transactions (id, user_id) on delete set null (transaction_id),
  unique (scheduled_payment_id, due_date)
);

create index scheduled_occurrences_user_status_due_idx
  on public.scheduled_occurrences (user_id, status, due_date);
create index scheduled_occurrences_transaction_id_idx
  on public.scheduled_occurrences (transaction_id) where transaction_id is not null;

-- ---------------------------------------------------------------------------
-- RLS: solo lectura para la app; las escrituras van por RPC security definer.
-- ---------------------------------------------------------------------------
alter table public.scheduled_payments enable row level security;
alter table public.scheduled_occurrences enable row level security;

create policy "scheduled_payments: el dueño lee" on public.scheduled_payments
  for select to authenticated using (user_id = (select auth.uid()));
create policy "scheduled_occurrences: el dueño lee" on public.scheduled_occurrences
  for select to authenticated using (user_id = (select auth.uid()));

revoke all on table public.scheduled_payments from anon, authenticated;
revoke all on table public.scheduled_occurrences from anon, authenticated;
grant select on table public.scheduled_payments to authenticated;
grant select on table public.scheduled_occurrences to authenticated;
grant all on table public.scheduled_payments to service_role;
grant all on table public.scheduled_occurrences to service_role;

-- ---------------------------------------------------------------------------
-- scheduled_due_dates: fechas de cobro entre p_from y p_to (ambas incluidas).
-- Un día 29–31 en un mes corto cae el último día del mes.
-- ---------------------------------------------------------------------------
create function public.scheduled_due_dates(p_days smallint[], p_from date, p_to date)
returns setof date
language sql
immutable
set search_path = ''
as $$
  select distinct d
  from generate_series(date_trunc('month', p_from)::date, p_to, interval '1 month') as m(month_start),
    unnest(p_days) as dd(day),
    lateral (
      select (m.month_start::date
        + (least(dd.day::int, extract(day from (m.month_start::date + interval '1 month - 1 day'))::int) - 1)
      ) as d
    ) as x
  where d between p_from and p_to
  order by d;
$$;

-- ---------------------------------------------------------------------------
-- generate_scheduled_occurrences: idempotente; avanza el cursor generated_through.
-- ---------------------------------------------------------------------------
create function public.generate_scheduled_occurrences(p_today date, p_user_id uuid default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pay record;
  v_date date;
  v_occ_id uuid;
  v_count integer := 0;
  v_amount bigint;
  v_done integer;
  v_stop boolean;
begin
  for v_pay in
    select * from public.scheduled_payments sp
    where sp.status = 'active'
      and sp.generated_through < p_today
      and (p_user_id is null or sp.user_id = p_user_id)
    order by sp.user_id, sp.id
    for update skip locked
  loop
    v_stop := false;
    for v_date in
      select d from public.scheduled_due_dates(
        v_pay.days, greatest(v_pay.generated_through + 1, v_pay.starts_on), p_today
      ) as d
    loop
      v_amount := v_pay.amount_cents;
      if v_pay.type = 'installment' then
        select v_pay.installments_paid_before
          + count(*) filter (where status in ('paid', 'pending'))
        into v_done
        from public.scheduled_occurrences
        where scheduled_payment_id = v_pay.id;
        exit when v_done >= v_pay.installments_total;
        if v_done + 1 = v_pay.installments_total then
          v_amount := v_pay.total_cents - v_pay.amount_cents * (v_pay.installments_total - 1);
        end if;
      end if;

      insert into public.scheduled_occurrences
        (user_id, scheduled_payment_id, due_date, amount_cents)
      values (v_pay.user_id, v_pay.id, v_date, v_amount)
      on conflict (scheduled_payment_id, due_date) do nothing
      returning id into v_occ_id;
      continue when v_occ_id is null;
      v_count := v_count + 1;

      if v_pay.mode = 'auto' then
        begin
          with tx as (
            insert into public.transactions
              (user_id, account_id, category_id, amount_cents, kind, occurred_at, note, source,
               idempotency_key)
            values
              (v_pay.user_id, v_pay.account_id, v_pay.category_id, v_amount, v_pay.kind,
               (v_date + time '09:00') at time zone 'America/Mexico_City', v_pay.name,
               'scheduled', 'sched:' || v_occ_id)
            returning id
          )
          update public.scheduled_occurrences o
          set status = 'paid', transaction_id = tx.id
          from tx where o.id = v_occ_id;
        exception when others then
          -- El cobro automático falló (rubro no permitido, archivado…): queda pending.
          null;
        end;
      end if;

      if v_pay.type = 'installment' then
        select v_pay.installments_paid_before + count(*) filter (where status = 'paid')
        into v_done
        from public.scheduled_occurrences
        where scheduled_payment_id = v_pay.id;
        if v_done >= v_pay.installments_total then
          update public.scheduled_payments set status = 'finished' where id = v_pay.id;
          v_stop := true;
        end if;
      end if;
      exit when v_stop;
    end loop;

    update public.scheduled_payments set generated_through = p_today where id = v_pay.id;
  end loop;
  return v_count;
end;
$$;

revoke execute on function public.generate_scheduled_occurrences(date, uuid)
  from public, anon, authenticated;
grant execute on function public.generate_scheduled_occurrences(date, uuid) to service_role;

-- ---------------------------------------------------------------------------
-- Cron diario: 06:00 CDMX = 12:00 UTC (México ya no usa horario de verano).
-- ---------------------------------------------------------------------------
create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule(
  'duckfi-generate-scheduled',
  '0 12 * * *',
  $$select public.generate_scheduled_occurrences((now() at time zone 'America/Mexico_City')::date)$$
);
