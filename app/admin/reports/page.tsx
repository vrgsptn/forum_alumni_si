"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AdminDistributionBars,
  AdminErrorState,
  AdminIconButton,
  AdminPageHeader,
  AdminPermissionDenied,
  AdminSvgTrendChart,
  AdminTooltip,
} from "@/components/admin/admin-ui";
import { DownloadIcon, RefreshIcon } from "@/components/home/forum-icons";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/components/ui/toast-provider";
import { getErrorMessage, getVerificationMeta } from "@/lib/formatters";
import type { VerificationStatus } from "@/types/forum";

type AnalyticsPeriod = "7d" | "30d" | "90d" | "12m";

interface PeriodSeriesPoint {
  date: string;
  label: string;
  total?: number;
  count?: number;
  approved?: number;
  rejected?: number;
}

interface AnalyticsResponse {
  period: string;
  totalRegistrationsInPeriod?: number;
  approvedInPeriod?: number;
  rejectedInPeriod?: number;
  pendingTotal?: number;
  byStatus: Array<{ status: VerificationStatus | string; count: number }>;
  byStudyProgram: Array<{ studyProgram: string; count: number }>;
  byGraduationYear: Array<{ graduationYear: number | null; count: number }>;
  periodSeries: PeriodSeriesPoint[];
}

const PERIOD_OPTIONS: Array<{ value: AnalyticsPeriod; label: string }> = [
  { value: "7d", label: "7 Hari" },
  { value: "30d", label: "30 Hari" },
  { value: "90d", label: "90 Hari" },
  { value: "12m", label: "12 Bulan" },
];

