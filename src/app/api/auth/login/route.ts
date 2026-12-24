import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { fail, handleApiError, ok } from "@/lib/api-response";
import {
  getAuthCookieOptions,
  signSessionToken,
  verifyPassword,
} from "@/lib/auth";
import { handleCorsPreflight } from "@/lib/cors";
import { loginSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function OPTIONS(request: NextRequest) {
  return handleCorsPreflight(request);
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = loginSchema.parse(body);

    const user = await prisma.user.findUnique({
      where: { email: parsed.email },
    });

    if (!user || !(await verifyPassword(parsed.password, user.passwordHash))) {
      return fail("Invalid email or password.", {
        status: 401,
        code: "INVALID_CREDENTIALS",
        request,
      });
    }

    const token = await signSessionToken({
      userId: user.id,
      email: user.email,
      name: user.name,
    });

    const response = ok(
      {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          currency: user.currency,
          monthlySalary: Number(user.monthlySalary),
          salaryDay: user.salaryDay,
          savingsTargetPct: user.savingsTargetPct,
          wantsCapPct: user.wantsCapPct,
          onboardingDone: user.onboardingDone,
        },
        token,
      },
      { request }
    );

    response.cookies.set({ ...getAuthCookieOptions(), value: token });
    return response;
  } catch (error) {
    return handleApiError(error, request);
  }
}

