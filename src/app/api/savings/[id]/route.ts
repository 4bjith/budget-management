import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { fail, handleApiError, ok } from "@/lib/api-response";
import { getAuthSession } from "@/lib/auth";
import { handleCorsPreflight } from "@/lib/cors";
import { toNumber } from "@/lib/utils";
import { savingsGoalUpdateSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function OPTIONS(request: NextRequest) {
  return handleCorsPreflight(request);
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAuthSession(request);
    if (!session) {
      return fail("Unauthorized", { status: 401, code: "UNAUTHORIZED", request });
    }

    const { id } = await context.params;
    const body = await request.json();
    const parsed = savingsGoalUpdateSchema.parse(body);

    const existing = await prisma.savingsGoal.findFirst({
      where: { id, userId: session.userId },
    });
    if (!existing) {
      return fail("Savings goal not found", {
        status: 404,
        code: "NOT_FOUND",
        request,
      });
    }

    const updated = await prisma.savingsGoal.update({
      where: { id },
      data: {
        name: parsed.name,
        description: parsed.description,
        targetAmount: parsed.targetAmount,
        currentAmount: parsed.currentAmount,
        monthlyTarget: parsed.monthlyTarget,
        targetDate:
          parsed.targetDate === null
            ? null
            : parsed.targetDate
            ? new Date(parsed.targetDate)
            : undefined,
        priority: parsed.priority,
        isEmiBuffer: parsed.isEmiBuffer,
        color: parsed.color,
        completed: parsed.completed,
      },
    });

    return ok(
      {
        ...updated,
        targetAmount: toNumber(updated.targetAmount),
        currentAmount: toNumber(updated.currentAmount),
        monthlyTarget: toNumber(updated.monthlyTarget),
        targetDate: updated.targetDate?.toISOString() ?? null,
      },
      { request }
    );
  } catch (error) {
    return handleApiError(error, request);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAuthSession(request);
    if (!session) {
      return fail("Unauthorized", { status: 401, code: "UNAUTHORIZED", request });
    }

    const { id } = await context.params;
    const existing = await prisma.savingsGoal.findFirst({
      where: { id, userId: session.userId },
    });
    if (!existing) {
      return fail("Savings goal not found", {
        status: 404,
        code: "NOT_FOUND",
        request,
      });
    }

    await prisma.savingsGoal.delete({ where: { id } });
    return ok({ deleted: true }, { request });
  } catch (error) {
    return handleApiError(error, request);
  }
}

