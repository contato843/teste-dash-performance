import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";

// Dados de Ads para o dashboard do cliente. Lê ads_* sob RLS (cliente vê só seu
// cliente; equipe só sua(s) conta(s); admin "vê como cliente" via useClientScope).
// Colunas seguem a migração de produção (plataforma, nome, date, spend, ...).

export type AdsPlataforma = "meta" | "google";
export type AdsPeriodPreset = "7d" | "30d" | "mtd";

export interface DateRange {
  from: string; // YYYY-MM-DD
  to: string; // YYYY-MM-DD
}

export interface AdsAccount {
  id: string;
  client_id: string;
  plataforma: AdsPlataforma;
  external_account_id: string;
  nome: string;
  ativo: boolean;
}
export interface AdsCampaign {
  id: string;
  client_id: string;
  account_id: string;
  external_campaign_id: string;
  nome: string;
  status: "active" | "paused" | "archived" | "draft";
  objetivo: string | null;
}
export interface AdsMetric {
  id: string;
  client_id: string;
  account_id: string;
  campaign_id: string;
  date: string;
  spend: number | string;
  impressions: number | string;
  clicks: number | string;
  conversions: number | string;
  revenue: number | string;
}

// ───────── período ─────────
const PRESET_LABELS: Record<AdsPeriodPreset, string> = {
  "7d": "Últimos 7 dias",
  "30d": "Últimos 30 dias",
  mtd: "Mês atual",
};
export function adsPresetLabel(p: AdsPeriodPreset) {
  return PRESET_LABELS[p];
}
function iso(d: Date) {
  return d.toISOString().slice(0, 10);
}
export function rangeForPreset(p: AdsPeriodPreset, today = new Date()): DateRange {
  const to = iso(today);
  if (p === "mtd") {
    const first = new Date(today.getFullYear(), today.getMonth(), 1);
    return { from: iso(first), to };
  }
  const days = p === "7d" ? 7 : 30;
  const from = new Date(today);
  from.setDate(from.getDate() - (days - 1));
  return { from: iso(from), to };
}
export function previousRange(r: DateRange): DateRange {
  const from = new Date(r.from);
  const to = new Date(r.to);
  const days = Math.round((to.getTime() - from.getTime()) / 86_400_000) + 1;
  const prevTo = new Date(from);
  prevTo.setDate(prevTo.getDate() - 1);
  const prevFrom = new Date(prevTo);
  prevFrom.setDate(prevFrom.getDate() - (days - 1));
  return { from: iso(prevFrom), to: iso(prevTo) };
}

// ───────── filtros + fetch ─────────
export interface AdsFilters {
  clientId: string;
  range: DateRange;
  plataforma?: AdsPlataforma; // undefined = ambas
  accountId?: string; // undefined = todas
}

export interface AdsBundle {
  accounts: AdsAccount[];
  campaigns: AdsCampaign[];
  metrics: AdsMetric[];
  metricsPrev: AdsMetric[];
}

export function useAdsData(filters: AdsFilters) {
  return useQuery({
    queryKey: ["ads_data", filters],
    enabled: !!filters.clientId,
    staleTime: 60_000,
    queryFn: async (): Promise<AdsBundle> => {
      const prev = previousRange(filters.range);
      const [accounts, campaigns, metrics, metricsPrev] = await Promise.all([
        supabase
          .from("ads_accounts")
          .select("id, client_id, plataforma, external_account_id, nome, ativo")
          .eq("client_id", filters.clientId),
        supabase
          .from("ads_campaigns")
          .select("id, client_id, account_id, external_campaign_id, nome, status, objetivo")
          .eq("client_id", filters.clientId),
        supabase
          .from("ads_metrics_daily")
          .select("id, client_id, account_id, campaign_id, date, spend, impressions, clicks, conversions, revenue")
          .eq("client_id", filters.clientId)
          .gte("date", filters.range.from)
          .lte("date", filters.range.to),
        supabase
          .from("ads_metrics_daily")
          .select("id, client_id, account_id, campaign_id, date, spend, impressions, clicks, conversions, revenue")
          .eq("client_id", filters.clientId)
          .gte("date", prev.from)
          .lte("date", prev.to),
      ]);
      if (accounts.error) throw accounts.error;
      if (campaigns.error) throw campaigns.error;
      if (metrics.error) throw metrics.error;
      if (metricsPrev.error) throw metricsPrev.error;

      let acc = (accounts.data ?? []) as AdsAccount[];
      let camp = (campaigns.data ?? []) as AdsCampaign[];
      let met = (metrics.data ?? []) as AdsMetric[];
      let metPrev = (metricsPrev.data ?? []) as AdsMetric[];

      // Conta específica
      if (filters.accountId) {
        acc = acc.filter((a) => a.id === filters.accountId);
        camp = camp.filter((c) => c.account_id === filters.accountId);
        met = met.filter((m) => m.account_id === filters.accountId);
        metPrev = metPrev.filter((m) => m.account_id === filters.accountId);
      }
      // Plataforma (meta/google/ambas)
      if (filters.plataforma) {
        const ids = new Set(acc.filter((a) => a.plataforma === filters.plataforma).map((a) => a.id));
        acc = acc.filter((a) => ids.has(a.id));
        camp = camp.filter((c) => ids.has(c.account_id));
        met = met.filter((m) => ids.has(m.account_id));
        metPrev = metPrev.filter((m) => ids.has(m.account_id));
      }
      return { accounts: acc, campaigns: camp, metrics: met, metricsPrev: metPrev };
    },
  });
}

