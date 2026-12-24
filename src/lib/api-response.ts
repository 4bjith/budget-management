import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { Prisma } from "@prisma/client";
import { buildCorsHeaders } from "./cors";

export interface ApiMeta {
  [key: string]: unknown;
}

export function ok<T>(
  data: T,
  options?: { status?: number; meta?: ApiMeta; request?: NextRequest }
) {
  return NextResponse.json(
    options?.meta ? { data, meta: options.meta } : { data },
    {
      status: options?.status ?? 200,
      headers: buildCorsHeaders(options?.request),
    }
  );
}

export function fail(
  message: string,
  options?: {
    status?: number;
    code?: string;
    details?: unknown;
    request?: NextRequest;
  }
) {
  return NextResponse.json(
    {
      error: {
        message,
        ...(options?.code ? { code: options.code } : {}),
        ...(options?.details ? { details: options.details } : {}),
      },
    },
    {
      status: options?.status ?? 400,
      headers: buildCorsHeaders(options?.request),
    }
  );
}

export function handleApiError(error: unknown, request?: NextRequest) {
  if (error instanceof ZodError) {
    return fail("Please check the entered details and try again.", {
      status: 400,
      code: "VALIDATION_ERROR",
      details: error.flatten().fieldErrors,
      request,
    });
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return fail("A record with this value already exists.", {
        status: 409,
        code: "CONFLICT",
        request,
      });
    }
    if (error.code === "P2025") {
      return fail("The requested record was not found.", {
        status: 404,
        code: "NOT_FOUND",
        request,
      });
    }
    if (error.code === "P2003") {
      return fail("Related record reference is invalid or still in use.", {
        status: 400,
        code: "FOREIGN_KEY_ERROR",
        request,
      });
    }
    if (error.code === "P2028" || error.code === "P2024") {
      return fail(
        "The database took too long to finish this operation. No partial changes were saved — please try again.",
        {
          status: 504,
          code: "TRANSACTION_TIMEOUT",
          request,
        }
      );
    }
  }

  if (
    error instanceof Prisma.PrismaClientInitializationError ||
    (error instanceof Error &&
      (error.message.includes("Can't reach database server") ||
        error.message.includes("Authentication failed against database") ||
        error.message.includes("YOUR-DATABASE-PASSWORD")))
  ) {
    return fail(
      "Database connection failed. Please update DATABASE_URL and DIRECT_URL in your .env file with your Supabase database password and run migrations.",
      {
        status: 503,
        code: "DATABASE_UNAVAILABLE",
        request,
      }
    );
  }

  console.error("[API Error]", error);
  return fail("An unexpected server error occurred.", {
    status: 500,
    code: "INTERNAL_ERROR",
    request,
  });
}

