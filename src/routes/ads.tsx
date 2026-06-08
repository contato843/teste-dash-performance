import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { TrendingUp } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Topbar } from "@/components/Topbar";
import { useCurrentClient } from "@/hooks/useClient";
import {
  useAdsData,
  useAdsDerived,
  rangeForPreset,
  type AdsFilters,
  type AdsPeriodPreset,
} from "@/hooks/useAdsData";
import { AdsFilters as AdsFiltersBar } from "@/components/ads/AdsFilters";
import { AdsKpiRow } from "@/components/ads/AdsKpiRow";
import { AdsTrendChart } from "@/components/ads/AdsTrendChart";
import { PlatformBreakdown } from "@/components/ads/PlatformBreakdown";
import { AdsAccountsPanel } from "@/components/ads/AdsAccountsPanel";
import { AdsCampaignsTable } from "@/components/ads/AdsCampaignsTable";

export const Route = createFileRoute("/ads")({
  head: () => ({ meta: [{ title: "Resultados Ads — Moneteeza Dash" }] }),
  component: AdsPage,
});

function AdsPage() {
  const { data: client } = useCurrentClient();
  const clientId = client?.id;

  const [preset, setPreset] = useState<AdsPeriodPreset>("30d");
  const [filters, setFilters] = useState<AdsFilters>({
    clientId: clientId ?? "",
    range: rangeForPreset("30d"),
  });

  // Mantém o cliente efetivo (cliente logado, ou cliente selecionado pelo admin) em sincronia.
  if (clientId && filters.clientId !== clientId) {
    setFilters((f) => ({ ...f, clientId, accountId: undefined }));
  }

  const q = useAdsData(filters);
  const d = useAdsDerived(q.data);

  return (
    <AppShell>
      <div className="space-y-6">
        <Topbar
          title="Resultados Ads"
          breadcrumb={
            <span>
              <span style={{ color: "var(--color-foreground-soft)" }}>{client?.nome ?? "—"}</span>
              <span className="mx-2 opacity-50">»</span>
              <b style={{ color: "var(--color-foreground)" }}>Resultados Ads</b>
            </span>
          }
        />

        <AdsFiltersBar
          filters={filters}
          preset={preset}
          accounts={q.data?.accounts}
          onChange={(next, p) => {
            setFilters(next);
            setPreset(p);
          }}
        />

        {q.isLoading && (
          <div className="panel text-center text-sm text-foreground-soft">Carregando…</div>
        )}
        {q.isError && (
          <div className="panel border-destructive-soft text-sm text-destructive">
            Erro ao carregar dados: {String(q.error)}
          </div>
        )}

        {q.data && d.totals && (
          <div className="space-y-6">
            {d.totals.spend === 0 && (
              <div className="panel flex items-center gap-3 border-warning-soft">
                <TrendingUp className="h-5 w-5 shrink-0 text-warning" />
                <div className="text-sm">
                  <div className="font-medium">Sem dados no período selecionado</div>
                  <div className="text-foreground-soft">
                    Verifique se as contas estão conectadas e se o último sync foi concluído.
                  </div>
                </div>
              </div>
            )}

            <AdsKpiRow totals={d.totals} totalsPrev={d.totalsPrev} />

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="lg:col-span-2">
                <AdsTrendChart data={d.trend} />
              </div>
              <PlatformBreakdown accountRows={d.accountRows} />
            </div>

            <AdsAccountsPanel rows={d.accountRows} />
            <AdsCampaignsTable rows={d.campaignRows} />
          </div>
        )}
      </div>
    </AppShell>
  );
}
