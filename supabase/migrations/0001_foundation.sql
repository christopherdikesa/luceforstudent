-- Luce : fondation. Toutes les données personnelles sont isolées par Row Level Security.
create extension if not exists vector with schema extensions;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  level text not null default 'etudiant' check (level in ('eleve', 'etudiant')),
  created_at timestamptz not null default now()
);

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  created_at timestamptz not null default now()
);

create table public.pages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  title text not null default 'Sans titre' check (char_length(title) <= 200),
  content jsonb not null default '{"type":"doc","content":[]}',
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index pages_subject_idx on public.pages(subject_id);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  due_date date,
  done boolean not null default false,
  created_at timestamptz not null default now()
);

-- Métadonnées des fichiers importés (le fichier lui-même est dans le bucket privé "documents").
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  name text not null,
  storage_path text not null,
  mime_type text,
  size_bytes bigint,
  status text not null default 'uploaded' check (status in ('uploaded', 'processing', 'ready', 'failed')),
  created_at timestamptz not null default now()
);

-- Préparation des établissements : aucune politique ne donne un accès aux cahiers d'un élève.
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);
create table public.organization_members (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'teacher', 'student')),
  primary key (organization_id, user_id)
);

-- Sécurité
alter table public.profiles enable row level security;
alter table public.subjects enable row level security;
alter table public.pages enable row level security;
alter table public.tasks enable row level security;
alter table public.documents enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;

create policy "profil : le sien" on public.profiles for all using (id = auth.uid()) with check (id = auth.uid());
create policy "matières : les siennes" on public.subjects for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "pages : les siennes" on public.pages for all using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and exists (select 1 from public.subjects s where s.id = subject_id and s.owner_id = auth.uid()));
create policy "tâches : les siennes" on public.tasks for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "documents : les siens" on public.documents for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "adhésion : la sienne" on public.organization_members for select using (user_id = auth.uid());
create policy "organisation : ses membres" on public.organizations for select
  using (exists (select 1 from public.organization_members m where m.organization_id = id and m.user_id = auth.uid()));

-- Profil créé à l'inscription
create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger pages_touch before update on public.pages for each row execute function public.touch_updated_at();

-- Stockage privé : chaque utilisateur n'accède qu'à son dossier (<user_id>/...)
insert into storage.buckets (id, name, public) values ('documents', 'documents', false) on conflict (id) do nothing;
create policy "documents storage : son dossier" on storage.objects for all
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);
