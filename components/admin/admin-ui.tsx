"use client";

import { useEffect, useState, type ReactNode, type SVGProps } from "react";
import Link from "next/link";
import {
  ArrowLeftIcon,
  CloseIcon,
  RefreshIcon,
} from "@/components/home/forum-icons";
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

export function AdminPageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <section className="flex flex-col justify-between gap-4 border-b border-[#EAEAEA] pb-6 md:flex-row md:items-end">
      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#787774]">
          {eyebrow}
        </p>
        <h1 className="mt-1.5 font-serif text-[28px] font-normal leading-[1.12] tracking-[-0.02em] text-[#111111] sm:text-[34px]">
          {title}
        </h1>
        <p className="mt-2 max-w-2xl text-xs leading-[1.6] text-[#787774] sm:text-[13px]">
          {description}
        </p>
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-2.5">{actions}</div>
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
      <div className="rounded-[12px] border border-[#EAEAEA] bg-[#FFFFFF] p-8 text-center">
        <span className="inline-block rounded-full bg-[#FDEBEC] px-3 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-[#9F2F2D]">
          403 &middot; Hak Akses Tidak Mencukupi
        </span>
        <h2 className="mt-4 font-serif text-2xl font-normal text-[#111111]">
          {title}
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-[#787774]">{message}</p>
        <Link
          href="/admin"
          className="mt-5 inline-flex items-center gap-1.5 rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F7F6F3]"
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/30 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`max-h-[90vh] w-full overflow-y-auto rounded-[12px] border border-[#EAEAEA] bg-[#FFFFFF] p-6 shadow-[0_2px_8px_rgba(0,0,0,0.04)] ${maxWidthClass}`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#EAEAEA] pb-3.5">
          <div>
            <h3 className="font-serif text-xl font-normal text-[#111111]">
              {title}
            </h3>
            {subtitle ? (
              <p className="mt-0.5 text-xs text-[#787774]">{subtitle}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border border-[#EAEAEA] text-[#787774] transition-colors hover:bg-[#F7F6F3] hover:text-[#111111]"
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
  children,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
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
      className="fixed inset-0 z-50 flex justify-end bg-[#111111]/30 backdrop-blur-[1px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-2xl flex-col border-l border-[#EAEAEA] bg-[#FFFFFF] shadow-[0_2px_8px_rgba(0,0,0,0.06)]">
        <div className="flex items-start justify-between gap-4 border-b border-[#EAEAEA] px-6 py-4">
          <div className="min-w-0">
            <h2 className="truncate font-serif text-xl font-normal text-[#111111]">
              {title}
            </h2>
            {subtitle ? (
              <p className="mt-0.5 truncate font-mono text-[11px] text-[#787774]">
                {subtitle}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel detail"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border border-[#EAEAEA] text-[#787774] transition-colors hover:bg-[#F7F6F3] hover:text-[#111111]"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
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

  if (points.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center rounded-[8px] border border-dashed border-[#EAEAEA] bg-[#FBFBFA] text-xs text-[#787774]">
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

  const labelStep = points.length > 14 ? Math.ceil(points.length / 8) : 1;
  const activePoint = hoveredIdx !== null ? coords[hoveredIdx] : null;

  return (
    <div className="relative w-full">
      <svg
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        className="h-auto w-full overflow-visible"
        role="img"
        aria-label="Grafik tren pendaftaran"
      >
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
                stroke="#EAEAEA"
                strokeWidth={1}
                strokeDasharray={tick === 0 ? undefined : "3 3"}
              />
              <text
                x={padLeft - 8}
                y={y + 3}
                textAnchor="end"
                className="fill-[#787774] font-mono text-[10px]"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {/* Subtle Monochrome Area */}
        {areaPath ? <path d={areaPath} fill="#111111" fillOpacity={0.04} /> : null}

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
                rx={2}
                fill={isHovered ? "#111111" : "#D6D5D0"}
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
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}

        {/* Data Dots */}
        {coords.map((pt) => (
          <circle
            key={`dot-${pt.date}`}
            cx={pt.cx}
            cy={pt.cy}
            r={hoveredIdx === pt.idx ? 4 : 2.25}
            fill={hoveredIdx === pt.idx ? "#111111" : "#FFFFFF"}
            stroke="#111111"
            strokeWidth={1.5}
            className="pointer-events-none"
          />
        ))}

        {/* X Axis Labels */}
        {coords.map((pt) => {
          const showLabel =
            pt.idx % labelStep === 0 || pt.idx === coords.length - 1;
          if (!showLabel) return null;
          return (
            <text
              key={`lbl-${pt.date}`}
              x={pt.cx}
              y={svgHeight - 8}
              textAnchor="middle"
              className="fill-[#787774] font-mono text-[10px]"
            >
              {pt.label}
            </text>
          );
        })}
      </svg>

      {/* Hover Tooltip */}
      {activePoint ? (
        <div
          className="pointer-events-none absolute top-1 z-10 -translate-x-1/2 rounded-[6px] border border-[#EAEAEA] bg-[#141413] px-2.5 py-1.5 text-[11px] text-[#FFFFFF]"
          style={{
            left: `${(activePoint.cx / svgWidth) * 100}%`,
          }}
        >
          <p className="font-mono text-[10px] text-[#A4A39E]">
            {activePoint.label}
          </p>
          <p className="font-mono font-medium">
            {activePoint.value} pendaftar
          </p>
          {activePoint.secondaryLabel ? (
            <p className="font-mono text-[10px] text-[#D6D5D0]">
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
    return <p className="text-xs text-[#787774]">{emptyLabel}</p>;
  }

  const maxCount = Math.max(...items.map((item) => item.count), 1);
  const total = items.reduce((acc, item) => acc + item.count, 0);

  return (
    <div className="space-y-3">
      {items.map((item) => {
        const pct = Math.round((item.count / maxCount) * 100);
        const share = total > 0 ? Math.round((item.count / total) * 100) : 0;
        return (
          <div key={item.key} className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              {item.badgeClass ? (
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.04em] ${item.badgeClass}`}
                >
                  {item.label}
                </span>
              ) : (
                <span className="truncate font-medium text-[#111111]">
                  {item.label}
                </span>
              )}
              <span className="shrink-0 font-mono text-[11px] text-[#2F3437]">
                {item.count}{" "}
                <span className="text-[#787774]">({share}%)</span>
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-[3px] bg-[#F7F6F3]">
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
