-- Atajo de iOS: cuenta opcional por captura.
-- p_account (nombre, sin distinguir mayúsculas) elige la cuenta; si viene vacío o null se usa
-- la cuenta predeterminada del perfil, como antes. Nuevo status: unknown_account.
-- La respuesta incluye account_name (también en duplicados).

drop function public.capture_transaction(text, bigint, text, text, text);

create function public.capture_transaction(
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
