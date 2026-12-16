alter table public.subjects add column share_token uuid unique;
create table public.cards (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  question text not null check (char_length(question) between 1 and 500),
  summary text not null check (char_length(summary) between 1 and 3000),
  box int not null default 0,
  due date not null default current_date,
  created_at timestamptz not null default now()
);
alter table public.cards enable row level security;
create policy "cartes : les siennes" on public.cards for all using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and exists (select 1 from public.subjects s where s.id = subject_id and s.owner_id = auth.uid()));

-- Partage : seul celui qui a le lien lit les cartes (jamais les notes).
create function public.shared_deck(p_token uuid) returns jsonb language sql security definer set search_path = '' as $$
  select jsonb_build_object('name', s.name, 'cards', coalesce((select jsonb_agg(jsonb_build_object('question', c.question, 'summary', c.summary) order by c.created_at) from public.cards c where c.subject_id = s.id), '[]'::jsonb))
  from public.subjects s where s.share_token = p_token
$$;
create function public.import_deck(p_token uuid) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_src public.subjects; v_new uuid;
begin
  select * into v_src from public.subjects where share_token = p_token;
  if v_src.id is null or auth.uid() is null then return null; end if;
  insert into public.subjects(owner_id, name) values (auth.uid(), v_src.name) returning id into v_new;
  insert into public.cards(owner_id, subject_id, question, summary) select auth.uid(), v_new, question, summary from public.cards where subject_id = v_src.id;
  return v_new;
end $$;
revoke all on function public.import_deck(uuid) from public, anon;
grant execute on function public.import_deck(uuid) to authenticated;
grant execute on function public.shared_deck(uuid) to anon, authenticated;
