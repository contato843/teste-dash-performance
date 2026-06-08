import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { fmtBRL, fmtNum, type TrendPoint } from "@/hooks/useAdsData";

// Tendência diária (investimento) com cliques no tooltip. Recharts 3.x (já na produção).

function ddmm(date: string) {
  const [, m, d] = date.split("-");
  return `${d}/${m}`;
}

export function AdsTrendChart({ data }: { data: TrendPoint[] }) {
  return (
    <div className="panel">
      <div className="mb-4">
        <h3 className="font-display text-lg font-bold tracking-[-0.015em]">Investimento diário</h3>
        <p className="text-xs text-foreground-soft">Gasto por dia no período selecionado</p>
      </div>
      {data.length === 0 ? (
        <div className="grid h-[260px] place-items-center text-sm text-foreground-soft">
          Sem dados no período.
        </div>
      ) : (
        <div className="h-[260px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
              <defs>
                <linearGradient id="adsSpend" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-primary)" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-card-line)" vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={ddmm}
                tick={{ fontSize: 11, fill: "var(--color-foreground-soft)" }}
                tickLine={false}
                axisLine={false}
                minTickGap={24}
              />
              <YAxis
                tickFormatter={(v) => fmtBRL(Number(v))}
                tick={{ fontSize: 11, fill: "var(--color-foreground-soft)" }}
                tickLine={false}
                axisLine={false}
                width={64}
              />
              <Tooltip
                contentStyle={{
                  background: "var(--color-card)",
                  border: "1px solid var(--color-card-line)",
                  borderRadius: 8,
                  fontSize: 12,
                }}
                labelFormatter={(l) => ddmm(String(l))}
                formatter={(value: number | string, name: string) =>
                  name === "spend" ? [fmtBRL(Number(value), true), "Investimento"] : [fmtNum(Number(value)), name]
                }
              />
              <Area
                type="monotone"
                dataKey="spend"
                stroke="var(--color-primary)"
                strokeWidth={2}
                fill="url(#adsSpend)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
