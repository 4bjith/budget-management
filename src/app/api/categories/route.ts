import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { fail, handleApiError, ok } from "@/lib/api-response";
import { getAuthSession } from "@/lib/auth";
import { handleCorsPreflight } from "@/lib/cors";
import { categorySchema } from "@/lib/validation";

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

    const kind = request.nextUrl.searchParams.get("kind");

    const categories = await prisma.category.findMany({
      where: {
        userId: session.userId,
        ...(kind === "INCOME" || kind === "EXPENSE" ? { kind } : {}),
      },
      orderBy: [{ kind: "asc" }, { defaultSpendingType: "asc" }, { name: "asc" }],
    });

    return ok(categories, { request });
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
    const parsed = categorySchema.parse(body);

    const category = await prisma.category.create({
      data: {
        userId: session.userId,
        name: parsed.name,
        kind: parsed.kind,
        defaultSpendingType:
          parsed.kind === "INCOME" ? "INCOME" : parsed.defaultSpendingType,
        icon: parsed.icon,
        color: parsed.color,
        isSystem: false,
      },
    });

    return ok(category, { status: 201, request });
  } catch (error) {
    return handleApiError(error, request);
  }
}

