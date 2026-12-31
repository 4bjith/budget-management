import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { fail, handleApiError, ok } from "@/lib/api-response";
import { getAuthSession } from "@/lib/auth";
import { handleCorsPreflight } from "@/lib/cors";
import { buildDailyPool } from "@/lib/daily-pool";
import { buildCycleSnapshot } from "@/lib/finance-engine";
import { toNumber } from "@/lib/utils";

export const runtime = "nodejs";

export async function OPTIONS(request: NextRequest) {
  return handleCorsPreflight(request);
}

export async function GET(request: NextRequest) {
  try {
    const session = await getAuthSession(request);
    if (!session) {
      return fail("Unauthorized", { status: 401, code: "UNAUTHORIZED", request });
    }

    const cycleKey = request.nextUrl.searchParams.get("cycle") ?? undefined;
    const timeZone = request.nextUrl.searchParams.get("tz");
    const snapshot = await buildCycleSnapshot(session.userId, cycleKey);

    const [recentTransactions, cycleTransactions, budgets, txByCategory, accounts] =
      await Promise.all([
        prisma.transaction.findMany({
          where: { userId: session.userId },
          include: {
            account: { select: { id: true, name: true, color: true } },
            toAccount: { select: { id: true, name: true } },
            category: { select: { id: true, name: true, color: true, icon: true } },
          },
          orderBy: [{ date: "desc" }, { createdAt: "desc" }],
          take: 8,
        }),
        prisma.transaction.findMany({
          where: { userId: session.userId, cycleKey: snapshot.cycle.cycleKey },
          include: {
            category: { select: { name: true } },
            account: { select: { name: true } },
          },
          orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        }),
        prisma.budget.findMany({
          where: { userId: session.userId },
          include: {
            category: { select: { id: true, name: true, color: true, defaultSpendingType: true } },
          },
          orderBy: { monthlyLimit: "desc" },
        }),
        prisma.transaction.groupBy({
          by: ["categoryId"],
          where: {
            userId: session.userId,
            cycleKey: snapshot.cycle.cycleKey,
            type: "DEBIT",
          },
          _sum: { amount: true },
        }),
        prisma.account.findMany({
          where: { userId: session.userId, archived: false },
          orderBy: [{ isDefault: "desc" }, { isEmiProtected: "desc" }, { createdAt: "asc" }],
        }),
      ]);

    const fullPool = buildDailyPool({
      snapshot,
      transactions: cycleTransactions,
      mode: "rollover",
      timeZone,
    });

    // Pick a 7-day rolling window centered around today (or last 7 days for past / first 7 for future)
    const todayIdx = fullPool.days.findIndex((d) => d.phase === "today");
    let windowStart = 0;
    if (todayIdx >= 0) {
      windowStart = Math.max(0, Math.min(todayIdx - 3, fullPool.days.length - 7));
    } else if (fullPool.cycleStatus === "past") {
      windowStart = Math.max(0, fullPool.days.length - 7);
    }
    const strip = fullPool.days.slice(windowStart, windowStart + 7).map((d) => ({
      dateKey: d.dateKey,
      dayOfMonth: d.dayOfMonth,
      weekdayShort: d.weekdayShort,
      shortLabel: d.shortLabel,
      phase: d.phase,
      spendLimit: d.spendLimit,
      variableSpent: d.variableSpent,
      spendRemaining: d.spendRemaining,
      spendStatus: d.spendStatus,
      saveTarget: d.saveTarget,
      savedActual: d.savedActual,
      potentialSave: d.potentialSave,
      saveStatus: d.saveStatus,
      hasEmiDue: d.hasEmiDue,
    }));

    const spentMap = new Map(
      txByCategory.map((row) => [row.categoryId, toNumber(row._sum.amount)])
    );

    const budgetProgress = budgets.map((b) => {
      const limit = toNumber(b.monthlyLimit);
      const spent = spentMap.get(b.categoryId) ?? 0;
      const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
      return {
        id: b.id,
        categoryId: b.categoryId,
        categoryName: b.category.name,
        categoryColor: b.category.color,
        spendingType: b.category.defaultSpendingType,
        monthlyLimit: limit,
        spent,
        remaining: limit - spent,
        pct,
      };
    });

    return ok(
      {
        ...snapshot,
        dailyPool: {
          cycleStatus: fullPool.cycleStatus,
          todayDateKey: fullPool.todayDateKey,
          daysElapsed: fullPool.daysElapsed,
          daysRemaining: fullPool.daysRemaining,
          baselineDailySpend: fullPool.baselineDailySpend,
          baselineDailySave: fullPool.baselineDailySave,
          avgDailySpend: fullPool.avgDailySpend,
          avgDailySave: fullPool.avgDailySave,
          daysUnderLimit: fullPool.daysUnderLimit,
          daysOverLimit: fullPool.daysOverLimit,
          daysSavingsMet: fullPool.daysSavingsMet,
          tomorrowSpendLimit: fullPool.tomorrowSpendLimit,
          tomorrowSaveTarget: fullPool.tomorrowSaveTarget,
          projectedExtraSavings: fullPool.projectedExtraSavings,
          today: fullPool.today,
          strip,
        },
        recentTransactions: recentTransactions.map((t) => ({
          ...t,
          amount: toNumber(t.amount),
          date: t.date.toISOString(),
        })),
        budgetProgress,
        accounts: accounts.map((a) => ({
          ...a,
          balance: toNumber(a.balance),
        })),
      },
      { request }
    );
  } catch (error) {
    return handleApiError(error, request);
  }
}

