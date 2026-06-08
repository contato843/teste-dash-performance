-- Módulo "Resultados Ads" dentro do Moneteeza Dash.
-- Tabelas ads_*, com isolamento por CONTA (ads_account_users) reaproveitando client_users.
-- Convenções da produção: pt-BR, ativo, created_at/updated_at + update_updated_at,
-- uuid, FKs, RLS no padrão (super / estrategista por estrategista_id / cliente por get_my_client_id),
-- refinado por conta para o caso "equipe" (ex.: Cometa).
--
-- Aplicado e VALIDADO em Moneteeza_Dev (ref xizuoknsokwhalauptnc) em 2026-06-03.
-- Validação por papel (auth.uid() dirigido): super=todas; estrategista=contas dos seus clientes;
-- client-user irrestrito=todas as contas do seu cliente; client-user de equipe=só a(s) conta(s) atribuída(s).

-- ───────── enums ─────────
do $$ begin
  create type public.ads_plataforma as enum ('meta','google');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.ads_campaign_status as enum ('active','paused','archived','draft');
exception when duplicate_object then null; end $$;

-- ───────── ads_accounts ─────────
create table if not exists public.ads_accounts (
  id                        uuid primary key default extensions.uuid_generate_v4(),
  client_id                 uuid not null references public.clients(id) on delete cascade,
  plataforma                public.ads_plataforma not null,
  external_account_id       text not null,                 -- Meta: act_XXX | Google: customer_id
  nome                      text not null,
  moeda                     text not null default 'BRL',
  evento_conversao_principal text,
  ativo                     boolean not null default true,
  last_sync_at              timestamptz,
  last_sync_status          text,
  last_sync_error           text,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now(),
  unique (client_id, plataforma, external_account_id)
);
create index if not exists ads_accounts_client_idx on public.ads_accounts (client_id);

-- ───────── ads_campaigns ─────────
create table if not exists public.ads_campaigns (
  id                   uuid primary key default extensions.uuid_generate_v4(),
  client_id            uuid not null references public.clients(id) on delete cascade,
  account_id           uuid not null references public.ads_accounts(id) on delete cascade,
  external_campaign_id text not null,
  nome                 text not null,
  status               public.ads_campaign_status not null default 'active',
  objetivo             text,
  created_at           timestamptz not null default now(),
  unique (account_id, external_campaign_id)
);
create index if not exists ads_campaigns_client_idx  on public.ads_campaigns (client_id);
create index if not exists ads_campaigns_account_idx on public.ads_campaigns (account_id);

-- ───────── ads_metrics_daily ─────────
create table if not exists public.ads_metrics_daily (
  id           uuid primary key default extensions.uuid_generate_v4(),
  client_id    uuid not null references public.clients(id) on delete cascade,
  account_id   uuid not null references public.ads_accounts(id) on delete cascade,
  campaign_id  uuid not null references public.ads_campaigns(id) on delete cascade,
  date         date not null,
  moeda        text not null default 'BRL',
  spend        numeric(14,2) not null default 0,
  impressions  bigint not null default 0,
  clicks       bigint not null default 0,
  conversions  bigint not null default 0,
  revenue      numeric(14,2) not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (campaign_id, date)
);
create index if not exists ads_metrics_daily_client_date_idx  on public.ads_metrics_daily (client_id, date);
create index if not exists ads_metrics_daily_account_date_idx on public.ads_metrics_daily (account_id, date);

-- ───────── ads_account_users (acesso por conta — "equipe") ─────────
-- Reaproveita client_users. Semântica OPT-IN:
--   client_user SEM linhas  -> vê TODAS as contas do seu cliente (padrão)
--   client_user COM linhas  -> RESTRITO a essas contas (caso equipe Cometa)
create table if not exists public.ads_account_users (
  account_id      uuid not null references public.ads_accounts(id) on delete cascade,
  client_user_id  uuid not null references public.client_users(id) on delete cascade,
  ativo           boolean not null default true,
  created_at      timestamptz not null default now(),
  primary key (account_id, client_user_id)
);
create index if not exists ads_account_users_cu_idx on public.ads_account_users (client_user_id);

-- ───────── triggers updated_at ─────────
drop trigger if exists trg_ads_accounts_updated on public.ads_accounts;
create trigger trg_ads_accounts_updated before update on public.ads_accounts
  for each row execute function public.update_updated_at();

drop trigger if exists trg_ads_metrics_daily_updated on public.ads_metrics_daily;
create trigger trg_ads_metrics_daily_updated before update on public.ads_metrics_daily
  for each row execute function public.update_updated_at();

