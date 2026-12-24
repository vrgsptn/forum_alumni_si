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
import { SessionTimeoutModal } from "@/components/auth/session-timeout-modal";
import { useToast } from "@/components/ui/toast-provider";
import { ApiError, SESSION_EXPIRED_EVENT, apiFetch } from "@/lib/api";
import { clearClientSessionCookie } from "@/lib/auth-session";
import type { AlumniUser, SessionInfo } from "@/types/forum";

interface AuthContextValue {
  user: AlumniUser | null;
  sessionInfo: SessionInfo | null;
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

const LAST_ACTIVITY_STORAGE_KEY = "forum-alumni-last-activity";
const FORCE_LOGOUT_STORAGE_KEY = "forum-alumni-force-logout";
const WARNING_LEAD_MS = 2 * 60 * 1000;
const ACTIVITY_THROTTLE_MS = 15 * 1000;
const KEEP_ALIVE_INTERVAL_MS = 5 * 60 * 1000;
const DEFAULT_ALUMNI_IDLE_MS = 30 * 60 * 1000;
const DEFAULT_ADMIN_IDLE_MS = 15 * 60 * 1000;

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

function unwrapAuthResponse(
  response: { user: AlumniUser; session?: SessionInfo } | AlumniUser,
): { user: AlumniUser; session: SessionInfo | null } {
  if (response && typeof response === "object" && "user" in response) {
    return {
      user: response.user,
      session: response.session ?? null,
    };
  }
  return { user: response as AlumniUser, session: null };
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
  const toast = useToast();
  const isPublic = isPublicAuthRoute(pathname);
  const [user, setUserState] = useState<AlumniUser | null>(null);
  const [sessionInfo, setSessionInfo] = useState<SessionInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [warningOpen, setWarningOpen] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(120);
  const [isExtending, setIsExtending] = useState(false);

  const userRef = useRef<AlumniUser | null>(null);
  const inFlightRef = useRef(false);
  const mountedRef = useRef(true);
  const lastActivityRef = useRef<number>(0);
  const lastKeepAliveRef = useRef<number>(0);
  const warningOpenRef = useRef(false);
  const autoLoggingOutRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    lastActivityRef.current = Date.now();
    lastKeepAliveRef.current = Date.now();
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    warningOpenRef.current = warningOpen;
  }, [warningOpen]);

  const setUser = useCallback((nextUser: AlumniUser | null) => {
    userRef.current = nextUser;
    setUserState(nextUser);
    if (nextUser !== null) {
      setIsLoading(false);
      autoLoggingOutRef.current = false;
      const now = Date.now();
      lastActivityRef.current = now;
      lastKeepAliveRef.current = now;
      try {
        window.localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(now));
      } catch {
        // Ignore storage errors
      }
    } else {
      setSessionInfo(null);
      setWarningOpen(false);
    }
  }, []);

  const handleUnauthorized = useCallback(
    (reason?: "idle" | "security") => {
      clearClientSessionCookie();
      fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      }).catch(() => {});

      const currentPath =
        pathname ??
        (typeof window !== "undefined" ? window.location.pathname : null);
      if (!isPublicAuthRoute(currentPath)) {
        const query =
          reason === "idle"
            ? "?reason=idle"
            : reason === "security"
              ? "?reason=security"
              : "";
        if (currentPath && currentPath.startsWith("/admin")) {
          router.replace(`/admin/login${query}`);
        } else {
          router.replace(`/login${query}`);
        }
      }
    },
    [pathname, router],
  );

  const performIdleLogout = useCallback(async () => {
    if (autoLoggingOutRef.current) return;
    autoLoggingOutRef.current = true;
    setWarningOpen(false);
    warningOpenRef.current = false;

    try {
      window.localStorage.setItem(FORCE_LOGOUT_STORAGE_KEY, String(Date.now()));
    } catch {
      // Ignore storage errors
    }

    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Ignore already-expired session error
    } finally {
      clearClientSessionCookie();
      if (mountedRef.current) {
        setUser(null);
        toast.info(
          "Sesi berakhir otomatis",
          "Anda dikeluarkan karena tidak ada aktivitas demi keamanan akun.",
        );
      }
      const currentPath =
        pathname ??
        (typeof window !== "undefined" ? window.location.pathname : null);
      const target =
        currentPath && currentPath.startsWith("/admin")
          ? "/admin/login?reason=idle"
          : "/login?reason=idle";
      router.replace(target);
      router.refresh();
    }
  }, [pathname, router, setUser, toast]);

  const refreshUser = useCallback(async (): Promise<AlumniUser | null> => {
    try {
      const response = await apiFetch<
        { user: AlumniUser; session?: SessionInfo } | AlumniUser
      >("/api/auth/me");
      const { user: resolvedUser, session } = unwrapAuthResponse(response);
      if (mountedRef.current) {
        setUser(resolvedUser);
        setSessionInfo(session);
      }
      return resolvedUser;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        if (mountedRef.current) {
          setUser(null);
          handleUnauthorized(
            error.code === "SESSION_IDLE_TIMEOUT"
              ? "idle"
              : error.code === "TOKEN_REUSE_DETECTED"
                ? "security"
                : undefined,
          );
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

    apiFetch<{ user: AlumniUser; session?: SessionInfo } | AlumniUser>(
      "/api/auth/me",
    )
      .then((response) => {
        if (!mountedRef.current) return;
        const { user: resolvedUser, session } = unwrapAuthResponse(response);
        setUser(resolvedUser);
        setSessionInfo(session);
      })
      .catch((error) => {
        if (!mountedRef.current) return;
        if (error instanceof ApiError && error.status === 401) {
          setUser(null);
          handleUnauthorized(
            error.code === "SESSION_IDLE_TIMEOUT"
              ? "idle"
              : error.code === "TOKEN_REUSE_DETECTED"
                ? "security"
                : undefined,
          );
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
        window.localStorage.setItem(
          FORCE_LOGOUT_STORAGE_KEY,
          String(Date.now()),
        );
      } catch {
        // Ignore storage errors
      }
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

  const idleTimeoutMs =
    sessionInfo?.idleTimeoutMs ??
    (isAdmin ? DEFAULT_ADMIN_IDLE_MS : DEFAULT_ALUMNI_IDLE_MS);
  const idleMinutes = Math.max(1, Math.round(idleTimeoutMs / 60_000));

  const handleExtendSession = useCallback(async () => {
    setIsExtending(true);
    try {
      const res = await apiFetch<{ user?: AlumniUser; session?: SessionInfo }>(
        "/api/auth/refresh",
        { method: "POST" },
      );
      const now = Date.now();
      lastActivityRef.current = now;
      lastKeepAliveRef.current = now;
      try {
        window.localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(now));
      } catch {
        // Ignore storage errors
      }
      if (mountedRef.current) {
        if (res?.session) {
          setSessionInfo(res.session);
        }
        setWarningOpen(false);
        warningOpenRef.current = false;
        toast.success("Sesi diperpanjang", "Token keamanan dan sesi telah diperbarui.");
      }
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        if (error.code === "TOKEN_REUSE_DETECTED") {
          setUser(null);
          toast.error(
            "Sesi dihentikan demi keamanan",
            "Aktivitas token tidak valid terdeteksi. Silakan masuk kembali.",
          );
          handleUnauthorized("security");
        } else {
          void performIdleLogout();
        }
      } else if (mountedRef.current) {
        toast.error(
          "Gagal memperpanjang sesi",
          "Periksa koneksi Anda lalu coba lagi.",
        );
      }
    } finally {
      if (mountedRef.current) {
        setIsExtending(false);
      }
    }
  }, [handleUnauthorized, performIdleLogout, setUser, toast]);

  // Listen for 401 session-expired events dispatched by apiFetch
  useEffect(() => {
    function onSessionExpired(event: Event) {
      if (isPublicAuthRoute(pathname) || !userRef.current) return;
      const custom = event as CustomEvent<{ code?: string }>;
      const code = custom.detail?.code;
      if (code === "SESSION_IDLE_TIMEOUT") {
        void performIdleLogout();
      } else if (code === "TOKEN_REUSE_DETECTED") {
        setUser(null);
        toast.error(
          "Sesi dihentikan demi keamanan",
          "Aktivitas token mencurigakan terdeteksi. Silakan masuk kembali.",
        );
        handleUnauthorized("security");
      } else {
        setUser(null);
        handleUnauthorized();
      }
    }

    window.addEventListener(SESSION_EXPIRED_EVENT, onSessionExpired);
    return () => {
      window.removeEventListener(SESSION_EXPIRED_EVENT, onSessionExpired);
    };
  }, [handleUnauthorized, pathname, performIdleLogout, setUser, toast]);

  // Idle timeout tracker with multi-tab sync and wall-clock safety
  useEffect(() => {
    if (!user || isPublic) {
      return;
    }

    const syncStoredActivity = () => {
      try {
        const stored = Number(
          window.localStorage.getItem(LAST_ACTIVITY_STORAGE_KEY),
        );
        if (Number.isFinite(stored) && stored > lastActivityRef.current) {
          lastActivityRef.current = stored;
        }
      } catch {
        // Ignore storage errors
      }
    };

    const recordActivity = () => {
      if (warningOpenRef.current || autoLoggingOutRef.current) return;
      const now = Date.now();
      if (now - lastActivityRef.current < ACTIVITY_THROTTLE_MS) return;

      lastActivityRef.current = now;
      try {
        window.localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(now));
      } catch {
        // Ignore storage errors
      }

      if (now - lastKeepAliveRef.current >= KEEP_ALIVE_INTERVAL_MS) {
        lastKeepAliveRef.current = now;
        apiFetch<{ session?: SessionInfo }>("/api/auth/keep-alive", {
          method: "POST",
        })
          .then((res) => {
            if (mountedRef.current && res?.session) {
              setSessionInfo(res.session);
            }
          })
          .catch(() => {
            // 401 handler event will take care of expired sessions
          });
      }
    };

    const onStorage = (event: StorageEvent) => {
      if (event.key === FORCE_LOGOUT_STORAGE_KEY && event.newValue) {
        clearClientSessionCookie();
        setUser(null);
        const currentPath =
          pathname ??
          (typeof window !== "undefined" ? window.location.pathname : null);
        router.replace(
          currentPath && currentPath.startsWith("/admin")
            ? "/admin/login?reason=idle"
            : "/login?reason=idle",
        );
      } else if (event.key === LAST_ACTIVITY_STORAGE_KEY && event.newValue) {
        const nextTs = Number(event.newValue);
        if (Number.isFinite(nextTs) && nextTs > lastActivityRef.current) {
          lastActivityRef.current = nextTs;
          if (warningOpenRef.current) {
            setWarningOpen(false);
            warningOpenRef.current = false;
          }
        }
      }
    };

    const activityEvents: Array<keyof WindowEventMap> = [
      "pointerdown",
      "keydown",
      "scroll",
      "touchstart",
      "mousemove",
    ];
    for (const evt of activityEvents) {
      window.addEventListener(evt, recordActivity, { passive: true });
    }
    window.addEventListener("storage", onStorage);

    const intervalId = window.setInterval(() => {
      if (autoLoggingOutRef.current) return;
      syncStoredActivity();
      const elapsed = Date.now() - lastActivityRef.current;
      const remainingMs = idleTimeoutMs - elapsed;

      if (remainingMs <= 0) {
        void performIdleLogout();
        return;
      }

      if (remainingMs <= WARNING_LEAD_MS) {
        setRemainingSeconds(Math.ceil(remainingMs / 1000));
        if (!warningOpenRef.current) {
          warningOpenRef.current = true;
          setWarningOpen(true);
        }
      } else if (warningOpenRef.current) {
        warningOpenRef.current = false;
        setWarningOpen(false);
      }
    }, 1000);

    return () => {
      for (const evt of activityEvents) {
        window.removeEventListener(evt, recordActivity);
      }
      window.removeEventListener("storage", onStorage);
      window.clearInterval(intervalId);
    };
  }, [idleTimeoutMs, isPublic, pathname, performIdleLogout, router, setUser, user]);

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
      sessionInfo,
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
      sessionInfo,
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
      <SessionTimeoutModal
        open={Boolean(user && !isPublic && warningOpen)}
        remainingSeconds={remainingSeconds}
        idleMinutes={idleMinutes}
        isExtending={isExtending}
        onExtend={() => void handleExtendSession()}
        onLogoutNow={() => void logout(isAdmin ? "/admin/login" : "/login")}
      />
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
