import { addDays } from "date-fns";
import type { CycleSnapshot, ObligationWithPayment } from "./finance-engine";
import { roundMoney, toNumber } from "./utils";

export type DailyPoolMode = "rollover" | "fixed";
export type DayPhase = "past" | "today" | "future";
export type DaySpendStatus = "under" | "on_track" | "over" | "no_budget" | "upcoming";
export type DaySaveStatus = "met" | "partial" | "pending" | "no_goal" | "upcoming";

export interface DailyTransactionItem {
  id: string;
  title: string;
  type: "CREDIT" | "DEBIT" | "TRANSFER";
  spendingType: string;
  amount: number;
  isImpulse: boolean;
  categoryName: string | null;
  accountName: string | null;
}

export interface DailyObligationItem {
  id: string;
  name: string;
  kind: "EMI" | "BILL" | "SUBSCRIPTION";
  amountDue: number;
  status: string;
}

export interface DailyPoolDay {
  dateKey: string; // YYYY-MM-DD
  date: string; // ISO UTC noon
  dayNumber: number; // 1..totalDays within cycle
  dayOfMonth: number;
  weekdayShort: string; // Mon, Tue...
  shortLabel: string; // e.g. "28 Dec"
  phase: DayPhase;
  // Spend pool metrics
  spendLimit: number;
  baselineSpendLimit: number;
  variableSpent: number; // NEED + WANT
  needsSpent: number;
  wantsSpent: number;
  impulseSpent: number;
  fixedSpent: number; // EMI + BILL debits on that day
  incomeReceived: number; // CREDIT on that day
  spendRemaining: number; // spendLimit - variableSpent (can be negative when over)
  spendVariancePct: number; // % of spendLimit used
  spendStatus: DaySpendStatus;
  // Save pool metrics
  saveTarget: number;
  baselineSaveTarget: number;
  savedActual: number; // SAVING debits on that day
  saveRemaining: number; // max(0, saveTarget - savedActual)
  bonusSaveable: number; // max(0, spendRemaining) -> unspent allowance that can be swept to savings
  potentialSave: number; // saveRemaining + bonusSaveable (total you can still save on this day)
  saveStatus: DaySaveStatus;
  // Details
  txCount: number;
  transactions: DailyTransactionItem[];
  obligationsDue: DailyObligationItem[];
  hasEmiDue: boolean;
}

export interface DailyPoolSummary {
  cycleKey: string;
  cycleLabel: string;
  cycleStatus: "active" | "past" | "future";
  mode: DailyPoolMode;
  timeZone: string;
  todayDateKey: string;
  totalDays: number;
  daysElapsed: number;
  daysRemaining: number; // Inclusive of today inside active cycle
  // Cycle totals
  totalCycleSpendable: number;
  baselineDailySpend: number;
  baselineDailySave: number;
  totalVariableSpent: number;
  totalRemainingSpendPool: number; // signed safeToSpendPool
  totalSavingsTarget: number;
  totalSavedInCycle: number;
  totalRemainingSavingsTarget: number;
  // Today snapshot (null if viewing a past or future cycle)
  today: DailyPoolDay | null;
  // Tomorrow's projected allowance assuming zero additional spending today
  tomorrowSpendLimit: number | null;
  tomorrowSaveTarget: number | null;
  // Daily pace & averages
  avgDailySpend: number;
  avgDailySave: number;
  daysUnderLimit: number;
  daysOverLimit: number;
  daysSavingsMet: number;
  projectedExtraSavings: number; // If remaining savings target met + projected spend buffer left
  projectedEndSpendSurplus: number; // Signed: remaining pool - projected spend
  days: DailyPoolDay[];
}

export interface RawDailyTransaction {
  id: string;
  title: string;
  type: "CREDIT" | "DEBIT" | "TRANSFER";
  spendingType: string;
  amount: unknown;
  date: Date | string;
  isImpulse: boolean;
  category?: { name: string } | null;
  account?: { name: string } | null;
}

export function sanitizeTimeZone(tz?: string | null): string {
  if (!tz || typeof tz !== "string") return "Asia/Kolkata";
  try {
    Intl.DateTimeFormat("en-US", { timeZone: tz });
    return tz;
  } catch {
    return "Asia/Kolkata";
  }
}

export function formatDateKey(date: Date | string, timeZone = "UTC"): string {
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  }
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

function makeUtcNoonFromKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
}

function formatWeekdayShort(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC",
    weekday: "short",
  }).format(date);
}

function formatShortLabel(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
  }).format(date);
}

