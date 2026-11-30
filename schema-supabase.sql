-- =====================================================================
-- Vinde Entregas — banco de dados (Supabase / PostgreSQL)
-- Rode este arquivo inteiro UMA vez em: Supabase > SQL Editor > New query
-- =====================================================================

-- ---------- Perfis (quem usa o app) ----------
create table if not exists public.perfis (
  id         uuid primary key references auth.users(id) on delete cascade,
  nome       text not null,
  usuario    text not null unique,
  papel      text not null default 'motorista' check (papel in ('admin','motorista')),
  ativo      boolean not null default true,
  criado_em  timestamptz not null default now()
);

-- O primeiro usuário criado vira admin (ativo).
-- Os demais entram como motorista DESATIVADO: só passam a ver algo
-- depois que um admin ativa (o app faz isso sozinho quando o admin cadastra).
create or replace function public.criar_perfil()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_usuario  text := split_part(new.email, '@', 1);
  v_nome     text := coalesce(new.raw_user_meta_data->>'nome', initcap(v_usuario));
  v_primeiro boolean := not exists (select 1 from public.perfis);
begin
  insert into public.perfis (id, nome, usuario, papel, ativo)
  values (new.id, v_nome, v_usuario, case when v_primeiro then 'admin' else 'motorista' end, v_primeiro)
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists ao_criar_usuario on auth.users;
create trigger ao_criar_usuario after insert on auth.users
  for each row execute function public.criar_perfil();

create or replace function public.eh_ativo() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfis where id = auth.uid() and ativo);
$$;

create or replace function public.eh_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfis where id = auth.uid() and ativo and papel = 'admin');
$$;

-- ---------- Casas / locais de entrega ----------
create table if not exists public.locais (
  id             bigint generated always as identity primary key,
  nome_casa      text not null,              -- "Casa do Fulano", "Casa Jabuticaba"
  cliente        text,                       -- dono / quem compra
  telefone       text,
  caseiro        text,                       -- nome do caseiro / quem recebe
  caseiro_tel    text,
  regiao         text not null default 'Trancoso',
  condominio     text,                       -- condomínio, estrada, quadra
  referencia     text,                       -- "portão verde depois da pousada X"
  obs            text,
  lat            double precision,
  lng            double precision,
  foto_path      text,                       -- foto do portão (storage)
  criado_por     uuid references public.perfis(id) default auth.uid(),
  atualizado_por uuid references public.perfis(id) default auth.uid(),
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now()
);
create index if not exists locais_nome_idx on public.locais (lower(nome_casa));

create or replace function public.marcar_atualizacao()
returns trigger language plpgsql as $$
begin
  new.atualizado_em := now();
  new.atualizado_por := auth.uid();
  return new;
end $$;
drop trigger if exists locais_atualizacao on public.locais;
create trigger locais_atualizacao before update on public.locais
  for each row execute function public.marcar_atualizacao();

-- ---------- Rotas do dia ----------
create table if not exists public.rotas (
  id           bigint generated always as identity primary key,
  data         date not null default current_date,
  motorista_id uuid references public.perfis(id),
  obs          text,
  criado_por   uuid references public.perfis(id) default auth.uid(),
  criado_em    timestamptz not null default now()
);

create table if not exists public.paradas (
  id            bigint generated always as identity primary key,
  rota_id       bigint not null references public.rotas(id) on delete cascade,
  local_id      bigint references public.locais(id) on delete set null,
  descricao     text,               -- usado quando a casa ainda não está cadastrada
  pedido        text,               -- o que vai: itens, nº da nota, valor a receber
  ordem         int not null default 0,
  status        text not null default 'pendente' check (status in ('pendente','entregue','problema')),
  entregue_em   timestamptz,
  entregue_por  uuid references public.perfis(id),
  obs_entrega   text,
  foto_path     text,               -- foto da entrega (storage)
  lat_entrega   double precision,
  lng_entrega   double precision
);
create index if not exists paradas_rota_idx on public.paradas (rota_id, ordem);

-- ---------- Regras de acesso (RLS) ----------
alter table public.perfis  enable row level security;
alter table public.locais  enable row level security;
alter table public.rotas   enable row level security;
alter table public.paradas enable row level security;

drop policy if exists perfis_ler on public.perfis;
create policy perfis_ler on public.perfis for select to authenticated using (eh_ativo() or id = auth.uid());
drop policy if exists perfis_admin on public.perfis;
create policy perfis_admin on public.perfis for update to authenticated using (eh_admin()) with check (eh_admin());

-- Locais: toda a equipe ativa lê, cadastra e corrige; só admin apaga.
drop policy if exists locais_ler on public.locais;
create policy locais_ler on public.locais for select to authenticated using (eh_ativo());
drop policy if exists locais_criar on public.locais;
create policy locais_criar on public.locais for insert to authenticated with check (eh_ativo());
drop policy if exists locais_editar on public.locais;
create policy locais_editar on public.locais for update to authenticated using (eh_ativo()) with check (eh_ativo());
drop policy if exists locais_apagar on public.locais;
create policy locais_apagar on public.locais for delete to authenticated using (eh_admin());

-- Rotas: equipe ativa lê; só admin cria/edita/apaga.
drop policy if exists rotas_ler on public.rotas;
create policy rotas_ler on public.rotas for select to authenticated using (eh_ativo());
drop policy if exists rotas_admin on public.rotas;
create policy rotas_admin on public.rotas for all to authenticated using (eh_admin()) with check (eh_admin());

-- Paradas: equipe ativa lê e atualiza (confirmar entrega, ligar casa); admin cria/apaga.
drop policy if exists paradas_ler on public.paradas;
create policy paradas_ler on public.paradas for select to authenticated using (eh_ativo());
drop policy if exists paradas_editar on public.paradas;
create policy paradas_editar on public.paradas for update to authenticated using (eh_ativo()) with check (eh_ativo());
drop policy if exists paradas_criar on public.paradas;
create policy paradas_criar on public.paradas for insert to authenticated with check (eh_admin());
drop policy if exists paradas_apagar on public.paradas;
create policy paradas_apagar on public.paradas for delete to authenticated using (eh_admin());

-- ---------- Fotos (portão e comprovante de entrega) ----------
insert into storage.buckets (id, name, public) values ('fotos', 'fotos', false)
on conflict (id) do nothing;

drop policy if exists fotos_ler on storage.objects;
create policy fotos_ler on storage.objects for select to authenticated
  using (bucket_id = 'fotos' and public.eh_ativo());
drop policy if exists fotos_enviar on storage.objects;
create policy fotos_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and public.eh_ativo());

-- ---------- Atualização ao vivo (o app atualiza sozinho quando o motorista confirma) ----------
do $$ begin
  alter publication supabase_realtime add table public.paradas;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.locais;
exception when duplicate_object then null; end $$;

-- ---------- Permissões da API (para projetos que não liberam tabelas novas sozinhos) ----------
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.perfis, public.locais, public.rotas, public.paradas to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function public.eh_ativo(), public.eh_admin() to authenticated;
