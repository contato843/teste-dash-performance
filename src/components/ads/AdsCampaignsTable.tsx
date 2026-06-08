import { fmtBRL, fmtNum, fmtPct, type CampaignRow } from "@/hooks/useAdsData";

const STATUS_LABEL: Record<CampaignRow["status"], string> = {
  active: "Ativa",
  paused: "Pausada",
  archived: "Arquivada",
  draft: "Rascunho",
};
const STATUS_TONE: Record<CampaignRow["status"], string> = {
  active: "bg-success-soft text-success",
  paused: "bg-warning-soft text-warning",
  archived: "bg-muted text-foreground-soft",
  draft: "bg-primary-soft text-primary",
};

export function AdsCampaignsTable({ rows }: { rows: CampaignRow[] }) {
  return (
    <div className="panel">
      <h3 className="mb-4 font-display text-lg font-bold tracking-[-0.015em]">Campanhas</h3>
      {rows.length === 0 ? (
        <div className="rounded-lg border border-dashed border-card-line bg-card-soft p-8 text-center text-sm text-foreground-soft">
          Nenhuma campanha com dados no período.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs font-semibold uppercase tracking-wider text-foreground-soft">
                <th className="px-3 py-2">Campanha</th>
                <th className="px-3 py-2">Conta</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2 text-right">Investimento</th>
                <th className="px-3 py-2 text-right">Impr.</th>
                <th className="px-3 py-2 text-right">Cliques</th>
                <th className="px-3 py-2 text-right">CTR</th>
                <th className="px-3 py-2 text-right">CPC</th>
                <th className="px-3 py-2 text-right">Conv.</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-card-line transition hover:bg-card-soft">
                  <td className="px-3 py-3 font-medium">
                    <span className="line-clamp-1 max-w-[280px]">{r.nome}</span>
                  </td>
                  <td className="px-3 py-3 text-xs text-foreground-soft">{r.accountNome}</td>
                  <td className="px-3 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${STATUS_TONE[r.status]}`}>
                      {STATUS_LABEL[r.status]}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-right font-medium tabular-nums">{fmtBRL(r.spend)}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-foreground-soft">{fmtNum(r.impressions)}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-foreground-soft">{fmtNum(r.clicks)}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-foreground-soft">{fmtPct(r.ctr)}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-foreground-soft">{fmtBRL(r.cpc, true)}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{fmtNum(r.conversions)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
