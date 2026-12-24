import { NextRequest } from "next/server";
import { prisma, TX_OPTIONS } from "@/lib/prisma";
import { fail, handleApiError, ok } from "@/lib/api-response";
import { getAuthSession } from "@/lib/auth";
import { handleCorsPreflight } from "@/lib/cors";
import { getCycleKeyFromDate } from "@/lib/cycle";
import { toNumber } from "@/lib/utils";
import { transactionUpdateSchema } from "@/lib/validation";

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
    const parsed = transactionUpdateSchema.parse(body);

    const existing = await prisma.transaction.findFirst({
      where: { id, userId: session.userId },
    });
    if (!existing) {
      return fail("Transaction not found", {
        status: 404,
        code: "NOT_FOUND",
        request,
      });
    }

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: session.userId },
      select: { salaryDay: true },
    });

    const updated = await prisma.$transaction(async (tx) => {
      const oldAmount = toNumber(existing.amount);
      const newAmount = parsed.amount ?? oldAmount;
      const diff = newAmount - oldAmount;

      if (diff !== 0) {
        if (existing.type === "CREDIT") {
          await tx.account.update({
            where: { id: existing.accountId },
            data: { balance: { increment: diff } },
          });
        } else if (existing.type === "DEBIT") {
          await tx.account.update({
            where: { id: existing.accountId },
            data: { balance: { decrement: diff } },
          });
        } else if (existing.type === "TRANSFER" && existing.toAccountId) {
          await Promise.all([
            tx.account.update({
              where: { id: existing.accountId },
              data: { balance: { decrement: diff } },
            }),
            tx.account.update({
              where: { id: existing.toAccountId },
              data: { balance: { increment: diff } },
            }),
          ]);
        }
      }

      const nextDate = parsed.date ? new Date(parsed.date) : existing.date;
      const validDate = Number.isNaN(nextDate.getTime())
        ? existing.date
        : nextDate;

      return tx.transaction.update({
        where: { id },
        data: {
          title: parsed.title,
          notes: parsed.notes,
          categoryId: parsed.categoryId,
          spendingType: parsed.spendingType,
          amount: parsed.amount,
          date: validDate,
          cycleKey: getCycleKeyFromDate(validDate, user.salaryDay),
          isImpulse: parsed.isImpulse,
        },
        include: {
          account: { select: { id: true, name: true, color: true } },
          toAccount: { select: { id: true, name: true, color: true } },
          category: { select: { id: true, name: true, color: true, icon: true } },
        },
      });
    }, TX_OPTIONS);

    return ok(
      {
        ...updated,
        amount: toNumber(updated.amount),
        date: updated.date.toISOString(),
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
    const existing = await prisma.transaction.findFirst({
      where: { id, userId: session.userId },
      include: { obligationPayment: true },
    });

    if (!existing) {
      return fail("Transaction not found", {
        status: 404,
        code: "NOT_FOUND",
        request,
      });
    }

    await prisma.$transaction(async (tx) => {
      const amount = toNumber(existing.amount);

      // Reverse account balance effect
      if (existing.type === "CREDIT") {
        await tx.account.update({
          where: { id: existing.accountId },
          data: { balance: { decrement: amount } },
        });
      } else if (existing.type === "DEBIT") {
        await tx.account.update({
          where: { id: existing.accountId },
          data: { balance: { increment: amount } },
        });
      } else if (existing.type === "TRANSFER" && existing.toAccountId) {
        await Promise.all([
          tx.account.update({
            where: { id: existing.accountId },
            data: { balance: { increment: amount } },
          }),
          tx.account.update({
            where: { id: existing.toAccountId },
            data: { balance: { decrement: amount } },
          }),
        ]);
      }

      // If this transaction paid an obligation, reset that obligation payment status
      if (existing.obligationPayment) {
        await tx.obligationPayment.update({
          where: { id: existing.obligationPayment.id },
          data: {
            status: "UPCOMING",
            amountPaid: 0,
            paidAt: null,
            transactionId: null,
          },
        });
      }

      await tx.transaction.delete({ where: { id } });
    }, TX_OPTIONS);

    return ok({ deleted: true }, { request });
  } catch (error) {
    return handleApiError(error, request);
  }
}

