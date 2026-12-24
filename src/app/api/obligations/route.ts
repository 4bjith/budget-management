import { NextRequest } from "next/server";
import { prisma, TX_OPTIONS } from "@/lib/prisma";
import { fail, handleApiError, ok } from "@/lib/api-response";
import { getAuthSession } from "@/lib/auth";
import { handleCorsPreflight } from "@/lib/cors";
import { getCurrentSalaryCycle, getObligationDueDateForCycle } from "@/lib/cycle";
import { ensureCycleObligationPayments } from "@/lib/finance-engine";
import { toNumber } from "@/lib/utils";
import { obligationSchema } from "@/lib/validation";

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

    const obligations = await ensureCycleObligationPayments(
      session.userId,
      cycleKey,
      user.salaryDay
    );

    const totalEmi = obligations
      .filter((o) => o.kind === "EMI")
      .reduce((s, o) => s + o.payment.amountDue, 0);
    const totalBills = obligations
      .filter((o) => o.kind !== "EMI")
      .reduce((s, o) => s + o.payment.amountDue, 0);
    const paidTotal = obligations
      .filter((o) => o.payment.status === "PAID")
      .reduce((s, o) => s + (o.payment.amountPaid || o.payment.amountDue), 0);
    const reservedTotal = obligations
      .filter((o) => o.payment.status === "RESERVED")
      .reduce((s, o) => s + o.payment.amountDue, 0);
    const overdueCount = obligations.filter(
      (o) => o.payment.status === "OVERDUE"
    ).length;

    return ok(obligations, {
      meta: {
        cycleKey,
        salaryDay: user.salaryDay,
        totalEmi,
        totalBills,
        totalCommitment: totalEmi + totalBills,
        paidTotal,
        reservedTotal,
        overdueCount,
      },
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
    const parsed = obligationSchema.parse(body);

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: session.userId },
      select: { salaryDay: true },
    });

    const cycle = getCurrentSalaryCycle(user.salaryDay);

    let categoryId = parsed.categoryId || null;
    if (!categoryId) {
      const defaultName =
        parsed.kind === "EMI"
          ? "Loan EMI"
          : parsed.kind === "SUBSCRIPTION"
          ? "Subscriptions"
          : "Utilities & Internet";
      const cat = await prisma.category.findFirst({
        where: { userId: session.userId, name: defaultName },
        select: { id: true },
      });
      categoryId = cat?.id ?? null;
    }

    const obligation = await prisma.$transaction(async (tx) => {
      const ob = await tx.obligation.create({
        data: {
          userId: session.userId,
          name: parsed.name,
          kind: parsed.kind,
          amount: parsed.amount,
          dueDay: parsed.dueDay,
          accountId: parsed.accountId || null,
          categoryId,
          autoDebit: parsed.autoDebit,
          lender: parsed.lender || null,
          bounceFeeEstimate: parsed.bounceFeeEstimate,
          remainingTenureMonths: parsed.remainingTenureMonths ?? null,
          notes: parsed.notes || null,
        },
      });

      const dueDate = getObligationDueDateForCycle(
        cycle.cycleKey,
        parsed.dueDay,
        user.salaryDay
      );

      await tx.obligationPayment.create({
        data: {
          userId: session.userId,
          obligationId: ob.id,
          cycleKey: cycle.cycleKey,
          dueDate,
          amountDue: parsed.amount,
          status: dueDate < new Date(new Date().setHours(0, 0, 0, 0))
            ? "OVERDUE"
            : "UPCOMING",
        },
      });

      return ob;
    }, TX_OPTIONS);

    return ok(
      {
        ...obligation,
        amount: toNumber(obligation.amount),
        bounceFeeEstimate: toNumber(obligation.bounceFeeEstimate),
      },
      { status: 201, request }
    );
  } catch (error) {
    return handleApiError(error, request);
  }
}

