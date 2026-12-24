import { NextRequest } from "next/server";
import { prisma, TX_OPTIONS } from "@/lib/prisma";
import { fail, handleApiError, ok } from "@/lib/api-response";
import { getAuthSession } from "@/lib/auth";
import { handleCorsPreflight } from "@/lib/cors";
import { getDaysUntil, getObligationDueDateForCycle } from "@/lib/cycle";
import { toNumber } from "@/lib/utils";
import { obligationActionSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function OPTIONS(request: NextRequest) {
  return handleCorsPreflight(request);
}

export async function POST(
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
    const parsed = obligationActionSchema.parse(body);

    const [obligation, user] = await Promise.all([
      prisma.obligation.findFirst({
        where: { id, userId: session.userId },
      }),
      prisma.user.findUniqueOrThrow({
        where: { id: session.userId },
        select: { salaryDay: true },
      }),
    ]);

    if (!obligation) {
      return fail("Obligation not found", {
        status: 404,
        code: "NOT_FOUND",
        request,
      });
    }

    const dueDate = getObligationDueDateForCycle(
      parsed.cycleKey,
      obligation.dueDay,
      user.salaryDay
    );

    const [existingPayment, defaultAccount] = await Promise.all([
      prisma.obligationPayment.findUnique({
        where: {
          obligationId_cycleKey: {
            obligationId: obligation.id,
            cycleKey: parsed.cycleKey,
          },
        },
      }),
      !parsed.accountId && !obligation.accountId && parsed.action === "MARK_PAID"
        ? prisma.account.findFirst({
            where: { userId: session.userId, archived: false },
            orderBy: [
              { isEmiProtected: "desc" },
              { isDefault: "desc" },
              { createdAt: "asc" },
            ],
            select: { id: true },
          })
        : Promise.resolve(null),
    ]);

    const result = await prisma.$transaction(async (tx) => {
      let payment = existingPayment;

      if (!payment) {
        payment = await tx.obligationPayment.create({
          data: {
            userId: session.userId,
            obligationId: obligation.id,
            cycleKey: parsed.cycleKey,
            dueDate,
            amountDue: obligation.amount,
            status: "UPCOMING",
          },
        });
      }

      if (parsed.action === "RESERVE") {
        if (payment.status === "PAID") return payment;
        return tx.obligationPayment.update({
          where: { id: payment.id },
          data: { status: "RESERVED", reservedAt: new Date() },
        });
      }

      if (parsed.action === "UNRESERVE") {
        if (payment.status === "PAID") return payment;
        const isOverdue = getDaysUntil(payment.dueDate, new Date()) < 0;
        return tx.obligationPayment.update({
          where: { id: payment.id },
          data: {
            status: isOverdue ? "OVERDUE" : "UPCOMING",
            reservedAt: null,
          },
        });
      }

      // MARK_PAID: create debit transaction and update account balance atomically
      if (payment.status === "PAID") {
        return payment;
      }

      const accountId =
        parsed.accountId || obligation.accountId || defaultAccount?.id || null;

      if (!accountId) {
        throw new Error("NO_ACCOUNT");
      }

      const amountPaid = parsed.amountPaid ?? toNumber(payment.amountDue);
      const paidDate = parsed.paidDate ? new Date(parsed.paidDate) : new Date();

      const transaction = await tx.transaction.create({
        data: {
          userId: session.userId,
          accountId,
          categoryId: obligation.categoryId,
          obligationId: obligation.id,
          type: "DEBIT",
          spendingType: obligation.kind === "EMI" ? "EMI" : "BILL",
          amount: amountPaid,
          title: `${obligation.name} (${obligation.kind === "EMI" ? "EMI Paid" : "Bill Paid"})`,
          notes: parsed.notes || `Cycle ${parsed.cycleKey}`,
          date: Number.isNaN(paidDate.getTime()) ? new Date() : paidDate,
          cycleKey: parsed.cycleKey,
        },
      });

      const followUps: Promise<unknown>[] = [
        tx.account.update({
          where: { id: accountId },
          data: { balance: { decrement: amountPaid } },
        }),
      ];

      if (
        obligation.kind === "EMI" &&
        obligation.remainingTenureMonths &&
        obligation.remainingTenureMonths > 0
      ) {
        followUps.push(
          tx.obligation.update({
            where: { id: obligation.id },
            data: {
              remainingTenureMonths: Math.max(
                0,
                obligation.remainingTenureMonths - 1
              ),
            },
          })
        );
      }

      const [updatedPayment] = await Promise.all([
        tx.obligationPayment.update({
          where: { id: payment.id },
          data: {
            status: "PAID",
            amountPaid,
            paidAt: transaction.date,
            transactionId: transaction.id,
          },
        }),
        ...followUps,
      ]);

      return updatedPayment;
    }, TX_OPTIONS);

    return ok(
      {
        ...result,
        amountDue: toNumber(result.amountDue),
        amountPaid: toNumber(result.amountPaid),
        dueDate: result.dueDate.toISOString(),
        reservedAt: result.reservedAt?.toISOString() ?? null,
        paidAt: result.paidAt?.toISOString() ?? null,
      },
      { request }
    );
  } catch (error) {
    if (error instanceof Error && error.message === "NO_ACCOUNT") {
      return fail("Please create an account first before marking as paid.", {
        status: 400,
        code: "NO_ACCOUNT",
        request,
      });
    }
    return handleApiError(error, request);
  }
}

