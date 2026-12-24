import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { fail, handleApiError, ok } from "@/lib/api-response";
import { getAuthSession } from "@/lib/auth";
import { handleCorsPreflight } from "@/lib/cors";
import { getCurrentSalaryCycle } from "@/lib/cycle";
import { toNumber } from "@/lib/utils";
import { budgetUpsertSchema } from "@/lib/validation";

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
      select: { salaryDay: true },
    });

    const cycleKey =
      request.nextUrl.searchParams.get("cycle") ??
      getCurrentSalaryCycle(user.salaryDay).cycleKey;

    const [budgets, spentByCat, categories] = await Promise.all([
      prisma.budget.findMany({
        where: { userId: session.userId },
        include: {
          category: {
            select: {
              id: true,
              name: true,
              color: true,
              icon: true,
              defaultSpendingType: true,
            },
          },
        },
        orderBy: { monthlyLimit: "desc" },
      }),
      prisma.transaction.groupBy({
        by: ["categoryId"],
        where: { userId: session.userId, cycleKey, type: "DEBIT" },
        _sum: { amount: true },
      }),
      prisma.category.findMany({
        where: { userId: session.userId, kind: "EXPENSE" },
        orderBy: [{ defaultSpendingType: "asc" }, { name: "asc" }],
      }),
    ]);

    const spentMap = new Map(
      spentByCat.map((r) => [r.categoryId, toNumber(r._sum.amount)])
    );

    const items = budgets.map((b) => {
      const monthlyLimit = toNumber(b.monthlyLimit);
      const spent = spentMap.get(b.categoryId) ?? 0;
      return {
        id: b.id,
        categoryId: b.categoryId,
        category: b.category,
        monthlyLimit,
        spent,
        remaining: monthlyLimit - spent,
        pct: monthlyLimit > 0 ? Math.round((spent / monthlyLimit) * 100) : 0,
      };
    });

    return ok(items, {
      meta: { cycleKey, expenseCategories: categories },
      request,
    });
  } catch (error) {
    return handleApiError(error, request);
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getAuthSession(request);
    if (!session) {
      return fail("Unauthorized", { status: 401, code: "UNAUTHORIZED", request });
    }

    const body = await request.json();
    const parsed = budgetUpsertSchema.parse(body);

    const category = await prisma.category.findFirst({
      where: { id: parsed.categoryId, userId: session.userId },
    });
    if (!category) {
      return fail("Category not found", {
        status: 404,
        code: "NOT_FOUND",
        request,
      });
    }

    const budget = await prisma.budget.upsert({
      where: {
        userId_categoryId: {
          userId: session.userId,
          categoryId: parsed.categoryId,
        },
      },
      update: { monthlyLimit: parsed.monthlyLimit },
      create: {
        userId: session.userId,
        categoryId: parsed.categoryId,
        monthlyLimit: parsed.monthlyLimit,
      },
      include: { category: true },
    });

    return ok(
      { ...budget, monthlyLimit: toNumber(budget.monthlyLimit) },
      { status: 201, request }
    );
  } catch (error) {
    return handleApiError(error, request);
  }
}

