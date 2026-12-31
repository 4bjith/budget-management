"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Lock,
  PiggyBank,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  Wallet,
} from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { shiftCycleKey } from "@/lib/cycle";
import type { DailyPoolDay } from "@/lib/daily-pool";
import type { CycleSnapshot } from "@/lib/finance-engine";
import { formatDateShort, formatDayMonth, formatINR, ordinal } from "@/lib/utils";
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

interface DashboardDailyStripItem {
  dateKey: string;
  dayOfMonth: number;
  weekdayShort: string;
  shortLabel: string;
  phase: "past" | "today" | "future";
  spendLimit: number;
  variableSpent: number;
  spendRemaining: number;
  spendStatus: string;
  saveTarget: number;
  savedActual: number;
  potentialSave: number;
  saveStatus: string;
  hasEmiDue: boolean;
}

interface DashboardPayload extends CycleSnapshot {
  dailyPool?: {
    cycleStatus: "active" | "past" | "future";
    todayDateKey: string;
    daysElapsed?: number;
    daysRemaining?: number;
    baselineDailySpend: number;
    baselineDailySave: number;
    avgDailySpend: number;
    avgDailySave: number;
    daysUnderLimit: number;
    daysOverLimit: number;
    daysSavingsMet: number;
    tomorrowSpendLimit: number | null;
    tomorrowSaveTarget: number | null;
    projectedExtraSavings: number;
    today: DailyPoolDay | null;
    strip: DashboardDailyStripItem[];
  };
  recentTransactions: {
    id: string;
    title: string;
    type: "CREDIT" | "DEBIT" | "TRANSFER";
    spendingType: string;
    amount: number;
    date: string;
    isImpulse: boolean;
    account: { id: string; name: string; color: string };
    toAccount: { id: string; name: string } | null;
    category: { id: string; name: string; color: string } | null;
  }[];
  budgetProgress: {
    id: string;
    categoryId: string;
    categoryName: string;
    categoryColor: string;
    monthlyLimit: number;
    spent: number;
    remaining: number;
    pct: number;
  }[];
}

