import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { fail, handleApiError, ok } from "@/lib/api-response";
import { getAuthSession } from "@/lib/auth";
import { handleCorsPreflight } from "@/lib/cors";

export const runtime = "nodejs";

export async function OPTIONS(request: NextRequest) {
  return handleCorsPreflight(request);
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
    const existing = await prisma.budget.findFirst({
      where: { id, userId: session.userId },
    });
    if (!existing) {
      return fail("Budget not found", { status: 404, code: "NOT_FOUND", request });
    }

    await prisma.budget.delete({ where: { id } });
    return ok({ deleted: true }, { request });
  } catch (error) {
    return handleApiError(error, request);
  }
}

