import type { AdsAccount, AdsFilters as AdsFiltersState, AdsPeriodPreset, AdsPlataforma } from "@/hooks/useAdsData";
import { rangeForPreset } from "@/hooks/useAdsData";

// Filtros do dashboard de Ads: Conta (só aparece se >1 conta acessível),
// Plataforma (Meta/Google/Ambas) e Período. Sem seletor de cliente — o cliente
// efetivo vem do useClientScope (cliente vê o seu; admin "vê como cliente").

const SELECT =
  "h-10 w-full rounded-lg border border-card-line bg-card-soft px-3 text-sm outline-none focus:border-primary";

interface Props {
  filters: AdsFiltersState;
  preset: AdsPeriodPreset;
  accounts: AdsAccount[] | undefined;
  onChange: (next: AdsFiltersState, preset: AdsPeriodPreset) => void;
}

export function AdsFilters({ filters, preset, accounts, onChange }: Props) {
  const opts = accounts ?? [];
  const showAccount = opts.length > 1;

  return (
    <div className="flex flex-wrap items-end gap-3 rounded-xl border border-card-line bg-card p-4">
      {showAccount && (
        <Field label="Conta">
          <select
            className={SELECT}
            value={filters.accountId ?? "all"}
            onChange={(e) =>
              onChange(
                { ...filters, accountId: e.target.value === "all" ? undefined : e.target.value },
                preset,
              )
            }
          >
            <option value="all">Todas as contas</option>
            {opts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nome}
              </option>
            ))}
          </select>
        </Field>
      )}

      <Field label="Período">
        <select
          className={SELECT}
          value={preset}
          onChange={(e) => {
            const p = e.target.value as AdsPeriodPreset;
            onChange({ ...filters, range: rangeForPreset(p) }, p);
          }}
        >
          <option value="7d">Últimos 7 dias</option>
          <option value="30d">Últimos 30 dias</option>
          <option value="mtd">Mês atual</option>
        </select>
      </Field>

      <Field label="Plataforma">
        <select
          className={SELECT}
          value={filters.plataforma ?? "all"}
          onChange={(e) =>
            onChange(
              {
                ...filters,
                plataforma: e.target.value === "all" ? undefined : (e.target.value as AdsPlataforma),
              },
              preset,
            )
          }
        >
          <option value="all">Ambas</option>
          <option value="meta">Meta</option>
          <option value="google">Google</option>
        </select>
      </Field>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-[160px] flex-1">
      <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-foreground-soft">
        {label}
      </div>
      {children}
    </div>
  );
}
