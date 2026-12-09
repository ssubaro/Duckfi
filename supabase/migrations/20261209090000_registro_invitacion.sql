-- Registro con código de invitación y datos iniciales de cuenta nueva.
-- Diseño: docs/specs/2026-12-08-registro-y-bienvenida-design.md (§1 y §2). ADR 0003.
-- Seguro sobre una BD con datos: no borra nada; solo marca a los usuarios existentes como
-- ya recibidos (onboarded_at) para que no vean la bienvenida.

-- ---------------------------------------------------------------------------
-- 1. Códigos de invitación (configuración del dueño; sin user_id).
--    Se guardan como SHA-256 en hex del código normalizado (mayúsculas, sin espacios).
--    Nadie los lee desde la app: RLS sin políticas para anon/authenticated.
-- ---------------------------------------------------------------------------
create table public.invite_codes (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null unique check (code_hash ~ '^[0-9a-f]{64}$'),
  active boolean not null default true,
  note text,
  created_at timestamptz not null default now()
);

alter table public.invite_codes enable row level security;
revoke all on public.invite_codes from public, anon, authenticated;
grant select on public.invite_codes to supabase_auth_admin;
create policy invite_codes_auth_admin_select on public.invite_codes
  for select to supabase_auth_admin using (true);

-- ---------------------------------------------------------------------------
-- 2. Hook "Before User Created" de Supabase Auth: rechaza si el código no es válido.
-- ---------------------------------------------------------------------------
create or replace function public.hook_before_user_created(event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text := upper(btrim(coalesce(event->'user'->'user_metadata'->>'invite_code', '')));
begin
  if v_code <> '' and exists (
    select 1 from public.invite_codes c
    where c.active
      and c.code_hash = encode(extensions.digest(v_code, 'sha256'), 'hex')
  ) then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object(
    'error', jsonb_build_object(
      'http_code', 403,
      'message', 'El código de invitación no es válido'
    )
  );
end;
$$;

revoke execute on function public.hook_before_user_created(jsonb) from public, anon, authenticated;
grant execute on function public.hook_before_user_created(jsonb) to supabase_auth_admin;
grant usage on schema public to supabase_auth_admin;

-- ---------------------------------------------------------------------------
-- 3. Bienvenida: null = aún no la ve. Los perfiles existentes ya están "recibidos".
-- ---------------------------------------------------------------------------
alter table public.profiles add column onboarded_at timestamptz;
update public.profiles set onboarded_at = now() where onboarded_at is null;

-- ---------------------------------------------------------------------------
-- 4. Alta de usuario: perfil (con su nombre) + datos iniciales (Efectivo, Comida, Otros, Sueldo).
--    Los seeds ponen `set local duckfi.skip_defaults = 'on'` para no duplicar los suyos.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_account uuid;
begin
  -- El nombre del registro llega en los metadatos; se recorta al límite de la columna.
  insert into public.profiles (user_id, display_name)
  values (new.id, nullif(left(btrim(coalesce(new.raw_user_meta_data->>'display_name', '')), 60), ''))
  on conflict do nothing;

  if coalesce(current_setting('duckfi.skip_defaults', true), '') <> 'on' then
    insert into public.accounts (user_id, name, type, initial_balance_cents)
    values (new.id, 'Efectivo', 'cash', 0)
    returning id into v_account;

    insert into public.categories (user_id, name, kind, color_index, icon) values
      (new.id, 'Comida', 'expense', 0, 'utensils'),
      (new.id, 'Otros', 'expense', 1, 'circle-dashed'),
      (new.id, 'Sueldo', 'income', 2, 'briefcase');

    update public.profiles set default_account_id = v_account where user_id = new.id;
  end if;

  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. El código de invitación no se conserva en los metadatos. Se quita en cada
--    escritura (BEFORE INSERT OR UPDATE): GoTrue reescribe user_metadata desde
--    su copia en memoria al confirmar el correo, así que quitarlo una sola vez
--    tras el alta no basta. El hook ya lo validó antes del insert.
-- ---------------------------------------------------------------------------
create or replace function public.strip_invite_code()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.raw_user_meta_data ? 'invite_code' then
    new.raw_user_meta_data := new.raw_user_meta_data - 'invite_code';
  end if;
  return new;
end;
$$;

revoke execute on function public.strip_invite_code() from public, anon, authenticated;

create trigger strip_invite_code
  before insert or update of raw_user_meta_data on auth.users
  for each row execute function public.strip_invite_code();
