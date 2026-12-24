import { NextRequest } from "next/server";
import { prisma, TX_OPTIONS } from "@/lib/prisma";
import { fail, handleApiError, ok } from "@/lib/api-response";
import { getAuthSession } from "@/lib/auth";
import { handleCorsPreflight } from "@/lib/cors";
import { getCurrentSalaryCycle, getObligationDueDateForCycle } from "@/lib/cycle";
import { onboardingSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function OPTIONS(request: NextRequest) {
  return handleCorsPreflight(request);
}

export async function POST(request: NextRequest) {
  try {
    const session = await getAuthSession(request);
    if (!session) {
      return fail("Unauthorized", { status: 401, code: "UNAUTHORIZED", request });
    }

    const body = await request.json();
    const parsed = onboardingSchema.parse(body);

    // Precaution against P2028: perform all read-only lookups OUTSIDE the transaction in parallel
    // so the interactive transaction stays short and holds the pooled connection minimally.
    const [existingAccounts, emiCategory, existingBuffer] = await Promise.all([
      prisma.account.findMany({
        where: { userId: session.userId, archived: false },
        orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
        select: { id: true, type: true, isDefault: true, isEmiProtected: true },
      }),
      parsed.firstEmi
        ? prisma.category.findFirst({
            where: { userId: session.userId, name: "Loan EMI", kind: "EXPENSE" },
            select: { id: true },
          })
        : Promise.resolve(null),
      parsed.firstEmi
        ? prisma.savingsGoal.findFirst({
            where: { userId: session.userId, isEmiBuffer: true },
            select: { id: true },
          })
        : Promise.resolve(null),
    ]);

    const cycle = parsed.firstEmi
      ? getCurrentSalaryCycle(parsed.salaryDay)
      : null;

    const existingEmi =
      parsed.firstEmi
        ? await prisma.obligation.findFirst({
            where: {
              userId: session.userId,
              name: parsed.firstEmi.name,
              kind: "EMI",
            },
            select: { id: true },
          })
        : null;

    const result = await prisma.$transaction(
      async (tx) => {
        const user = await tx.user.update({
          where: { id: session.userId },
          data: {
            monthlySalary: parsed.monthlySalary,
            salaryDay: parsed.salaryDay,
            savingsTargetPct: parsed.savingsTargetPct,
            wantsCapPct: parsed.wantsCapPct,
            onboardingDone: true,
          },
          select: {
            id: true,
            name: true,
            email: true,
            monthlySalary: true,
            salaryDay: true,
            savingsTargetPct: true,
            wantsCapPct: true,
            onboardingDone: true,
          },
        });

        let primaryAccountId: string | null =
          existingAccounts.find((a) => a.isDefault)?.id ??
          existingAccounts[0]?.id ??
          null;
        let emiAccountId: string | null =
          existingAccounts.find((a) => a.isEmiProtected || a.type === "EMI_RESERVE")
            ?.id ?? null;

        if (existingAccounts.length === 0) {
          const primary = await tx.account.create({
            data: {
              userId: session.userId,
              name: parsed.primaryAccountName,
              type: "BANK",
              balance: parsed.openingBalance,
              isDefault: true,
              color: "#0f766e",
            },
            select: { id: true },
          });
          primaryAccountId = primary.id;

          if (parsed.createEmiReserveAccount) {
            const reserve = await tx.account.create({
              data: {
                userId: session.userId,
                name: "EMI Reserve Account",
                type: "EMI_RESERVE",
                balance: 0,
                isEmiProtected: true,
                color: "#dc2626",
              },
              select: { id: true },
            });
            emiAccountId = reserve.id;
          }
        }

        if (parsed.firstEmi && cycle && !existingEmi) {
          const ob = await tx.obligation.create({
            data: {
              userId: session.userId,
              name: parsed.firstEmi.name,
              kind: "EMI",
              amount: parsed.firstEmi.amount,
              dueDay: parsed.firstEmi.dueDay,
              lender: parsed.firstEmi.lender || null,
              autoDebit: parsed.firstEmi.autoDebit,
              bounceFeeEstimate: parsed.firstEmi.bounceFeeEstimate,
              accountId: emiAccountId ?? primaryAccountId,
              categoryId: emiCategory?.id ?? null,
            },
            select: { id: true },
          });

          const dueDate = getObligationDueDateForCycle(
            cycle.cycleKey,
            parsed.firstEmi.dueDay,
            parsed.salaryDay
          );

          const postEmiOps: Promise<unknown>[] = [
            tx.obligationPayment.create({
              data: {
                userId: session.userId,
                obligationId: ob.id,
                cycleKey: cycle.cycleKey,
                dueDate,
                amountDue: parsed.firstEmi.amount,
                status: "UPCOMING",
              },
            }),
          ];

          if (!existingBuffer) {
            postEmiOps.push(
              tx.savingsGoal.create({
                data: {
                  userId: session.userId,
                  name: "1-Month EMI Buffer",
                  description:
                    "Protects your 2nd-of-month EMI even before your 4th-of-month salary lands.",
                  targetAmount: parsed.firstEmi.amount,
                  currentAmount: 0,
                  monthlyTarget: Math.round(parsed.firstEmi.amount * 0.25),
                  priority: 1,
                  isEmiBuffer: true,
                  color: "#0f766e",
                },
              })
            );
          }

          await Promise.all(postEmiOps);
        }

        return user;
      },
      TX_OPTIONS
    );

    return ok(
      {
        user: {
          ...result,
          monthlySalary: Number(result.monthlySalary),
        },
      },
      { request }
    );
  } catch (error) {
    return handleApiError(error, request);
  }
}
