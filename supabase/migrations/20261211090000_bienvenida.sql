-- Bienvenida (PR 3): paso guardado del asistente y RPC que aplica la plantilla de rubros.
-- Error estable (campo message, errcode 22023): invalid_template.

-- Paso de la bienvenida en el que se quedó la persona (0–6; 7 = terminó los 7 pasos).
alter table public.profiles
  add column onboarding_step smallint not null default 0
  check (onboarding_step between 0 and 7);

-- ---------------------------------------------------------------------------
-- apply_category_template: aplica una plantilla de rubros en una transacción.
-- security invoker: corre con RLS del usuario (categories solo del dueño).
-- Modo reemplazo: si la persona no tiene movimientos ni nada que use sus rubros
--   (hábitos, presupuestos, cuentas de vales, pagos programados), los rubros no archivados
--   que coinciden por nombre (sin importar mayúsculas) conservan su id y toman nombre y color
--   de la plantilla; los demás de ese tipo se borran y los que faltan se crean.
-- Modo agregar: si algo usa los rubros, no se borra ni se recolorea nada; solo se crean los
--   que faltan con el color menos usado de su tipo.
-- Idempotente: se serializa por usuario con un bloqueo de su fila de profiles.
-- ---------------------------------------------------------------------------
create function public.apply_category_template(p_expenses text[], p_incomes text[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_kind text;
  v_names text[];
  v_name text;
  v_pos int;
  v_in_use boolean;
  v_id uuid;
  v_keep uuid[];
  v_color smallint;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  -- Validación (las mismas reglas que normalizeTemplateNames en el dominio).
  if p_expenses is null or p_incomes is null then
    raise exception 'invalid_template' using errcode = '22023';
  end if;
  select coalesce(array_agg(btrim(n) order by o), '{}') into p_expenses
    from unnest(p_expenses) with ordinality as t(n, o);
  select coalesce(array_agg(btrim(n) order by o), '{}') into p_incomes
    from unnest(p_incomes) with ordinality as t(n, o);

  if cardinality(p_expenses) not between 1 and 6
     or cardinality(p_incomes) not between 1 and 6
     or exists (
       select 1 from unnest(p_expenses || p_incomes) as n
       where n is null or char_length(n) not between 1 and 40
     )
     or (select count(distinct lower(n)) from unnest(p_expenses) as n) <> cardinality(p_expenses)
     or (select count(distinct lower(n)) from unnest(p_incomes) as n) <> cardinality(p_incomes)
     or not exists (select 1 from unnest(p_expenses) as n where lower(n) = 'otros')
  then
    raise exception 'invalid_template' using errcode = '22023';
  end if;

  -- Serializa llamadas simultáneas del mismo usuario.
  perform 1 from public.profiles where user_id = v_uid for update;

  v_in_use :=
    exists (select 1 from public.transactions where user_id = v_uid)
    or exists (select 1 from public.habit_categories where user_id = v_uid)
    or exists (select 1 from public.budgets where user_id = v_uid)
    or exists (select 1 from public.account_categories where user_id = v_uid)
    or exists (select 1 from public.scheduled_payments where user_id = v_uid);

  foreach v_kind in array array['expense', 'income'] loop
    v_names := case when v_kind = 'expense' then p_expenses else p_incomes end;
    v_keep := '{}';
    v_pos := 0;

    foreach v_name in array v_names loop
      -- Rubro vigente del mismo nombre (el más antiguo si hubiera varios).
      select c.id into v_id
      from public.categories c
      where c.user_id = v_uid and c.kind = v_kind and not c.archived
        and lower(c.name) = lower(v_name)
      order by c.created_at, c.id
      limit 1;

      if not v_in_use then
        if v_id is not null then
          update public.categories
          set name = v_name, color_index = v_pos
          where id = v_id and user_id = v_uid;
        else
          insert into public.categories (user_id, name, kind, color_index)
          values (v_uid, v_name, v_kind, v_pos)
          returning id into v_id;
        end if;
        v_keep := v_keep || v_id;
      elsif v_id is null then
        select g.i into v_color
        from generate_series(0, 5) as g(i)
        left join (
          select c.color_index, count(*) as n
          from public.categories c
          where c.user_id = v_uid and c.kind = v_kind and not c.archived
          group by c.color_index
        ) used on used.color_index = g.i
        order by coalesce(used.n, 0), g.i
        limit 1;
        insert into public.categories (user_id, name, kind, color_index)
        values (v_uid, v_name, v_kind, v_color);
      end if;
      v_pos := v_pos + 1;
    end loop;

    if not v_in_use then
      delete from public.categories c
      where c.user_id = v_uid and c.kind = v_kind and not c.archived
        and c.id <> all (v_keep);
    end if;
  end loop;
end;
$$;

revoke execute on function public.apply_category_template(text[], text[]) from public, anon;
grant execute on function public.apply_category_template(text[], text[]) to authenticated;
