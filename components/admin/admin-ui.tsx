"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type SVGProps,
} from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  ArrowLeftIcon,
  ChevronDownIcon,
  CloseIcon,
  RefreshIcon,
} from "@/components/home/forum-icons";
import { getInitials } from "@/lib/auth-session";
import type { PaginationMeta } from "@/types/forum";

type IconProps = SVGProps<SVGSVGElement>;

export function EyeIcon(props: IconProps) {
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
      <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" />
      <circle cx="12" cy="12" r="2.75" />
    </svg>
  );
}

export function BanIcon(props: IconProps) {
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
      <circle cx="12" cy="12" r="8.5" />
      <path d="m6 6 12 12" />
    </svg>
  );
}

export function ClockIcon(props: IconProps) {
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
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </svg>
  );
}

export function FilterIcon(props: IconProps) {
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
      <path d="M4 6h16M7 12h10M10 18h4" />
    </svg>
  );
}

export function AlertCircleIcon(props: IconProps) {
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
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 8v4.5M12 16h.01" />
    </svg>
  );
}

export const ADMIN_CONTROL_CLASS =
  "h-9 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 text-xs text-[#111111] transition-colors placeholder:text-[#6B6A66]/70 focus:border-[#111111] focus:outline-none";

export const ADMIN_SELECT_CLASS =
  "h-9 w-full appearance-none rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] pl-3 pr-8 text-xs text-[#111111] transition-colors focus:border-[#111111] focus:outline-none disabled:cursor-not-allowed disabled:bg-[#F5F5F3] disabled:text-[#6B6A66]";

type AdminIconTone = "default" | "info" | "warning" | "danger" | "primary";
type AdminIconSize = "sm" | "md";

const ICON_BUTTON_BASE_CLASS =
  "inline-flex shrink-0 items-center justify-center border transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-[#111111] disabled:cursor-not-allowed disabled:opacity-40";

const ICON_SIZE_CLASSES: Record<AdminIconSize, string> = {
  sm: "h-8 w-8 rounded-[6px]",
  md: "h-9 w-9 rounded-[6px]",
};

const ICON_TONE_CLASSES: Record<AdminIconTone, string> = {
  default:
    "border-[#E6E5E0] bg-[#FFFFFF] text-[#2F3437] hover:bg-[#F5F5F3] hover:text-[#111111]",
  info: "border-[#E6E5E0] bg-[#FFFFFF] text-[#1B2A59] hover:bg-[#1B2A59]/[0.06] dark:hover:bg-[#93B0F0]/15",
  warning:
    "border-[#E6E5E0] bg-[#FFFFFF] text-[#92400E] hover:bg-[#FEF3C7]/60 dark:hover:bg-[#F59E0B]/20",
  danger: "border-[#E6E5E0] bg-[#FFFFFF] text-[#9F2F2D] hover:bg-[#FDEBEC]",
  primary:
    "border-[#111111] bg-[#111111] text-[#FFFFFF] hover:bg-[#2A2A28]",
};

const AVATAR_SIZE_CLASSES: Record<"xs" | "sm" | "md" | "lg", string> = {
  xs: "h-6 w-6 rounded-[4px] text-[10px]",
  sm: "h-8 w-8 rounded-full text-[11px]",
  md: "h-10 w-10 rounded-full text-xs",
  lg: "h-12 w-12 rounded-full text-sm",
};

