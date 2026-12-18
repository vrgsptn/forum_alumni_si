import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { AUTH_COOKIE_NAME } from "@/lib/auth-session";

const PROTECTED_PREFIXES = [
  "/direktori",
  "/lowongan",
  "/pengumuman",
  "/profil",
  "/threads",
  "/admin",
];

function isProtectedPath(pathname: string): boolean {
  if (pathname === "/") return true;
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionToken = request.cookies.get(AUTH_COOKIE_NAME)?.value?.trim();
  const hasSessionCookie = Boolean(sessionToken);

  if (isProtectedPath(pathname) && !hasSessionCookie) {
    const loginUrl = new URL("/login", request.url);
    return NextResponse.redirect(loginUrl);
  }

  if ((pathname === "/login" || pathname === "/register") && hasSessionCookie) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/direktori",
    "/direktori/:path*",
    "/lowongan",
    "/lowongan/:path*",
    "/pengumuman",
    "/pengumuman/:path*",
    "/profil",
    "/profil/:path*",
    "/threads/:path*",
    "/admin",
    "/admin/:path*",
    "/login",
    "/register",
  ],
};