// ───────── agregações ─────────
const n = (v: number | string) => Number(v) || 0;

export interface KpiTotals {
  spend: number;
  impressions: number;
  clicks: number;
  conversions: number;
  ctr: number;
  cpc: number;
  cpa: number;
}
export function totalsOf(rows: AdsMetric[]): KpiTotals {
  let spend = 0,
    impressions = 0,
    clicks = 0,
    conversions = 0;
  for (const r of rows) {
    spend += n(r.spend);
    impressions += n(r.impressions);
    clicks += n(r.clicks);
    conversions += n(r.conversions);
  }
  return {
    spend,
    impressions,
    clicks,
    conversions,
    ctr: impressions > 0 ? clicks / impressions : 0,
    cpc: clicks > 0 ? spend / clicks : 0,
    cpa: conversions > 0 ? spend / conversions : 0,
  };
}

export interface TrendPoint {
  date: string;
  spend: number;
  impressions: number;
  clicks: number;
  conversions: number;
}
export function dailyTrend(rows: AdsMetric[]): TrendPoint[] {
  const map = new Map<string, TrendPoint>();
  for (const r of rows) {
    const cur =
      map.get(r.date) ?? { date: r.date, spend: 0, impressions: 0, clicks: 0, conversions: 0 };
    cur.spend += n(r.spend);
    cur.impressions += n(r.impressions);
    cur.clicks += n(r.clicks);
    cur.conversions += n(r.conversions);
    map.set(r.date, cur);
  }
  return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
}

export interface CampaignRow {
  id: string;
  nome: string;
  accountNome: string;
  plataforma: AdsPlataforma;
  status: AdsCampaign["status"];
  spend: number;
  impressions: number;
  clicks: number;
  conversions: number;
  ctr: number;
  cpc: number;
  cpa: number;
}
export function byCampaign(
  metrics: AdsMetric[],
  campaigns: AdsCampaign[],
  accounts: AdsAccount[],
): CampaignRow[] {
  const accById = new Map(accounts.map((a) => [a.id, a]));
  const campById = new Map(campaigns.map((c) => [c.id, c]));
  const agg = new Map<string, { spend: number; impressions: number; clicks: number; conversions: number }>();
  for (const m of metrics) {
    const a = agg.get(m.campaign_id) ?? { spend: 0, impressions: 0, clicks: 0, conversions: 0 };
    a.spend += n(m.spend);
    a.impressions += n(m.impressions);
    a.clicks += n(m.clicks);
    a.conversions += n(m.conversions);
    agg.set(m.campaign_id, a);
  }
  const rows: CampaignRow[] = [];
  for (const [cid, a] of agg) {
    const c = campById.get(cid);
    if (!c) continue;
    const account = accById.get(c.account_id);
    rows.push({
      id: c.id,
      nome: c.nome,
      accountNome: account?.nome ?? "—",
      plataforma: account?.plataforma ?? "meta",
      status: c.status,
      ...a,
      ctr: a.impressions > 0 ? a.clicks / a.impressions : 0,
      cpc: a.clicks > 0 ? a.spend / a.clicks : 0,
      cpa: a.conversions > 0 ? a.spend / a.conversions : 0,
    });
  }
  return rows.sort((x, y) => y.spend - x.spend);
}

export interface AccountAgg {
  account: AdsAccount;
  spend: number;
  impressions: number;
  clicks: number;
  conversions: number;
}
export function byAccount(metrics: AdsMetric[], accounts: AdsAccount[]): AccountAgg[] {
  const agg = new Map<string, { spend: number; impressions: number; clicks: number; conversions: number }>();
  for (const m of metrics) {
    const a = agg.get(m.account_id) ?? { spend: 0, impressions: 0, clicks: 0, conversions: 0 };
    a.spend += n(m.spend);
    a.impressions += n(m.impressions);
    a.clicks += n(m.clicks);
    a.conversions += n(m.conversions);
    agg.set(m.account_id, a);
  }
  return accounts
    .map((account) => ({
      account,
      ...(agg.get(account.id) ?? { spend: 0, impressions: 0, clicks: 0, conversions: 0 }),
    }))
    .sort((x, y) => y.spend - x.spend);
}

export function useAdsDerived(bundle: AdsBundle | undefined) {
  return useMemo(() => {
    if (!bundle)
      return { totals: null, totalsPrev: null, trend: [], campaignRows: [], accountRows: [] };
    return {
      totals: totalsOf(bundle.metrics),
      totalsPrev: totalsOf(bundle.metricsPrev),
      trend: dailyTrend(bundle.metrics),
      campaignRows: byCampaign(bundle.metrics, bundle.campaigns, bundle.accounts),
      accountRows: byAccount(bundle.metrics, bundle.accounts),
    };
  }, [bundle]);
}

// ───────── formatação (pt-BR) ─────────
const brl0 = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const brl2 = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const num0 = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
const num1 = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
export function fmtBRL(v: number, cents = false) {
  return cents ? brl2.format(v) : brl0.format(v);
}
export function fmtNum(v: number) {
  if (v >= 1_000_000) return `${num1.format(v / 1_000_000)}M`;
  if (v >= 10_000) return `${num1.format(v / 1_000)}k`;
  return num0.format(v);
}
export function fmtPct(v: number, digits = 2) {
  return `${(v * 100).toFixed(digits).replace(".", ",")}%`;
}
