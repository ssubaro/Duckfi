-- F3 · Hábitos (spec §8). Seguro de correr una vez sobre qa/prod: solo crea objetos nuevos.

-- ---------------------------------------------------------------------------
-- habits
-- ---------------------------------------------------------------------------
create table public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create index habits_user_id_sort_order_idx on public.habits (user_id, sort_order);

-- ---------------------------------------------------------------------------
-- habit_categories: vínculo hábito ↔ rubro (para "hábitos × dinero").
-- ---------------------------------------------------------------------------
create table public.habit_categories (
  habit_id uuid not null,
  category_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  primary key (habit_id, category_id),
  foreign key (habit_id, user_id) references public.habits (id, user_id) on delete cascade,
  foreign key (category_id, user_id) references public.categories (id, user_id) on delete cascade
);

create index habit_categories_category_id_idx on public.habit_categories (category_id);

-- ---------------------------------------------------------------------------
-- habit_logs: un registro por hábito y día. La PK cubre (habit_id, date).
-- ---------------------------------------------------------------------------
create table public.habit_logs (
  habit_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  done boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (habit_id, date),
  foreign key (habit_id, user_id) references public.habits (id, user_id) on delete cascade
);

create index habit_logs_user_id_date_idx on public.habit_logs (user_id, date);

-- ---------------------------------------------------------------------------
-- RLS y grants
-- ---------------------------------------------------------------------------
alter table public.habits enable row level security;
alter table public.habit_categories enable row level security;
alter table public.habit_logs enable row level security;

create policy "habits: solo el dueño" on public.habits
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "habit_categories: solo el dueño" on public.habit_categories
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "habit_logs: solo el dueño" on public.habit_logs
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on table public.habits, public.habit_categories, public.habit_logs from anon;
grant select, insert, update, delete
  on table public.habits, public.habit_categories, public.habit_logs
  to authenticated;
grant all
  on table public.habits, public.habit_categories, public.habit_logs
  to service_role;

-- ---------------------------------------------------------------------------
-- habit_streak: racha actual. Misma regla que `currentStreak` (src/lib/domain/habits.ts):
-- la ancla es hoy si está hecho; si no, ayer. Se cuentan los días `done`
-- consecutivos hacia atrás desde la ancla (islas de fechas).
-- ---------------------------------------------------------------------------
create function public.habit_streak(
  p_habit_id uuid,
  p_today date default ((now() at time zone 'America/Mexico_City')::date)
)
returns int
language sql
stable
security invoker
set search_path = ''
as $$
  with anchor as (
    select case
      when exists (
        select 1 from public.habit_logs l
        where l.habit_id = p_habit_id and l.done and l.date = p_today
      ) then p_today
      else p_today - 1
    end as day
  ),
  done_days as (
    select
      a.day - l.date as gap,
      row_number() over (order by l.date desc) - 1 as pos
    from public.habit_logs l
    cross join anchor a
    where l.habit_id = p_habit_id and l.done and l.date <= a.day
  )
  select count(*)::int from done_days where gap = pos;
$$;

revoke execute on function public.habit_streak(uuid, date) from public, anon;
grant execute on function public.habit_streak(uuid, date) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- save_habit: crea o edita un hábito y sincroniza sus rubros (solo de gasto).
-- Devuelve el id, o null si p_id no existe o no es del usuario (RLS).
-- ---------------------------------------------------------------------------
create function public.save_habit(p_id uuid, p_name text, p_category_ids uuid[])
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_ids uuid[] := coalesce(p_category_ids, '{}');
  v_id uuid;
begin
  if exists (
    select 1 from public.categories c
    where c.id = any (v_ids) and c.kind = 'income'
  ) then
    raise exception 'los hábitos solo se vinculan a rubros de gasto'
      using errcode = '22023';
  end if;

  if p_id is null then
    insert into public.habits (name, sort_order)
    select p_name, coalesce(max(h.sort_order), -1) + 1
    from public.habits h
    where h.user_id = (select auth.uid())
    returning id into v_id;
  else
    update public.habits set name = p_name where id = p_id returning id into v_id;
    if v_id is null then
      return null;
    end if;
  end if;

  delete from public.habit_categories hc
  where hc.habit_id = v_id and hc.category_id <> all (v_ids);

  insert into public.habit_categories (habit_id, category_id)
  select v_id, unnest(v_ids)
  on conflict do nothing;

  return v_id;
end;
$$;

revoke execute on function public.save_habit(uuid, text, uuid[]) from public, anon;
grant execute on function public.save_habit(uuid, text, uuid[]) to authenticated, service_role;
