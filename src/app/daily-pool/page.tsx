"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarClock,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  PiggyBank,
  Plus,
  Sparkles,
  TrendingDown,
  Wallet,
} from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { shiftCycleKey } from "@/lib/cycle";
import type { DailyPoolDay, DailyPoolMode, DailyPoolSummary } from "@/lib/daily-pool";
import { formatCompactINR, formatINR, ordinal } from "@/lib/utils";
import { AppShell } from "@/components/AppShell";
import { QuickAddTransactionModal } from "@/components/QuickAddTransactionModal";
import { useToast } from "@/components/Toast";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageLoader,
  ProgressBar,
} from "@/components/ui";

interface DailyPoolPayload extends DailyPoolSummary {
  currency: string;
  userName: string;
  unpaidEmiAmount: number;
  unpaidBillsAmount: number;
  totalLiquid: number;
  savingsGoals: {
    id: string;
    name: string;
    currentAmount: number;
    targetAmount: number;
    isEmiBuffer: boolean;
  }[];
  accounts: {
    id: string;
    name: string;
    balance: number;
    type: string;
  }[];
}

type FilterKey = "all" | "active" | "past" | "over";

export default function DailyPoolPage() {
  const { toast } = useToast();
  const [data, setData] = useState<DailyPoolPayload | null>(null);
  const [cycleKey, setCycleKey] = useState<string | undefined>(undefined);
  const [mode, setMode] = useState<DailyPoolMode>("rollover");
  const [filter, setFilter] = useState<FilterKey>("all");
  const [expandedDateKey, setExpandedDateKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Quick-add modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalDefaults, setModalDefaults] = useState<{
    date?: string;
    type?: "DEBIT" | "CREDIT" | "TRANSFER";
    spendingType?: "NEED" | "WANT" | "EMI" | "BILL" | "SAVING";
    amount?: string;
    title?: string;
  }>({});

  const browserTz = useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata";
    } catch {
      return "Asia/Kolkata";
    }
  }, []);

  const loadPool = useCallback(
    async (targetCycle?: string, targetMode: DailyPoolMode = mode) => {
      setError(null);
      try {
        const params = new URLSearchParams();
        if (targetCycle) params.set("cycle", targetCycle);
        params.set("mode", targetMode);
        params.set("tz", browserTz);
        const res = await apiFetch<DailyPoolPayload>(
          `/api/daily-pool?${params.toString()}`
        );
        setData(res.data);
        setExpandedDateKey((prev) =>
          prev ? prev : res.data.today?.dateKey ?? null
        );
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Failed to load daily pool";
        setError(msg);
        toast(msg, "error");
      } finally {
        setLoading(false);
      }
    },
    [browserTz, mode, toast]
  );

  useEffect(() => {
    loadPool(cycleKey, mode);
  }, [cycleKey, mode, loadPool]);

  const filteredDays = useMemo(() => {
    if (!data) return [];
    switch (filter) {
      case "active":
        return data.days.filter((d) => d.phase !== "past");
      case "past":
        return data.days.filter((d) => d.phase !== "future");
      case "over":
        return data.days.filter((d) => d.spendStatus === "over");
      default:
        return data.days;
    }
  }, [data, filter]);

  const chartData = useMemo(() => {
    if (!data) return [];
    return data.days.map((d) => ({
      name: String(d.dayOfMonth),
      fullDate: d.shortLabel,
      weekday: d.weekdayShort,
      spent: d.variableSpent,
      limit: d.spendLimit,
      saved: d.savedActual,
      potentialSave: d.potentialSave,
      phase: d.phase,
      status: d.spendStatus,
    }));
  }, [data]);

  function openSpendModal(day?: DailyPoolDay) {
    setModalDefaults({
      date: day?.dateKey ?? data?.todayDateKey,
      type: "DEBIT",
      spendingType: "WANT",
      amount: "",
      title: "",
    });
    setModalOpen(true);
  }

  function openSaveModal(day?: DailyPoolDay, suggestedAmount?: number) {
    const amt =
      suggestedAmount && suggestedAmount > 0
        ? String(Math.round(suggestedAmount))
        : day && day.potentialSave > 0
        ? String(Math.round(day.potentialSave))
        : "";
    setModalDefaults({
      date: day?.dateKey ?? data?.todayDateKey,
      type: "DEBIT",
      spendingType: "SAVING",
      amount: amt,
      title: day?.phase === "today" ? "Daily surplus saved" : "Daily savings",
    });
    setModalOpen(true);
  }

  if (loading) {
    return (
      <AppShell>
        <PageLoader label="Calculating day-wise pool..." />
      </AppShell>
    );
  }

  if (error || !data) {
    return (
      <AppShell>
        <Card className="p-8 text-center">
          <CalendarDays className="mx-auto mb-3 h-10 w-10 text-neutral-950" />
          <h2 className="font-display text-2xl text-neutral-950">
            Could not load daily pool
          </h2>
          <p className="mt-1 text-xs text-neutral-500">{error}</p>
          <Button className="mt-5" onClick={() => loadPool(cycleKey, mode)}>
            Retry
          </Button>
        </Card>
      </AppShell>
    );
  }

  const currency = data.currency;
  const today = data.today;
  const spendPctToday = today
    ? today.spendLimit > 0
      ? Math.min(100, Math.round((today.variableSpent / today.spendLimit) * 100))
      : today.variableSpent > 0
      ? 100
      : 0
    : 0;
  const savePctToday = today
    ? today.saveTarget > 0
      ? Math.min(100, Math.round((today.savedActual / today.saveTarget) * 100))
      : today.savedActual > 0
      ? 100
      : 0
    : 0;

  return (
    <AppShell onQuickAdd={() => openSpendModal()} userName={data.userName}>
      {/* Header + Cycle Stepper + Mode Toggle */}
      <div className="animate-rise mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-neutral-400">
            Day-Wise Pool ·{" "}
            {data.cycleStatus === "active"
              ? `Day ${data.daysElapsed} of ${data.totalDays} · ${data.daysRemaining}d left`
              : data.cycleStatus === "past"
              ? "Completed Cycle"
              : "Upcoming Cycle"}
          </p>
          <h1 className="font-display mt-0.5 text-3xl leading-[1.05] tracking-tight text-neutral-950 sm:text-4xl">
            Spend &amp; <span className="italic">save daily</span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex h-10 items-center rounded-full border border-neutral-300 bg-white px-1">
            <button
              type="button"
              onClick={() => {
                setExpandedDateKey(null);
                setCycleKey(shiftCycleKey(data.cycleKey, -1));
              }}
              className="flex h-8 w-8 items-center justify-center rounded-full text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-950 active:scale-90 cursor-pointer"
              aria-label="Previous cycle"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="font-mono px-2.5 text-[11px] font-semibold text-neutral-950 whitespace-nowrap">
              {data.cycleLabel}
            </span>
            <button
              type="button"
              onClick={() => {
                setExpandedDateKey(null);
                setCycleKey(shiftCycleKey(data.cycleKey, 1));
              }}
              className="flex h-8 w-8 items-center justify-center rounded-full text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-950 active:scale-90 cursor-pointer"
              aria-label="Next cycle"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div
            className="inline-flex h-10 items-center rounded-full border border-neutral-300 bg-neutral-100 p-1"
            role="group"
            aria-label="Calculation mode"
          >
            {(["rollover", "fixed"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`h-8 rounded-full px-3 text-[10px] font-semibold uppercase tracking-[0.08em] transition-all cursor-pointer ${
                  mode === m
                    ? "bg-neutral-950 text-white"
                    : "text-neutral-500 hover:text-neutral-950"
                }`}
              >
                {m === "rollover" ? "Rollover" : "Fixed"}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Hero Split Card: Spend Today + Save Today */}
      <div className="animate-rise mb-5 grid gap-4 lg:grid-cols-12">
        <div className="pattern-diagonal rounded-[28px] border border-neutral-900 bg-neutral-950 p-5 text-white shadow-xl sm:p-6 lg:col-span-7">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-neutral-400">
                {today
                  ? `Can Spend Today · ${today.shortLabel}`
                  : data.cycleStatus === "past"
                  ? "Avg Daily Spend"
                  : "Planned Daily Spend"}
              </p>
              <p className="font-money mt-2 text-4xl font-bold leading-none tracking-tight sm:text-5xl">
                {today
                  ? formatINR(Math.max(0, today.spendRemaining), { currency })
                  : formatINR(
                      data.cycleStatus === "past"
                        ? data.avgDailySpend
                        : data.baselineDailySpend,
                      { currency }
                    )}
              </p>
              <p className="mt-2 text-xs text-neutral-400">
                {today ? (
                  <>
                    {today.spendRemaining < 0 ? (
                      <span className="font-semibold text-white">
                        Over by {formatINR(Math.abs(today.spendRemaining), { currency })}
                      </span>
                    ) : (
                      <>Left of {formatINR(today.spendLimit, { currency })} limit</>
                    )}{" "}
                    · Spent{" "}
                    <span className="font-money text-neutral-200">
                      {formatINR(today.variableSpent, { currency })}
                    </span>
                  </>
                ) : data.cycleStatus === "past" ? (
                  <>
                    Baseline was{" "}
                    <span className="font-money text-neutral-200">
                      {formatINR(data.baselineDailySpend, { currency })}/day
                    </span>
                  </>
                ) : (
                  <>
                    Across {data.totalDays} days · Pool{" "}
                    <span className="font-money text-neutral-200">
                      {formatINR(data.totalCycleSpendable, { currency })}
                    </span>
                  </>
                )}
              </p>
            </div>
            <Badge variant="inverse">
              {mode === "rollover" ? "Dynamic" : "Flat Target"}
            </Badge>
          </div>

          {today && (
            <div className="mt-4">
              <ProgressBar pct={spendPctToday} inverted />
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
            <div className="text-xs text-neutral-400">
              {data.tomorrowSpendLimit !== null ? (
                <>
                  Tomorrow&apos;s pace:{" "}
                  <span className="font-money font-semibold text-white">
                    {formatINR(data.tomorrowSpendLimit, { currency })}/day
                  </span>
                </>
              ) : (
                <>
                  Total variable spend:{" "}
                  <span className="font-money font-semibold text-white">
                    {formatINR(data.totalVariableSpent, { currency })}
                  </span>
                </>
              )}
            </div>
            <Button
              size="sm"
              variant="inverse"
              onClick={() => openSpendModal(today ?? undefined)}
            >
              <Plus className="h-3.5 w-3.5" />
              Log Spend
            </Button>
          </div>
        </div>

        {/* Save Today Card */}
        <Card className="flex flex-col justify-between p-5 sm:p-6 lg:col-span-5">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-neutral-400">
                  {today
                    ? "Can Save Today"
                    : data.cycleStatus === "past"
                    ? "Avg Daily Saved"
                    : "Daily Save Target"}
                </p>
                <p className="font-money mt-2 text-4xl font-bold leading-none tracking-tight text-neutral-950">
                  {today
                    ? formatINR(today.potentialSave, { currency })
                    : formatINR(
                        data.cycleStatus === "past"
                          ? data.avgDailySave
                          : data.baselineDailySave,
                        { currency }
                      )}
                </p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-neutral-200 bg-neutral-50 text-neutral-950">
                <PiggyBank className="h-4.5 w-4.5" />
              </div>
            </div>

            {today ? (
              <div className="mt-3 space-y-2">
                <div className="flex items-center justify-between text-xs text-neutral-600">
                  <span>Daily goal remaining</span>
                  <span className="font-money font-semibold text-neutral-950">
                    {formatINR(today.saveRemaining, { currency })}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-neutral-600">
                  <span>Unspent spend surplus</span>
                  <span className="font-money font-semibold text-neutral-950">
                    +{formatINR(today.bonusSaveable, { currency })}
                  </span>
                </div>
                <div className="pt-1">
                  <ProgressBar pct={savePctToday} />
                  <p className="mt-1 text-[10px] text-neutral-500">
                    Saved today: {formatINR(today.savedActual, { currency })} /{" "}
                    {formatINR(today.saveTarget, { currency })} target
                  </p>
                </div>
              </div>
            ) : (
              <p className="mt-3 text-xs text-neutral-500">
                Cycle savings progress:{" "}
                <span className="font-money font-semibold text-neutral-950">
                  {formatINR(data.totalSavedInCycle, { currency })}
                </span>{" "}
                / {formatINR(data.totalSavingsTarget, { currency })}
              </p>
            )}
          </div>

          <div className="mt-5 flex items-center justify-between gap-2 border-t border-neutral-100 pt-4">
            <span className="text-[11px] text-neutral-500">
              Goal left:{" "}
              <strong className="font-money text-neutral-950">
                {formatINR(data.totalRemainingSavingsTarget, { currency })}
              </strong>
            </span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => openSaveModal(today ?? undefined)}
            >
              <PiggyBank className="h-3.5 w-3.5" />
              Save Now
            </Button>
          </div>
        </Card>
      </div>

      {/* 4-Tile Metrics Row */}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
              Baseline / Day
            </span>
            <CalendarDays className="h-4 w-4 text-neutral-950" />
          </div>
          <p className="font-money mt-2 text-xl font-bold text-neutral-950">
            {formatINR(data.baselineDailySpend, { currency })}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500">
            Save {formatINR(data.baselineDailySave, { currency })}/day
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
              Avg Daily Burn
            </span>
            <TrendingDown className="h-4 w-4 text-neutral-950" />
          </div>
          <p className="font-money mt-2 text-xl font-bold text-neutral-950">
            {formatINR(data.avgDailySpend, { currency })}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500">
            {data.avgDailySpend > data.baselineDailySpend
              ? "Above baseline"
              : "Within baseline"}
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
              Discipline
            </span>
            <Check className="h-4 w-4 text-neutral-950" />
          </div>
          <p className="font-money mt-2 text-xl font-bold text-neutral-950">
            {data.daysUnderLimit} / {data.daysUnderLimit + data.daysOverLimit}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500">
            {data.daysOverLimit} over · {data.daysSavingsMet} saved
          </p>
        </Card>

        <Card className="pattern-diagonal-light p-4">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-500">
              Extra Savings
            </span>
            <Sparkles className="h-4 w-4 text-neutral-950" />
          </div>
          <p className="font-money mt-2 text-xl font-bold text-neutral-950">
            {formatINR(data.projectedExtraSavings, { currency })}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500">
            {data.projectedEndSpendSurplus < 0
              ? `Short ${formatINR(Math.abs(data.projectedEndSpendSurplus), { currency })}`
              : "Projected buffer"}
          </p>
        </Card>
      </div>

      {/* Monochrome Daily Spend vs Limit Chart */}
      <Card className="mb-5 p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl tracking-tight text-neutral-950">
              Daily Spend Curve
            </h2>
            <p className="text-xs text-neutral-500">
              Variable spend (Needs + Wants) across your cycle vs. dashed daily baseline (
              {formatINR(data.baselineDailySpend, { currency })}/day).
            </p>
          </div>
          <div className="flex items-center gap-3 text-[10px] font-semibold uppercase tracking-[0.1em] text-neutral-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-neutral-950" />
              Over / Today
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-neutral-400" />
              Under
            </span>
          </div>
        </div>

        <div className="h-56 w-full sm:h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 8, right: 6, left: -16, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#e5e5e5"
              />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 10, fill: "#737373" }}
                axisLine={false}
                tickLine={false}
                interval="preserveStartEnd"
              />
              <YAxis
                tickFormatter={(v) => formatCompactINR(Number(v))}
                tick={{ fontSize: 10, fill: "#737373" }}
                axisLine={false}
                tickLine={false}
                width={52}
              />
              <Tooltip
                cursor={{ fill: "rgba(10,10,10,0.04)" }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const row = payload[0].payload;
                  return (
                    <div className="rounded-xl border border-neutral-900 bg-neutral-950 px-3 py-2 text-[11px] text-white shadow-lg">
                      <p className="font-semibold">
                        {row.fullDate} · {row.weekday}
                      </p>
                      <p className="font-money mt-1 text-neutral-300">
                        Spent: {formatINR(row.spent, { currency })}
                      </p>
                      <p className="font-money text-neutral-300">
                        Limit: {formatINR(row.limit, { currency })}
                      </p>
                      <p className="font-money text-white">
                        Saveable: {formatINR(row.potentialSave, { currency })}
                      </p>
                    </div>
                  );
                }}
              />
              {data.baselineDailySpend > 0 && (
                <ReferenceLine
                  y={data.baselineDailySpend}
                  stroke="#0a0a0a"
                  strokeDasharray="4 4"
                  strokeWidth={1.25}
                />
              )}
              <Bar
                dataKey="spent"
                radius={[4, 4, 0, 0]}
                maxBarSize={18}
                isAnimationActive={false}
              >
                {chartData.map((entry) => (
                  <Cell
                    key={entry.fullDate}
                    fill={
                      entry.status === "over" || entry.phase === "today"
                        ? "#0a0a0a"
                        : "#a3a3a3"
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Filter Pills + Expandable Day-by-Day Pool Ledger */}
      <Card className="p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-2xl tracking-tight text-neutral-950">
              Day-by-Day Breakdown
            </h2>
            <p className="text-xs text-neutral-500">
              {mode === "rollover"
                ? "Underspending rolls forward to raise future daily limits. Overspending tightens them."
                : "Flat daily baseline divided evenly across every day of this cycle."}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { key: "all", label: `All (${data.days.length})` },
                { key: "active", label: "Today & Next" },
                { key: "past", label: "Past" },
                { key: "over", label: `Over (${data.daysOverLimit})` },
              ] as const
            ).map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                className={`h-8 shrink-0 rounded-full border px-3 text-[10px] font-semibold uppercase tracking-[0.08em] transition-all cursor-pointer ${
                  filter === f.key
                    ? "border-neutral-950 bg-neutral-950 text-white"
                    : "border-neutral-200 bg-white text-neutral-600 hover:border-neutral-400"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {filteredDays.length === 0 ? (
          <EmptyState
            icon={<Wallet className="h-5 w-5" />}
            title="No days match this filter"
            description="Try switching back to All days to inspect the complete cycle breakdown."
            action={
              <Button size="sm" variant="outline" onClick={() => setFilter("all")}>
                Show All Days
              </Button>
            }
          />
        ) : (
          <div className="space-y-2">
            {filteredDays.map((day) => {
              const expanded = expandedDateKey === day.dateKey;
              const isToday = day.phase === "today";
              const isOver = day.spendStatus === "over";
              const barPct =
                day.spendLimit > 0
                  ? Math.min(100, Math.round((day.variableSpent / day.spendLimit) * 100))
                  : day.variableSpent > 0
                  ? 100
                  : 0;

              return (
                <div
                  key={day.dateKey}
                  className={`rounded-2xl border transition-colors ${
                    isToday
                      ? "border-neutral-950 bg-neutral-950 text-white"
                      : isOver
                      ? "border-neutral-400 bg-neutral-50 text-neutral-950"
                      : day.phase === "future"
                      ? "border-dashed border-neutral-300 bg-white text-neutral-900"
                      : "border-neutral-200 bg-white text-neutral-950 hover:border-neutral-400"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedDateKey(expanded ? null : day.dateKey)
                    }
                    className="flex w-full items-center gap-3 p-3.5 text-left cursor-pointer sm:p-4"
                  >
                    {/* Date Badge */}
                    <div
                      className={`flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl border ${
                        isToday
                          ? "border-white/20 bg-white text-neutral-950"
                          : "border-neutral-200 bg-neutral-50 text-neutral-950"
                      }`}
                    >
                      <span className="font-mono text-sm font-bold leading-none">
                        {day.dayOfMonth}
                      </span>
                      <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-wider text-neutral-500">
                        {day.weekdayShort}
                      </span>
                    </div>

                    {/* Spend & Save Summary */}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-semibold">
                          {day.shortLabel}
                        </span>
                        <span className="font-mono text-[10px] text-neutral-400">
                          {ordinal(day.dayNumber)} day
                        </span>
                        {isToday && <Badge variant="inverse">Today</Badge>}
                        {!isToday && isOver && <Badge variant="solid">Over</Badge>}
                        {!isToday &&
                          day.phase === "past" &&
                          day.spendStatus === "under" && (
                            <Badge variant="outline">Under</Badge>
                          )}
                        {day.saveStatus === "met" &&
                          (day.saveTarget > 0 || day.savedActual > 0) && (
                            <Badge variant={isToday ? "inverse" : "outline"}>
                              <Check className="h-2.5 w-2.5" />
                              Goal Met
                            </Badge>
                          )}
                        {day.hasEmiDue && (
                          <Badge variant={isToday ? "inverse" : "dashed"}>
                            EMI Due
                          </Badge>
                        )}
                      </div>

                      <div className="mt-2 flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-4">
                        <div className="flex-1">
                          <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
                            <span
                              className={`whitespace-nowrap ${
                                isToday ? "text-neutral-300" : "text-neutral-500"
                              }`}
                            >
                              Spent{" "}
                              <strong
                                className={`font-money ${
                                  isToday ? "text-white" : "text-neutral-950"
                                }`}
                              >
                                {formatINR(day.variableSpent, { currency })}
                              </strong>{" "}
                              / {formatINR(day.spendLimit, { currency })}
                            </span>
                            <span
                              className={`font-money whitespace-nowrap font-semibold ${
                                isToday
                                  ? "text-white"
                                  : isOver
                                  ? "text-neutral-950"
                                  : "text-neutral-600"
                              }`}
                            >
                              {day.phase === "future"
                                ? "Planned"
                                : day.spendRemaining < 0
                                ? `−${formatINR(Math.abs(day.spendRemaining), { currency })}`
                                : `${formatINR(day.spendRemaining, { currency })} left`}
                            </span>
                          </div>
                          <ProgressBar pct={barPct} inverted={isToday} />
                        </div>

                        <div className="flex shrink-0 items-center justify-between gap-3 text-[11px] sm:w-48 sm:flex-col sm:items-end sm:gap-0.5">
                          <span
                            className={`whitespace-nowrap ${
                              isToday ? "text-neutral-400" : "text-neutral-500"
                            }`}
                          >
                            Saveable:{" "}
                            <strong
                              className={`font-money ${
                                isToday ? "text-white" : "text-neutral-950"
                              }`}
                            >
                              {formatINR(day.potentialSave, { currency })}
                            </strong>
                          </span>
                          <span className="whitespace-nowrap text-neutral-400">
                            Saved {formatINR(day.savedActual, { currency })} /{" "}
                            {formatINR(day.saveTarget, { currency })}
                          </span>
                        </div>
                      </div>
                    </div>

                    <ChevronDown
                      className={`h-4 w-4 shrink-0 transition-transform ${
                        isToday ? "text-neutral-400" : "text-neutral-400"
                      } ${expanded ? "rotate-180" : ""}`}
                    />
                  </button>

                  {/* Expanded Day Details */}
                  {expanded && (
                    <div
                      className={`border-t px-4 pb-4 pt-3 text-xs ${
                        isToday
                          ? "border-white/10 text-neutral-200"
                          : "border-neutral-100 text-neutral-700"
                      }`}
                    >
                      <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <div
                          className={`rounded-xl border px-3 py-2 ${
                            isToday
                              ? "border-white/10 bg-white/5"
                              : "border-neutral-200 bg-neutral-50"
                          }`}
                        >
                          <p className="text-[10px] uppercase tracking-wider opacity-60">
                            Needs
                          </p>
                          <p className="font-money mt-0.5 font-semibold">
                            {formatINR(day.needsSpent, { currency })}
                          </p>
                        </div>
                        <div
                          className={`rounded-xl border px-3 py-2 ${
                            isToday
                              ? "border-white/10 bg-white/5"
                              : "border-neutral-200 bg-neutral-50"
                          }`}
                        >
                          <p className="text-[10px] uppercase tracking-wider opacity-60">
                            Wants
                          </p>
                          <p className="font-money mt-0.5 font-semibold">
                            {formatINR(day.wantsSpent, { currency })}
                          </p>
                        </div>
                        <div
                          className={`rounded-xl border px-3 py-2 ${
                            isToday
                              ? "border-white/10 bg-white/5"
                              : "border-neutral-200 bg-neutral-50"
                          }`}
                        >
                          <p className="text-[10px] uppercase tracking-wider opacity-60">
                            Fixed / EMI
                          </p>
                          <p className="font-money mt-0.5 font-semibold">
                            {formatINR(day.fixedSpent, { currency })}
                          </p>
                        </div>
                        <div
                          className={`rounded-xl border px-3 py-2 ${
                            isToday
                              ? "border-white/10 bg-white/5"
                              : "border-neutral-200 bg-neutral-50"
                          }`}
                        >
                          <p className="text-[10px] uppercase tracking-wider opacity-60">
                            Income
                          </p>
                          <p className="font-money mt-0.5 font-semibold">
                            {formatINR(day.incomeReceived, { currency })}
                          </p>
                        </div>
                      </div>

                      {day.obligationsDue.length > 0 && (
                        <div className="mb-3 space-y-1.5">
                          <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] opacity-60">
                            <CalendarClock className="h-3 w-3" />
                            Scheduled Obligations
                          </p>
                          {day.obligationsDue.map((ob) => (
                            <div
                              key={ob.id}
                              className={`flex items-center justify-between rounded-xl border px-3 py-2 ${
                                isToday
                                  ? "border-white/15 bg-white/5"
                                  : "border-dashed border-neutral-300 bg-white"
                              }`}
                            >
                              <span>
                                <strong>{ob.name}</strong> · {ob.kind} ({ob.status})
                              </span>
                              <span className="font-money font-semibold">
                                {formatINR(ob.amountDue, { currency })}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {day.transactions.length > 0 ? (
                        <div className="mb-3 space-y-1.5">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] opacity-60">
                            Entries ({day.transactions.length})
                          </p>
                          {day.transactions.map((tx) => (
                            <div
                              key={tx.id}
                              className={`flex items-center justify-between rounded-xl px-3 py-2 ${
                                isToday ? "bg-white/5" : "bg-neutral-50"
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                {tx.type === "CREDIT" ? (
                                  <ArrowDownLeft className="h-3.5 w-3.5 shrink-0" />
                                ) : (
                                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-60" />
                                )}
                                <div className="min-w-0">
                                  <p className="truncate font-medium">
                                    {tx.title}
                                  </p>
                                  <p className="truncate text-[10px] opacity-60">
                                    {tx.spendingType}
                                    {tx.categoryName ? ` · ${tx.categoryName}` : ""}
                                    {tx.accountName ? ` · ${tx.accountName}` : ""}
                                  </p>
                                </div>
                              </div>
                              <span className="font-money shrink-0 font-semibold">
                                {tx.type === "CREDIT"
                                  ? "+"
                                  : tx.type === "DEBIT"
                                  ? "−"
                                  : ""}
                                {formatINR(tx.amount, { currency })}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="mb-3 text-[11px] opacity-60">
                          No transactions recorded on {day.shortLabel}.
                        </p>
                      )}

                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant={isToday ? "inverse" : "primary"}
                          onClick={() => openSpendModal(day)}
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Log Spend
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className={
                            isToday
                              ? "border-white/25 bg-transparent text-white hover:border-white hover:bg-white/10"
                              : ""
                          }
                          onClick={() => openSaveModal(day)}
                        >
                          <PiggyBank className="h-3.5 w-3.5" />
                          {day.potentialSave > 0
                            ? `Save ${formatINR(day.potentialSave, { currency })}`
                            : "Log Savings"}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <QuickAddTransactionModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={() => loadPool(data.cycleKey, mode)}
        safeToSpendPool={data.totalRemainingSpendPool}
        safeDailySpend={data.today?.spendLimit ?? data.baselineDailySpend}
        daysRemaining={data.daysRemaining}
        unpaidEmiAmount={data.unpaidEmiAmount}
        totalLiquid={data.totalLiquid}
        defaultDate={modalDefaults.date}
        defaultType={modalDefaults.type}
        defaultSpendingType={modalDefaults.spendingType}
        defaultAmount={modalDefaults.amount}
        defaultTitle={modalDefaults.title}
      />
    </AppShell>
  );
}
