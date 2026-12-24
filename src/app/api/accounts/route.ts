import { NextRequest } from "next/server";
import { prisma, TX_OPTIONS } from "@/lib/prisma";
import { fail, handleApiError, ok } from "@/lib/api-response";
import { getAuthSession } from "@/lib/auth";
import { handleCorsPreflight } from "@/lib/cors";
import { toNumber } from "@/lib/utils";
import { accountSchema } from "@/lib/validation";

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

    const includeArchived =
      request.nextUrl.searchParams.get("includeArchived") === "true";

    const accounts = await prisma.account.findMany({
      where: {
        userId: session.userId,
        ...(includeArchived ? {} : { archived: false }),
      },
      orderBy: [{ archived: "asc" }, { isDefault: "desc" }, { isEmiProtected: "desc" }, { createdAt: "asc" }],
    });

    return ok(
      accounts.map((a) => ({ ...a, balance: toNumber(a.balance) })),
      { request }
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
    const parsed = accountSchema.parse(body);

    const account = await prisma.$transaction(async (tx) => {
      if (parsed.isDefault) {
        await tx.account.updateMany({
          where: { userId: session.userId, isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.account.create({
        data: {
          userId: session.userId,
          name: parsed.name,
          type: parsed.type,
          balance: parsed.balance,
          isEmiProtected:
            parsed.type === "EMI_RESERVE" ? true : parsed.isEmiProtected,
          isDefault: parsed.isDefault,
          color: parsed.color,
        },
      });
    }, TX_OPTIONS);

    return ok(
      { ...account, balance: toNumber(account.balance) },
      { status: 201, request }
    );
  } catch (error) {
    return handleApiError(error, request);
  }
}

