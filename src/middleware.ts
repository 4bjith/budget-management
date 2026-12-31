import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

const AUTH_COOKIE_NAME = "payguard_token";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/daily-pool",
  "/transactions",
  "/emis",
  "/budgets",
  "/savings",
  "/accounts",
  "/analytics",
  "/settings",
  "/onboarding",
];

function getSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    return new TextEncoder().encode("dev-only-insecure-secret-payguard-2026");
  }
  return new TextEncoder().encode(secret);
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  const isAuthPage = pathname === "/login" || pathname === "/register";

  if (!isProtected && !isAuthPage) {
    return NextResponse.next();
  }

  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  let isValid = false;

  if (token) {
    try {
      await jwtVerify(token, getSecret());
      isValid = true;
    } catch {
      isValid = false;
    }
  }

  if (isProtected && !isValid) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    const res = NextResponse.redirect(loginUrl);
    if (token) res.cookies.delete(AUTH_COOKIE_NAME);
    return res;
  }

  if (isAuthPage && isValid) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/daily-pool/:path*",
    "/transactions/:path*",
    "/emis/:path*",
    "/budgets/:path*",
    "/savings/:path*",
    "/accounts/:path*",
    "/analytics/:path*",
    "/settings/:path*",
    "/onboarding/:path*",
    "/login",
    "/register",
  ],
};

