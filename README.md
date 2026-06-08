# Port "Resultados Ads" → Moneteeza Dash (produção)

Artefatos prontos para dropar no repositório de produção. Implementam a **atribuição**
conta↔cliente↔usuário do módulo de Ads, no padrão da produção, com **isolamento por conta**
("equipe", ex.: Cometa). Aplicado e validado em **Moneteeza_Dev** (`xizuoknsokwhalauptnc`).

## Conteúdo

| Arquivo (aqui) | Vai para (repo) | O quê |
|---|---|---|
| `supabase/migrations/0001_ads_module_with_account_level_access.sql` | `supabase/migrations/` | tabelas `ads_*` + `ads_account_users` + helpers + RLS |
| `src/hooks/useAdsAdmin.ts` | `src/hooks/` | leitura: contas do cliente + vínculos de equipe |
| `src/hooks/useAdsAdminMutations.ts` | `src/hooks/` | escrita: upsert/delete conta, set equipe (supabase-js + record_audit, padrão `useAdminMutations`) |
| `src/components/AdsAccountsTab.tsx` | `src/components/` | aba admin "Contas de anúncio" |

## Passos de integração

### 1. Banco
Aplique a migração no projeto-alvo. Em **dev** já está aplicada. Para outro projeto:
```bash
# via Supabase CLI (linkando o projeto) ou colando o SQL no SQL Editor
supabase db push        # se usando migrations locais
```
Depois **regenere os tipos** (senão `.from("ads_accounts")` não tipa):
```bash
supabase gen types typescript --project-id <REF> --schema public > src/lib/database.types.ts
```

### 2. Plugar a aba em `src/routes/admin.clients.$clientId.tsx`
```ts
// import no topo
import { AdsAccountsTab } from "@/components/AdsAccountsTab";

// 1) searchSchema: adicionar "ads" ao enum de tab
const searchSchema = z.object({
  tab: z.enum(["visao","planner","contrato","planilha","bitrix","acesso","ads","logs"]).optional(),
});

// 2) TABS: adicionar a aba
const TABS = [
  // ...
  { key: "acesso", label: "Acesso" },
  { key: "ads", label: "Contas de anúncio" },   // <- nova
  { key: "logs", label: "Logs" },
] as const;

// 3) render (junto dos outros {tab === "..." && <...Tab />})
{tab === "ads" && <AdsAccountsTab client={client} />}
```
A `AdsAccountsTab` recebe `client` (já carregado por `useAdminClient`, com `client_users` aninhados —
usados na gestão de equipe).

### 3. (Recomendado) Vocabulário de auditoria
O `record_audit` é chamado **best-effort** (não quebra se o `acao` não existir no CHECK), mas para
registrar de fato, estenda os constraints de `access_logs` reconciliando com a lista atual:
```sql
-- acrescentar à lista existente de access_logs_acao_check:
--   'ads_account_created','ads_account_updated','ads_account_deleted','ads_account_team_set'
-- e ao access_logs_target_type_check:
--   'ads_account'
-- (recrie os CHECKs incluindo os valores já presentes + estes — confira o estado atual antes.)
```

## Modelo de acesso (resumo — validado por papel)

RLS das tabelas `ads_*`:
```
is_super_admin()
OR client_id IN (SELECT id FROM clients WHERE estrategista_id = my_admin_id())   -- estrategista
OR (client_id = get_my_client_id()                                               -- usuário do cliente
    AND (NOT am_i_account_scoped() OR <id|account_id> IN (SELECT get_my_account_ids())))
```
Semântica **opt-in** de equipe (`ads_account_users` reaproveita `client_users`):
- client_user **sem** vínculo → vê **todas** as contas do seu cliente (não quebra o caso comum).
- client_user **com** vínculo → **restrito** às contas vinculadas (caso Cometa: equipes por unidade).

Escrita: só `is_admin()` (policies `*_ins/_upd/_del`); `service_role` faz o sync e bypassa RLS.

## Dashboard do cliente (incluído)

Tela Performance lendo `ads_*` sob RLS (cliente vê o seu; equipe só sua(s) conta(s); admin "vê como
cliente" via `useClientScope`).

| Arquivo (aqui) | Vai para (repo) |
|---|---|
| `src/hooks/useAdsData.ts` | `src/hooks/` (fetch + agregações + formatação; colunas da migração) |
| `src/components/ads/AdsFilters.tsx` | `src/components/ads/` (Conta/Plataforma/Período) |
| `src/components/ads/AdsKpiRow.tsx` | `src/components/ads/` (KPIs com delta) |
| `src/components/ads/AdsTrendChart.tsx` | `src/components/ads/` (recharts — já é dep) |
| `src/components/ads/PlatformBreakdown.tsx` | `src/components/ads/` |
| `src/components/ads/AdsAccountsPanel.tsx` | `src/components/ads/` ("Contas conectadas") |
| `src/components/ads/AdsCampaignsTable.tsx` | `src/components/ads/` |
| `src/routes/ads.tsx` | `src/routes/` → vira a rota `/ads` (file-based; routeTree regenera no dev/build) |

**Wiring:**
- Dropar os arquivos; a rota `/ads` aparece sozinha (TanStack file-based routing).
- Adicionar um item de menu para `/ads` ("Resultados Ads") na navegação do `AppShell` (shell do cliente).
- `recharts` já está no `package.json`. Após a migração, regenerar `database.types.ts` (igual à parte admin).
- Acesso: a rota está sob o `AuthGate`; os dados são gateados pela RLS. Para esconder de quem não tem
  contas, basta condicionar o item de menu (ex.: só mostrar se `useClientAdsAccounts`/contagem > 0).

## Próximas fases (não inclusas aqui)

- **Sync de dados**: reusar o agente headless do scaffold (MCP Meta/Google read-only) escrevendo em
  `ads_*` da produção via `service_role`, apontado para o projeto de produção.
- **Convite de usuário de equipe novo**: reusar a Edge Function `admin-invite` (`create_client_user`)
  para criar o `client_user` (1:1 do cliente) e então `useSetAccountTeam` para restringir às contas.

## Notas

- Não usei Edge Function nova: nenhuma operação aqui toca `auth.users`. Tudo é write sob RLS de admin
  (igual `useUpdateClient`/`useUpdateClientUserNome`).
- Os hooks assumem os tipos gerados (passo 1). Sem regenerar, o TS reclama de `.from("ads_accounts")`.
- Plano completo: `~/.claude/plans/essa-etapa-que-estou-zazzy-newell.md`.
