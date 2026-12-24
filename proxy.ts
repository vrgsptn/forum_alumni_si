import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { AUTH_COOKIE_NAME, REFRESH_COOKIE_NAME } from "@/lib/auth-session";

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

function extractUserFromPayload(json: unknown): MeCookieUser | undefined {
  if (!json || typeof json !== "object") return undefined;
  const obj = json as {
    data?: { user?: MeCookieUser } | MeCookieUser;
    user?: MeCookieUser;
  };
  return (
    (obj.data && "user" in obj.data ? obj.data.user : undefined) ??
    (obj.data as MeCookieUser | undefined) ??
    obj.user ??
    (obj as unknown as MeCookieUser)
  );
}

function reasonQueryFromCode(code?: string): string {
  if (code === "SESSION_IDLE_TIMEOUT") return "?reason=idle";
  if (code === "TOKEN_REUSE_DETECTED") return "?reason=security";
  return "";
}

function deleteAuthCookies(res: NextResponse) {
  res.cookies.delete(AUTH_COOKIE_NAME);
  res.cookies.delete(REFRESH_COOKIE_NAME);
  return res;
}

function appendSetCookies(res: NextResponse, setCookies: string[]) {
  for (const cookie of setCookies) {
    res.headers.append("set-cookie", cookie);
  }
  return res;
}

function buildUserAllowedResponse(
  request: NextRequest,
  pathname: string,
  u: MeCookieUser | undefined,
  rotatedSetCookies: string[],
): NextResponse {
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
    return appendSetCookies(
      NextResponse.redirect(
        new URL(canCommunity ? "/" : "/profil", request.url),
      ),
      rotatedSetCookies,
    );
  }

  if (pathname === "/admin/login") {
    if (canAdmin) {
      return appendSetCookies(
        NextResponse.redirect(new URL("/admin", request.url)),
        rotatedSetCookies,
      );
    }
    return appendSetCookies(NextResponse.next(), rotatedSetCookies);
  }

  if (isAdminProtectedPath(pathname) && !canAdmin) {
    return appendSetCookies(
      NextResponse.redirect(
        new URL(canCommunity ? "/" : "/profil", request.url),
      ),
      rotatedSetCookies,
    );
  }

  if (
    isAlumniProtectedPath(pathname) &&
    !isProfilePath(pathname) &&
    !canCommunity
  ) {
    return appendSetCookies(
      NextResponse.redirect(new URL("/profil", request.url)),
      rotatedSetCookies,
    );
  }

  return appendSetCookies(NextResponse.next(), rotatedSetCookies);
}

function buildUnauthorizedResponse(
  request: NextRequest,
  pathname: string,
  code?: string,
): NextResponse {
  const query = reasonQueryFromCode(code);
  if (isAdminProtectedPath(pathname)) {
    return deleteAuthCookies(
      NextResponse.redirect(new URL(`/admin/login${query}`, request.url)),
    );
  }
  if (isAlumniProtectedPath(pathname)) {
    return deleteAuthCookies(
      NextResponse.redirect(new URL(`/login${query}`, request.url)),
    );
  }
  return deleteAuthCookies(NextResponse.next());
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasAccessCookie = Boolean(
    request.cookies.get(AUTH_COOKIE_NAME)?.value?.trim(),
  );
  const hasRefreshCookie = Boolean(
    request.cookies.get(REFRESH_COOKIE_NAME)?.value?.trim(),
  );

  if (!hasAccessCookie && !hasRefreshCookie) {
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
    const cookieHeader = request.headers.get("cookie") ?? "";
    const tryRefresh = async () => {
      const refreshRes = await fetch(`${backendUrl}/api/auth/refresh`, {
        method: "POST",
        headers: {
          cookie: cookieHeader,
          origin: request.nextUrl.origin,
          "user-agent": request.headers.get("user-agent") ?? "",
          accept: "application/json",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(2500),
      });

      if (refreshRes.ok) {
        const json = await refreshRes.json().catch(() => null);
        const setCookies =
          typeof refreshRes.headers.getSetCookie === "function"
            ? refreshRes.headers.getSetCookie()
            : [];
        return {
          ok: true as const,
          user: extractUserFromPayload(json),
          setCookies,
        };
      }

      const errJson = (await refreshRes.json().catch(() => null)) as {
        error?: { code?: string };
      } | null;
      return {
        ok: false as const,
        code: errJson?.error?.code,
      };
    };

    if (!hasAccessCookie && hasRefreshCookie) {
      const refreshed = await tryRefresh();
      if (refreshed.ok) {
        return buildUserAllowedResponse(
          request,
          pathname,
          refreshed.user,
          refreshed.setCookies,
        );
      }
      return buildUnauthorizedResponse(request, pathname, refreshed.code);
    }

    const meResponse = await fetch(`${backendUrl}/api/auth/me`, {
      headers: {
        cookie: cookieHeader,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(2000),
    });

    if (meResponse.status === 401) {
      const errBody = (await meResponse.json().catch(() => null)) as {
        error?: { code?: string };
      } | null;
      const errCode = errBody?.error?.code;

      if (errCode === "ACCESS_TOKEN_EXPIRED" && hasRefreshCookie) {
        const refreshed = await tryRefresh();
        if (refreshed.ok) {
          return buildUserAllowedResponse(
            request,
            pathname,
            refreshed.user,
            refreshed.setCookies,
          );
        }
        return buildUnauthorizedResponse(request, pathname, refreshed.code);
      }

      return buildUnauthorizedResponse(request, pathname, errCode);
    }

    if (meResponse.ok) {
      const json = await meResponse.json().catch(() => null);
      return buildUserAllowedResponse(
        request,
        pathname,
        extractUserFromPayload(json),
        [],
      );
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
