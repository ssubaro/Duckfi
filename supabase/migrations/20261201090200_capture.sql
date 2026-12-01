-- F1 · Captura desde el Atajo de iOS (spec §9 "Edge Function capture").
-- Tokens guardados solo como hash sha256; rate limit por token y minuto;
-- capture_transaction solo la ejecuta la Edge Function (service_role).

-- ---------------------------------------------------------------------------
-- api_tokens
-- ---------------------------------------------------------------------------
create table public.api_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null default 'Atajo iOS' check (char_length(name) between 1 and 60),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index api_tokens_user_id_idx on public.api_tokens (user_id);

alter table public.api_tokens enable row level security;

create policy "api_tokens: solo el dueño" on public.api_tokens
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on table public.api_tokens from anon;
grant select, insert, update, delete on table public.api_tokens to authenticated;
grant all on table public.api_tokens to service_role;

-- ---------------------------------------------------------------------------
-- api_token_hits: contador por token y minuto. RLS sin políticas: solo
-- capture_transaction (security definer) la toca.
-- ---------------------------------------------------------------------------
create table public.api_token_hits (
  token_id uuid not null references public.api_tokens (id) on delete cascade,
  minute timestamptz not null,
  hits int not null default 0,
  primary key (token_id, minute)
);

alter table public.api_token_hits enable row level security;
revoke all on table public.api_token_hits from anon, authenticated;
grant all on table public.api_token_hits to service_role;

-- ---------------------------------------------------------------------------
-- capture_transaction: valida token, rate limit (30/min), idempotencia,
-- rubro (sin distinguir mayúsculas) y cuenta por defecto; inserta el movimiento.
-- Devuelve jsonb con "status": ok | duplicate | unauthorized | rate_limited |
-- invalid_amount | unknown_category | no_default_account.
-- ---------------------------------------------------------------------------
create function public.capture_transaction(
  p_token_hash text,
  p_amount_cents bigint,
  p_category text,
  p_note text,
  p_idempotency_key text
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
           'kind', tx.kind)
    into v_row
  from public.transactions tx
  join public.categories c on c.id = tx.category_id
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

  select a.id into v_account_id
  from public.profiles p
  join public.accounts a on a.id = p.default_account_id and a.user_id = p.user_id
  where p.user_id = v_user_id and not a.archived;
  if v_account_id is null then
    return jsonb_build_object('status', 'no_default_account');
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
           'kind', tx.kind)
    into v_row
  from public.transactions tx
  join public.categories c on c.id = tx.category_id
  where tx.user_id = v_user_id and tx.idempotency_key = p_idempotency_key;

  return v_row;
end;
$$;

revoke execute on function public.capture_transaction(text, bigint, text, text, text)
  from public, anon, authenticated;
grant execute on function public.capture_transaction(text, bigint, text, text, text)
  to service_role;
