import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { fail, handleApiError, ok } from "@/lib/api-response";
import {
  getAuthCookieOptions,
  getAuthSession,
  signSessionToken,
} from "@/lib/auth";
import { handleCorsPreflight } from "@/lib/cors";
import { updateSettingsSchema } from "@/lib/validation";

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

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: {
        id: true,
        name: true,
        email: true,
        currency: true,
        monthlySalary: true,
        salaryDay: true,
        savingsTargetPct: true,
        wantsCapPct: true,
        onboardingDone: true,
        createdAt: true,
      },
    });

    if (!user) {
      return fail("User not found", { status: 404, code: "NOT_FOUND", request });
    }

    return ok(
      { user: { ...user, monthlySalary: Number(user.monthlySalary) } },
      { request }
    );
  } catch (error) {
    return handleApiError(error, request);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await getAuthSession(request);
    if (!session) {
      return fail("Unauthorized", { status: 401, code: "UNAUTHORIZED", request });
    }

    const body = await request.json();
    const parsed = updateSettingsSchema.parse(body);

    const updated = await prisma.user.update({
      where: { id: session.userId },
      data: parsed,
      select: {
        id: true,
        name: true,
        email: true,
        currency: true,
        monthlySalary: true,
        salaryDay: true,
        savingsTargetPct: true,
        wantsCapPct: true,
        onboardingDone: true,
      },
    });

    const response = ok(
      { user: { ...updated, monthlySalary: Number(updated.monthlySalary) } },
      { request }
    );

    if (parsed.name && parsed.name !== session.name) {
      const token = await signSessionToken({
        userId: updated.id,
        email: updated.email,
        name: updated.name,
      });
      response.cookies.set({ ...getAuthCookieOptions(), value: token });
    }

    return response;
  } catch (error) {
    return handleApiError(error, request);
  }
}

