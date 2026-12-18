import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { AUTH_COOKIE_NAME } from "@/lib/auth-session";

const ALUMNI_PROTECTED_PREFIXES = [
  "/direktori",
  "/lowongan",
  "/pengumuman",
  "/profil",
  "/masukan",
  "/threads",
];

function isAlumniProtectedPath(pathname: string): boolean {
  if (pathname === "/") return true;
  return ALUMNI_PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function isAdminProtectedPath(pathname: string): boolean {
  if (pathname === "/admin/login") return false;
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionToken = request.cookies.get(AUTH_COOKIE_NAME)?.value?.trim();
  const hasSessionCookie = Boolean(sessionToken);

  if (isAdminProtectedPath(pathname) && !hasSessionCookie) {
    return NextResponse.redirect(new URL("/admin/login", request.url));
  }

  if (isAlumniProtectedPath(pathname) && !hasSessionCookie) {
    return NextResponse.redirect(new URL("/login", request.url));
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
    "/masukan",
    "/masukan/:path*",
    "/threads/:path*",
    "/admin",
    "/admin/:path*",
    "/login",
    "/register",
  ],
};
