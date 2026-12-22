"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminIconButton,
  AdminPageHeader,
  AdminStatusDot,
  AdminSvgTrendChart,
} from "@/components/admin/admin-ui";
import {
  ArrowRightIcon,
  RefreshIcon,
} from "@/components/home/forum-icons";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import {
  formatDateTimeId,
  formatRelativeTime,
  getErrorMessage,
  getRoleMeta,
  getVerificationMeta,
} from "@/lib/formatters";
import type { AdminOverviewData } from "@/types/forum";

type OverviewPeriod = "7d" | "30d" | "90d" | "12m";

const PERIOD_OPTIONS: Array<{ value: OverviewPeriod; label: string }> = [
  { value: "7d", label: "7 Hari" },
  { value: "30d", label: "30 Hari" },
  { value: "90d", label: "90 Hari" },
  { value: "12m", label: "12 Bulan" },
];

export default function AdminOverviewPage() {
  const { user, hasPermission, isLoading: authLoading } = useAuth();
  const [period, setPeriod] = useState<OverviewPeriod>("30d");
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const canReadAnalytics = hasPermission("analytics.read");

  useEffect(() => {
    if (authLoading || !canReadAnalytics) {
      return;
    }

    let cancelled = false;
    apiFetch<AdminOverviewData>(`/api/admin/overview?period=${period}`)
      .then((data) => {
        if (cancelled) return;
        setOverview(data);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(getErrorMessage(err, "Gagal memuat ringkasan eksekutif admin."));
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

  if (!authLoading && !canReadAnalytics) {
    const roleMeta = getRoleMeta(user?.role);
    const activePermissionCount = user?.permissions?.length ?? 0;
    const accessiblePages = [
      {
        href: "/admin/registrations",
        label: "Pendaftaran Alumni",
        desc: "Tinjau antrean verifikasi pendaftaran dan dokumen KTM.",
        allowed: hasPermission("registrations.read"),
      },
      {
        href: "/admin/users",
        label: "Data Alumni & User",
        desc: "Kelola profil alumni, status akun, dan penyesuaian izin.",
        allowed: hasPermission("users.read"),
      },
      {
        href: "/admin/requests",
        label: "Pengajuan & Moderasi",
        desc: "Tinjau pengajuan perubahan data dan moderasi lowongan.",
        allowed:
          hasPermission("requests.read") || hasPermission("content.manage"),
      },
      {
        href: "/admin/feedback",
        label: "Masukan & Laporan",
        desc: "Tindak lanjuti masukan dan laporan komunitas.",
        allowed: hasPermission("reports.read"),
      },
      {
        href: "/admin/content",
        label: "Konten & Acara",
        desc: "Kelola pengumuman, acara RSVP, dan data induk akademik.",
        allowed:
          hasPermission("content.manage") || hasPermission("registry.read"),
      },
      {
        href: "/admin/admins",
        label: "Admin & RBAC",
        desc: "Kelola akun administrator dan matriks hak akses.",
        allowed:
          hasPermission("admins.manage") || hasPermission("permissions.manage"),
      },
      {
        href: "/admin/reports",
        label: "Laporan & Ekspor",
        desc: "Unduh laporan data alumni dalam format CSV atau Excel.",
        allowed: hasPermission("export.data"),
      },
      {
        href: "/admin/audit",
        label: "Audit Log",
        desc: "Telusuri catatan aktivitas administratif sistem.",
        allowed: hasPermission("audit.read"),
      },
    ].filter((item) => item.allowed);

    return (
      <div className="mx-auto max-w-5xl space-y-6">
        <AdminPageHeader
          title={`Selamat datang, ${user?.fullName ?? "Administrator"}`}
          description="Ringkasan analitik memerlukan izin analytics.read. Gunakan pintasan di bawah ini untuk membuka modul yang tersedia bagi hak akses akun Anda."
        />

        <section className="rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E5E0] pb-4">
            <div>
              <p className="font-sans text-xs font-medium text-[#6B6A66]">
                Profil Hak Akses Aktif
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center whitespace-nowrap rounded-[5px] px-2 py-0.5 text-[11px] font-medium ${roleMeta.badgeClass}`}
                >
                  {roleMeta.label}
                </span>
                <span className="font-mono text-xs tabular-nums text-[#111111]">
                  {activePermissionCount} izin aktif
                </span>
              </div>
            </div>
          </div>

          {accessiblePages.length === 0 ? (
            <p className="mt-4 text-xs text-[#6B6A66]">
              Belum ada modul admin tambahan yang diaktifkan untuk akun ini.
            </p>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {accessiblePages.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex flex-col justify-between rounded-[8px] border border-[#E6E5E0] bg-[#FBFBFA] p-4 transition-colors hover:border-[#111111]/25 hover:bg-[#F5F5F3] dark:hover:border-[#F3F3F0]/30"
                >
                  <div>
                    <p className="text-xs font-semibold text-[#111111]">
                      {item.label}
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#6B6A66]">
                      {item.desc}
                    </p>
                  </div>
                  <span className="mt-3 inline-flex items-center gap-1 font-mono text-[11px] text-[#111111]">
                    <span>Buka Modul</span>
                    <ArrowRightIcon className="h-3 w-3" />
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    );
  }

  const metrics = overview?.metrics ?? {};
  const pendingCounts = overview?.pendingCounts ?? {
    registrations: 0,
    changeRequests: 0,
    openReports: 0,
    pendingJobs: 0,
  };
  const registrationTrend = overview?.registrationTrend ?? [];
  const pendingQueue = overview?.pendingQueue ?? [];
  const recentAudits = overview?.recentAudits ?? [];

  const periodLabel =
    PERIOD_OPTIONS.find((p) => p.value === period)?.label ?? period;

  const kpiCards = [
    {
      label: "Alumni Terdaftar",
      value: metrics.totalAlumni ?? 0,
      sub: `${metrics.totalThreads ?? 0} utas · ${metrics.totalEvents ?? 0} acara`,
      dotClass: "",
    },
    {
      label: "Pendaftar Baru",
      value: metrics.newRegistrations ?? 0,
      sub: `Rentang ${periodLabel}`,
      dotClass: "bg-[#2563EB]",
    },
    {
      label: "Menunggu Verifikasi",
      value: pendingCounts.registrations,
      sub: `${metrics.pendingVerifications ?? 0} baru · ${metrics.underReviewCount ?? 0} tinjau · ${metrics.needsRevisionCount ?? 0} revisi`,
      dotClass: "bg-[#D97706]",
    },
    {
      label: "Terverifikasi",
      value: metrics.verifiedAlumni ?? 0,
      sub: "Registri / KTM",
      dotClass: "bg-[#16A34A]",
    },
    {
      label: "Ditolak",
      value: metrics.rejectedAlumni ?? 0,
      sub: "Perlu tinjau ulang",
      dotClass: "bg-[#DC2626]",
    },
    {
      label: "Total Alumni Aktif",
      value: metrics.activeAlumni ?? 0,
      sub: `${metrics.inactiveAccounts ?? 0} nonaktif · ${metrics.suspendedAccounts ?? 0} suspend`,
      dotClass: "",
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <AdminPageHeader
        title="Ringkasan Tata Kelola Alumni"
        description="Pantau tren pendaftaran alumni baru, status verifikasi berkas, antrean moderasi yang membutuhkan keputusan, serta jejak audit aktivitas admin."
        actions={
          <>
            <div
              role="group"
              aria-label="Pilih rentang waktu statistik"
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
                  className={`inline-flex h-full items-center whitespace-nowrap rounded-[5px] px-2.5 font-mono text-[11px] font-medium transition-colors ${period === opt.value
                    ? "bg-[#111111] text-[#FFFFFF]"
                    : "text-[#6B6A66] hover:text-[#111111]"
                    }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <AdminIconButton
              size="md"
              onClick={reload}
              label="Segarkan ringkasan"
              icon={<RefreshIcon className="h-3.5 w-3.5" />}
            />
          </>
        }
      />

      {error ? <AdminErrorState message={error} onRetry={reload} /> : null}

      {/* Unified 6-Column Architectural KPI Strip */}
      <section
        aria-label="Indikator kinerja utama alumni"
        className="grid grid-cols-2 divide-x divide-y divide-[#EFEFED] overflow-hidden rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF] md:grid-cols-3 md:divide-y-0 xl:grid-cols-6"
      >
        {isLoading && !overview
          ? Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="p-4 sm:p-5">
                <div className="h-3 w-20 animate-pulse rounded-[4px] bg-[#F5F5F3]" />
                <div className="mt-3 h-7 w-12 animate-pulse rounded-[4px] bg-[#F5F5F3]" />
                <div className="mt-2 h-2.5 w-24 animate-pulse rounded-[4px] bg-[#F5F5F3]" />
              </div>
            ))
          : kpiCards.map((card) => (
              <div key={card.label} className="p-4 sm:p-5">
                <p className="flex items-center gap-1.5 text-[11px] font-medium text-[#6B6A66]">
                  {card.dotClass ? (
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${card.dotClass}`}
                    />
                  ) : null}
                  <span className="truncate">{card.label}</span>
                </p>
                <p className="mt-2 font-sans text-[26px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-[#111111]">
                  {card.value}
                </p>
                <p className="mt-2 text-[11px] leading-snug tabular-nums text-[#6B6A66]">
                  {card.sub}
                </p>
              </div>
            ))}
      </section>

      {/* Main Grid: Trend Chart + Action Queue */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF] p-5 sm:p-6 lg:col-span-8">
          <div className="mb-4 flex flex-col justify-between gap-2 border-b border-[#E6E5E0] pb-3.5 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-sans text-[15px] font-semibold tracking-[-0.015em] text-[#111111]">
                Tren Pendaftaran Alumni
              </h2>
              <p className="mt-0.5 text-xs text-[#6B6A66]">
                Jumlah akun pendaftar alumni berdasarkan periode terpilih
              </p>
            </div>
            {hasPermission("analytics.read") ? (
              <Link
                href="/admin/reports"
                className="inline-flex items-center gap-1 font-mono text-[11px] text-[#2F3437] transition-colors hover:text-[#111111] hover:underline"
              >
                <span>Analitik Lengkap</span>
                <ArrowRightIcon className="h-3 w-3" />
              </Link>
            ) : null}
          </div>

          {isLoading && !overview ? (
            <div className="h-56 animate-pulse rounded-[8px] bg-[#F5F5F3]" />
          ) : (
            <AdminSvgTrendChart
              points={registrationTrend.map((item) => ({
                date: item.date,
                label: item.label,
                value: item.count,
              }))}
            />
          )}
        </div>

        {/* Antrean Membutuhkan Tindakan */}
        <div className="flex flex-col justify-between rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF] p-5 sm:p-6 lg:col-span-4">
          <div>
            <h2 className="font-sans text-[15px] font-semibold tracking-[-0.015em] text-[#111111]">
              Antrean Membutuhkan Tindakan
            </h2>
            <p className="mt-0.5 text-xs text-[#6B6A66]">
              Prioritas tinjauan lintas modul
            </p>

            <div className="mt-4 divide-y divide-[#EFEFED] overflow-hidden rounded-[8px] border border-[#E6E5E0]">
              {hasPermission("registrations.read") ? (
                <Link
                  href="/admin/registrations"
                  className="flex items-center justify-between bg-[#FFFFFF] px-3.5 py-3 transition-colors hover:bg-[#F5F5F3]"
                >
                  <div>
                    <p className="text-xs font-medium text-[#111111]">
                      Verifikasi Pendaftaran
                    </p>
                    <p className="text-[11px] text-[#6B6A66]">
                      Pending, ditinjau, atau revisi KTM
                    </p>
                  </div>
                  <span className="rounded-[5px] bg-[#FEF3C7] px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums text-[#92400E]">
                    {pendingCounts.registrations}
                  </span>
                </Link>
              ) : null}

              {hasPermission("requests.read") || hasPermission("content.manage") ? (
                <Link
                  href="/admin/requests"
                  className="flex items-center justify-between gap-3 bg-[#FFFFFF] px-3.5 py-3 transition-colors hover:bg-[#F5F5F3]"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#111111]">
                      Pengajuan &amp; Moderasi
                    </p>
                    <p className="text-[11px] leading-snug tabular-nums text-[#6B6A66]">
                      {pendingCounts.changeRequests} perubahan &middot;{" "}
                      {pendingCounts.pendingJobs} lowongan &middot;{" "}
                      {pendingCounts.pendingThreads ?? 0} utas &middot;{" "}
                      {pendingCounts.pendingEvents ?? 0} kegiatan
                    </p>
                  </div>
                  <span className="shrink-0 rounded-[5px] border border-[#E6E5E0] bg-[#F5F5F3] px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums text-[#111111]">
                    {pendingCounts.changeRequests +
                      pendingCounts.pendingJobs +
                      (pendingCounts.pendingThreads ?? 0) +
                      (pendingCounts.pendingEvents ?? 0)}
                  </span>
                </Link>
              ) : null}

              {hasPermission("reports.read") ? (
                <Link
                  href="/admin/feedback"
                  className="flex items-center justify-between bg-[#FFFFFF] px-3.5 py-3 transition-colors hover:bg-[#F5F5F3]"
                >
                  <div>
                    <p className="text-xs font-medium text-[#111111]">
                      Masukan &amp; Laporan
                    </p>
                    <p className="text-[11px] text-[#6B6A66]">
                      Laporan terbuka &amp; investigasi
                    </p>
                  </div>
                  <span className="rounded-[5px] bg-[#FDEBEC] px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums text-[#9F2F2D]">
                    {pendingCounts.openReports}
                  </span>
                </Link>
              ) : null}
            </div>
          </div>

          {/* Preview of top pending registrations */}
          {hasPermission("registrations.read") && pendingQueue.length > 0 ? (
            <div className="mt-5 border-t border-[#E6E5E0] pt-4">
              <p className="text-[11px] font-medium text-[#6B6A66]">
                Pendaftar Terbaru Menunggu
              </p>
              <ul className="mt-2.5 space-y-1.5">
                {pendingQueue.slice(0, 4).map((item) => {
                  const vMeta = getVerificationMeta(
                    item.verificationStatus,
                    item.isVerified,
                  );
                  return (
                    <li key={item.id}>
                      <Link
                        href={`/admin/registrations?userId=${item.id}`}
                        className="flex items-center justify-between gap-2 rounded-[6px] px-2 py-1.5 text-xs transition-colors hover:bg-[#F5F5F3]"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-[#111111]">
                            {item.fullName}
                          </p>
                          <p className="truncate font-mono text-[10px] text-[#6B6A66]">
                            {item.nim} &middot; {item.studyProgram}
                          </p>
                        </div>
                        <AdminStatusDot
                          label={vMeta.label}
                          dotClass={vMeta.dotClass}
                        />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
        </div>
      </section>

      {/* Recent Audit Activity */}
      <section className="rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF] p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-2 border-b border-[#E6E5E0] pb-3.5 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-sans text-[15px] font-semibold tracking-[-0.015em] text-[#111111]">
              Aktivitas Audit Terbaru
            </h2>
            <p className="mt-0.5 text-xs text-[#6B6A66]">
              Catatan perubahan status, moderasi, dan tindakan administrator
            </p>
          </div>
          {hasPermission("audit.read") ? (
            <Link
              href="/admin/audit"
              className="inline-flex items-center gap-1 font-mono text-[11px] text-[#2F3437] transition-colors hover:text-[#111111] hover:underline"
            >
              <span>Buka Audit Log Lengkap</span>
              <ArrowRightIcon className="h-3 w-3" />
            </Link>
          ) : null}
        </div>

        {isLoading && !overview ? (
          <div className="mt-4 space-y-2.5">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="h-10 animate-pulse rounded-[6px] bg-[#F5F5F3]"
              />
            ))}
          </div>
        ) : recentAudits.length === 0 ? (
          <div className="mt-4">
            <AdminEmptyState
              title="Belum ada log aktivitas tercatat"
              description="Aktivitas admin akan muncul di sini secara otomatis."
            />
          </div>
        ) : (
          <div className="mt-3 divide-y divide-[#EFEFED]">
            {recentAudits.map((log) => {
              const actorRoleMeta = getRoleMeta(log.actorRole);
              return (
                <div
                  key={log.id}
                  className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-[5px] border border-[#E6E5E0] bg-[#F5F5F3] px-2 py-0.5 font-mono text-[10px] font-medium text-[#2F3437]">
                        {log.action}
                      </span>
                      {log.actorEmail ? (
                        <span className="min-w-0 break-all font-mono text-[11px] text-[#6B6A66]">
                          {log.actorEmail}
                        </span>
                      ) : null}
                      {log.actorRole ? (
                        <span
                          className={`inline-flex items-center whitespace-nowrap rounded-[5px] px-2 py-0.5 text-[10px] font-medium ${actorRoleMeta.badgeClass}`}
                        >
                          {actorRoleMeta.shortLabel}
                        </span>
                      ) : null}
                    </div>
                    <p className="min-w-0 break-words [overflow-wrap:anywhere] text-xs text-[#111111]">
                      {log.summary}
                    </p>
                  </div>

                  <span
                    title={formatDateTimeId(log.createdAt)}
                    className="shrink-0 font-mono text-[11px] tabular-nums text-[#6B6A66]"
                  >
                    {formatRelativeTime(log.createdAt)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
