"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type SVGProps,
} from "react";

export type ToastVariant = "success" | "error" | "warning" | "info";

export interface ToastOptions {
  title: string;
  description?: string;
  variant?: ToastVariant;
  duration?: number;
}

export interface ToastContextValue {
  toast: (options: ToastOptions) => string;
  success: (title: string, description?: string, duration?: number) => string;
  error: (title: string, description?: string, duration?: number) => string;
  warning: (title: string, description?: string, duration?: number) => string;
  info: (title: string, description?: string, duration?: number) => string;
  dismiss: (id: string) => void;
  dismissAll: () => void;
}

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
  duration: number;
  createdAt: number;
}

interface TimerRecord {
  timeoutId: number | null;
  remaining: number;
  startedAt: number;
  isPaused: boolean;
}

const MAX_VISIBLE_TOASTS = 4;
const DEDUP_WINDOW_MS = 1500;

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

function ToastSuccessIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <circle cx="12" cy="12" r="9" />
      <path d="m8.75 12.25 2.25 2.25 4.25-4.5" />
    </svg>
  );
}

function ToastErrorIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <circle cx="12" cy="12" r="9" />
      <path d="m9.5 9.5 5 5M14.5 9.5l-5 5" />
    </svg>
  );
}

function ToastWarningIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M12 4.25 3.75 19h16.5L12 4.25Z" />
      <path d="M12 10v4" />
      <circle cx="12" cy="16.5" r="0.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

function ToastInfoIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5" />
      <circle cx="12" cy="8" r="0.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

function ToastCloseIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />
    </svg>
  );
}

const VARIANT_STYLES: Record<
  ToastVariant,
  {
    borderClass: string;
    badgeClass: string;
    Icon: typeof ToastInfoIcon;
  }
