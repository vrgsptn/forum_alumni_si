"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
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
  refreshUser: () => Promise<AlumniUser | null>;
  setUser: (user: AlumniUser | null) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const PUBLIC_AUTH_ROUTES = [
  "/login",
  "/register",
  "/verify-email",
  "/reset-password",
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

export function AuthProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isPublic = isPublicAuthRoute(pathname);
  const [user, setUser] = useState<AlumniUser | null>(null);
  const [isLoading, setIsLoading] = useState(!isPublic);

  const handleUnauthorized = useCallback(() => {
    clearClientSessionCookie();
    fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
    }).catch(() => {});

    if (!isPublicAuthRoute(pathname)) {
      router.replace("/login");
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
      setUser(null);
      if (error instanceof ApiError && error.status === 401) {
        handleUnauthorized();
      }
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [handleUnauthorized]);

  useEffect(() => {
    if (isPublic) return;
    let cancelled = false;

    apiFetch<{ user: AlumniUser } | AlumniUser>("/api/auth/me")
      .then((response) => {
        if (cancelled) return;
        setUser(unwrapUserResponse(response));
      })
      .catch((error) => {
        if (cancelled) return;
        setUser(null);
        if (error instanceof ApiError && error.status === 401) {
          handleUnauthorized();
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isPublic, handleUnauthorized]);

  const logout = useCallback(async () => {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Proceed with local cleanup even if session already expired
    } finally {
      clearClientSessionCookie();
      setUser(null);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading: isPublic ? false : isLoading,
      refreshUser,
      setUser,
      logout,
    }),
    [user, isPublic, isLoading, refreshUser, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth harus digunakan di dalam AuthProvider.");
  }
  return context;
}