export default function AdminReportsPage() {
  const { hasPermission, isLoading: authLoading } = useAuth();
  const toast = useToast();
  const canReadAnalytics = hasPermission("analytics.read");
  const canExport = hasPermission("export.data");

  const [period, setPeriod] = useState<AnalyticsPeriod>("30d");
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [exportingFormat, setExportingFormat] = useState<"csv" | "xlsx" | null>(
    null,
  );
  const [exportError, setExportError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading || !canReadAnalytics) {
      return;
    }

    let cancelled = false;
    apiFetch<AnalyticsResponse>(`/api/admin/analytics?period=${period}`)
      .then((data) => {
        if (cancelled) return;
        setAnalytics(data);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(getErrorMessage(err, "Gagal memuat data laporan analitik."));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, canReadAnalytics, period, reloadTick]);

  const reload = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadTick((n) => n + 1);
  }, []);

  async function handleExport(format: "csv" | "xlsx") {
    if (!canExport) return;
    setExportingFormat(format);
    setExportError(null);
    try {
      const response = await fetch(`/api/admin/export/users?format=${format}`, {
        method: "GET",
        credentials: "include",
      });
      if (!response.ok) {
        throw new Error(`Gagal mengekspor berkas (${response.status}).`);
      }

      const blob = await response.blob();
      const disposition = response.headers.get("content-disposition") ?? "";
      const filenameMatch = disposition.match(/filename="?([^"]+)"?/i);
      const filename =
        filenameMatch?.[1] ??
        `alumni-export-${new Date().toISOString().slice(0, 10)}.${format}`;

      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
      toast.success("Berkas ekspor berhasil diunduh", filename);
    } catch (err) {
      const msg = getErrorMessage(err, "Gagal mengunduh berkas ekspor.");
      setExportError(msg);
      toast.error("Gagal mengekspor data", msg);
    } finally {
      setExportingFormat(null);
    }
  }

  if (!authLoading && !canReadAnalytics && !canExport) {
    return (
      <AdminPermissionDenied message="Anda memerlukan izin analytics.read atau export.data untuk mengakses halaman laporan dan ekspor." />
    );
  }

  const seriesPoints = (analytics?.periodSeries ?? []).map((pt) => ({
    date: pt.date,
    label: pt.label,
    value: pt.total ?? pt.count ?? 0,
    secondaryLabel:
      pt.approved !== undefined && pt.rejected !== undefined
        ? `${pt.approved} disetujui · ${pt.rejected} ditolak`
        : undefined,
  }));

  const statusItems = (analytics?.byStatus ?? []).map((item) => {
    const meta = getVerificationMeta(item.status);
    return {
      key: String(item.status),
      label: meta.label,
      count: item.count,
      badgeClass: meta.badgeClass,
    };
  });

  const studyProgramItems = (analytics?.byStudyProgram ?? []).map((item) => ({
    key: item.studyProgram,
    label: item.studyProgram,
    count: item.count,
  }));

  const gradYearItems = (analytics?.byGraduationYear ?? [])
    .filter((item) => item.graduationYear !== null)
    .map((item) => ({
      key: String(item.graduationYear),
      label: `Angkatan Lulus ${item.graduationYear}`,
      count: item.count,
    }));

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <AdminPageHeader
        title="Laporan Demografi & Ekspor Data"
        description="Analisis sebaran alumni berdasarkan periode pendaftaran, status verifikasi, program studi, dan tahun kelulusan beserta unduhan data CSV/Excel."
        actions={
          <>
            {canReadAnalytics ? (
              <AdminIconButton
                size="md"
                onClick={reload}
                label="Segarkan data laporan"
                icon={<RefreshIcon className="h-3.5 w-3.5" />}
              />
            ) : null}

            {canExport ? (
              <>
                <AdminTooltip label="Ekspor data alumni ke format CSV">
                  <button
                    type="button"
                    disabled={exportingFormat !== null}
                    onClick={() => void handleExport("csv")}
                    className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3.5 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F7F6F3] disabled:opacity-50"
                  >
                    <DownloadIcon className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {exportingFormat === "csv" ? "Mengunduh..." : "CSV"}
                    </span>
                  </button>
                </AdminTooltip>
                <AdminTooltip label="Ekspor data alumni ke format Excel (.xlsx)">
                  <button
                    type="button"
                    disabled={exportingFormat !== null}
                    onClick={() => void handleExport("xlsx")}
                    className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-[6px] bg-[#111111] px-3.5 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#333333] disabled:opacity-50"
                  >
                    <DownloadIcon className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {exportingFormat === "xlsx" ? "Mengunduh..." : "Excel"}
                    </span>
                  </button>
                </AdminTooltip>
              </>
            ) : null}
          </>
        }
      />

      {canReadAnalytics ? (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF] px-4 py-3">
          <div>
            <p className="text-xs font-medium text-[#111111]">
              Periode Analitik
            </p>
            <p className="text-[11px] text-[#6B6A66]">
              Rentang statistik pendaftar &amp; verifikasi
            </p>
          </div>
          <div
            role="group"
            aria-label="Filter periode analitik"
            className="inline-flex h-9 items-center rounded-[7px] border border-[#E6E5E0] bg-[#F5F5F3] p-0.5"
          >
            {PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  if (opt.value !== period) {
                    setIsLoading(true);
                    setPeriod(opt.value);
                  }
                }}
                className={`inline-flex h-full items-center whitespace-nowrap rounded-[5px] px-3 font-mono text-[11px] font-medium transition-colors ${
                  period === opt.value
                    ? "bg-[#111111] text-[#FFFFFF]"
                    : "text-[#787774] hover:text-[#111111]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {!canExport ? (
        <div className="rounded-[8px] border border-[#EAEAEA] bg-[#F7F6F3] px-4 py-2.5 text-xs text-[#787774]">
          Peran Anda tidak memiliki izin{" "}
          <span className="font-mono">export.data</span> untuk mengunduh berkas
          CSV atau Excel.
        </div>
      ) : null}

      {exportError ? (
        <div className="rounded-[8px] border border-[#9F2F2D]/20 bg-[#FDEBEC] px-4 py-2.5 text-xs text-[#9F2F2D]">
          {exportError}
        </div>
      ) : null}

      {error ? <AdminErrorState message={error} onRetry={reload} /> : null}

      {!canReadAnalytics ? (
        <section className="rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF] p-6">
          <p className="font-sans text-base font-semibold tracking-[-0.015em] text-[#111111]">
            Ekspor Data Alumni Siap Digunakan
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-[#6B6A66]">
            Akun Anda memiliki izin <span className="font-mono">export.data</span>{" "}
            untuk mengunduh rekap data alumni dalam format CSV maupun Excel
            (.xlsx) melalui tombol di kanan atas. Visualisasi grafik analitik
            memerlukan izin <span className="font-mono">analytics.read</span>.
          </p>
        </section>
      ) : (
        <>
          {/* Unified 4-Column Hairline Metric Strip */}
          <section className="grid grid-cols-2 divide-x divide-y divide-[#EFEFED] overflow-hidden rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF] lg:grid-cols-4 lg:divide-y-0">
            {isLoading && !analytics
              ? Array.from({ length: 4 }).map((_, idx) => (
                  <div key={idx} className="p-5">
                    <div className="h-3 w-24 animate-pulse rounded-[4px] bg-[#F5F5F3]" />
                    <div className="mt-3 h-7 w-14 animate-pulse rounded-[4px] bg-[#F5F5F3]" />
                  </div>
                ))
              : [
                  {
                    label: "Pendaftar di Periode",
                    value: analytics?.totalRegistrationsInPeriod ?? 0,
                    dotClass: "bg-[#2563EB]",
                  },
                  {
                    label: "Disetujui di Periode",
                    value: analytics?.approvedInPeriod ?? 0,
                    dotClass: "bg-[#16A34A]",
                  },
                  {
                    label: "Ditolak di Periode",
                    value: analytics?.rejectedInPeriod ?? 0,
                    dotClass: "bg-[#DC2626]",
                  },
                  {
                    label: "Total Antrean Menunggu",
                    value: analytics?.pendingTotal ?? 0,
                    dotClass: "bg-[#D97706]",
                  },
                ].map((kpi) => (
                  <div key={kpi.label} className="p-5">
                    <p className="flex items-center gap-1.5 text-[11px] font-medium text-[#6B6A66]">
                      <span
                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${kpi.dotClass}`}
                      />
                      <span className="truncate">{kpi.label}</span>
                    </p>
                    <p className="mt-2 font-sans text-[26px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-[#111111]">
                      {kpi.value}
                    </p>
                  </div>
                ))}
          </section>

          {/* Period Trend Chart */}
          <section className="rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF] p-5 sm:p-6">
            <div className="mb-4 border-b border-[#E6E5E0] pb-3.5">
              <h2 className="font-sans text-[15px] font-semibold tracking-[-0.015em] text-[#111111]">
                Grafik Pendaftaran Periode (
                {PERIOD_OPTIONS.find((p) => p.value === period)?.label})
              </h2>
              <p className="mt-0.5 text-xs text-[#6B6A66]">
                Arahkan kursor pada batang grafik untuk melihat rincian jumlah
                disetujui dan ditolak
              </p>
            </div>
            {isLoading && !analytics ? (
              <div className="h-56 animate-pulse rounded-[8px] bg-[#F5F5F3]" />
            ) : (
              <AdminSvgTrendChart points={seriesPoints} />
            )}
          </section>

          {/* 3 Breakdown Panels */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF] p-5 sm:p-6">
              <h3 className="font-sans text-[15px] font-semibold tracking-[-0.015em] text-[#111111]">
                Status Verifikasi Alumni
              </h3>
              <p className="mb-4 mt-0.5 text-xs text-[#6B6A66]">
                Proporsi status seluruh alumni terdaftar
              </p>
              {isLoading && !analytics ? (
                <div className="h-36 animate-pulse rounded-[8px] bg-[#F5F5F3]" />
              ) : (
                <AdminDistributionBars items={statusItems} />
              )}
            </div>

            <div className="rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF] p-5 sm:p-6">
              <h3 className="font-sans text-[15px] font-semibold tracking-[-0.015em] text-[#111111]">
                Distribusi Program Studi
              </h3>
              <p className="mb-4 mt-0.5 text-xs text-[#6B6A66]">
                Sebaran alumni berdasarkan program studi
              </p>
              {isLoading && !analytics ? (
                <div className="h-36 animate-pulse rounded-[8px] bg-[#F5F5F3]" />
              ) : (
                <AdminDistributionBars items={studyProgramItems} />
              )}
            </div>

            <div className="rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF] p-5 sm:p-6">
              <h3 className="font-sans text-[15px] font-semibold tracking-[-0.015em] text-[#111111]">
                Distribusi Tahun Lulus
              </h3>
              <p className="mb-4 mt-0.5 text-xs text-[#6B6A66]">
                Rekapitulasi alumni menurut tahun kelulusan
              </p>
              {isLoading && !analytics ? (
                <div className="h-36 animate-pulse rounded-[8px] bg-[#F5F5F3]" />
              ) : (
                <AdminDistributionBars
                  items={gradYearItems}
                  emptyLabel="Belum ada alumni dengan data tahun lulus."
                />
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