> = {
  success: {
    borderClass: "border-[#346538]/25",
    badgeClass: "bg-[#EDF3EC] text-[#346538]",
    Icon: ToastSuccessIcon,
  },
  error: {
    borderClass: "border-[#9F2F2D]/25",
    badgeClass: "bg-[#FDEBEC] text-[#9F2F2D]",
    Icon: ToastErrorIcon,
  },
  warning: {
    borderClass: "border-[#956400]/25",
    badgeClass: "bg-[#FBF3DB] text-[#956400]",
    Icon: ToastWarningIcon,
  },
  info: {
    borderClass: "border-[#1F6C9F]/25",
    badgeClass: "bg-[#E1F3FE] text-[#1F6C9F]",
    Icon: ToastInfoIcon,
  },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastsRef = useRef<ToastItem[]>([]);
  const timersRef = useRef<Map<string, TimerRecord>>(new Map());
  const counterRef = useRef(0);

  const clearTimer = useCallback((id: string) => {
    const existing = timersRef.current.get(id);
    if (existing?.timeoutId !== null && existing?.timeoutId !== undefined) {
      window.clearTimeout(existing.timeoutId);
    }
    timersRef.current.delete(id);
  }, []);

  const dismiss = useCallback(
    (id: string) => {
      clearTimer(id);
      const next = toastsRef.current.filter((item) => item.id !== id);
      toastsRef.current = next;
      setToasts(next);
    },
    [clearTimer],
  );

  const dismissAll = useCallback(() => {
    for (const id of Array.from(timersRef.current.keys())) {
      clearTimer(id);
    }
    toastsRef.current = [];
    setToasts([]);
  }, [clearTimer]);

  const scheduleDismiss = useCallback(
    (id: string, delay: number) => {
      clearTimer(id);
      if (!Number.isFinite(delay) || delay <= 0) {
        return;
      }
      const timeoutId = window.setTimeout(() => {
        dismiss(id);
      }, delay);
      timersRef.current.set(id, {
        timeoutId,
        remaining: delay,
        startedAt: Date.now(),
        isPaused: false,
      });
    },
    [clearTimer, dismiss],
  );

  const pauseToast = useCallback((id: string) => {
    const record = timersRef.current.get(id);
    if (!record || record.isPaused) return;
    if (record.timeoutId !== null) {
      window.clearTimeout(record.timeoutId);
    }
    const elapsed = Date.now() - record.startedAt;
    timersRef.current.set(id, {
      timeoutId: null,
      remaining: Math.max(0, record.remaining - elapsed),
      startedAt: Date.now(),
      isPaused: true,
    });
  }, []);

  const resumeToast = useCallback(
    (id: string) => {
      const record = timersRef.current.get(id);
      if (!record || !record.isPaused) return;
      if (record.remaining <= 0) {
        dismiss(id);
        return;
      }
      const timeoutId = window.setTimeout(() => {
        dismiss(id);
      }, record.remaining);
      timersRef.current.set(id, {
        timeoutId,
        remaining: record.remaining,
        startedAt: Date.now(),
        isPaused: false,
      });
    },
    [dismiss],
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const record of timers.values()) {
        if (record.timeoutId !== null) {
          window.clearTimeout(record.timeoutId);
        }
      }
      timers.clear();
    };
  }, []);

  const toast = useCallback(
    (options: ToastOptions): string => {
      const variant: ToastVariant = options.variant ?? "info";
      const duration =
        options.duration ??
        (variant === "error" || variant === "warning" ? 5500 : 4000);
      const now = Date.now();
      const normalizedDescription = options.description?.trim() || undefined;

      const duplicate = toastsRef.current.find(
        (item) =>
          item.variant === variant &&
          item.title === options.title &&
          item.description === normalizedDescription &&
          now - item.createdAt <= DEDUP_WINDOW_MS,
      );

      if (duplicate) {
        const updated = toastsRef.current.map((item) =>
          item.id === duplicate.id ? { ...item, createdAt: now } : item,
        );
        toastsRef.current = updated;
        setToasts(updated);
        scheduleDismiss(duplicate.id, duration);
        return duplicate.id;
      }

      counterRef.current += 1;
      const id = `toast-${counterRef.current}-${now}`;
      const nextItem: ToastItem = {
        id,
        title: options.title,
        description: normalizedDescription,
        variant,
        duration,
        createdAt: now,
      };

      const combined = [...toastsRef.current, nextItem];
      const overflowCount = combined.length - MAX_VISIBLE_TOASTS;
      if (overflowCount > 0) {
        const evicted = combined.slice(0, overflowCount);
        for (const oldItem of evicted) {
          clearTimer(oldItem.id);
        }
      }
      const bounded = combined.slice(-MAX_VISIBLE_TOASTS);
      toastsRef.current = bounded;
      setToasts(bounded);
      scheduleDismiss(id, duration);
      return id;
    },
    [clearTimer, scheduleDismiss],
  );

  const success = useCallback(
    (title: string, description?: string, duration?: number) =>
      toast({ title, description, variant: "success", duration }),
    [toast],
  );

  const error = useCallback(
    (title: string, description?: string, duration?: number) =>
      toast({ title, description, variant: "error", duration }),
    [toast],
  );

  const warning = useCallback(
    (title: string, description?: string, duration?: number) =>
      toast({ title, description, variant: "warning", duration }),
    [toast],
  );

  const info = useCallback(
    (title: string, description?: string, duration?: number) =>
      toast({ title, description, variant: "info", duration }),
    [toast],
  );

  const value = useMemo<ToastContextValue>(
    () => ({
      toast,
      success,
      error,
      warning,
      info,
      dismiss,
      dismissAll,
    }),
    [toast, success, error, warning, info, dismiss, dismissAll],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}

      {/* Global Minimalist Toast Viewport */}
      <div
        aria-label="Notifikasi sistem"
        className="fixed bottom-4 left-4 right-4 z-[100] flex flex-col gap-2.5 pointer-events-none sm:left-auto sm:bottom-5 sm:right-5 sm:w-[380px]"
      >
        {toasts.map((item) => {
          const style = VARIANT_STYLES[item.variant];
          const Icon = style.Icon;

          return (
            <div
              key={item.id}
              role={item.variant === "error" ? "alert" : "status"}
              aria-live={item.variant === "error" ? "assertive" : "polite"}
              aria-atomic="true"
              onMouseEnter={() => pauseToast(item.id)}
              onMouseLeave={() => resumeToast(item.id)}
              onFocus={() => pauseToast(item.id)}
              onBlur={() => resumeToast(item.id)}
              className={`pointer-events-auto toast-enter relative flex items-start gap-3 rounded-[10px] border bg-[#FFFFFF] px-4 py-3.5 text-[#111111] shadow-[0_4px_16px_rgba(0,0,0,0.06)] ${style.borderClass}`}
            >
              <span
                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${style.badgeClass}`}
              >
                <Icon className="h-3.5 w-3.5" />
              </span>

              <div className="min-w-0 flex-1">
                <p className="break-words text-[13px] font-semibold leading-snug text-[#111111] [overflow-wrap:anywhere]">
                  {item.title}
                </p>
                {item.description ? (
                  <p className="mt-0.5 break-words text-xs leading-relaxed text-[#787774] [overflow-wrap:anywhere]">
                    {item.description}
                  </p>
                ) : null}
              </div>

              <button
                type="button"
                onClick={() => dismiss(item.id)}
                aria-label="Tutup notifikasi"
                className="-mr-1 -mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] text-[#787774] transition-colors hover:bg-[#F7F6F3] hover:text-[#111111] focus:outline-none"
              >
                <ToastCloseIcon className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast harus digunakan di dalam ToastProvider.");
  }
  return context;
}
