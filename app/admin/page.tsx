"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminPageHeader,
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
          eyebrow="Console Admin"
          title={`Selamat datang, ${user?.fullName ?? "Administrator"}`}
          description="Ringkasan analitik memerlukan izin analytics.read. Gunakan pintasan di bawah ini untuk membuka modul yang tersedia bagi hak akses akun Anda."
        />

        <section className="rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAEAEA] pb-4">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#787774]">
                Profil Hak Akses Aktif
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.04em] ${roleMeta.badgeClass}`}
                >
                  {roleMeta.label}
                </span>
                <span className="font-mono text-xs text-[#111111]">
                  {activePermissionCount} izin aktif
                </span>
              </div>
            </div>
          </div>

          {accessiblePages.length === 0 ? (
            <p className="mt-4 text-xs text-[#787774]">
              Belum ada modul admin tambahan yang diaktifkan untuk akun ini.
            </p>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {accessiblePages.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex flex-col justify-between rounded-[8px] border border-[#EAEAEA] bg-[#FBFBFA] p-4 transition-colors hover:border-[#111111]/30 hover:bg-[#F7F6F3]"
                >
                  <div>
                    <p className="text-xs font-medium text-[#111111]">
                      {item.label}
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#787774]">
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

  const kpiCards = [
    {
      label: "Alumni Terdaftar",
      value: metrics.totalAlumni ?? 0,
      sub: `${metrics.totalThreads ?? 0} utas · ${metrics.totalEvents ?? 0} acara`,
      valueClass: "text-[#111111]",
    },
    {
      label: "Pendaftar Baru",
      value: metrics.newRegistrations ?? 0,
      sub: `Periode ${PERIOD_OPTIONS.find((p) => p.value === period)?.label ?? period}`,
      valueClass: "text-[#1F6C9F]",
    },
    {
      label: "Menunggu Verifikasi",
      value: pendingCounts.registrations,
      sub: `${metrics.pendingVerifications ?? 0} pending · ${metrics.underReviewCount ?? 0} ditinjau · ${metrics.needsRevisionCount ?? 0} revisi`,
      valueClass: "text-[#956400]",
    },
    {
      label: "Terverifikasi",
      value: metrics.verifiedAlumni ?? 0,
      sub: "Lolos registri atau verifikasi KTM",
      valueClass: "text-[#346538]",
    },
    {
      label: "Ditolak",
      value: metrics.rejectedAlumni ?? 0,
      sub: "Membutuhkan peninjauan ulang / ditolak",
      valueClass: "text-[#9F2F2D]",
    },
    {
      label: "Total Alumni Aktif",
      value: metrics.activeAlumni ?? 0,
      sub: `${metrics.inactiveAccounts ?? 0} nonaktif · ${metrics.suspendedAccounts ?? 0} ditangguhkan`,
      valueClass: "text-[#111111]",
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <AdminPageHeader
        eyebrow="Executive Overview"
        title="Ringkasan Tata Kelola Alumni"
        description="Pantau tren pendaftaran alumni baru, status verifikasi berkas, antrean moderasi yang membutuhkan keputusan, serta jejak audit aktivitas admin."
        actions={
          <>
            <div
              role="group"
              aria-label="Pilih rentang waktu statistik"
              className="inline-flex rounded-[8px] border border-[#EAEAEA] bg-[#FFFFFF] p-1"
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
                  className={`rounded-[6px] px-3 py-1.5 font-mono text-[11px] font-medium transition-colors ${period === opt.value
                    ? "bg-[#111111] text-[#FFFFFF]"
                    : "text-[#787774] hover:text-[#111111]"
                    }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={reload}
              className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 text-xs font-medium text-[#2F3437] transition-colors hover:bg-[#F7F6F3] hover:text-[#111111]"
            >
              <RefreshIcon className="h-3.5 w-3.5" />
              <span>Segarkan</span>
            </button>
          </>
        }
      />

      {error ? <AdminErrorState message={error} onRetry={reload} /> : null}

      {/* 6 KPI Cards */}
      <section
        aria-label="Indikator kinerja utama alumni"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
      >
        {isLoading && !overview
          ? Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 animate-pulse rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF]"
            />
          ))
          : kpiCards.map((card) => (
            <div
              key={card.label}
              className="bento-card rounded-[10px] p-5"
            >
              <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#787774]">
                {card.label}
              </p>
              <p
                className={`mt-2 font-mono text-3xl font-medium tracking-tight ${card.valueClass}`}
              >
                {card.value}
              </p>
              <p className="mt-1.5 truncate font-mono text-[11px] text-[#787774]">
                {card.sub}
              </p>
            </div>
          ))}
      </section>

      {/* Main Grid: Trend Chart + Action Queue */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF] p-5 sm:p-6 lg:col-span-8">
          <div className="mb-4 flex flex-col justify-between gap-2 border-b border-[#EAEAEA] pb-3.5 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-serif text-lg font-normal text-[#111111]">
                Tren Pendaftaran Alumni
              </h2>
              <p className="font-mono text-[11px] text-[#787774]">
                Jumlah akun pendaftar alumni berdasarkan periode terpilih
              </p>
            </div>
            {hasPermission("analytics.read") ? (
              <Link
                href="/admin/reports"
                className="inline-flex items-center gap-1 font-mono text-[11px] text-[#111111] hover:underline"
              >
                <span>Analitik Lengkap</span>
                <ArrowRightIcon className="h-3 w-3" />
              </Link>
            ) : null}
          </div>

          {isLoading && !overview ? (
            <div className="h-56 animate-pulse rounded-[8px] bg-[#F7F6F3]" />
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
        <div className="flex flex-col justify-between rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF] p-5 sm:p-6 lg:col-span-4">
          <div>
            <h2 className="font-serif text-lg font-normal text-[#111111]">
              Antrean Membutuhkan Tindakan
            </h2>
            <p className="mt-0.5 font-mono text-[11px] text-[#787774]">
              Prioritas tinjauan lintas modul
            </p>

            <div className="mt-4 space-y-2.5">
              {hasPermission("registrations.read") ? (
                <Link
                  href="/admin/registrations"
                  className="flex items-center justify-between rounded-[8px] border border-[#EAEAEA] bg-[#FBFBFA] px-3.5 py-3 transition-colors hover:border-[#111111]/30 hover:bg-[#F7F6F3]"
                >
                  <div>
                    <p className="text-xs font-medium text-[#111111]">
                      Verifikasi Pendaftaran
                    </p>
                    <p className="text-[11px] text-[#787774]">
                      Pending, ditinjau, atau revisi KTM
                    </p>
                  </div>
                  <span className="rounded-full bg-[#FBF3DB] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#956400]">
                    {pendingCounts.registrations}
                  </span>
                </Link>
              ) : null}

              {hasPermission("requests.read") || hasPermission("content.manage") ? (
                <Link
                  href="/admin/requests"
                  className="flex items-center justify-between rounded-[8px] border border-[#EAEAEA] bg-[#FBFBFA] px-3.5 py-3 transition-colors hover:border-[#111111]/30 hover:bg-[#F7F6F3]"
                >
                  <div>
                    <p className="text-xs font-medium text-[#111111]">
                      Pengajuan &amp; Moderasi Loker
                    </p>
                    <p className="text-[11px] text-[#787774]">
                      {pendingCounts.changeRequests} perubahan data &middot;{" "}
                      {pendingCounts.pendingJobs} lowongan
                    </p>
                  </div>
                  <span className="rounded-full bg-[#E1F3FE] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#1F6C9F]">
                    {pendingCounts.changeRequests + pendingCounts.pendingJobs}
                  </span>
                </Link>
              ) : null}

              {hasPermission("reports.read") ? (
                <Link
                  href="/admin/feedback"
                  className="flex items-center justify-between rounded-[8px] border border-[#EAEAEA] bg-[#FBFBFA] px-3.5 py-3 transition-colors hover:border-[#111111]/30 hover:bg-[#F7F6F3]"
                >
                  <div>
                    <p className="text-xs font-medium text-[#111111]">
                      Masukan &amp; Laporan
                    </p>
                    <p className="text-[11px] text-[#787774]">
                      Laporan terbuka &amp; investigasi
                    </p>
                  </div>
                  <span className="rounded-full bg-[#FDEBEC] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#9F2F2D]">
                    {pendingCounts.openReports}
                  </span>
                </Link>
              ) : null}
            </div>
          </div>

          {/* Preview of top pending registrations */}
          {hasPermission("registrations.read") && pendingQueue.length > 0 ? (
            <div className="mt-5 border-t border-[#EAEAEA] pt-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#787774]">
                Pendaftar Terbaru Menunggu
              </p>
              <ul className="mt-2.5 space-y-2">
                {pendingQueue.slice(0, 4).map((item) => {
                  const vMeta = getVerificationMeta(
                    item.verificationStatus,
                    item.isVerified,
                  );
                  return (
                    <li key={item.id}>
                      <Link
                        href={`/admin/registrations?userId=${item.id}`}
                        className="flex items-center justify-between gap-2 rounded-[6px] px-2 py-1.5 text-xs transition-colors hover:bg-[#F7F6F3]"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-[#111111]">
                            {item.fullName}
                          </p>
                          <p className="truncate font-mono text-[10px] text-[#787774]">
                            {item.nim} &middot; {item.studyProgram}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.04em] ${vMeta.badgeClass}`}
                        >
                          {vMeta.label}
                        </span>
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
      <section className="rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF] p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-2 border-b border-[#EAEAEA] pb-3.5 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-serif text-lg font-normal text-[#111111]">
              Aktivitas Audit Terbaru
            </h2>
            <p className="font-mono text-[11px] text-[#787774]">
              Catatan perubahan status, moderasi, dan tindakan administrator
            </p>
          </div>
          {hasPermission("audit.read") ? (
            <Link
              href="/admin/audit"
              className="inline-flex items-center gap-1 font-mono text-[11px] text-[#111111] hover:underline"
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
                className="h-10 animate-pulse rounded-[6px] bg-[#F7F6F3]"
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
          <div className="mt-3 divide-y divide-[#EAEAEA]">
            {recentAudits.map((log) => {
              const actorRoleMeta = getRoleMeta(log.actorRole);
              return (
                <div
                  key={log.id}
                  className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[#F7F6F3] px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.04em] text-[#2F3437]">
                        {log.action}
                      </span>
                      {log.actorEmail ? (
                        <span className="font-mono text-[11px] text-[#787774]">
                          {log.actorEmail}
                        </span>
                      ) : null}
                      {log.actorRole ? (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.04em] ${actorRoleMeta.badgeClass}`}
                        >
                          {actorRoleMeta.shortLabel}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-[#111111]">{log.summary}</p>
                  </div>

                  <span
                    title={formatDateTimeId(log.createdAt)}
                    className="shrink-0 font-mono text-[11px] text-[#787774]"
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
