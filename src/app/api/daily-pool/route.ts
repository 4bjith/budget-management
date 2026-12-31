import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { fail, handleApiError, ok } from "@/lib/api-response";
import { getAuthSession } from "@/lib/auth";
import { handleCorsPreflight } from "@/lib/cors";
import {
  buildDailyPool,
  type DailyPoolMode,
} from "@/lib/daily-pool";
import { buildCycleSnapshot } from "@/lib/finance-engine";
import { toNumber } from "@/lib/utils";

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
    const cycleKey = sp.get("cycle") ?? undefined;
    const modeParam = sp.get("mode");
    const mode: DailyPoolMode = modeParam === "fixed" ? "fixed" : "rollover";
    const timeZone = sp.get("tz");

    const snapshot = await buildCycleSnapshot(session.userId, cycleKey);

    const [transactions, savingsGoals, accounts] = await Promise.all([
      prisma.transaction.findMany({
        where: { userId: session.userId, cycleKey: snapshot.cycle.cycleKey },
        include: {
          category: { select: { name: true } },
          account: { select: { name: true } },
        },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      }),
      prisma.savingsGoal.findMany({
        where: { userId: session.userId, completed: false },
        orderBy: [{ isEmiBuffer: "desc" }, { priority: "asc" }],
        select: {
          id: true,
          name: true,
          currentAmount: true,
          targetAmount: true,
          isEmiBuffer: true,
        },
      }),
      prisma.account.findMany({
        where: { userId: session.userId, archived: false },
        orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
        select: {
          id: true,
          name: true,
          balance: true,
          type: true,
        },
      }),
    ]);

    const pool = buildDailyPool({
      snapshot,
      transactions,
      mode,
      timeZone,
    });

    return ok(
      {
        ...pool,
        currency: snapshot.user.currency,
        userName: snapshot.user.name,
        unpaidEmiAmount: snapshot.protection.unpaidEmiAmount,
        unpaidBillsAmount: snapshot.protection.unpaidBillsAmount,
        totalLiquid: snapshot.balances.totalLiquid,
        savingsGoals: savingsGoals.map((g) => ({
          id: g.id,
          name: g.name,
          currentAmount: toNumber(g.currentAmount),
          targetAmount: toNumber(g.targetAmount),
          isEmiBuffer: g.isEmiBuffer,
        })),
        accounts: accounts.map((a) => ({
          id: a.id,
          name: a.name,
          balance: toNumber(a.balance),
          type: a.type,
        })),
      },
      { request }
    );
  } catch (error) {
    return handleApiError(error, request);
  }
}
