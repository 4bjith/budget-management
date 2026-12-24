import { NextRequest } from "next/server";
import { prisma, TX_OPTIONS } from "@/lib/prisma";
import { fail, handleApiError, ok } from "@/lib/api-response";
import { getAuthSession } from "@/lib/auth";
import { handleCorsPreflight } from "@/lib/cors";
import { getCycleKeyFromDate } from "@/lib/cycle";
import { toNumber } from "@/lib/utils";
import { savingsContributeSchema } from "@/lib/validation";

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
    const parsed = savingsContributeSchema.parse(body);

    const [goal, user] = await Promise.all([
      prisma.savingsGoal.findFirst({
        where: { id, userId: session.userId },
      }),
      prisma.user.findUniqueOrThrow({
        where: { id: session.userId },
        select: { salaryDay: true },
      }),
    ]);

    if (!goal) {
      return fail("Savings goal not found", {
        status: 404,
        code: "NOT_FOUND",
        request,
      });
    }

    const currentAmt = toNumber(goal.currentAmount);
    const nextAmt =
      parsed.direction === "CONTRIBUTE"
        ? currentAmt + parsed.amount
        : Math.max(0, currentAmt - parsed.amount);

    // Read-only lookups outside transaction to avoid P2028 timeout under remote latency
    const [linkedAccount, savingCategory] = parsed.accountId
      ? await Promise.all([
          prisma.account.findFirst({
            where: { id: parsed.accountId, userId: session.userId },
            select: { id: true },
          }),
          prisma.category.findFirst({
            where: { userId: session.userId, name: "Savings & SIP" },
            select: { id: true },
          }),
        ])
      : [null, null];

    const updated = await prisma.$transaction(async (tx) => {
      const ops: Promise<unknown>[] = [];

      if (linkedAccount) {
        const txDate = parsed.date ? new Date(parsed.date) : new Date();
        const validDate = Number.isNaN(txDate.getTime()) ? new Date() : txDate;

        ops.push(
          tx.transaction.create({
            data: {
              userId: session.userId,
              accountId: linkedAccount.id,
              categoryId: savingCategory?.id ?? null,
              savingsGoalId: goal.id,
              type: parsed.direction === "CONTRIBUTE" ? "DEBIT" : "CREDIT",
              spendingType:
                parsed.direction === "CONTRIBUTE" ? "SAVING" : "INCOME",
              amount: parsed.amount,
              title: `${parsed.direction === "CONTRIBUTE" ? "Saved for" : "Withdrew from"} ${goal.name}`,
              notes: parsed.notes || null,
              date: validDate,
              cycleKey: getCycleKeyFromDate(validDate, user.salaryDay),
            },
          }),
          tx.account.update({
            where: { id: linkedAccount.id },
            data: {
              balance:
                parsed.direction === "CONTRIBUTE"
                  ? { decrement: parsed.amount }
                  : { increment: parsed.amount },
            },
          })
        );
      }

      const [saved] = await Promise.all([
        tx.savingsGoal.update({
          where: { id },
          data: {
            currentAmount: nextAmt,
            completed: nextAmt >= toNumber(goal.targetAmount),
          },
        }),
        ...ops,
      ]);

      return saved;
    }, TX_OPTIONS);

    return ok(
      {
        ...updated,
        targetAmount: toNumber(updated.targetAmount),
        currentAmount: toNumber(updated.currentAmount),
        monthlyTarget: toNumber(updated.monthlyTarget),
      },
      { request }
    );
  } catch (error) {
    return handleApiError(error, request);
  }
}

