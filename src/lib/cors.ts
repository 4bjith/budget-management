import { NextRequest, NextResponse } from "next/server";

function getAllowedOrigins(): string[] {
  const env = process.env.ALLOWED_ORIGINS;
  if (!env) {
    return [
      "http://localhost:3000",
      "capacitor://localhost",
      "http://localhost",
      "https://localhost",
    ];
  }
  return env
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
}

export function buildCorsHeaders(request?: NextRequest): HeadersInit {
  const origin = request?.headers.get("origin") ?? "";
  const allowed = getAllowedOrigins();
  const allowOrigin =
    origin && (allowed.includes(origin) || allowed.includes("*"))
      ? origin
      : allowed[0] ?? "*";

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers":
      "Content-Type, Authorization, X-Requested-With, Accept",
    Vary: "Origin",
  };
}

export function handleCorsPreflight(request: NextRequest): NextResponse {
  return new NextResponse(null, {
    status: 204,
    headers: buildCorsHeaders(request),
  });
}