export function AdminUserAvatar({
  fullName,
  avatarUrl,
  size = "sm",
  variant = "subtle",
  className = "",
}: {
  fullName?: string | null;
  avatarUrl?: string | null;
  size?: "xs" | "sm" | "md" | "lg";
  variant?: "subtle" | "obsidian";
  className?: string;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = Boolean(avatarUrl) && failedUrl !== avatarUrl;
  const fallbackTone =
    variant === "obsidian"
      ? "bg-[#18181B] text-[#FFFFFF]"
      : "border border-[#E6E5E0] bg-[#F5F5F3] text-[#2F3437]";

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden font-mono font-medium select-none ${AVATAR_SIZE_CLASSES[size]} ${showImage ? "border border-[#E6E5E0] bg-[#F5F5F3]" : fallbackTone} ${className}`.trim()}
    >
      {showImage && avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={avatarUrl}
          alt={fullName ? `Foto ${fullName}` : "Foto profil"}
          onError={() => setFailedUrl(avatarUrl)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span>{getInitials(fullName)}</span>
      )}
    </span>
  );
}

export function AdminStatusDot({
  label,
  dotClass,
  muted = false,
}: {
  label: string;
  dotClass: string;
  muted?: boolean;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium ${
        muted ? "text-[#6B6A66]" : "text-[#2F3437]"
      }`}
    >
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotClass}`} />
      <span>{label}</span>
    </span>
  );
}

export interface AdminSelectProps
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "className"> {
  className?: string;
  selectClassName?: string;
}

export function AdminSelect({
  className = "",
  selectClassName = "",
  children,
  ...rest
}: AdminSelectProps) {
  return (
    <div className={`relative ${className}`.trim()}>
      <select
        className={`${ADMIN_SELECT_CLASS} ${selectClassName}`.trim()}
        {...rest}
      >
        {children}
      </select>
      <ChevronDownIcon className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B6A66]" />
    </div>
  );
}

export function AdminTooltip({
  label,
  children,
  side = "top",
  className,
}: {
  label: string;
  children: ReactNode;
  side?: "top" | "bottom";
  className?: string;
}) {
  const triggerRef = useRef<HTMLSpanElement>(null);
  const tooltipRef = useRef<HTMLSpanElement>(null);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    placement: "top" | "bottom";
  } | null>(null);

  const openTooltip = useCallback(() => {
    if (!label) return;
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;

    let placement: "top" | "bottom" = side;
    if (side === "top" && rect.top < 40) {
      placement = "bottom";
    } else if (side === "bottom" && window.innerHeight - rect.bottom < 40) {
      placement = "top";
    }

    const top = placement === "top" ? rect.top - 8 : rect.bottom + 8;
    const left = Math.min(
      window.innerWidth - 8,
      Math.max(8, rect.left + rect.width / 2),
    );
    setCoords({ top, left, placement });
  }, [label, side]);

  const closeTooltip = useCallback(() => {
    setCoords(null);
  }, []);

  useEffect(() => {
    if (!coords) return;

    const tipEl = tooltipRef.current;
    const triggerEl = triggerRef.current;
    if (tipEl && triggerEl) {
      const tipWidth = tipEl.getBoundingClientRect().width;
      const triggerRect = triggerEl.getBoundingClientRect();
      const half = tipWidth / 2;
      const minCenter = 8 + half;
      const maxCenter = Math.max(minCenter, window.innerWidth - 8 - half);
      const clampedLeft = Math.min(
        maxCenter,
        Math.max(minCenter, triggerRect.left + triggerRect.width / 2),
      );
      tipEl.style.left = `${clampedLeft}px`;
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setCoords(null);
      }
    }

    window.addEventListener("scroll", closeTooltip, true);
    window.addEventListener("resize", closeTooltip);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("scroll", closeTooltip, true);
      window.removeEventListener("resize", closeTooltip);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [coords, closeTooltip]);

  return (
    <>
      <span
        ref={triggerRef}
        className={className ?? "inline-flex"}
        onMouseEnter={openTooltip}
        onMouseLeave={closeTooltip}
        onFocus={openTooltip}
        onBlur={closeTooltip}
      >
        {children}
      </span>
      {coords !== null && typeof document !== "undefined"
        ? createPortal(
            <span
              ref={tooltipRef}
              role="tooltip"
              style={{
                position: "fixed",
                top: coords.top,
                left: coords.left,
                transform:
                  coords.placement === "top"
                    ? "translate(-50%, -100%)"
                    : "translate(-50%, 0)",
              }}
              className="pointer-events-none z-[110] whitespace-nowrap rounded-[6px] bg-[#18181B] px-2.5 py-1.5 text-[11px] font-medium leading-none text-[#FFFFFF] shadow-[0_4px_12px_rgba(0,0,0,0.14)]"
            >
              {label}
            </span>,
            document.body,
          )
        : null}
    </>
  );
}

export interface AdminIconButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-label" | "children"> {
  label: string;
  icon: ReactNode;
  tone?: AdminIconTone;
  size?: AdminIconSize;
  side?: "top" | "bottom";
}

export function AdminIconButton({
  label,
  icon,
  tone = "default",
  size = "sm",
  side = "top",
  className = "",
  type = "button",
  ...rest
}: AdminIconButtonProps) {
  return (
    <AdminTooltip label={label} side={side}>
      <button
        type={type}
        aria-label={label}
        className={`${ICON_BUTTON_BASE_CLASS} ${ICON_SIZE_CLASSES[size]} ${ICON_TONE_CLASSES[tone]} ${className}`.trim()}
        {...rest}
      >
        {icon}
      </button>
    </AdminTooltip>
  );
}

export function AdminIconLink({
  href,
  label,
  icon,
  tone = "default",
  size = "sm",
  side = "top",
  className = "",
}: {
  href: string;
  label: string;
  icon: ReactNode;
  tone?: AdminIconTone;
  size?: AdminIconSize;
  side?: "top" | "bottom";
  className?: string;
}) {
  return (
    <AdminTooltip label={label} side={side}>
      <Link
        href={href}
        aria-label={label}
        className={`${ICON_BUTTON_BASE_CLASS} ${ICON_SIZE_CLASSES[size]} ${ICON_TONE_CLASSES[tone]} ${className}`.trim()}
      >
        {icon}
      </Link>
    </AdminTooltip>
  );
}

export function AdminPageHeader({
  eyebrow: _eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  void _eyebrow;
  return (
    <section className="flex flex-col justify-between gap-4 border-b border-[#E6E5E0] pb-5 lg:flex-row lg:items-end">
      <div className="min-w-0 flex-1">
        <h1 className="font-sans text-[22px] font-semibold leading-[1.2] tracking-[-0.025em] text-[#111111] sm:text-[26px]">
          {title}
        </h1>
        <p className="mt-1.5 max-w-2xl text-xs leading-[1.6] text-[#6B6A66] sm:text-[13px]">
          {description}
        </p>
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </section>
  );
}

export function AdminPermissionDenied({
  title = "Akses Halaman Dibatasi",
  message = "Peran administrator Anda tidak memiliki izin untuk membuka halaman ini.",
}: {
  title?: string;
  message?: string;
}) {
  return (
    <div className="mx-auto max-w-xl py-10">
      <div className="rounded-[12px] border border-[#E6E5E0] bg-[#FFFFFF] p-8 text-center">
        <span className="inline-block rounded-[6px] border border-[#9F2F2D]/20 bg-[#FDEBEC] px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-[#9F2F2D]">
          403 &middot; Hak Akses Tidak Mencukupi
        </span>
        <h2 className="mt-4 font-sans text-[18px] font-semibold tracking-[-0.015em] text-[#111111]">
          {title}
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-[#6B6A66]">{message}</p>
        <Link
          href="/admin"
          className="mt-5 inline-flex items-center gap-1.5 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F5F5F3]"
        >
          <ArrowLeftIcon className="h-3.5 w-3.5" />
          <span>Kembali ke Ringkasan</span>
        </Link>
      </div>
    </div>
  );
}

export function AdminErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-[10px] border border-[#9F2F2D]/20 bg-[#FFFFFF] p-8 text-center">
      <p className="text-xs font-medium text-[#9F2F2D]">{message}</p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-1.5 rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3.5 py-2 text-xs font-medium text-[#111111] hover:bg-[#F7F6F3]"
        >
          <RefreshIcon className="h-3.5 w-3.5" />
          <span>Muat Ulang</span>
        </button>
      ) : null}
    </div>
  );
}

export function AdminEmptyState({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF] p-10 text-center">
      <p className="text-xs font-medium text-[#111111]">{title}</p>
      {description ? (
        <p className="mt-1 text-xs text-[#787774]">{description}</p>
      ) : null}
    </div>
  );
}

export function AdminTableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="overflow-hidden rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF] p-4">
      <div className="space-y-3">
        {Array.from({ length: rows }).map((_, idx) => (
          <div
            key={idx}
            className="h-11 animate-pulse rounded-[6px] bg-[#F7F6F3]"
          />
        ))}
      </div>
    </div>
  );
}

export function AdminPagination({
  meta,
  onPageChange,
  itemLabel = "entri",
}: {
  meta: PaginationMeta | null;
  onPageChange: (nextPage: number) => void;
  itemLabel?: string;
}) {
  if (!meta || meta.totalPages <= 1) return null;
  return (
    <div className="flex flex-col items-start justify-between gap-2 border-t border-[#EAEAEA] bg-[#FFFFFF] px-4 py-3 sm:flex-row sm:items-center">
      <span className="font-mono text-[11px] text-[#787774]">
        Halaman {meta.page} dari {meta.totalPages} ({meta.total} {itemLabel})
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={meta.page <= 1}
          onClick={() => onPageChange(Math.max(1, meta.page - 1))}
          className="rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F7F6F3] disabled:opacity-40"
        >
          Sebelumnya
        </button>
        <button
          type="button"
          disabled={meta.page >= meta.totalPages}
          onClick={() => onPageChange(meta.page + 1)}
          className="rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F7F6F3] disabled:opacity-40"
        >
          Berikutnya
        </button>
      </div>
    </div>
  );
}

export function AdminModal({
  open,
  title,
  subtitle,
  maxWidthClass = "max-w-lg",
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/30 p-4 backdrop-blur-[2px] dark:bg-black/60"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`max-h-[90vh] w-full overflow-y-auto rounded-[12px] border border-[#E6E5E0] bg-[#FFFFFF] p-6 shadow-[0_4px_16px_rgba(17,17,17,0.06)] ${maxWidthClass}`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E6E5E0] pb-3.5">
          <div className="min-w-0 flex-1">
            <h3 className="break-words [overflow-wrap:anywhere] font-sans text-[17px] font-semibold tracking-[-0.015em] text-[#111111]">
              {title}
            </h3>
            {subtitle ? (
              <p className="mt-0.5 break-words [overflow-wrap:anywhere] text-xs text-[#6B6A66]">
                {subtitle}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border border-[#E6E5E0] text-[#6B6A66] transition-colors hover:bg-[#F5F5F3] hover:text-[#111111]"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}

export function AdminSlideOver({
  open,
  title,
  subtitle,
  onClose,
  footer,
  children,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex justify-end bg-[#111111]/30 backdrop-blur-[1px] dark:bg-black/60"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-2xl flex-col border-l border-[#E6E5E0] bg-[#FFFFFF] shadow-[0_4px_24px_rgba(17,17,17,0.08)]">
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#E6E5E0] px-6 py-4">
          <div className="min-w-0">
            <h2 className="truncate font-sans text-[17px] font-semibold tracking-[-0.015em] text-[#111111]">
              {title}
            </h2>
            {subtitle ? (
              <p className="mt-0.5 truncate font-mono text-[11px] text-[#6B6A66]">
                {subtitle}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel detail"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border border-[#E6E5E0] text-[#6B6A66] transition-colors hover:bg-[#F5F5F3] hover:text-[#111111]"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer ? (
          <div className="shrink-0 border-t border-[#E6E5E0] bg-[#FFFFFF] px-6 py-3.5">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export interface TrendPoint {
  date: string;
  label: string;
  value: number;
  secondaryLabel?: string;
}

export function AdminSvgTrendChart({
  points,
  height = 220,
  emptyLabel = "Belum ada data pendaftaran pada periode ini.",
}: {
  points: TrendPoint[];
  height?: number;
  emptyLabel?: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const gradientId = useId();

  if (points.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center rounded-[8px] border border-dashed border-[#E6E5E0] bg-[#FBFBFA] text-xs text-[#6B6A66]">
        {emptyLabel}
      </div>
    );
  }

  const svgWidth = 720;
  const svgHeight = height;
  const padLeft = 36;
  const padRight = 16;
  const padTop = 20;
  const padBottom = 32;
  const chartW = svgWidth - padLeft - padRight;
  const chartH = svgHeight - padTop - padBottom;

  const rawMax = Math.max(...points.map((p) => p.value), 0);
  const yMax = Math.max(4, Math.ceil(rawMax * 1.2));
  const yTicks = [0, Math.round(yMax / 2), yMax];

  const slotW = chartW / points.length;
  const barW = Math.min(26, Math.max(6, slotW * 0.56));

  const coords = points.map((p, idx) => {
    const cx = padLeft + slotW * idx + slotW / 2;
    const barH = (p.value / yMax) * chartH;
    const cy = padTop + chartH - barH;
    return { ...p, cx, cy, barH, idx };
  });

  const linePath = coords
    .map((pt, i) => `${i === 0 ? "M" : "L"} ${pt.cx.toFixed(1)} ${pt.cy.toFixed(1)}`)
    .join(" ");

  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].cx.toFixed(1)} ${(padTop + chartH).toFixed(1)} L ${coords[0].cx.toFixed(1)} ${(padTop + chartH).toFixed(1)} Z`
      : "";

  const minGapPx = 58;
  const step = Math.max(1, Math.ceil(minGapPx / slotW));
  const shownLabelIndices = new Set<number>();
  let lastShownCx = -Infinity;
  for (let i = 0; i < coords.length; i += step) {
    shownLabelIndices.add(i);
    lastShownCx = coords[i].cx;
  }
  const lastIdx = coords.length - 1;
  if (
    lastIdx >= 0 &&
    !shownLabelIndices.has(lastIdx) &&
    coords[lastIdx].cx - lastShownCx >= 54
  ) {
    shownLabelIndices.add(lastIdx);
  }

  const activePoint = hoveredIdx !== null ? coords[hoveredIdx] : null;
  const tooltipLeftPct = activePoint
    ? Math.min(88, Math.max(12, (activePoint.cx / svgWidth) * 100))
    : 50;

  return (
    <div className="relative w-full">
      <svg
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        className="h-auto w-full overflow-visible text-[#111111]"
        role="img"
        aria-label="Grafik tren pendaftaran"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity={0.08} />
            <stop offset="100%" stopColor="currentColor" stopOpacity={0} />
          </linearGradient>
        </defs>

        {/* Horizontal Gridlines */}
        {yTicks.map((tick) => {
          const y = padTop + chartH - (tick / yMax) * chartH;
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={svgWidth - padRight}
                y2={y}
                stroke="#E6E5E0"
                strokeWidth={1}
                strokeDasharray={tick === 0 ? undefined : "3 3"}
              />
              <text
                x={padLeft - 8}
                y={y + 3}
                textAnchor="end"
                className="fill-[#6B6A66] font-mono text-[10px] tabular-nums"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {/* Subtle Obsidian Gradient Area */}
        {areaPath ? <path d={areaPath} fill={`url(#${gradientId})`} /> : null}

        {/* Vertical Hover Crosshair */}
        {activePoint ? (
          <line
            x1={activePoint.cx}
            y1={padTop}
            x2={activePoint.cx}
            y2={padTop + chartH}
            stroke="#D4D3CE"
            strokeWidth={1}
            strokeDasharray="3 3"
            className="pointer-events-none"
          />
        ) : null}

        {/* Bars */}
        {coords.map((pt) => {
          const isHovered = hoveredIdx === pt.idx;
          return (
            <g
              key={pt.date}
              onMouseEnter={() => setHoveredIdx(pt.idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer"
            >
              {/* Invisible wider hit target */}
              <rect
                x={pt.cx - slotW / 2}
                y={padTop}
                width={slotW}
                height={chartH + padBottom}
                fill="transparent"
              />
              <rect
                x={pt.cx - barW / 2}
                y={pt.cy}
                width={barW}
                height={Math.max(pt.barH, pt.value > 0 ? 2 : 0)}
                rx={3}
                fill={isHovered ? "#18181B" : "#E5E4DF"}
                className="transition-colors duration-150"
              />
            </g>
          );
        })}

        {/* Trend Polyline */}
        {coords.length > 1 ? (
          <path
            d={linePath}
            fill="none"
            stroke="#111111"
            strokeWidth={1.75}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="pointer-events-none"
          />
        ) : null}

        {/* Active Hover Dot Only */}
        {activePoint ? (
          <circle
            cx={activePoint.cx}
            cy={activePoint.cy}
            r={4}
            strokeWidth={2}
            className="pointer-events-none fill-[#18181B] stroke-[#FFFFFF] dark:fill-[#F3F3F0] dark:stroke-[#1C1C19]"
          />
        ) : null}

        {/* Non-overlapping X Axis Labels */}
        {coords.map((pt) => {
          if (!shownLabelIndices.has(pt.idx)) return null;
          return (
            <text
              key={`lbl-${pt.date}`}
              x={pt.cx}
              y={svgHeight - 8}
              textAnchor="middle"
              className="fill-[#6B6A66] font-mono text-[10px] tabular-nums"
            >
              {pt.label}
            </text>
          );
        })}
      </svg>

      {/* Clamped Hover Tooltip */}
      {activePoint ? (
        <div
          className="pointer-events-none absolute top-1 z-10 -translate-x-1/2 rounded-[6px] bg-[#18181B] px-2.5 py-1.5 text-[11px] text-[#FFFFFF] shadow-[0_4px_12px_rgba(0,0,0,0.14)]"
          style={{
            left: `${tooltipLeftPct}%`,
          }}
        >
          <p className="font-mono text-[10px] text-[#A1A1AA]">
            {activePoint.label}
          </p>
          <p className="font-mono font-medium tabular-nums">
            {activePoint.value} pendaftar
          </p>
          {activePoint.secondaryLabel ? (
            <p className="font-mono text-[10px] text-[#D4D4D8]">
              {activePoint.secondaryLabel}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function AdminDistributionBars({
  items,
  emptyLabel = "Belum ada data distribusi.",
}: {
  items: Array<{
    key: string;
    label: string;
    count: number;
    badgeClass?: string;
  }>;
  emptyLabel?: string;
}) {
  if (items.length === 0) {
    return <p className="text-xs text-[#6B6A66]">{emptyLabel}</p>;
  }

  const maxCount = Math.max(...items.map((item) => item.count), 1);
  const total = items.reduce((acc, item) => acc + item.count, 0);

  return (
    <div className="space-y-3">
      {items.map((item) => {
        const pct = Math.round((item.count / maxCount) * 100);
        const share = total > 0 ? Math.round((item.count / total) * 100) : 0;
        return (
          <div key={item.key} className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              {item.badgeClass ? (
                <span
                  className={`rounded-[5px] px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.04em] ${item.badgeClass}`}
                >
                  {item.label}
                </span>
              ) : (
                <span className="truncate font-medium text-[#111111]">
                  {item.label}
                </span>
              )}
              <span className="shrink-0 font-mono text-[11px] tabular-nums text-[#2F3437]">
                {item.count}{" "}
                <span className="text-[#6B6A66]">({share}%)</span>
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-[3px] bg-[#F5F5F3]">
              <div
                className="h-full rounded-[3px] bg-[#111111] transition-all duration-300"
                style={{ width: `${Math.max(pct, item.count > 0 ? 4 : 0)}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
