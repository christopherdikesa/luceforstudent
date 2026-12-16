-- Seul le serveur (service_role) écrit dans ai_usage.
drop policy "usage IA : le sien (ajout)" on public.ai_usage;
delete from public.ai_usage where cost_usd < 0;
alter table public.ai_usage add constraint ai_usage_cost_positive check (cost_usd >= 0);
drop function public.ai_check_quota(int, numeric);

-- Vérifie ET réserve dans la même transaction : des requêtes simultanées ne passent plus.
create function public.ai_reserve(p_user uuid, p_daily int, p_budget numeric, p_cost numeric, p_feature text, p_provider text, p_model text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_used int; v_month numeric; v_id uuid;
begin
  perform pg_advisory_xact_lock(hashtext('luce_ai_quota'));
  select count(*) into v_used from public.ai_usage where owner_id = p_user and status = 'ok' and created_at >= date_trunc('day', now());
  select coalesce(sum(cost_usd), 0) into v_month from public.ai_usage where created_at >= date_trunc('month', now());
  if v_month + p_cost > p_budget then return jsonb_build_object('status', 'budget'); end if;
  if v_used >= p_daily then return jsonb_build_object('status', 'daily'); end if;
  insert into public.ai_usage(owner_id, feature, provider, model, cost_usd, status)
    values (p_user, p_feature, p_provider, p_model, p_cost, 'ok') returning id into v_id;
  return jsonb_build_object('status', 'ok', 'id', v_id, 'used', v_used + 1);
end $$;
revoke all on function public.ai_reserve(uuid,int,numeric,numeric,text,text,text) from public, anon, authenticated;
grant execute on function public.ai_reserve(uuid,int,numeric,numeric,text,text,text) to service_role;