export function buildDailyPool(params: {
  snapshot: Pick<
    CycleSnapshot,
    "cycle" | "cashflow" | "protection" | "obligations"
  >;
  transactions: RawDailyTransaction[];
  mode?: DailyPoolMode;
  referenceDate?: Date;
  timeZone?: string | null;
}): DailyPoolSummary {
  const {
    snapshot,
    transactions,
    mode = "rollover",
    referenceDate = new Date(),
  } = params;
  const timeZone = sanitizeTimeZone(params.timeZone);
  const { cycle, cashflow } = snapshot;

  const startDateKey = formatDateKey(cycle.startDate, "UTC");
  const endDateKey = formatDateKey(cycle.endDate, "UTC");
  const todayDateKey = formatDateKey(referenceDate, timeZone);

  const cycleStatus: "active" | "past" | "future" =
    todayDateKey > endDateKey
      ? "past"
      : todayDateKey < startDateKey
      ? "future"
      : "active";

  // Build ordered UTC-noon calendar dates covering the entire cycle
  const startNoon = makeUtcNoonFromKey(startDateKey);
  const dateKeys: string[] = [];
  for (let i = 0; i < cycle.totalDays; i++) {
    const dayDate = addDays(startNoon, i);
    dateKeys.push(formatDateKey(dayDate, "UTC"));
  }

  // Group transactions by their calendar dateKey (transactions are saved at local noon -> UTC same day)
  const txByDay = new Map<string, DailyTransactionItem[]>();
  const dayTotals = new Map<
    string,
    {
      needs: number;
      wants: number;
      impulse: number;
      fixed: number;
      saved: number;
      income: number;
    }
  >();

  for (const tx of transactions) {
    // Use the user's timezone so late-night/early-morning IST timestamps (00:00-05:30 IST)
    // stay on their true local calendar day instead of slipping into the prior UTC day.
    const dKey = formatDateKey(tx.date, timeZone);
    const amt = roundMoney(toNumber(tx.amount));
    const list = txByDay.get(dKey) ?? [];
    list.push({
      id: tx.id,
      title: tx.title,
      type: tx.type,
      spendingType: tx.spendingType,
      amount: amt,
      isImpulse: tx.isImpulse,
      categoryName: tx.category?.name ?? null,
      accountName: tx.account?.name ?? null,
    });
    txByDay.set(dKey, list);

    const acc = dayTotals.get(dKey) ?? {
      needs: 0,
      wants: 0,
      impulse: 0,
      fixed: 0,
      saved: 0,
      income: 0,
    };
    if (tx.type === "CREDIT") {
      acc.income += amt;
    } else if (tx.type === "DEBIT") {
      if (tx.spendingType === "NEED") acc.needs += amt;
      else if (tx.spendingType === "WANT") acc.wants += amt;
      else if (tx.spendingType === "EMI" || tx.spendingType === "BILL") acc.fixed += amt;
      else if (tx.spendingType === "SAVING") acc.saved += amt;
      if (tx.isImpulse) acc.impulse += amt;
    }
    dayTotals.set(dKey, acc);
  }

  // Group obligations due by dateKey
  const obsByDay = new Map<string, DailyObligationItem[]>();
  for (const ob of snapshot.obligations as ObligationWithPayment[]) {
    const dKey = formatDateKey(ob.payment.dueDate, "UTC");
    const list = obsByDay.get(dKey) ?? [];
    list.push({
      id: ob.id,
      name: ob.name,
      kind: ob.kind,
      amountDue: ob.payment.amountDue,
      status: ob.payment.status,
    });
    obsByDay.set(dKey, list);
  }

  const totalDays = Math.max(1, dateKeys.length);
  // Count elapsed/remaining from the resolved timeZone todayDateKey (avoids UTC/local mismatch)
  let tzDaysElapsed = 0;
  let tzDaysRemaining = totalDays;
  if (cycleStatus === "past") {
    tzDaysElapsed = totalDays;
    tzDaysRemaining = 0;
  } else if (cycleStatus === "future") {
    tzDaysElapsed = 0;
    tzDaysRemaining = totalDays;
  } else {
    const todayIdx = dateKeys.indexOf(todayDateKey);
    tzDaysElapsed = todayIdx >= 0 ? todayIdx + 1 : cycle.daysElapsed;
    tzDaysRemaining = Math.max(1, totalDays - tzDaysElapsed + 1);
  }

  const totalVariableSpent = roundMoney(cashflow.needsSpent + cashflow.wantsSpent);
  const totalRemainingSpendPool = roundMoney(cashflow.safeToSpendPool);
  // Reconstruct cycle-start spendable pool so rolling history ties out exactly to today's remaining pool
  const totalCycleSpendable = Math.max(
    0,
    roundMoney(totalRemainingSpendPool + totalVariableSpent)
  );
  const totalSavingsTarget = Math.max(0, roundMoney(cashflow.savingsTargetAmount));
  const totalSavedInCycle = Math.max(0, roundMoney(cashflow.savedInCycle));
  const totalRemainingSavingsTarget = Math.max(
    0,
    roundMoney(cashflow.remainingSavingsTarget)
  );

  const baselineDailySpend = roundMoney(totalCycleSpendable / totalDays);
  const baselineDailySave = roundMoney(totalSavingsTarget / totalDays);

  // Determine how many future days follow today (for projecting remaining balance cleanly)
  const todayIndex = dateKeys.indexOf(todayDateKey);
  const futureDaysCount =
    cycleStatus === "active" && todayIndex >= 0
      ? Math.max(0, totalDays - todayIndex - 1)
      : cycleStatus === "future"
      ? totalDays
      : 0;

  let runningSpendPool = totalCycleSpendable;
  let runningSaveRemaining = totalSavingsTarget;
  // Also precompute today's exact rollover opening numbers so future projections reflect the remaining pool
  const pastAndFutureSpendPerDay =
    cycleStatus === "active" && futureDaysCount > 0
      ? Math.max(0, roundMoney(totalRemainingSpendPool / futureDaysCount))
      : cycleStatus === "future"
      ? Math.max(0, roundMoney(totalCycleSpendable / totalDays))
      : 0;
  const futureSavePerDay =
    cycleStatus === "active" && futureDaysCount > 0
      ? Math.max(0, roundMoney(totalRemainingSavingsTarget / futureDaysCount))
      : cycleStatus === "future"
      ? baselineDailySave
      : 0;

  let daysUnderLimit = 0;
  let daysOverLimit = 0;
  let daysSavingsMet = 0;

  const days: DailyPoolDay[] = dateKeys.map((dKey, idx) => {
    const dayDate = makeUtcNoonFromKey(dKey);
    const phase: DayPhase =
      cycleStatus === "past"
        ? "past"
        : cycleStatus === "future"
        ? "future"
        : dKey < todayDateKey
        ? "past"
        : dKey === todayDateKey
        ? "today"
        : "future";

    const totals = dayTotals.get(dKey) ?? {
      needs: 0,
      wants: 0,
      impulse: 0,
      fixed: 0,
      saved: 0,
      income: 0,
    };
    const variableSpent = roundMoney(totals.needs + totals.wants);
    const remainingFromThisDay = Math.max(1, totalDays - idx);

    let spendLimit: number;
    let saveTarget: number;

    if (mode === "fixed") {
      spendLimit = baselineDailySpend;
      saveTarget = baselineDailySave;
    } else if (phase === "past") {
      spendLimit = Math.max(0, roundMoney(runningSpendPool / remainingFromThisDay));
      saveTarget = Math.max(0, roundMoney(runningSaveRemaining / remainingFromThisDay));
    } else if (phase === "today") {
      // Exact opening pool for today (adds back today's own spend/saving so logging doesn't double-count)
      const openingPoolToday = Math.max(
        0,
        roundMoney(totalRemainingSpendPool + variableSpent)
      );
      spendLimit = roundMoney(openingPoolToday / Math.max(1, tzDaysRemaining));
      const openingSaveRemToday = Math.max(
        0,
        roundMoney(
          Math.min(
            totalSavingsTarget,
            totalRemainingSavingsTarget + totals.saved
          )
        )
      );
      saveTarget = roundMoney(openingSaveRemToday / Math.max(1, tzDaysRemaining));
    } else {
      spendLimit = pastAndFutureSpendPerDay;
      saveTarget = futureSavePerDay;
    }

    // Advance running balances for next past/historical day
    runningSpendPool = roundMoney(runningSpendPool - variableSpent);
    runningSaveRemaining = Math.max(0, roundMoney(runningSaveRemaining - totals.saved));

    const spendRemaining = roundMoney(spendLimit - variableSpent);
    const spendVariancePct =
      spendLimit > 0
        ? Math.round((variableSpent / spendLimit) * 100)
        : variableSpent > 0
        ? 100
        : 0;

    let spendStatus: DaySpendStatus;
    if (phase === "future") {
      spendStatus = spendLimit <= 0 && totalRemainingSpendPool <= 0 ? "over" : "upcoming";
    } else if (spendLimit <= 0) {
      spendStatus = variableSpent > 0 ? "over" : "no_budget";
    } else if (variableSpent > spendLimit + 0.01) {
      spendStatus = "over";
    } else if (variableSpent <= spendLimit * 0.9) {
      spendStatus = "under";
    } else {
      spendStatus = "on_track";
    }

    const saveRemaining = Math.max(0, roundMoney(saveTarget - totals.saved));
    const bonusSaveable =
      phase === "future"
        ? 0
        : spendLimit > 0
        ? Math.max(0, spendRemaining)
        : 0;
    const potentialSave =
      phase === "future"
        ? saveTarget
        : roundMoney(saveRemaining + bonusSaveable);

    let saveStatus: DaySaveStatus;
    if (phase === "future") {
      saveStatus = saveTarget > 0 ? "upcoming" : "no_goal";
    } else if (saveTarget <= 0) {
      saveStatus = totals.saved > 0 ? "met" : "no_goal";
    } else if (totals.saved + 0.01 >= saveTarget) {
      saveStatus = "met";
    } else if (totals.saved > 0) {
      saveStatus = "partial";
    } else {
      saveStatus = "pending";
    }

    if (phase !== "future") {
      if (spendStatus === "over") daysOverLimit += 1;
      else if (spendLimit > 0) daysUnderLimit += 1;
      if (saveStatus === "met" && (saveTarget > 0 || totals.saved > 0)) {
        daysSavingsMet += 1;
      }
    }

    const obligationsDue = obsByDay.get(dKey) ?? [];
    const hasEmiDue = obligationsDue.some((o) => o.kind === "EMI");
    const dayTxs = txByDay.get(dKey) ?? [];

    return {
      dateKey: dKey,
      date: dayDate.toISOString(),
      dayNumber: idx + 1,
      dayOfMonth: dayDate.getUTCDate(),
      weekdayShort: formatWeekdayShort(dayDate),
      shortLabel: formatShortLabel(dayDate),
      phase,
      spendLimit,
      baselineSpendLimit: baselineDailySpend,
      variableSpent,
      needsSpent: roundMoney(totals.needs),
      wantsSpent: roundMoney(totals.wants),
      impulseSpent: roundMoney(totals.impulse),
      fixedSpent: roundMoney(totals.fixed),
      incomeReceived: roundMoney(totals.income),
      spendRemaining,
      spendVariancePct,
      spendStatus,
      saveTarget,
      baselineSaveTarget: baselineDailySave,
      savedActual: roundMoney(totals.saved),
      saveRemaining,
      bonusSaveable,
      potentialSave,
      saveStatus,
      txCount: dayTxs.length,
      transactions: dayTxs,
      obligationsDue,
      hasEmiDue,
    };
  });

  const today = days.find((d) => d.phase === "today") ?? null;
  const tomorrow =
    todayIndex >= 0 && todayIndex + 1 < days.length ? days[todayIndex + 1] : null;

  const elapsedForAvg = Math.max(1, tzDaysElapsed);
  const avgDailySpend = roundMoney(totalVariableSpent / elapsedForAvg);
  const avgDailySave = roundMoney(totalSavedInCycle / elapsedForAvg);

  // Projected extra savings if user spends at their current burn rate vs staying within pool
  const projectedRemainingSpend =
    cycleStatus === "active"
      ? roundMoney(avgDailySpend * futureDaysCount)
      : 0;
  const projectedEndSpendSurplus =
    cycleStatus === "past"
      ? roundMoney(totalRemainingSpendPool)
      : roundMoney(totalRemainingSpendPool - projectedRemainingSpend);
  const projectedExtraSavings = Math.max(0, projectedEndSpendSurplus);

  return {
    cycleKey: cycle.cycleKey,
    cycleLabel: cycle.label,
    cycleStatus,
    mode,
    timeZone,
    todayDateKey,
    totalDays,
    daysElapsed: tzDaysElapsed,
    daysRemaining: tzDaysRemaining,
    totalCycleSpendable,
    baselineDailySpend,
    baselineDailySave,
    totalVariableSpent,
    totalRemainingSpendPool,
    totalSavingsTarget,
    totalSavedInCycle,
    totalRemainingSavingsTarget,
    today,
    tomorrowSpendLimit: tomorrow ? tomorrow.spendLimit : null,
    tomorrowSaveTarget: tomorrow ? tomorrow.saveTarget : null,
    avgDailySpend,
    avgDailySave,
    daysUnderLimit,
    daysOverLimit,
    daysSavingsMet,
    projectedExtraSavings,
    projectedEndSpendSurplus,
    days,
  };
}
