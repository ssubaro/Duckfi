-- capture_options: rubros de gasto y cuentas del dueño de un token del Atajo de iOS, para que el
-- Atajo arme sus menús sin que el usuario los escriba (GET /functions/v1/capture).
-- Mismas reglas que capture_transaction: token sin revocar, mismo límite de 30 llamadas por
-- minuto y solo la llama la Edge Function con service_role.
-- Orden: lo más usado en los últimos 90 días primero; la cuenta ★ siempre encabeza las cuentas.

create or replace function public.capture_options(p_token_hash text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token_id uuid;
  v_user_id uuid;
  v_hits int;
  v_default_account uuid;
  v_categories jsonb;
  v_accounts jsonb;
begin
  select t.id, t.user_id into v_token_id, v_user_id
  from public.api_tokens t
  where t.token_hash = p_token_hash and t.revoked_at is null;
  if v_token_id is null then
    return jsonb_build_object('status', 'unauthorized');
  end if;

  -- Rate limit: comparte el contador con capture_transaction.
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

  select coalesce(jsonb_agg(x.name order by x.uses desc, lower(x.name), x.name), '[]'::jsonb)
    into v_categories
  from (
    select c.name,
           (select count(*) from public.transactions tx
            where tx.category_id = c.id and tx.user_id = v_user_id
              and tx.occurred_at >= now() - interval '90 days') as uses
    from public.categories c
    where c.user_id = v_user_id and c.kind = 'expense' and not c.archived
  ) x;

  select p.default_account_id into v_default_account
  from public.profiles p where p.user_id = v_user_id;

  select coalesce(
           jsonb_agg(x.name order by x.is_default desc, x.uses desc, lower(x.name), x.name),
           '[]'::jsonb)
    into v_accounts
  from (
    select a.name,
           (a.id is not distinct from v_default_account) as is_default,
           (select count(*) from public.transactions tx
            where tx.account_id = a.id and tx.user_id = v_user_id
              and tx.occurred_at >= now() - interval '90 days') as uses
    from public.accounts a
    where a.user_id = v_user_id and not a.archived
  ) x;

  return jsonb_build_object(
    'status', 'ok',
    'categories', v_categories,
    'accounts', v_accounts);
end;
$$;

revoke execute on function public.capture_options(text) from public, anon, authenticated;
grant execute on function public.capture_options(text) to service_role;
