import { NextRequest } from "next/server";
import { prisma, TX_OPTIONS } from "@/lib/prisma";
import { fail, handleApiError, ok } from "@/lib/api-response";
import {
  getAuthCookieOptions,
  hashPassword,
  signSessionToken,
} from "@/lib/auth";
import { handleCorsPreflight } from "@/lib/cors";
import { DEFAULT_CATEGORIES } from "@/lib/defaults";
import { registerSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function OPTIONS(request: NextRequest) {
  return handleCorsPreflight(request);
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = registerSchema.parse(body);

    const existing = await prisma.user.findUnique({
      where: { email: parsed.email },
      select: { id: true },
    });
    if (existing) {
      return fail("An account with this email already exists.", {
        status: 409,
        code: "EMAIL_EXISTS",
        request,
      });
    }

    const passwordHash = await hashPassword(parsed.password);

    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          name: parsed.name,
          email: parsed.email,
          passwordHash,
          currency: "INR",
          salaryDay: 4,
        },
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

      await tx.category.createMany({
        data: DEFAULT_CATEGORIES.map((c) => ({
          userId: created.id,
          name: c.name,
          kind: c.kind,
          defaultSpendingType: c.defaultSpendingType,
          icon: c.icon,
          color: c.color,
          isSystem: true,
        })),
      });

      return created;
    }, TX_OPTIONS);

    const token = await signSessionToken({
      userId: user.id,
      email: user.email,
      name: user.name,
    });

    const response = ok(
      {
        user: {
          ...user,
          monthlySalary: Number(user.monthlySalary),
        },
        token, // Included so Capacitor mobile clients can store it in Secure Storage
      },
      { status: 201, request }
    );

    response.cookies.set({ ...getAuthCookieOptions(), value: token });
    return response;
  } catch (error) {
    return handleApiError(error, request);
  }
}