-- ───────── helpers de acesso por conta ─────────
create or replace function public.get_my_account_ids()
returns setof uuid language sql stable security definer set search_path = public as $$
  select au.account_id
  from public.ads_account_users au
  join public.client_users cu on cu.id = au.client_user_id
  where cu.auth_id = auth.uid() and cu.ativo = true and au.ativo = true
$$;
alter function public.get_my_account_ids() owner to postgres;
grant execute on function public.get_my_account_ids() to authenticated;

create or replace function public.am_i_account_scoped()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.ads_account_users au
    join public.client_users cu on cu.id = au.client_user_id
    where cu.auth_id = auth.uid() and cu.ativo = true and au.ativo = true
  )
$$;
alter function public.am_i_account_scoped() owner to postgres;
grant execute on function public.am_i_account_scoped() to authenticated;

-- ───────── RLS ─────────
alter table public.ads_accounts       enable row level security;
alter table public.ads_campaigns      enable row level security;
alter table public.ads_metrics_daily  enable row level security;
alter table public.ads_account_users  enable row level security;

-- ads_accounts (a conta é o próprio id)
drop policy if exists ads_accounts_sel on public.ads_accounts;
create policy ads_accounts_sel on public.ads_accounts for select using (
  public.is_super_admin()
  or client_id in (select id from public.clients where estrategista_id = public.my_admin_id())
  or (client_id = public.get_my_client_id()
      and (not public.am_i_account_scoped() or id in (select public.get_my_account_ids())))
);
drop policy if exists ads_accounts_ins on public.ads_accounts;
create policy ads_accounts_ins on public.ads_accounts for insert with check (public.is_admin());
drop policy if exists ads_accounts_upd on public.ads_accounts;
create policy ads_accounts_upd on public.ads_accounts for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists ads_accounts_del on public.ads_accounts;
create policy ads_accounts_del on public.ads_accounts for delete using (public.is_admin());

-- ads_campaigns (refina por account_id)
drop policy if exists ads_campaigns_sel on public.ads_campaigns;
create policy ads_campaigns_sel on public.ads_campaigns for select using (
  public.is_super_admin()
  or client_id in (select id from public.clients where estrategista_id = public.my_admin_id())
  or (client_id = public.get_my_client_id()
      and (not public.am_i_account_scoped() or account_id in (select public.get_my_account_ids())))
);
drop policy if exists ads_campaigns_ins on public.ads_campaigns;
create policy ads_campaigns_ins on public.ads_campaigns for insert with check (public.is_admin());
drop policy if exists ads_campaigns_upd on public.ads_campaigns;
create policy ads_campaigns_upd on public.ads_campaigns for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists ads_campaigns_del on public.ads_campaigns;
create policy ads_campaigns_del on public.ads_campaigns for delete using (public.is_admin());

-- ads_metrics_daily (refina por account_id)
drop policy if exists ads_metrics_daily_sel on public.ads_metrics_daily;
create policy ads_metrics_daily_sel on public.ads_metrics_daily for select using (
  public.is_super_admin()
  or client_id in (select id from public.clients where estrategista_id = public.my_admin_id())
  or (client_id = public.get_my_client_id()
      and (not public.am_i_account_scoped() or account_id in (select public.get_my_account_ids())))
);
drop policy if exists ads_metrics_daily_all on public.ads_metrics_daily;
create policy ads_metrics_daily_all on public.ads_metrics_daily for all using (public.is_admin()) with check (public.is_admin());

-- ads_account_users (admin gerencia; o próprio usuário enxerga seus vínculos)
drop policy if exists ads_account_users_sel on public.ads_account_users;
create policy ads_account_users_sel on public.ads_account_users for select using (
  public.is_admin()
  or client_user_id in (select id from public.client_users where auth_id = auth.uid())
);
drop policy if exists ads_account_users_all on public.ads_account_users;
create policy ads_account_users_all on public.ads_account_users for all using (public.is_admin()) with check (public.is_admin());

-- ───────── grants (RLS gateia; service_role faz o sync) ─────────
grant select, insert, update, delete on public.ads_accounts      to authenticated;
grant select, insert, update, delete on public.ads_campaigns     to authenticated;
grant select, insert, update, delete on public.ads_metrics_daily to authenticated;
grant select, insert, update, delete on public.ads_account_users to authenticated;
grant all on public.ads_accounts, public.ads_campaigns, public.ads_metrics_daily, public.ads_account_users to service_role;
