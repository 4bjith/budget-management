import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { fail, handleApiError, ok } from "@/lib/api-response";
import { getAuthSession, hashPassword, verifyPassword } from "@/lib/auth";
import { handleCorsPreflight } from "@/lib/cors";
import { changePasswordSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function OPTIONS(request: NextRequest) {
  return handleCorsPreflight(request);
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await getAuthSession(request);
    if (!session) {
      return fail("Unauthorized", { status: 401, code: "UNAUTHORIZED", request });
    }

    const body = await request.json();
    const parsed = changePasswordSchema.parse(body);

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { passwordHash: true },
    });

    if (!user || !(await verifyPassword(parsed.currentPassword, user.passwordHash))) {
      return fail("Current password is incorrect.", {
        status: 400,
        code: "WRONG_PASSWORD",
        request,
      });
    }

    const newHash = await hashPassword(parsed.newPassword);
    await prisma.user.update({
      where: { id: session.userId },
      data: { passwordHash: newHash },
    });

    return ok({ updated: true }, { request });
  } catch (error) {
    return handleApiError(error, request);
  }
}

