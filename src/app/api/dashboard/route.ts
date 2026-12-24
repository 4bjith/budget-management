import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { fail, handleApiError, ok } from "@/lib/api-response";
import { getAuthSession } from "@/lib/auth";
import { handleCorsPreflight } from "@/lib/cors";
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
    const snapshot = await buildCycleSnapshot(session.userId, cycleKey);

    const [recentTransactions, budgets, txByCategory, accounts] =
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

