import { NextRequest } from "next/server";
import { prisma, TX_OPTIONS } from "@/lib/prisma";
import { fail, handleApiError, ok } from "@/lib/api-response";
import { getAuthSession } from "@/lib/auth";
import { handleCorsPreflight } from "@/lib/cors";
import { getCurrentSalaryCycle, getObligationDueDateForCycle } from "@/lib/cycle";
import { toNumber } from "@/lib/utils";
import { obligationUpdateSchema } from "@/lib/validation";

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
    const parsed = obligationUpdateSchema.parse(body);

    const existing = await prisma.obligation.findFirst({
      where: { id, userId: session.userId },
    });
    if (!existing) {
      return fail("Obligation not found", {
        status: 404,
        code: "NOT_FOUND",
        request,
      });
    }

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: session.userId },
      select: { salaryDay: true },
    });
    const cycle = getCurrentSalaryCycle(user.salaryDay);

    const updated = await prisma.$transaction(async (tx) => {
      const ob = await tx.obligation.update({
        where: { id },
        data: parsed,
      });

      if (parsed.amount !== undefined || parsed.dueDay !== undefined) {
        const nextDueDate = getObligationDueDateForCycle(
          cycle.cycleKey,
          parsed.dueDay ?? existing.dueDay,
          user.salaryDay
        );

        await tx.obligationPayment.updateMany({
          where: {
            obligationId: id,
            cycleKey: cycle.cycleKey,
            status: { not: "PAID" },
          },
          data: {
            ...(parsed.amount !== undefined ? { amountDue: parsed.amount } : {}),
            ...(parsed.dueDay !== undefined ? { dueDate: nextDueDate } : {}),
          },
        });
      }

      return ob;
    }, TX_OPTIONS);

    return ok(
      {
        ...updated,
        amount: toNumber(updated.amount),
        bounceFeeEstimate: toNumber(updated.bounceFeeEstimate),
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
    const existing = await prisma.obligation.findFirst({
      where: { id, userId: session.userId },
    });
    if (!existing) {
      return fail("Obligation not found", {
        status: 404,
        code: "NOT_FOUND",
        request,
      });
    }

    await prisma.obligation.delete({ where: { id } });
    return ok({ deleted: true }, { request });
  } catch (error) {
    return handleApiError(error, request);
  }
}

