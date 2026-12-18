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
import { isAdminRole } from "@/lib/formatters";
import type { AlumniUser } from "@/types/forum";

interface AuthContextValue {
  user: AlumniUser | null;
  isLoading: boolean;
  isAdmin: boolean;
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

  const setUser = useCallback((nextUser: AlumniUser | null) => {
    userRef.current = nextUser;
    setUserState(nextUser);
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
      setUser(resolvedUser);
      return resolvedUser;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setUser(null);
        handleUnauthorized();
        return null;
      }
      if (error instanceof ApiError && error.status === 403) {
        setUser(null);
        return null;
      }
      // Preserve existing user state on transient 429/5xx or network errors
      return userRef.current;
    } finally {
      setIsLoading(false);
    }
  }, [handleUnauthorized, setUser]);

  useEffect(() => {
    const currentPath =
      pathname ??
      (typeof window !== "undefined" ? window.location.pathname : null);
    if (isPublicAuthRoute(currentPath)) {
      return;
    }
    if (userRef.current !== null || inFlightRef.current) {
      return;
    }

    let cancelled = false;
    inFlightRef.current = true;

    apiFetch<{ user: AlumniUser } | AlumniUser>("/api/auth/me")
      .then((response) => {
        if (cancelled) return;
        setUser(unwrapUserResponse(response));
      })
      .catch((error) => {
        if (cancelled) return;
        if (error instanceof ApiError && error.status === 401) {
          setUser(null);
          handleUnauthorized();
        } else if (error instanceof ApiError && error.status === 403) {
          setUser(null);
        }
        // Keep existing user on transient 429/5xx/network errors
      })
      .finally(() => {
        inFlightRef.current = false;
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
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

  const isAdmin = useMemo(() => isAdminRole(user?.role), [user?.role]);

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

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading: isPublic ? false : isLoading,
      isAdmin,
      hasPermission,
      refreshUser,
      setUser,
      logout,
    }),
    [user, isPublic, isLoading, isAdmin, hasPermission, refreshUser, setUser, logout],
  );

  return (
    <AuthContext.Provider value={value}>
      <Suspense fallback={null}>
        <AuthPathnameListener onPathChange={setPathname} />
      </Suspense>
      {children}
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
