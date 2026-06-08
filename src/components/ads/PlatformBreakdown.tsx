import { fmtBRL, type AccountAgg } from "@/hooks/useAdsData";

// Split de investimento por plataforma (Meta vs Google), a partir das contas agregadas.

export function PlatformBreakdown({ accountRows }: { accountRows: AccountAgg[] }) {
  let meta = 0;
  let google = 0;
  for (const r of accountRows) {
    if (r.account.plataforma === "meta") meta += r.spend;
    else google += r.spend;
  }
  const total = meta + google;
  const pct = (v: number) => (total > 0 ? (v / total) * 100 : 0);

  const rows = [
    { label: "Meta", value: meta, color: "var(--color-primary)" },
    { label: "Google", value: google, color: "var(--color-warning)" },
  ];

  return (
    <div className="panel">
      <div className="mb-4">
        <h3 className="font-display text-lg font-bold tracking-[-0.015em]">Por plataforma</h3>
        <p className="text-xs text-foreground-soft">Investimento Meta vs Google</p>
      </div>
      {total === 0 ? (
        <div className="grid h-[200px] place-items-center text-sm text-foreground-soft">Sem investimento.</div>
      ) : (
        <div className="space-y-4">
          {rows.map((r) => (
            <div key={r.label}>
              <div className="mb-1 flex items-center justify-between text-sm">
                <span className="font-medium">{r.label}</span>
                <span className="text-foreground-soft">
                  {fmtBRL(r.value)} · {pct(r.value).toFixed(0)}%
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-card-soft">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${pct(r.value)}%`, background: r.color }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
