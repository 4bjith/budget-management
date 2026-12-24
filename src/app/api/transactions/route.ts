import { NextRequest } from "next/server";
import type { Prisma, SpendingType, TransactionType } from "@prisma/client";
import { prisma, TX_OPTIONS } from "@/lib/prisma";
import { fail, handleApiError, ok } from "@/lib/api-response";
import { getAuthSession } from "@/lib/auth";
import { handleCorsPreflight } from "@/lib/cors";
import { getCycleKeyFromDate } from "@/lib/cycle";
import { toNumber } from "@/lib/utils";
import { transactionSchema } from "@/lib/validation";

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

    const sp = request.nextUrl.searchParams;
    const cycleKey = sp.get("cycle");
    const type = sp.get("type") as TransactionType | null;
    const spendingType = sp.get("spendingType") as SpendingType | null;
    const accountId = sp.get("accountId");
    const categoryId = sp.get("categoryId");
    const search = sp.get("q")?.trim();
    const impulseOnly = sp.get("impulse") === "true";
    const limit = Math.min(200, Math.max(1, Number(sp.get("limit") ?? 50)));
    const offset = Math.max(0, Number(sp.get("offset") ?? 0));

    const where: Prisma.TransactionWhereInput = {
      userId: session.userId,
      ...(cycleKey && cycleKey !== "all" ? { cycleKey } : {}),
      ...(type && ["CREDIT", "DEBIT", "TRANSFER"].includes(type) ? { type } : {}),
      ...(spendingType &&
      ["NEED", "WANT", "EMI", "BILL", "SAVING", "INCOME"].includes(spendingType)
        ? { spendingType }
        : {}),
      ...(accountId
        ? { OR: [{ accountId }, { toAccountId: accountId }] }
        : {}),
      ...(categoryId ? { categoryId } : {}),
      ...(impulseOnly ? { isImpulse: true } : {}),
      ...(search
        ? {
            OR: [
              { title: { contains: search, mode: "insensitive" } },
              { notes: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const [items, total, aggCredit, aggDebit] = await Promise.all([
      prisma.transaction.findMany({
        where,
        include: {
          account: { select: { id: true, name: true, color: true, type: true } },
          toAccount: { select: { id: true, name: true, color: true, type: true } },
          category: { select: { id: true, name: true, color: true, icon: true } },
          obligation: { select: { id: true, name: true } },
        },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        take: limit,
        skip: offset,
      }),
      prisma.transaction.count({ where }),
      prisma.transaction.aggregate({
        where: { ...where, type: "CREDIT" },
        _sum: { amount: true },
      }),
      prisma.transaction.aggregate({
        where: { ...where, type: "DEBIT" },
        _sum: { amount: true },
      }),
    ]);

    return ok(
      items.map((t) => ({
        ...t,
        amount: toNumber(t.amount),
        date: t.date.toISOString(),
      })),
      {
        meta: {
          total,
          limit,
          offset,
          totalCredit: toNumber(aggCredit._sum.amount),
          totalDebit: toNumber(aggDebit._sum.amount),
        },
        request,
      }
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
    const parsed = transactionSchema.parse(body);

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: session.userId },
      select: { salaryDay: true },
    });

    const sourceAccount = await prisma.account.findFirst({
      where: { id: parsed.accountId, userId: session.userId },
    });
    if (!sourceAccount) {
      return fail("Selected account not found.", {
        status: 404,
        code: "ACCOUNT_NOT_FOUND",
        request,
      });
    }

    if (parsed.type === "TRANSFER") {
      const destAccount = await prisma.account.findFirst({
        where: { id: parsed.toAccountId!, userId: session.userId },
      });
      if (!destAccount) {
        return fail("Destination account not found.", {
          status: 404,
          code: "DEST_ACCOUNT_NOT_FOUND",
          request,
        });
      }
    }

    let resolvedSpendingType: SpendingType = parsed.spendingType ?? "NEED";
    if (parsed.type === "CREDIT") {
      resolvedSpendingType = "INCOME";
    } else if (parsed.categoryId && !parsed.spendingType) {
      const cat = await prisma.category.findFirst({
        where: { id: parsed.categoryId, userId: session.userId },
        select: { defaultSpendingType: true },
      });
      if (cat) resolvedSpendingType = cat.defaultSpendingType;
    }

    const txDate = parsed.date ? new Date(parsed.date) : new Date();
    const validDate = Number.isNaN(txDate.getTime()) ? new Date() : txDate;
    const cycleKey = getCycleKeyFromDate(validDate, user.salaryDay);

    const created = await prisma.$transaction(async (tx) => {
      const record = await tx.transaction.create({
        data: {
          userId: session.userId,
          accountId: parsed.accountId,
          toAccountId: parsed.type === "TRANSFER" ? parsed.toAccountId : null,
          categoryId: parsed.type === "TRANSFER" ? null : parsed.categoryId || null,
          obligationId: parsed.obligationId || null,
          savingsGoalId: parsed.savingsGoalId || null,
          type: parsed.type,
          spendingType: resolvedSpendingType,
          amount: parsed.amount,
          title: parsed.title,
          notes: parsed.notes || null,
          date: validDate,
          cycleKey,
          isImpulse: parsed.type === "DEBIT" ? parsed.isImpulse : false,
        },
        include: {
          account: { select: { id: true, name: true, color: true } },
          toAccount: { select: { id: true, name: true, color: true } },
          category: { select: { id: true, name: true, color: true, icon: true } },
        },
      });

      // Atomic balance update
      if (parsed.type === "CREDIT") {
        await tx.account.update({
          where: { id: parsed.accountId },
          data: { balance: { increment: parsed.amount } },
        });
      } else if (parsed.type === "DEBIT") {
        await tx.account.update({
          where: { id: parsed.accountId },
          data: { balance: { decrement: parsed.amount } },
        });
      } else if (parsed.type === "TRANSFER" && parsed.toAccountId) {
        await Promise.all([
          tx.account.update({
            where: { id: parsed.accountId },
            data: { balance: { decrement: parsed.amount } },
          }),
          tx.account.update({
            where: { id: parsed.toAccountId },
            data: { balance: { increment: parsed.amount } },
          }),
        ]);
      }

      return record;
    }, TX_OPTIONS);

    return ok(
      {
        ...created,
        amount: toNumber(created.amount),
        date: created.date.toISOString(),
      },
      { status: 201, request }
    );
  } catch (error) {
    return handleApiError(error, request);
  }
}

