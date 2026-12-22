-- =====================================================================
-- Evolion — Supabase: tabela public.profiles + RLS + gatilhos + exclusão de conta
-- Rode TUDO de uma vez em: Supabase > SQL Editor > New query > Run.
-- É idempotente: pode rodar de novo para atualizar.
-- =====================================================================

-- 1) Tabela ------------------------------------------------------------
create table if not exists public.profiles (
  id                uuid primary key references auth.users (id) on delete cascade,
  full_name         text,
  birth_date        date,
  terms_accepted_at timestamptz,
  terms_version     text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  -- prova de consentimento: data e versão andam juntas
  constraint profiles_terms_consistent
    check ((terms_accepted_at is null) = (terms_version is null))
);

comment on table  public.profiles is 'Perfil do usuário do Evolion (dados mínimos + prova de consentimento LGPD).';
comment on column public.profiles.birth_date        is 'Data de nascimento, usada só para validar a idade mínima (16 anos) e calcular a idade.';
comment on column public.profiles.terms_accepted_at is 'Momento do aceite dos Termos e da Política (carimbado pelo servidor).';
comment on column public.profiles.terms_version     is 'Versão dos textos aceitos (ex.: 1.0).';

-- 2) RLS: cada usuário só enxerga e edita o PRÓPRIO registro ------------
alter table public.profiles enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
drop policy if exists "profiles_insert_own" on public.profiles;
drop policy if exists "profiles_update_own" on public.profiles;

create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

create policy "profiles_insert_own" on public.profiles
  for insert to authenticated
  with check ((select auth.uid()) = id);

create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- sem policy de DELETE de propósito: a exclusão acontece pela função delete_my_account() (item 5)

-- privilégios mínimos: visitantes anônimos não tocam na tabela
revoke all on public.profiles from anon;
revoke all on public.profiles from authenticated;
grant select, insert, update on public.profiles to authenticated;

-- 3) Regras no servidor (não dependem do app) ---------------------------
--    a) idade mínima de 16 anos  b) o carimbo do aceite é do servidor e não pode ser reescrito
create or replace function public.profiles_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.birth_date is not null and new.birth_date > (current_date - interval '16 years')::date then
    raise exception 'Idade mínima de 16 anos' using errcode = 'check_violation';
  end if;

  if tg_op = 'UPDATE' and old.terms_accepted_at is not null then
    -- prova de consentimento imutável
    new.terms_accepted_at := old.terms_accepted_at;
    new.terms_version     := old.terms_version;
  elsif new.terms_accepted_at is not null then
    new.terms_accepted_at := now();                       -- horário do servidor, não do aparelho
    new.terms_version     := coalesce(nullif(new.terms_version, ''), '1.0');
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard
  before insert or update on public.profiles
  for each row execute function public.profiles_guard();

-- 4) Cria o perfil automaticamente quando alguém se cadastra ------------
--    E-mail/senha: o app manda birth_date / terms_* nos metadados do signUp.
--    Google/Apple: o perfil nasce vazio e a tela "Quase lá" preenche depois.
--    Se a data indicar menos de 16 anos, o gatilho acima recusa e o cadastro inteiro falha.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  accepted boolean := coalesce(meta ->> 'terms_accepted', 'false') = 'true';
begin
  insert into public.profiles (id, full_name, birth_date, terms_accepted_at, terms_version)
  values (
    new.id,
    nullif(left(coalesce(meta ->> 'full_name', meta ->> 'name', ''), 40), ''),
    nullif(meta ->> 'birth_date', '')::date,
    case when accepted then now() end,
    case when accepted then coalesce(nullif(meta ->> 'terms_version', ''), '1.0') end
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 5) "Excluir minha conta permanentemente" (exigência das lojas) --------
--    O app (chave anon) não pode apagar usuários; esta função roda com privilégio
--    do servidor, mas só apaga o PRÓPRIO usuário (auth.uid()). O perfil cai junto (on delete cascade).
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_my_account() from public;
revoke all on function public.delete_my_account() from anon;
grant execute on function public.delete_my_account() to authenticated;

