"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AcademicRegistryTab } from "@/components/admin/academic-registry-tab";
import { MasterUsersTab } from "@/components/admin/master-users-tab";
import { VerificationQueueTab } from "@/components/admin/verification-queue-tab";
import {
  ArrowLeftIcon,
  ShieldCheckIcon,
} from "@/components/home/forum-icons";
import { PageFooter } from "@/components/home/page-footer";
import { TopNavbar } from "@/components/home/top-navbar";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { getErrorMessage } from "@/lib/formatters";
import type { AdminStats } from "@/types/forum";

type AdminTab = "verifications" | "users" | "registry";

type AdminStatsPayload = AdminStats & {
  pendingVerifications?: number;
  totalStudents?: number;
};

export default function AdminDashboardPage() {
  const { user, isLoading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>("verifications");
  const [stats, setStats] = useState<AdminStatsPayload | null>(null);
  const [statsError, setStatsError] = useState<string | null>(null);

  const [statsReloadTick, setStatsReloadTick] = useState(0);

  const isAdmin = user?.role === "ADMIN";

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;

    apiFetch<AdminStats>("/api/admin/stats")
      .then((data) => {
        if (cancelled) return;
        setStats(data);
        setStatsError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setStatsError(getErrorMessage(err, "Gagal memuat statistik admin."));
      });

    return () => {
      cancelled = true;
    };
  }, [isAdmin, statsReloadTick]);

  const reloadStats = useCallback(() => {
    setStatsReloadTick((n) => n + 1);
  }, []);

  if (!authLoading && !isAdmin) {
    return (
      <div className="min-h-screen bg-[#FBFBFA] text-[#111111]">
        <TopNavbar activeNav="beranda" />
        <main className="mx-auto max-w-2xl px-5 py-20 text-center sm:px-8">
          <div className="bento-card rounded-[12px] p-10">
            <span className="inline-block rounded-full bg-[#FDEBEC] px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#9F2F2D]">
              403 &middot; Akses Terbatas
            </span>
            <h1 className="mt-4 font-serif text-3xl font-normal text-[#111111]">
              Halaman Khusus Administrator
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-[#787774]">
              Akun Anda tidak memiliki hak akses administrator untuk mengelola
              verifikasi atau master data alumni.
            </p>
            <Link
              href="/"
              className="mt-6 inline-flex items-center gap-2 rounded-[6px] bg-[#111111] px-4 py-2.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#333333]"
            >
              <ArrowLeftIcon className="h-3.5 w-3.5" />
              <span>Kembali ke Beranda</span>
            </Link>
          </div>
        </main>
        <PageFooter />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FBFBFA] text-[#111111]">
      <TopNavbar activeNav="admin" />

      <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
        <section className="border-b border-[#EAEAEA] pb-8">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E1F3FE] px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.05em] text-[#1F6C9F]">
              <ShieldCheckIcon className="h-3 w-3" />
              <span>Panel Administrator</span>
            </span>
          </div>
          <h1 className="mt-3 font-serif text-[32px] font-normal leading-[1.12] tracking-[-0.03em] text-[#111111] sm:text-[40px]">
            Tata Kelola &amp; Master Data Alumni
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm leading-[1.65] text-[#787774]">
            Tinjau pengajuan verifikasi KTM mahasiswa dan alumni, kelola master
            data pengguna, perbarui data induk NIM, serta ekspor laporan.
          </p>
        </section>

        {/* 4-Card Metrics */}
        <section
          aria-label="Ringkasan statistik forum"
          className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="bento-card rounded-[10px] p-5">
            <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#787774]">
              Total Pengguna
            </p>
            <p className="mt-2 font-serif text-3xl text-[#111111]">
              {stats ? stats.totalUsers : "—"}
            </p>
            <p className="mt-1 font-mono text-[11px] text-[#787774]">
              Alumni {stats?.totalAlumni ?? 0} &middot; Mahasiswa{" "}
              {stats?.activeStudents ?? stats?.totalStudents ?? 0}
            </p>
          </div>

          <div className="bento-card rounded-[10px] p-5">
            <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#787774]">
              Terverifikasi
            </p>
            <p className="mt-2 font-serif text-3xl text-[#346538]">
              {stats ? stats.verifiedUsers : "—"}
            </p>
            <p className="mt-1 font-mono text-[11px] text-[#787774]">
              Lolos registri atau tinjauan KTM
            </p>
          </div>

          <div className="bento-card rounded-[10px] p-5">
            <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#787774]">
              Menunggu Verifikasi
            </p>
            <p className="mt-2 font-serif text-3xl text-[#956400]">
              {stats
                ? (stats.pendingReviewUsers ?? stats.pendingVerifications ?? 0)
                : "—"}
            </p>
            <p className="mt-1 font-mono text-[11px] text-[#787774]">
              Belum verifikasi: {stats?.unverifiedUsers ?? 0}
            </p>
          </div>

          <div className="bento-card rounded-[10px] p-5">
            <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#787774]">
              Aktivitas Komunitas
            </p>
            <p className="mt-2 font-serif text-3xl text-[#111111]">
              {stats ? stats.totalThreads : "—"}
            </p>
            <p className="mt-1 font-mono text-[11px] text-[#787774]">
              Utas &middot; {stats?.totalJobs ?? 0} Lowongan &middot;{" "}
              {stats?.totalEvents ?? 0} Acara
            </p>
          </div>
        </section>

        {statsError ? (
          <div className="mt-4 rounded-[8px] border border-[#9F2F2D]/15 bg-[#FDEBEC] px-4 py-2.5 text-xs text-[#9F2F2D]">
            {statsError}
          </div>
        ) : null}

        {/* Admin Tabs */}
        <div
          role="tablist"
          aria-label="Menu administrator"
          className="mt-8 inline-flex flex-wrap gap-1 rounded-[8px] border border-[#EAEAEA] bg-[#F7F6F3] p-1"
        >
          {[
            { id: "verifications", label: "Antrean Verifikasi" },
            { id: "users", label: "Master Data Alumni" },
            { id: "registry", label: "Data Induk Akademik" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id as AdminTab)}
              className={`rounded-[6px] px-4 py-2 text-xs font-medium transition-colors ${
                activeTab === tab.id
                  ? "bg-[#FFFFFF] text-[#111111]"
                  : "text-[#787774] hover:text-[#111111]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="mt-6">
          {authLoading ? (
            <div className="h-64 animate-pulse rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF]" />
          ) : activeTab === "verifications" ? (
            <VerificationQueueTab onStatsChanged={reloadStats} />
          ) : activeTab === "users" ? (
            <MasterUsersTab
              currentUserId={user?.id}
              onStatsChanged={reloadStats}
            />
          ) : (
            <AcademicRegistryTab />
          )}
        </div>
      </main>

      <PageFooter />
    </div>
  );
}
