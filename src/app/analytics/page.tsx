"use client";

import React, { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3 } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { formatCompactINR, formatDateShort, formatINR } from "@/lib/utils";
import { AppShell } from "@/components/AppShell";
import { Badge, Card, EmptyState, PageHeader, PageLoader } from "@/components/ui";

interface AnalyticsData {
  cycleKey: string;
  cycleTrends: {
    cycleKey: string;
    label: string;
    fullLabel: string;
    income: number;
    expenses: number;
    needs: number;
    wants: number;
    fixed: number;
    saved: number;
    net: number;
  }[];
  spendingMix: { key: string; name: string; value: number; color: string }[];
  categoryBreakdown: {
    name: string;
    color: string;
    amount: number;
    count: number;
    spendingType: string;
  }[];
  impulse: {
    totalAmount: number;
    count: number;
    items: {
      id: string;
      title: string;
      amount: number;
      date: string;
      categoryName: string;
    }[];
  };
  insights: {
    totalOutflow: number;
    wantsSharePct: number;
    savingsSharePct: number;
  };
}

const MONO_SERIES = ["#0a0a0a", "#404040", "#737373", "#a3a3a3", "#d4d4d4"];

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<AnalyticsData>("/api/analytics")
      .then((res) => setData(res.data))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell>
      <PageHeader
        eyebrow="Insights"
        title="Analytics"
        subtitle="Track cashflow discipline, category share, and impulse spending leaks."
      />

      {loading ? (
        <PageLoader label="Analyzing cashflow..." />
      ) : !data ? (
        <EmptyState
          icon={<BarChart3 className="h-5 w-5" />}
          title="No analytics yet"
          description="Log salary credits and daily spends to unlock insights."
        />
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            <div className="rounded-2xl bg-neutral-950 p-3.5 text-white sm:p-4">
              <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
                Outflow
              </p>
              <p className="font-money mt-1 text-base font-bold sm:text-xl">
                {formatINR(data.insights.totalOutflow)}
              </p>
            </div>
            <Card className="p-3.5 sm:p-4">
              <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
                Wants Share
              </p>
              <p className="font-money mt-1 text-base font-bold text-neutral-950 sm:text-xl">
                {data.insights.wantsSharePct}%
              </p>
            </Card>
            <Card className="p-3.5 sm:p-4">
              <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
                Impulse
              </p>
              <p className="font-money mt-1 text-base font-bold text-neutral-950 sm:text-xl">
                {formatINR(data.impulse.totalAmount)}
              </p>
            </Card>
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            <Card className="p-5 lg:col-span-7">
              <h2 className="font-display mb-4 text-2xl tracking-tight text-neutral-950">
                6-Cycle Cashflow
              </h2>
              <div className="h-64 w-full sm:h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.cycleTrends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: "#525252" }}
                      axisLine={{ stroke: "#e5e5e5" }}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={(v) => formatCompactINR(Number(v))}
                      tick={{ fontSize: 10, fill: "#737373" }}
                      axisLine={false}
                      tickLine={false}
                      width={52}
                    />
                    <Tooltip
                      formatter={(val) => formatINR(Number(val ?? 0))}
                      contentStyle={{
                        backgroundColor: "#0a0a0a",
                        border: "1px solid #262626",
                        borderRadius: "12px",
                        color: "#ffffff",
                        fontSize: "12px",
                      }}
                      itemStyle={{ color: "#ffffff" }}
                      labelStyle={{ color: "#a3a3a3", marginBottom: "4px" }}
                    />
                    <Legend wrapperStyle={{ fontSize: "11px" }} />
                    <Bar dataKey="income" name="Inflow" fill="#0a0a0a" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="expenses" name="Outflow" fill="#737373" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="saved" name="Saved" fill="#d4d4d4" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="p-5 lg:col-span-5">
              <h2 className="font-display mb-4 text-2xl tracking-tight text-neutral-950">
                Spending Mix
              </h2>
              {data.spendingMix.length === 0 ? (
                <div className="flex h-60 items-center justify-center text-xs text-neutral-400">
                  No expenses logged in this cycle yet.
                </div>
              ) : (
                <div className="h-64 w-full sm:h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={data.spendingMix}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="46%"
                        innerRadius={52}
                        outerRadius={88}
                        paddingAngle={3}
                        stroke="#ffffff"
                        strokeWidth={2}
                      >
                        {data.spendingMix.map((entry, idx) => (
                          <Cell
                            key={entry.key}
                            fill={MONO_SERIES[idx % MONO_SERIES.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(val) => formatINR(Number(val ?? 0))}
                        contentStyle={{
                          backgroundColor: "#0a0a0a",
                          border: "1px solid #262626",
                          borderRadius: "12px",
                          color: "#ffffff",
                          fontSize: "12px",
                        }}
                        itemStyle={{ color: "#ffffff" }}
                      />
                      <Legend wrapperStyle={{ fontSize: "11px" }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <Card className="p-5">
              <h2 className="font-display mb-4 text-2xl tracking-tight text-neutral-950">
                By Category
              </h2>
              {data.categoryBreakdown.length === 0 ? (
                <p className="text-xs text-neutral-400">
                  Log debit entries to view breakdown.
                </p>
              ) : (
                <div className="space-y-3.5">
                  {data.categoryBreakdown.map((c, idx) => {
                    const pct =
                      data.insights.totalOutflow > 0
                        ? Math.round((c.amount / data.insights.totalOutflow) * 100)
                        : 0;
                    return (
                      <div key={c.name} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-neutral-900">
                            {c.name}{" "}
                            <span className="text-neutral-400">({c.count})</span>
                          </span>
                          <span className="font-money font-bold text-neutral-950">
                            {formatINR(c.amount)}{" "}
                            <span className="font-normal text-neutral-400">
                              {pct}%
                            </span>
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-100">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{
                              width: `${Math.min(100, pct)}%`,
                              backgroundColor: MONO_SERIES[idx % MONO_SERIES.length],
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            <Card className="p-5">
              <h2 className="font-display mb-4 text-2xl tracking-tight text-neutral-950">
                Impulse Log
              </h2>
              {data.impulse.items.length === 0 ? (
                <p className="text-xs leading-relaxed text-neutral-500">
                  No impulse purchases flagged this cycle. Flag unnecessary buys
                  when logging to uncover leaks.
                </p>
              ) : (
                <div className="divide-y divide-neutral-100">
                  {data.impulse.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between py-2.5"
                    >
                      <div>
                        <p className="text-sm font-semibold text-neutral-950">
                          {item.title}
                        </p>
                        <p className="text-[11px] text-neutral-500">
                          {item.categoryName} · {formatDateShort(item.date)}
                        </p>
                      </div>
                      <Badge variant="dashed">{formatINR(item.amount)}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}
    </AppShell>
  );
}
