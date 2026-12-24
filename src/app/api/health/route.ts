import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { fail, ok } from "@/lib/api-response";
import { handleCorsPreflight } from "@/lib/cors";

export const runtime = "nodejs";

export async function OPTIONS(request: NextRequest) {
  return handleCorsPreflight(request);
}

export async function GET(request: NextRequest) {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return ok(
      {
        status: "ok",
        database: "connected",
        timestamp: new Date().toISOString(),
      },
      { request }
    );
  } catch {
    return fail(
      "Database not reachable. Verify DATABASE_URL and DIRECT_URL in your environment variables.",
      { status: 503, code: "DATABASE_UNAVAILABLE", request }
    );
  }
}

