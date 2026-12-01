-- F1 · Bloqueo de login: 3 fallos en 15 minutos.
-- La tabla no tiene políticas: solo las funciones security definer la tocan.

create table public.login_attempts (
  id bigint generated always as identity primary key,
  email text not null,
  attempted_at timestamptz not null default now(),
  success boolean not null
);

create index login_attempts_email_attempted_at_idx
  on public.login_attempts (email, attempted_at desc);

alter table public.login_attempts enable row level security;
revoke all on public.login_attempts from anon, authenticated;

-- Fallos dentro de la ventana de 15 minutos.
create function public.login_failures_count(p_email text)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int
  from public.login_attempts
  where email = lower(btrim(p_email))
    and success = false
    and attempted_at > now() - interval '15 minutes';
$$;

create function public.login_locked_until(p_email text)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select case when count(*) >= 3 then max(attempted_at) + interval '15 minutes' end
  from public.login_attempts
  where email = lower(btrim(p_email))
    and success = false
    and attempted_at > now() - interval '15 minutes';
$$;

create function public.record_login_failure(p_email text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.login_attempts (email, success)
  values (lower(btrim(p_email)), false);
$$;

-- Solo un usuario autenticado limpia sus propios fallos (un anónimo no puede "desbloquear").
create function public.clear_login_failures()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.login_attempts
  where email = lower(btrim(auth.jwt() ->> 'email'))
    and success = false;
$$;

revoke execute on function public.login_failures_count(text) from public;
revoke execute on function public.login_locked_until(text) from public;
revoke execute on function public.record_login_failure(text) from public;
revoke execute on function public.clear_login_failures() from public, anon;

grant execute on function public.login_failures_count(text) to anon, authenticated;
grant execute on function public.login_locked_until(text) to anon, authenticated;
grant execute on function public.record_login_failure(text) to anon, authenticated;
grant execute on function public.clear_login_failures() to authenticated;
