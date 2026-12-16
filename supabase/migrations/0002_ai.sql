-- Suivi de la consommation IA, quota par utilisateur et plafond de dépense global.
create table public.ai_usage (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  feature text not null,
  provider text not null,
  model text not null,
  input_tokens int not null default 0,
  cached_input_tokens int not null default 0,
  output_tokens int not null default 0,
  cost_usd numeric(12, 6) not null default 0,
  status text not null check (status in ('ok', 'failed')),
  created_at timestamptz not null default now()
);
create index ai_usage_owner_day_idx on public.ai_usage(owner_id, created_at desc);
create index ai_usage_month_idx on public.ai_usage(created_at desc);

alter table public.ai_usage enable row level security;
-- Lecture et ajout de ses propres lignes uniquement : pas de modification ni de suppression.
create policy "usage IA : le sien (lecture)" on public.ai_usage for select using (owner_id = auth.uid());
create policy "usage IA : le sien (ajout)" on public.ai_usage for insert with check (owner_id = auth.uid());

-- Vérifie le quota du jour (demandes réussies) et le plafond mensuel global (somme de tous les utilisateurs).
create function public.ai_check_quota(p_daily_limit int, p_monthly_budget_usd numeric)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_used int; v_month numeric;
begin
  if auth.uid() is null then return jsonb_build_object('status', 'unauthenticated'); end if;
  select count(*) into v_used from public.ai_usage
    where owner_id = auth.uid() and status = 'ok' and created_at >= date_trunc('day', now());
  select coalesce(sum(cost_usd), 0) into v_month from public.ai_usage
    where created_at >= date_trunc('month', now());
  if v_month >= p_monthly_budget_usd then return jsonb_build_object('status', 'budget'); end if;
  if v_used >= p_daily_limit then return jsonb_build_object('status', 'daily', 'used', v_used, 'limit', p_daily_limit); end if;
  return jsonb_build_object('status', 'ok', 'used', v_used, 'limit', p_daily_limit);
end $$;
revoke all on function public.ai_check_quota(int, numeric) from public;
grant execute on function public.ai_check_quota(int, numeric) to authenticated;
