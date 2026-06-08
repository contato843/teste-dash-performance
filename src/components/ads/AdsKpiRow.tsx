import { DollarSign, Eye, MousePointerClick, Target, type LucideIcon } from "lucide-react";
import { fmtBRL, fmtNum, fmtPct, type KpiTotals } from "@/hooks/useAdsData";

// Linha de KPIs do dashboard de Ads, auto-contida (sem depender da API do KpiCard).
// Mostra delta vs período anterior quando há base de comparação.

type Tone = "blue" | "green" | "amber" | "pink";

const TONE: Record<Tone, { bg: string; fg: string }> = {
  blue: { bg: "bg-primary-soft", fg: "text-primary" },
  green: { bg: "bg-success-soft", fg: "text-success" },
  amber: { bg: "bg-warning-soft", fg: "text-warning" },
  pink: { bg: "bg-destructive-soft", fg: "text-destructive" },
};

function delta(cur: number, prev: number): { kind: "up" | "down" | "flat"; text: string } {
  if (prev <= 0) return { kind: cur > 0 ? "up" : "flat", text: cur > 0 ? "novo" : "—" };
  const pct = ((cur - prev) / prev) * 100;
  if (Math.abs(pct) < 0.5) return { kind: "flat", text: "0%" };
  return { kind: pct > 0 ? "up" : "down", text: `${pct > 0 ? "+" : "−"}${Math.abs(pct).toFixed(0)}%` };
}

function Card({
  icon: Icon,
  tone,
  label,
  value,
  footer,
  d,
}: {
  icon: LucideIcon;
  tone: Tone;
  label: string;
  value: string;
  footer: string;
  d?: { kind: "up" | "down" | "flat"; text: string };
}) {
  const t = TONE[tone];
  return (
    <div className="rounded-xl border border-card-line bg-card p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${t.bg} ${t.fg}`}>
          <Icon className="h-4.5 w-4.5" />
        </div>
        {d && (
          <span
            className={`text-xs font-semibold ${
              d.kind === "up" ? "text-success" : d.kind === "down" ? "text-destructive" : "text-foreground-soft"
            }`}
          >
            {d.text}
          </span>
        )}
      </div>
      <div className="mt-3 text-[11px] font-medium uppercase tracking-wider text-foreground-soft">{label}</div>
      <div className="font-display text-2xl font-bold tracking-[-0.02em]">{value}</div>
      <div className="mt-0.5 text-xs text-foreground-soft">{footer}</div>
    </div>
  );
}

export function AdsKpiRow({ totals, totalsPrev }: { totals: KpiTotals; totalsPrev: KpiTotals | null }) {
  const p = totalsPrev;
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
      <Card
        icon={DollarSign}
        tone="blue"
        label="Investimento"
        value={fmtBRL(totals.spend)}
        footer="vs. período anterior"
        d={p ? delta(totals.spend, p.spend) : undefined}
      />
      <Card
        icon={Eye}
        tone="green"
        label="Impressões"
        value={fmtNum(totals.impressions)}
        footer={`CTR ${fmtPct(totals.ctr)}`}
        d={p ? delta(totals.impressions, p.impressions) : undefined}
      />
      <Card
        icon={MousePointerClick}
        tone="amber"
        label="Cliques"
        value={fmtNum(totals.clicks)}
        footer={`CPC ${fmtBRL(totals.cpc, true)}`}
        d={p ? delta(totals.clicks, p.clicks) : undefined}
      />
      <Card
        icon={Target}
        tone="pink"
        label="Conversões"
        value={fmtNum(totals.conversions)}
        footer={totals.conversions > 0 ? `CPA ${fmtBRL(totals.cpa, true)}` : "—"}
        d={p ? delta(totals.conversions, p.conversions) : undefined}
      />
    </div>
  );
}