export default function DashboardPage() {
  const { toast } = useToast();
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [cycleKey, setCycleKey] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  const loadDashboard = useCallback(async (targetCycle?: string) => {
    setError(null);
    try {
      const params = new URLSearchParams();
      if (targetCycle) params.set("cycle", targetCycle);
      try {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        if (tz) params.set("tz", tz);
      } catch {
        // Fallback to server default timezone
      }
      const qs = params.toString() ? `?${params.toString()}` : "";
      const res = await apiFetch<DashboardPayload>(`/api/dashboard${qs}`);
      setData(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard(cycleKey);
  }, [cycleKey, loadDashboard]);

  async function handleObligationAction(
    obligationId: string,
    obligationName: string,
    action: "RESERVE" | "UNRESERVE" | "MARK_PAID"
  ) {
    if (!data) return;
    setActionBusyId(obligationId);
    try {
      await apiFetch(`/api/obligations/${obligationId}/action`, {
        method: "POST",
        body: JSON.stringify({
          action,
          cycleKey: data.cycle.cycleKey,
        }),
      });
      toast(
        action === "MARK_PAID"
          ? `${obligationName} marked paid & logged.`
          : action === "RESERVE"
          ? `${obligationName} locked in reserve.`
          : `${obligationName} released from reserve.`
      );
      await loadDashboard(data.cycle.cycleKey);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Action failed", "error");
    } finally {
      setActionBusyId(null);
    }
  }

  if (loading) {
    return (
      <AppShell>
        <PageLoader label="Opening your vault..." />
      </AppShell>
    );
  }

  if (error || !data) {
    return (
      <AppShell>
        <Card className="p-8 text-center">
          <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-neutral-950" />
          <h2 className="font-display text-2xl text-neutral-950">
            Could not open vault
          </h2>
          <p className="mt-1 text-xs text-neutral-500">{error}</p>
          <Button className="mt-5" onClick={() => loadDashboard(cycleKey)}>
            Retry
          </Button>
        </Card>
      </AppShell>
    );
  }

  const { cycle, balances, protection, cashflow, obligations, user } = data;
  const currency = user.currency;

  const isSevereRisk =
    protection.riskLevel === "CRITICAL" || protection.riskLevel === "OVERDUE";
  const wantsPct =
    cashflow.wantsCapAmount > 0
      ? Math.round((cashflow.wantsSpent / cashflow.wantsCapAmount) * 100)
      : 0;
  const displayDaysRemaining =
    data.dailyPool?.daysRemaining ?? cycle.daysRemaining;
  const displayDailyAllowance =
    data.dailyPool?.today?.spendLimit ?? cashflow.safeDailySpend;

  return (
    <AppShell onQuickAdd={() => setQuickAddOpen(true)} userName={user.name}>
      {/* Editorial Header + Cycle Stepper */}
      <div className="animate-rise mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-neutral-400">
            {ordinal(cycle.salaryDay)} Payday ·{" "}
            {displayDaysRemaining}d left until{" "}
            {formatDayMonth(cycle.nextSalaryDate)}
          </p>
          <h1 className="font-display mt-0.5 text-3xl leading-[1.05] tracking-tight text-neutral-950 sm:text-4xl">
            Good evening,{" "}
            <span className="italic">{user.name.split(" ")[0]}</span>
          </h1>
        </div>

        <div className="flex items-center justify-between gap-2 sm:justify-end">
          <div className="inline-flex h-10 items-center rounded-full border border-neutral-300 bg-white px-1">
            <button
              type="button"
              onClick={() => setCycleKey(shiftCycleKey(cycle.cycleKey, -1))}
              className="flex h-8 w-8 items-center justify-center rounded-full text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-950 active:scale-90 cursor-pointer"
              aria-label="Previous cycle"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="font-mono px-2.5 text-[11px] font-semibold text-neutral-950 whitespace-nowrap">
              {cycle.label}
            </span>
            <button
              type="button"
              onClick={() => setCycleKey(shiftCycleKey(cycle.cycleKey, 1))}
              className="flex h-8 w-8 items-center justify-center rounded-full text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-950 active:scale-90 cursor-pointer"
              aria-label="Next cycle"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <Button
            size="sm"
            onClick={() => setQuickAddOpen(true)}
            className="hidden h-10 rounded-full px-4 sm:inline-flex"
          >
            <Plus className="h-4 w-4" />
            Log Entry
          </Button>
        </div>
      </div>

      {/* Monochrome EMI Shield Status Bar */}
      <Link
        href="/emis"
        className={`animate-rise mb-4 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 transition-all active:scale-[0.99] ${
          isSevereRisk
            ? "border-neutral-950 bg-neutral-950 text-white"
            : protection.riskLevel === "CAUTION"
            ? "border-neutral-400 bg-neutral-100 text-neutral-950"
            : "border-neutral-200 bg-white text-neutral-900 hover:border-neutral-400"
        }`}
      >
        <div className="flex min-w-0 items-center gap-3">
          {isSevereRisk ? (
            <ShieldAlert className="h-5 w-5 shrink-0" />
          ) : protection.riskLevel === "CAUTION" ? (
            <AlertTriangle className="h-5 w-5 shrink-0" />
          ) : (
            <ShieldCheck className="h-5 w-5 shrink-0" />
          )}
          <div className="min-w-0">
            <p className="truncate text-xs font-bold uppercase tracking-[0.06em]">
              {protection.riskHeadline}
            </p>
            <p
              className={`truncate text-[11px] ${
                isSevereRisk ? "text-neutral-300" : "text-neutral-500"
              }`}
            >
              {protection.riskMessage}
            </p>
          </div>
        </div>
        <ArrowRight className="h-4 w-4 shrink-0 opacity-60" />
      </Link>

      {/* Hero Obsidian Safe-to-Spend Card + Metric Grid */}
      <div className="animate-rise mb-6 grid gap-4 lg:grid-cols-12">
        <div className="pattern-diagonal relative overflow-hidden rounded-[28px] border border-neutral-900 bg-neutral-950 p-5 text-white shadow-xl sm:p-7 lg:col-span-7">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-neutral-400">
                Safe-to-Spend Pool
              </p>
              <p className="font-money mt-2 text-[2.6rem] font-bold leading-none tracking-tight text-white sm:text-5xl">
                {formatINR(cashflow.safeToSpendPool, { currency })}
              </p>
              <p className="mt-2.5 text-xs text-neutral-400">
                Daily allowance:{" "}
                <span className="font-money font-semibold text-white">
                  {formatINR(displayDailyAllowance, { currency })}/day
                </span>
                {cashflow.currentDailyBurn > 0 && (
                  <span className="ml-2 text-neutral-500">
                    · burn {formatINR(cashflow.currentDailyBurn, { currency })}
                  </span>
                )}
              </p>
            </div>

            {protection.nextEmi && (
              <div className="inline-flex flex-col rounded-2xl border border-white/15 bg-white/5 px-4 py-3 backdrop-blur-xs sm:text-right">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
                  Next EMI Due
                </p>
                <p className="font-money mt-0.5 text-lg font-bold text-white">
                  {formatINR(protection.nextEmi.amount, { currency })}
                </p>
                <p className="text-[11px] text-neutral-300">
                  {formatDayMonth(protection.nextEmi.dueDate)} ·{" "}
                  {protection.nextEmi.daysUntilDue < 0
                    ? `${Math.abs(protection.nextEmi.daysUntilDue)}d late`
                    : protection.nextEmi.daysUntilDue === 0
                    ? "Today"
                    : `${protection.nextEmi.daysUntilDue}d left`}
                </p>
              </div>
            )}
          </div>

          <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-white/10 pt-4 sm:grid-cols-4">
            <div>
              <p className="text-[10px] uppercase tracking-[0.12em] text-neutral-500">
                Liquid
              </p>
              <p className="font-money mt-0.5 text-sm font-semibold text-white">
                {formatINR(balances.totalLiquid, { currency })}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.12em] text-neutral-500">
                − EMIs
              </p>
              <p className="font-money mt-0.5 text-sm font-semibold text-neutral-200">
                {formatINR(protection.unpaidEmiAmount, { currency })}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.12em] text-neutral-500">
                − Bills
              </p>
              <p className="font-money mt-0.5 text-sm font-semibold text-neutral-200">
                {formatINR(protection.unpaidBillsAmount, { currency })}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.12em] text-neutral-500">
                − Savings
              </p>
              <p className="font-money mt-0.5 text-sm font-semibold text-neutral-200">
                {formatINR(cashflow.remainingSavingsTarget, { currency })}
              </p>
            </div>
          </div>
        </div>

        {/* 2x2 Tactile KPI Grid */}
        <div className="grid grid-cols-2 gap-3 lg:col-span-5">
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
                Inflow
              </span>
              <ArrowDownLeft className="h-4 w-4 text-neutral-950" />
            </div>
            <p className="font-money mt-2.5 text-xl font-bold text-neutral-950">
              {formatINR(cashflow.cycleIncome, { currency })}
            </p>
            <p className="mt-1 text-[11px] text-neutral-500">
              Out: {formatINR(cashflow.cycleExpenses, { currency })}
            </p>
          </Card>

          <Card className="pattern-diagonal-light p-4">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-500">
                EMI Locked
              </span>
              <Lock className="h-4 w-4 text-neutral-950" />
            </div>
            <p className="font-money mt-2.5 text-xl font-bold text-neutral-950">
              {formatINR(protection.reservedEmiAmount, { currency })}
            </p>
            <p className="mt-1 text-[11px] text-neutral-500">
              Paid: {formatINR(protection.paidEmiAmount, { currency })}
            </p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
                Wants
              </span>
              <TrendingDown className="h-4 w-4 text-neutral-950" />
            </div>
            <p className="font-money mt-2.5 text-xl font-bold text-neutral-950">
              {formatINR(cashflow.wantsSpent, { currency })}
            </p>
            <div className="mt-2">
              <ProgressBar pct={wantsPct} />
              <p className="mt-1 text-[10px] text-neutral-500">
                Cap {formatINR(cashflow.wantsCapAmount, { currency })}
              </p>
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
                Forecast
              </span>
              <Sparkles className="h-4 w-4 text-neutral-950" />
            </div>
            <p className="font-money mt-2.5 text-xl font-bold text-neutral-950">
              {formatINR(cashflow.projectedEndBalance, { currency })}
            </p>
            <p className="mt-1 text-[11px] text-neutral-500">
              {cashflow.projectedEndBalance < 0
                ? "Shortfall risk"
                : "At cycle end"}
            </p>
          </Card>
        </div>
      </div>

      {/* Day-Wise Spend & Save Pool Card */}
      {data.dailyPool && (
        <Card className="animate-rise mb-6 p-5">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-neutral-200 bg-neutral-50 text-neutral-950">
                <CalendarDays className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-display text-2xl leading-none tracking-tight text-neutral-950">
                  Day-Wise Spend Pool
                </h2>
                <p className="mt-1 text-xs text-neutral-500">
                  Daily spending allowance &amp; how much you can save per day.
                </p>
              </div>
            </div>
            <Link href="/daily-pool">
              <Button size="sm" variant="outline">
                Full Breakdown
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>

          <div className="mb-4 grid gap-3 sm:grid-cols-2">
            {/* Spend Today */}
            <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
              <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-500">
                <span>
                  {data.dailyPool.today
                    ? `Can Spend Today (${data.dailyPool.today.shortLabel})`
                    : "Avg Daily Spend"}
                </span>
                <Wallet className="h-3.5 w-3.5 text-neutral-950" />
              </div>
              <p className="font-money mt-2 text-2xl font-bold text-neutral-950">
                {data.dailyPool.today
                  ? formatINR(Math.max(0, data.dailyPool.today.spendRemaining), {
                      currency,
                    })
                  : formatINR(data.dailyPool.avgDailySpend, { currency })}
              </p>
              {data.dailyPool.today ? (
                <div className="mt-2">
                  <ProgressBar
                    pct={
                      data.dailyPool.today.spendLimit > 0
                        ? Math.round(
                            (data.dailyPool.today.variableSpent /
                              data.dailyPool.today.spendLimit) *
                              100
                          )
                        : data.dailyPool.today.variableSpent > 0
                        ? 100
                        : 0
                    }
                  />
                  <p className="mt-1.5 text-[11px] text-neutral-600">
                    Spent{" "}
                    <span className="font-money font-semibold text-neutral-950">
                      {formatINR(data.dailyPool.today.variableSpent, {
                        currency,
                      })}
                    </span>{" "}
                    of {formatINR(data.dailyPool.today.spendLimit, { currency })}{" "}
                    limit
                    {data.dailyPool.today.spendRemaining < 0 && (
                      <span className="ml-1 font-semibold text-neutral-950">
                        (over by{" "}
                        {formatINR(
                          Math.abs(data.dailyPool.today.spendRemaining),
                          { currency }
                        )}
                        )
                      </span>
                    )}
                  </p>
                </div>
              ) : (
                <p className="mt-1 text-[11px] text-neutral-500">
                  Baseline {formatINR(data.dailyPool.baselineDailySpend, { currency })}
                  /day
                </p>
              )}
            </div>

            {/* Save Today */}
            <div className="pattern-diagonal-light rounded-2xl border border-neutral-300 bg-white p-4">
              <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-500">
                <span>
                  {data.dailyPool.today ? "Can Save Today" : "Daily Save Pace"}
                </span>
                <PiggyBank className="h-3.5 w-3.5 text-neutral-950" />
              </div>
              <p className="font-money mt-2 text-2xl font-bold text-neutral-950">
                {data.dailyPool.today
                  ? formatINR(data.dailyPool.today.potentialSave, { currency })
                  : formatINR(data.dailyPool.baselineDailySave, { currency })}
              </p>
              {data.dailyPool.today ? (
                <p className="mt-1.5 text-[11px] text-neutral-600">
                  Goal{" "}
                  <span className="font-money font-semibold text-neutral-950">
                    {formatINR(data.dailyPool.today.saveRemaining, { currency })}
                  </span>{" "}
                  + unspent surplus{" "}
                  <span className="font-money font-semibold text-neutral-950">
                    {formatINR(data.dailyPool.today.bonusSaveable, { currency })}
                  </span>
                </p>
              ) : (
                <p className="mt-1 text-[11px] text-neutral-500">
                  Avg saved {formatINR(data.dailyPool.avgDailySave, { currency })}
                  /day
                </p>
              )}
            </div>
          </div>

          {/* 7-Day Rolling Strip */}
          {data.dailyPool.strip.length > 0 && (
            <div className="no-scrollbar grid grid-flow-col auto-cols-[minmax(82px,1fr)] gap-2 overflow-x-auto pb-1 sm:grid-flow-row sm:grid-cols-7">
              {data.dailyPool.strip.map((d) => {
                const isToday = d.phase === "today";
                const isOver = d.spendStatus === "over";
                return (
                  <Link
                    key={d.dateKey}
                    href="/daily-pool"
                    className={`flex flex-col rounded-xl border p-2.5 text-center transition-all hover:border-neutral-950 active:scale-[0.98] ${
                      isToday
                        ? "border-neutral-950 bg-neutral-950 text-white"
                        : isOver
                        ? "border-neutral-400 bg-neutral-100 text-neutral-950"
                        : d.phase === "future"
                        ? "border-dashed border-neutral-300 bg-white text-neutral-700"
                        : "border-neutral-200 bg-white text-neutral-950"
                    }`}
                  >
                    <span
                      className={`text-[9px] font-semibold uppercase tracking-wider ${
                        isToday ? "text-neutral-400" : "text-neutral-400"
                      }`}
                    >
                      {d.weekdayShort}
                    </span>
                    <span className="font-mono mt-0.5 text-sm font-bold leading-none">
                      {d.dayOfMonth}
                    </span>
                    <span
                      className={`font-money mt-2 text-[10px] font-semibold ${
                        isToday ? "text-white" : "text-neutral-900"
                      }`}
                    >
                      {d.phase === "future"
                        ? formatINR(d.spendLimit, { currency })
                        : formatINR(d.variableSpent, { currency })}
                    </span>
                    <span
                      className={`mt-0.5 text-[9px] ${
                        isToday ? "text-neutral-300" : "text-neutral-500"
                      }`}
                    >
                      {isToday
                        ? "Today"
                        : d.phase === "future"
                        ? "limit"
                        : isOver
                        ? "over"
                        : "spent"}
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {/* Obligations + Budget Watch */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-neutral-950" />
              <h2 className="font-display text-2xl tracking-tight text-neutral-950">
                EMIs & Bills
              </h2>
            </div>
            <Link
              href="/emis"
              className="text-[11px] font-semibold uppercase tracking-[0.1em] text-neutral-500 underline underline-offset-4 hover:text-neutral-950"
            >
              All
            </Link>
          </div>

          {obligations.length === 0 ? (
            <EmptyState
              icon={<CalendarClock className="h-5 w-5" />}
              title="No EMIs locked yet"
              description="Add your 2nd-of-month EMIs and bills to reserve them before spending."
              action={
                <Link href="/emis">
                  <Button size="sm">Add First EMI</Button>
                </Link>
              }
            />
          ) : (
            <div className="space-y-2.5">
              {obligations.slice(0, 6).map((ob) => {
                const st = ob.payment.status;
                return (
                  <div
                    key={ob.id}
                    className={`rounded-2xl border p-3.5 transition-colors ${
                      st === "RESERVED"
                        ? "pattern-diagonal-light border-neutral-300"
                        : st === "OVERDUE"
                        ? "border-neutral-950 bg-neutral-50"
                        : "border-neutral-200 bg-white"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="truncate text-sm font-semibold text-neutral-950">
                            {ob.name}
                          </p>
                          <Badge
                            variant={
                              st === "PAID"
                                ? "outline"
                                : st === "RESERVED"
                                ? "solid"
                                : st === "OVERDUE"
                                ? "solid"
                                : "subtle"
                            }
                          >
                            {st === "PAID" && <Check className="h-2.5 w-2.5" />}
                            {st === "RESERVED" && <Lock className="h-2.5 w-2.5" />}
                            {st}
                          </Badge>
                        </div>
                        <p className="mt-1 text-[11px] text-neutral-500">
                          Due {formatDateShort(ob.payment.dueDate)}
                          {statusLabel(ob.payment.daysUntilDue, st)}
                          {ob.lender ? ` · ${ob.lender}` : ""}
                        </p>
                      </div>
                      <span className="font-money shrink-0 text-sm font-bold text-neutral-950">
                        {formatINR(ob.payment.amountDue, { currency })}
                      </span>
                    </div>

                    {st !== "PAID" && (
                      <div className="mt-3 flex gap-2">
                        <Button
                          size="sm"
                          variant={st === "RESERVED" ? "outline" : "secondary"}
                          className="flex-1"
                          loading={actionBusyId === ob.id}
                          onClick={() =>
                            handleObligationAction(
                              ob.id,
                              ob.name,
                              st === "RESERVED" ? "UNRESERVE" : "RESERVE"
                            )
                          }
                        >
                          {st === "RESERVED" ? "Release" : "Lock Reserve"}
                        </Button>
                        <Button
                          size="sm"
                          className="flex-1"
                          loading={actionBusyId === ob.id}
                          onClick={() =>
                            handleObligationAction(ob.id, ob.name, "MARK_PAID")
                          }
                        >
                          Mark Paid
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {protection.emiBufferGoal && (
            <div className="mt-4 rounded-2xl bg-neutral-950 p-4 text-white">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-semibold">
                  {protection.emiBufferGoal.name}
                </span>
                <span className="font-money text-neutral-300">
                  {protection.emiBufferGoal.coveragePct}%
                </span>
              </div>
              <ProgressBar
                pct={protection.emiBufferGoal.coveragePct}
                inverted
              />
              <p className="font-money mt-2 text-[11px] text-neutral-400">
                {formatINR(protection.emiBufferGoal.currentAmount, { currency })}{" "}
                / {formatINR(protection.emiBufferGoal.targetAmount, { currency })}
              </p>
            </div>
          )}
        </Card>

        <Card className="p-5 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-2xl tracking-tight text-neutral-950">
              Budget Watch
            </h2>
            <Link
              href="/budgets"
              className="text-[11px] font-semibold uppercase tracking-[0.1em] text-neutral-500 underline underline-offset-4 hover:text-neutral-950"
            >
              Manage
            </Link>
          </div>

          {data.budgetProgress.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-neutral-300 bg-neutral-50 p-6 text-center">
              <p className="text-sm font-semibold text-neutral-900">
                No category caps set
              </p>
              <p className="mt-1 text-xs text-neutral-500">
                Cap Dining, Shopping & Entertainment to curb impulse spending.
              </p>
              <Link href="/budgets" className="mt-4 inline-block">
                <Button size="sm" variant="outline">
                  Set Caps
                </Button>
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {data.budgetProgress.slice(0, 5).map((b) => (
                <div key={b.id}>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-neutral-900">
                      {b.categoryName}
                    </span>
                    <span className="font-money text-[11px] font-semibold text-neutral-700">
                      {formatINR(b.spent, { currency })} /{" "}
                      {formatINR(b.monthlyLimit, { currency })}
                    </span>
                  </div>
                  <ProgressBar pct={b.pct} />
                </div>
              ))}
            </div>
          )}

          {/* Impulse Watch */}
          <div className="mt-5 rounded-2xl border border-dashed border-neutral-400 bg-neutral-50 p-4">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-500">
                Impulse Spend
              </p>
              <span className="font-money text-sm font-bold text-neutral-950">
                {formatINR(cashflow.impulseSpent, { currency })}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-neutral-600">
              {cashflow.impulseCount === 0
                ? "Zero impulse buys flagged this cycle."
                : `${cashflow.impulseCount} flagged purchase${cashflow.impulseCount > 1 ? "s" : ""} this cycle.`}
            </p>
          </div>
        </Card>
      </div>

      {/* Recent Ledger */}
      <Card className="mt-5 p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-2xl tracking-tight text-neutral-950">
            Recent Ledger
          </h2>
          <Link
            href="/transactions"
            className="text-[11px] font-semibold uppercase tracking-[0.1em] text-neutral-500 underline underline-offset-4 hover:text-neutral-950"
          >
            Full ledger
          </Link>
        </div>

        {data.recentTransactions.length === 0 ? (
          <EmptyState
            icon={<Wallet className="h-5 w-5" />}
            title="Vault ledger is empty"
            description="Log your salary credit and daily expenses to start tracking."
            action={
              <Button size="sm" onClick={() => setQuickAddOpen(true)}>
                <Plus className="h-4 w-4" />
                Log First Entry
              </Button>
            }
          />
        ) : (
          <div className="divide-y divide-neutral-100">
            {data.recentTransactions.map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between gap-3 py-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                      tx.type === "CREDIT"
                        ? "border-neutral-950 bg-neutral-950 text-white"
                        : tx.type === "TRANSFER"
                        ? "border-neutral-300 bg-neutral-100 text-neutral-950"
                        : "border-neutral-200 bg-white text-neutral-700"
                    }`}
                  >
                    {tx.type === "CREDIT" ? (
                      <ArrowDownLeft className="h-4 w-4" />
                    ) : tx.type === "TRANSFER" ? (
                      <ArrowLeftRight className="h-4 w-4" />
                    ) : (
                      <ArrowUpRight className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-sm font-semibold text-neutral-950">
                        {tx.title}
                      </p>
                      {tx.isImpulse && <Badge variant="dashed">Impulse</Badge>}
                    </div>
                    <p className="truncate text-[11px] text-neutral-500">
                      {tx.type === "TRANSFER"
                        ? `${tx.account.name} → ${tx.toAccount?.name ?? ""}`
                        : `${tx.category?.name ?? "Uncategorized"} · ${tx.account.name}`}{" "}
                      · {formatDayMonth(tx.date)}
                    </p>
                  </div>
                </div>
                <span
                  className={`font-money shrink-0 text-sm font-bold ${
                    tx.type === "CREDIT"
                      ? "text-neutral-950"
                      : tx.type === "TRANSFER"
                      ? "text-neutral-500"
                      : "text-neutral-800"
                  }`}
                >
                  {tx.type === "CREDIT" ? "+" : tx.type === "DEBIT" ? "−" : ""}
                  {formatINR(tx.amount, { currency })}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>

      <QuickAddTransactionModal
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        onSaved={() => loadDashboard(cycle.cycleKey)}
        safeToSpendPool={cashflow.safeToSpendPool}
        safeDailySpend={displayDailyAllowance}
        daysRemaining={displayDaysRemaining}
        unpaidEmiAmount={protection.unpaidEmiAmount}
        totalLiquid={balances.totalLiquid}
      />
    </AppShell>
  );
}

function statusLabel(days: number, status: string) {
  if (status === "PAID") return "";
  if (days < 0) return ` · ${Math.abs(days)}d overdue`;
  if (days === 0) return " · Due today";
  return ` · ${days}d left`;
}
