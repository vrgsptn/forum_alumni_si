"use client";

import {
  Suspense,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { ApiError, apiFetch } from "@/lib/api";
import { clearClientSessionCookie } from "@/lib/auth-session";
import type { AlumniUser } from "@/types/forum";

interface AuthContextValue {
  user: AlumniUser | null;
  isLoading: boolean;
  isAdmin: boolean;
  isVerifiedMember: boolean;
  canAccessCommunity: boolean;
  hasPermission: (permission: string) => boolean;
  refreshUser: () => Promise<AlumniUser | null>;
  setUser: (user: AlumniUser | null) => void;
  logout: (redirectTo?: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const PUBLIC_AUTH_ROUTES = [
  "/login",
  "/register",
  "/verify-email",
  "/reset-password",
  "/admin/login",
];

function isPublicAuthRoute(pathname: string | null): boolean {
  if (!pathname) return false;
  return PUBLIC_AUTH_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );
}

function isProfileRoute(pathname: string | null): boolean {
  if (!pathname) return false;
  return pathname === "/profil" || pathname.startsWith("/profil/");
}

function unwrapUserResponse(
  response: { user: AlumniUser } | AlumniUser,
): AlumniUser {
  if (response && typeof response === "object" && "user" in response) {
    return response.user;
  }
  return response as AlumniUser;
}

function AuthPathnameListener({
  onPathChange,
}: {
  onPathChange: (pathname: string) => void;
}) {
  const pathname = usePathname();
  useEffect(() => {
    onPathChange(pathname);
  }, [pathname, onPathChange]);
  return null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [pathname, setPathname] = useState<string | null>(null);
  const router = useRouter();
  const isPublic = isPublicAuthRoute(pathname);
  const [user, setUserState] = useState<AlumniUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const userRef = useRef<AlumniUser | null>(null);
  const inFlightRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const setUser = useCallback((nextUser: AlumniUser | null) => {
    userRef.current = nextUser;
    setUserState(nextUser);
    if (nextUser !== null) {
      setIsLoading(false);
    }
  }, []);

  const handleUnauthorized = useCallback(() => {
    clearClientSessionCookie();
    fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
    }).catch(() => {});

    const currentPath =
      pathname ??
      (typeof window !== "undefined" ? window.location.pathname : null);
    if (!isPublicAuthRoute(currentPath)) {
      if (currentPath && currentPath.startsWith("/admin")) {
        router.replace("/admin/login");
      } else {
        router.replace("/login");
      }
    }
  }, [pathname, router]);

  const refreshUser = useCallback(async (): Promise<AlumniUser | null> => {
    try {
      const response = await apiFetch<{ user: AlumniUser } | AlumniUser>(
        "/api/auth/me",
      );
      const resolvedUser = unwrapUserResponse(response);
      if (mountedRef.current) {
        setUser(resolvedUser);
      }
      return resolvedUser;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        if (mountedRef.current) {
          setUser(null);
          handleUnauthorized();
        }
        return null;
      }
      if (error instanceof ApiError && error.status === 403) {
        if (mountedRef.current) {
          setUser(null);
        }
        return null;
      }
      return userRef.current;
    } finally {
      if (mountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [handleUnauthorized, setUser]);

  useEffect(() => {
    if (pathname === null || isPublicAuthRoute(pathname)) {
      return;
    }
    if (userRef.current !== null || inFlightRef.current) {
      return;
    }

    inFlightRef.current = true;

    apiFetch<{ user: AlumniUser } | AlumniUser>("/api/auth/me")
      .then((response) => {
        if (!mountedRef.current) return;
        setUser(unwrapUserResponse(response));
      })
      .catch((error) => {
        if (!mountedRef.current) return;
        if (error instanceof ApiError && error.status === 401) {
          setUser(null);
          handleUnauthorized();
        } else if (error instanceof ApiError && error.status === 403) {
          setUser(null);
        }
      })
      .finally(() => {
        inFlightRef.current = false;
        if (mountedRef.current) {
          setIsLoading(false);
        }
      });
  }, [pathname, handleUnauthorized, setUser]);

  const logout = useCallback(
    async (redirectTo?: string) => {
      try {
        await apiFetch("/api/auth/logout", { method: "POST" });
      } catch {
        // Proceed with local cleanup even if session already expired
      } finally {
        clearClientSessionCookie();
        setUser(null);
        if (redirectTo) {
          router.replace(redirectTo);
          router.refresh();
        }
      }
    },
    [router, setUser],
  );

  const hasPermission = useCallback(
    (permission: string): boolean => {
      if (!user) return false;
      if (Array.isArray(user.permissions)) {
        return user.permissions.includes(permission);
      }
      return user.role === "ADMIN" || user.role === "SUPER_ADMIN";
    },
    [user],
  );

  const isAdmin = useMemo(() => hasPermission("admin.access"), [hasPermission]);

  const isVerifiedStatus = Boolean(
    user && user.verificationStatus === "APPROVED" && user.isVerified === true,
  );

  const isVerifiedMember = Boolean(user && (isAdmin || isVerifiedStatus));

  const canAccessCommunity = Boolean(
    user && (isAdmin || (isVerifiedStatus && hasPermission("community.access"))),
  );

  const effectiveIsLoading = isPublic || user !== null ? false : isLoading;

  useEffect(() => {
    if (
      effectiveIsLoading ||
      !user ||
      pathname === null ||
      isPublicAuthRoute(pathname)
    ) {
      return;
    }

    if (pathname.startsWith("/admin") && !isAdmin) {
      router.replace(canAccessCommunity ? "/" : "/profil");
      return;
    }

    if (!canAccessCommunity && !isProfileRoute(pathname)) {
      router.replace("/profil");
    }
  }, [effectiveIsLoading, user, pathname, isAdmin, canAccessCommunity, router]);

  const shouldBlockProtectedRender =
    !isPublic &&
    pathname !== null &&
    ((effectiveIsLoading && !user && !pathname.startsWith("/admin")) ||
      (!effectiveIsLoading &&
        Boolean(user) &&
        !canAccessCommunity &&
        !isProfileRoute(pathname)) ||
      (!effectiveIsLoading &&
        Boolean(user) &&
        pathname.startsWith("/admin") &&
        !isAdmin));

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading: effectiveIsLoading,
      isAdmin,
      isVerifiedMember,
      canAccessCommunity,
      hasPermission,
      refreshUser,
      setUser,
      logout,
    }),
    [
      user,
      effectiveIsLoading,
      isAdmin,
      isVerifiedMember,
      canAccessCommunity,
      hasPermission,
      refreshUser,
      setUser,
      logout,
    ],
  );

  return (
    <AuthContext.Provider value={value}>
      <Suspense fallback={null}>
        <AuthPathnameListener onPathChange={setPathname} />
      </Suspense>
      {shouldBlockProtectedRender ? (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#FBFBFA] px-5 text-center text-[#111111]">
          <div className="w-full max-w-sm rounded-[12px] border border-[#EAEAEA] bg-[#FFFFFF] px-6 py-8">
            <div className="mx-auto h-5 w-5 animate-spin rounded-full border-2 border-[#EAEAEA] border-t-[#111111]" />
            <p className="mt-4 text-sm font-medium text-[#111111]">
              {user
                ? "Mengarahkan ke halaman profil..."
                : "Memeriksa sesi keanggotaan..."}
            </p>
            <p className="mt-1 text-xs text-[#787774]">
              Portal Forum Alumni SI Universitas Widyatama
            </p>
          </div>
        </div>
      ) : (
        children
      )}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth harus digunakan di dalam AuthProvider.");
  }
  return context;
}