-- 6) (Opcional) contas criadas ANTES deste script: gera o perfil vazio.
--    Elas passarão pela tela "Quase lá" no próximo login.
insert into public.profiles (id, full_name)
select u.id, nullif(left(coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name', ''), 40), '')
from auth.users u
on conflict (id) do nothing;

-- 7) Limite de uso da IA por usuário (usado pela Edge Function analisar-prato) --
--    Só a Edge Function (service_role) consegue chamar; o app não tem acesso.
create table if not exists public.ai_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists ai_usage_user_time_idx on public.ai_usage (user_id, created_at desc);
alter table public.ai_usage enable row level security;  -- sem policies: ninguém via API pública

create or replace function public.consume_ai_quota(p_user uuid, p_hour int, p_day int)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare h int; d int;
begin
  select count(*) filter (where created_at > now() - interval '1 hour'),
         count(*) filter (where created_at > now() - interval '1 day')
    into h, d from public.ai_usage where user_id = p_user and created_at > now() - interval '1 day';
  if h >= p_hour or d >= p_day then return false; end if;
  insert into public.ai_usage (user_id) values (p_user);
  delete from public.ai_usage where user_id = p_user and created_at < now() - interval '2 days';
  return true;
end;
$$;
revoke all on function public.consume_ai_quota(uuid, int, int) from public, anon, authenticated;
grant execute on function public.consume_ai_quota(uuid, int, int) to service_role;


-- 8) Sincronização na nuvem: dados completos do perfil + estado do app ----
--    profiles ganha as colunas do perfil (nome, foto, sexo, peso, altura, metas, onboarding);
--    user_data guarda hábitos, progresso diário, tarefas, metas, refeições e finanças da conta.
alter table public.profiles add column if not exists avatar      text;
alter table public.profiles add column if not exists sex         text;
alter table public.profiles add column if not exists weight      numeric;
alter table public.profiles add column if not exists height      numeric;
alter table public.profiles add column if not exists activity    text;
alter table public.profiles add column if not exists goal        text;
alter table public.profiles add column if not exists focus       text;
alter table public.profiles add column if not exists sport       text;
alter table public.profiles add column if not exists kcal_goal   integer;
alter table public.profiles add column if not exists water_goal  integer;
alter table public.profiles add column if not exists onboarded   boolean not null default false;

alter table public.profiles drop constraint if exists profiles_sync_sane;
alter table public.profiles add constraint profiles_sync_sane check (
  (sex is null or sex in ('M', 'F'))
  and (weight is null or (weight >= 30 and weight <= 300))
  and (height is null or (height >= 100 and height <= 250))
  and (kcal_goal is null or (kcal_goal >= 500 and kcal_goal <= 10000))
  and (water_goal is null or (water_goal >= 250 and water_goal <= 10000))
  and (avatar is null or length(avatar) < 400000)
);

create table if not exists public.user_data (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb not null,
  updated_at timestamptz not null default now(),
  constraint user_data_size check (pg_column_size(data) < 3000000)
);
comment on table public.user_data is 'Estado completo do app Evolion por usuário (hábitos, progresso, tarefas, metas, refeições, finanças).';

create or replace function public.user_data_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();   -- horário do servidor: evita problema de relógio entre aparelhos
  return new;
end;
$$;
drop trigger if exists user_data_touch on public.user_data;
create trigger user_data_touch before insert or update on public.user_data
  for each row execute function public.user_data_touch();

alter table public.user_data enable row level security;
drop policy if exists "user_data_select_own" on public.user_data;
drop policy if exists "user_data_insert_own" on public.user_data;
drop policy if exists "user_data_update_own" on public.user_data;
create policy "user_data_select_own" on public.user_data for select to authenticated using ((select auth.uid()) = user_id);
create policy "user_data_insert_own" on public.user_data for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "user_data_update_own" on public.user_data for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.user_data from anon;
revoke all on public.user_data from authenticated;
grant select, insert, update on public.user_data to authenticated;
-- sem policy de DELETE: a exclusão da conta remove tudo em cascata (delete_my_account)
