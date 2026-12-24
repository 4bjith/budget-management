import { NextRequest } from "next/server";
import { prisma, TX_OPTIONS } from "@/lib/prisma";
import { fail, handleApiError, ok } from "@/lib/api-response";
import { getAuthSession } from "@/lib/auth";
import { handleCorsPreflight } from "@/lib/cors";
import { toNumber } from "@/lib/utils";
import { accountUpdateSchema } from "@/lib/validation";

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
    const parsed = accountUpdateSchema.parse(body);

    const existing = await prisma.account.findFirst({
      where: { id, userId: session.userId },
    });
    if (!existing) {
      return fail("Account not found", { status: 404, code: "NOT_FOUND", request });
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (parsed.isDefault) {
        await tx.account.updateMany({
          where: { userId: session.userId, isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.account.update({
        where: { id },
        data: parsed,
      });
    }, TX_OPTIONS);

    return ok({ ...updated, balance: toNumber(updated.balance) }, { request });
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
    const existing = await prisma.account.findFirst({
      where: { id, userId: session.userId },
      include: {
        _count: { select: { transactions: true, incomingTransactions: true } },
      },
    });
    if (!existing) {
      return fail("Account not found", { status: 404, code: "NOT_FOUND", request });
    }

    if (existing._count.transactions > 0 || existing._count.incomingTransactions > 0) {
      // Soft-archive if account has historical transactions to preserve audit trail
      await prisma.account.update({
        where: { id },
        data: { archived: true, isDefault: false },
      });
      return ok({ archived: true }, { request });
    }

    await prisma.account.delete({ where: { id } });
    return ok({ deleted: true }, { request });
  } catch (error) {
    return handleApiError(error, request);
  }
}

