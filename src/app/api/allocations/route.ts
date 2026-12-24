import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { fail, handleApiError, ok } from "@/lib/api-response";
import { getAuthSession } from "@/lib/auth";
import { handleCorsPreflight } from "@/lib/cors";
import { toNumber } from "@/lib/utils";
import { cycleAllocationSchema } from "@/lib/validation";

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

    const allocations = await prisma.cycleAllocation.findMany({
      where: { userId: session.userId },
      orderBy: { cycleKey: "desc" },
      take: 12,
    });

    return ok(
      allocations.map((a) => ({
        ...a,
        salaryAmount: toNumber(a.salaryAmount),
        emiReserve: toNumber(a.emiReserve),
        billsReserve: toNumber(a.billsReserve),
        savingsTarget: toNumber(a.savingsTarget),
        needsBudget: toNumber(a.needsBudget),
        wantsBudget: toNumber(a.wantsBudget),
      })),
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
    const parsed = cycleAllocationSchema.parse(body);

    const allocation = await prisma.cycleAllocation.upsert({
      where: {
        userId_cycleKey: {
          userId: session.userId,
          cycleKey: parsed.cycleKey,
        },
      },
      update: {
        salaryAmount: parsed.salaryAmount,
        emiReserve: parsed.emiReserve,
        billsReserve: parsed.billsReserve,
        savingsTarget: parsed.savingsTarget,
        needsBudget: parsed.needsBudget,
        wantsBudget: parsed.wantsBudget,
        notes: parsed.notes || null,
        allocatedAt: new Date(),
      },
      create: {
        userId: session.userId,
        cycleKey: parsed.cycleKey,
        salaryAmount: parsed.salaryAmount,
        emiReserve: parsed.emiReserve,
        billsReserve: parsed.billsReserve,
        savingsTarget: parsed.savingsTarget,
        needsBudget: parsed.needsBudget,
        wantsBudget: parsed.wantsBudget,
        notes: parsed.notes || null,
      },
    });

    return ok(
      {
        ...allocation,
        salaryAmount: toNumber(allocation.salaryAmount),
        emiReserve: toNumber(allocation.emiReserve),
        billsReserve: toNumber(allocation.billsReserve),
        savingsTarget: toNumber(allocation.savingsTarget),
        needsBudget: toNumber(allocation.needsBudget),
        wantsBudget: toNumber(allocation.wantsBudget),
      },
      { status: 201, request }
    );
  } catch (error) {
    return handleApiError(error, request);
  }
}

