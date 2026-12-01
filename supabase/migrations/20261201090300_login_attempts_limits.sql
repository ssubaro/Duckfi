-- F1 · Límites de login_attempts: record_login_failure lo puede llamar anon, así que
-- la tabla no debe crecer sin control.
--  · Un correo de más de 320 caracteres (máximo de RFC 5321) se ignora sin insertar.
--  · Cada llamada borra los intentos de más de 1 día (la ventana de bloqueo es de 15 minutos).

create or replace function public.record_login_failure(p_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_email is null or length(p_email) > 320 then
    return;
  end if;

  delete from public.login_attempts
  where attempted_at < now() - interval '1 day';

  insert into public.login_attempts (email, success)
  values (lower(btrim(p_email)), false);
end;
$$;

revoke execute on function public.record_login_failure(text) from public;
grant execute on function public.record_login_failure(text) to anon, authenticated;
