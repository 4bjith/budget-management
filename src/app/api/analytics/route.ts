import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { fail, handleApiError, ok } from "@/lib/api-response";
import { getAuthSession } from "@/lib/auth";
import { handleCorsPreflight } from "@/lib/cors";
import {
  getCurrentSalaryCycle,
  getRecentCycleKeys,
  getSalaryCycleByKey,
} from "@/lib/cycle";
import { roundMoney, toNumber } from "@/lib/utils";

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

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: session.userId },
      select: { salaryDay: true, monthlySalary: true },
    });

    const requestedCycle =
      request.nextUrl.searchParams.get("cycle") ??
      getCurrentSalaryCycle(user.salaryDay).cycleKey;
    const cycleKeys = getRecentCycleKeys(6, user.salaryDay);

    const [allTransactions, categories] = await Promise.all([
      prisma.transaction.findMany({
        where: {
          userId: session.userId,
          cycleKey: { in: cycleKeys },
        },
        include: {
          category: { select: { id: true, name: true, color: true } },
        },
        orderBy: { date: "desc" },
      }),
      prisma.category.findMany({
        where: { userId: session.userId },
        select: { id: true, name: true, color: true },
      }),
    ]);

    const catMap = new Map(categories.map((c) => [c.id, c]));

    // Trend across last 6 salary cycles
    const cycleTrends = cycleKeys.map((key) => {
      const cycleInfo = getSalaryCycleByKey(key, user.salaryDay);
      const txs = allTransactions.filter((t) => t.cycleKey === key);
      let income = 0;
      let needs = 0;
      let wants = 0;
      let fixed = 0;
      let saved = 0;

      for (const t of txs) {
        const amt = toNumber(t.amount);
        if (t.type === "CREDIT") income += amt;
        else if (t.type === "DEBIT") {
          if (t.spendingType === "NEED") needs += amt;
          else if (t.spendingType === "WANT") wants += amt;
          else if (t.spendingType === "EMI" || t.spendingType === "BILL") fixed += amt;
          else if (t.spendingType === "SAVING") saved += amt;
        }
      }

      const expenses = needs + wants + fixed;
      return {
        cycleKey: key,
        label: cycleInfo.label.split("–")[0].trim(),
        fullLabel: cycleInfo.label,
        income: roundMoney(income),
        expenses: roundMoney(expenses),
        needs: roundMoney(needs),
        wants: roundMoney(wants),
        fixed: roundMoney(fixed),
        saved: roundMoney(saved),
        net: roundMoney(income - expenses - saved),
      };
    });

    // Breakdown for selected cycle
    const currentTxs = allTransactions.filter(
      (t) => t.cycleKey === requestedCycle
    );
    const spendingMixTotals = {
      EMI: 0,
      BILL: 0,
      NEED: 0,
      WANT: 0,
      SAVING: 0,
    };

    const byCategory = new Map<
      string,
      { name: string; color: string; amount: number; count: number; spendingType: string }
    >();
    const impulseItems: {
      id: string;
      title: string;
      amount: number;
      date: string;
      categoryName: string;
    }[] = [];

    for (const t of currentTxs) {
      if (t.type !== "DEBIT") continue;
      const amt = toNumber(t.amount);

      if (t.spendingType in spendingMixTotals) {
        spendingMixTotals[t.spendingType as keyof typeof spendingMixTotals] += amt;
      }

      const catKey = t.categoryId ?? "uncategorized";
      const catMeta = t.categoryId ? catMap.get(t.categoryId) : null;
      const existing = byCategory.get(catKey) ?? {
        name: catMeta?.name ?? "Uncategorized",
        color: catMeta?.color ?? "#64748b",
        amount: 0,
        count: 0,
        spendingType: t.spendingType,
      };
      existing.amount += amt;
      existing.count += 1;
      byCategory.set(catKey, existing);

      if (t.isImpulse) {
        impulseItems.push({
          id: t.id,
          title: t.title,
          amount: amt,
          date: t.date.toISOString(),
          categoryName: catMeta?.name ?? "Uncategorized",
        });
      }
    }

    const spendingMix = [
      { key: "EMI", name: "EMIs", value: roundMoney(spendingMixTotals.EMI), color: "#dc2626" },
      { key: "BILL", name: "Fixed Bills", value: roundMoney(spendingMixTotals.BILL), color: "#ea580c" },
      { key: "NEED", name: "Needs", value: roundMoney(spendingMixTotals.NEED), color: "#0f766e" },
      { key: "WANT", name: "Wants", value: roundMoney(spendingMixTotals.WANT), color: "#ec4899" },
      { key: "SAVING", name: "Savings", value: roundMoney(spendingMixTotals.SAVING), color: "#10b981" },
    ].filter((s) => s.value > 0);

    const categoryBreakdown = Array.from(byCategory.values())
      .map((c) => ({ ...c, amount: roundMoney(c.amount) }))
      .sort((a, b) => b.amount - a.amount);

    const totalImpulse = roundMoney(
      impulseItems.reduce((s, item) => s + item.amount, 0)
    );
    const totalOutflow = roundMoney(
      Object.values(spendingMixTotals).reduce((s, v) => s + v, 0)
    );
    const wantsSharePct =
      totalOutflow > 0
        ? Math.round((spendingMixTotals.WANT / totalOutflow) * 100)
        : 0;

    return ok(
      {
        cycleKey: requestedCycle,
        cycleTrends,
        spendingMix,
        categoryBreakdown,
        impulse: {
          totalAmount: totalImpulse,
          count: impulseItems.length,
          items: impulseItems,
        },
        insights: {
          totalOutflow,
          wantsSharePct,
          savingsSharePct:
            totalOutflow > 0
              ? Math.round((spendingMixTotals.SAVING / totalOutflow) * 100)
              : 0,
        },
      },
      { request }
    );
  } catch (error) {
    return handleApiError(error, request);
  }
}

