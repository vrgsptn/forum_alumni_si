import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { AUTH_COOKIE_NAME } from "@/lib/auth-session";

const ALUMNI_PROTECTED_PREFIXES = [
  "/direktori",
  "/alumni",
  "/kiriman-saya",
  "/settings",
  "/lowongan",
  "/kegiatan",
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

function isProfilePath(pathname: string): boolean {
  return pathname === "/profil" || pathname.startsWith("/profil/");
}

interface MeCookieUser {
  role?: string;
  permissions?: unknown;
  verificationStatus?: string;
  isVerified?: boolean;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionToken = request.cookies.get(AUTH_COOKIE_NAME)?.value?.trim();
  const hasSessionCookie = Boolean(sessionToken);

  if (!hasSessionCookie) {
    if (isAdminProtectedPath(pathname)) {
      return NextResponse.redirect(new URL("/admin/login", request.url));
    }
    if (isAlumniProtectedPath(pathname)) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
    return NextResponse.next();
  }

  try {
    const backendUrl = process.env.BACKEND_URL || "http://localhost:4000";
    const meResponse = await fetch(`${backendUrl}/api/auth/me`, {
      headers: {
        cookie: request.headers.get("cookie") ?? "",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(2000),
    });

    if (meResponse.status === 401) {
      let isIdleTimeout = false;
      try {
        const errBody = (await meResponse.json()) as {
          error?: { code?: string };
        };
        isIdleTimeout = errBody?.error?.code === "SESSION_IDLE_TIMEOUT";
      } catch {
        isIdleTimeout = false;
      }
      const query = isIdleTimeout ? "?reason=idle" : "";
      if (isAdminProtectedPath(pathname)) {
        const res = NextResponse.redirect(
          new URL(`/admin/login${query}`, request.url),
        );
        res.cookies.delete(AUTH_COOKIE_NAME);
        return res;
      }
      if (isAlumniProtectedPath(pathname)) {
        const res = NextResponse.redirect(
          new URL(`/login${query}`, request.url),
        );
        res.cookies.delete(AUTH_COOKIE_NAME);
        return res;
      }
      const res = NextResponse.next();
      res.cookies.delete(AUTH_COOKIE_NAME);
      return res;
    }

    if (meResponse.ok) {
      const json = (await meResponse.json()) as {
        data?: { user?: MeCookieUser } | MeCookieUser;
        user?: MeCookieUser;
      };
      const u =
        (json?.data && "user" in json.data ? json.data.user : undefined) ??
        (json?.data as MeCookieUser | undefined) ??
        json?.user ??
        (json as unknown as MeCookieUser);

      const perms = Array.isArray(u?.permissions)
        ? (u.permissions as unknown[]).filter(
            (item): item is string => typeof item === "string",
          )
        : null;

      const canAdmin = perms
        ? perms.includes("admin.access")
        : u?.role === "ADMIN" || u?.role === "SUPER_ADMIN";

      const verified =
        u?.verificationStatus === "APPROVED" && u?.isVerified === true;

      const canCommunity =
        canAdmin ||
        (verified && (perms ? perms.includes("community.access") : true));

      if (pathname === "/login" || pathname === "/register") {
        return NextResponse.redirect(
          new URL(canCommunity ? "/" : "/profil", request.url),
        );
      }

      if (pathname === "/admin/login") {
        if (canAdmin) {
          return NextResponse.redirect(new URL("/admin", request.url));
        }
        return NextResponse.next();
      }

      if (isAdminProtectedPath(pathname) && !canAdmin) {
        return NextResponse.redirect(
          new URL(canCommunity ? "/" : "/profil", request.url),
        );
      }

      if (
        isAlumniProtectedPath(pathname) &&
        !isProfilePath(pathname) &&
        !canCommunity
      ) {
        return NextResponse.redirect(new URL("/profil", request.url));
      }
    }
  } catch {
    // Fallback cleanly if backend is momentarily unreachable or times out
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/direktori",
    "/direktori/:path*",
    "/alumni",
    "/alumni/:path*",
    "/kiriman-saya",
    "/kiriman-saya/:path*",
    "/settings",
    "/settings/:path*",
    "/lowongan",
    "/lowongan/:path*",
    "/kegiatan",
    "/kegiatan/:path*",
    "/pengumuman",
    "/pengumuman/:path*",
    "/profil",
    "/profil/:path*",
    "/masukan",
    "/masukan/:path*",
    "/threads/:path*",
    "/admin",
    "/admin/login",
    "/admin/:path*",
    "/login",
    "/register",
  ],
};
