import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { fail, handleApiError, ok } from "@/lib/api-response";
import { getAuthSession } from "@/lib/auth";
import { handleCorsPreflight } from "@/lib/cors";
import { toNumber } from "@/lib/utils";
import { savingsGoalSchema } from "@/lib/validation";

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

    const goals = await prisma.savingsGoal.findMany({
      where: { userId: session.userId },
      orderBy: [{ isEmiBuffer: "desc" }, { completed: "asc" }, { priority: "asc" }, { createdAt: "desc" }],
    });

    const totalSaved = goals.reduce((s, g) => s + toNumber(g.currentAmount), 0);
    const totalTarget = goals.reduce((s, g) => s + toNumber(g.targetAmount), 0);

    return ok(
      goals.map((g) => ({
        ...g,
        targetAmount: toNumber(g.targetAmount),
        currentAmount: toNumber(g.currentAmount),
        monthlyTarget: toNumber(g.monthlyTarget),
        targetDate: g.targetDate?.toISOString() ?? null,
        pct:
          toNumber(g.targetAmount) > 0
            ? Math.min(
                100,
                Math.round(
                  (toNumber(g.currentAmount) / toNumber(g.targetAmount)) * 100
                )
              )
            : 0,
      })),
      { meta: { totalSaved, totalTarget }, request }
    );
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
    const parsed = savingsGoalSchema.parse(body);

    const goal = await prisma.savingsGoal.create({
      data: {
        userId: session.userId,
        name: parsed.name,
        description: parsed.description || null,
        targetAmount: parsed.targetAmount,
        currentAmount: parsed.currentAmount,
        monthlyTarget: parsed.monthlyTarget,
        targetDate: parsed.targetDate ? new Date(parsed.targetDate) : null,
        priority: parsed.priority,
        isEmiBuffer: parsed.isEmiBuffer,
        color: parsed.color,
        completed: parsed.currentAmount >= parsed.targetAmount,
      },
    });

    return ok(
      {
        ...goal,
        targetAmount: toNumber(goal.targetAmount),
        currentAmount: toNumber(goal.currentAmount),
        monthlyTarget: toNumber(goal.monthlyTarget),
        targetDate: goal.targetDate?.toISOString() ?? null,
      },
      { status: 201, request }
    );
  } catch (error) {
    return handleApiError(error, request);
  }
}

