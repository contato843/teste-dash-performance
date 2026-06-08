import { fmtBRL, fmtNum, type AccountAgg } from "@/hooks/useAdsData";

// Painel "Contas conectadas" — lista as contas do cliente com gasto/impressões.
// Mostra explicitamente as várias contas (ex.: Cometa com São Miguel, Pinhalzinho, Kerla, Google).

function PlataformaBadge({ p }: { p: "meta" | "google" }) {
  const meta = p === "meta";
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
        meta ? "bg-primary-soft text-primary" : "bg-warning-soft text-warning"
      }`}
    >
      {meta ? "Meta" : "Google"}
    </span>
  );
}

export function AdsAccountsPanel({ rows }: { rows: AccountAgg[] }) {
  if (rows.length === 0) return null;
  return (
    <div className="panel">
      <h3 className="mb-3 font-display text-lg font-bold tracking-[-0.015em]">
        Contas conectadas <span className="font-normal text-foreground-soft">({rows.length})</span>
      </h3>
      <div className="divide-y divide-card-line">
        {rows.map(({ account, spend, impressions }) => (
          <div key={account.id} className="flex items-center justify-between gap-3 py-2 text-sm">
            <div className="flex min-w-0 items-center gap-2">
              <PlataformaBadge p={account.plataforma} />
              <span className="truncate">{account.nome}</span>
            </div>
            <div className="flex shrink-0 items-center gap-5">
              <span className="text-foreground-soft">{fmtNum(impressions)} impr.</span>
              <span className="font-medium tabular-nums">{fmtBRL(spend)}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
