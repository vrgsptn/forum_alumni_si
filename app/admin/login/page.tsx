import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { AdminLoginForm } from "@/components/admin/admin-login-form";
import { ThemeToggle } from "@/components/ui/theme-provider";

export const metadata: Metadata = {
  title: "Masuk Administrator — Forum Alumni SI Universitas Widyatama",
  description:
    "Portal autentikasi khusus administrator untuk pengelolaan verifikasi alumni, tata kelola akun, moderasi, dan analitik Forum Alumni SI Universitas Widyatama.",
};

const ADMIN_ROLE_LIST = [
  {
    role: "Super Admin",
    scope: "Kontrol penuh RBAC, manajemen admin, master data, & audit log.",
  },
  {
    role: "Verifikator",
    scope: "Tinjauan pendaftaran 5 tahap, dokumen KTM, & pangkalan akademik.",
  },
  {
    role: "Operator",
    scope: "Pengelolaan user aktif/suspend, moderasi lowongan, acara, & laporan.",
  },
  {
    role: "Viewer",
    scope: "Pemantauan analitik alumni, audit trail, & ekspor laporan CSV/XLSX.",
  },
];

export default function AdminLoginPage() {
  return (
    <div className="min-h-screen bg-[#FBFBFA] text-[#111111]">
      <div className="mx-auto grid min-h-screen max-w-[1440px] lg:grid-cols-12">
        {/* Left Warm Obsidian Authority Panel */}
        <aside className="hidden flex-col justify-between border-r border-[#262624] bg-[#141413] px-12 py-12 text-[#FBFBFA] lg:col-span-6 lg:flex xl:px-14">
          <div className="space-y-8">
            <div className="flex items-center justify-between">
              <Link
                href="/"
                prefetch={false}
                className="inline-flex items-center gap-3 transition-opacity hover:opacity-85"
              >
                <Image
                  src="/images/logo-widyatama.png"
                  alt="Logo Universitas Widyatama"
                  width={40}
                  height={40}
                  className="h-10 w-10 shrink-0 object-contain"
                  priority
                />
                <div className="flex flex-col leading-none">
                  <span className="text-sm font-semibold tracking-tight text-[#FBFBFA]">
                    Console Admin
                  </span>
                  <span className="mt-1 text-[11px] text-[#8E8D88]">
                    Forum Alumni SI Widyatama
                  </span>
                </div>
              </Link>

              <span className="rounded-[6px] border border-[#2E2E2B] bg-[#1C1C1A] px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-[#C8C7C2]">
                Tata Kelola RBAC
              </span>
            </div>

            <div className="max-w-lg space-y-3.5 pt-4">
              <p className="text-xs font-medium text-[#A1A09A]">
                Portal Administrator &mdash; Forum Alumni SI Universitas Widyatama
              </p>
              <h1 className="font-sans text-[32px] font-semibold leading-[1.15] tracking-[-0.03em] text-[#FFFFFF] xl:text-[36px]">
                Pusat tata kelola verifikasi, direktori, dan keamanan komunitas
                alumni.
              </h1>
              <p className="text-sm leading-[1.65] text-[#A1A09A]">
                Akses konsol administratif terpisah dengan pemisahan wewenang
                berbasis peran, pencatatan audit log menyeluruh, serta tinjauan
                dokumen akademik alumni.
              </p>
            </div>

            <div className="max-w-lg divide-y divide-[#262624] border-y border-[#262624]">
              {ADMIN_ROLE_LIST.map((item) => (
                <div
                  key={item.role}
                  className="flex flex-col gap-1 py-3.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6"
                >
                  <span className="w-28 shrink-0 text-xs font-medium text-[#FBFBFA]">
                    {item.role}
                  </span>
                  <p className="flex-1 text-xs leading-relaxed text-[#A1A09A]">
                    {item.scope}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <footer className="flex items-center justify-between border-t border-[#262624] pt-6 text-xs text-[#8E8D88]">
            <span>Universitas Widyatama &middot; Program Studi SI</span>
            <span className="font-mono text-[11px]">
              Audit Trail &amp; CSRF Protected
            </span>
          </footer>
        </aside>

        {/* Right Login Form Panel */}
        <main className="flex min-h-screen flex-col justify-between bg-[#FFFFFF] px-6 py-8 sm:px-10 lg:col-span-6 lg:px-16 lg:py-12">
          <div className="flex items-center justify-between border-b border-[#E6E5E0] pb-5 lg:hidden">
            <div className="flex items-center gap-2.5">
              <Image
                src="/images/logo-widyatama.png"
                alt="Logo Universitas Widyatama"
                width={36}
                height={36}
                className="h-9 w-9 shrink-0 object-contain"
                priority
              />
              <div className="flex flex-col leading-none">
                <span className="text-sm font-semibold tracking-tight text-[#111111]">
                  Console Admin
                </span>
                <span className="mt-0.5 text-[11px] text-[#6B6A66]">
                  Forum Alumni SI
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-[6px] border border-[#E6E5E0] bg-[#F5F5F3] px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.05em] text-[#111111]">
                Admin
              </span>
              <ThemeToggle />
            </div>
          </div>

          <div className="hidden items-center justify-end lg:flex">
            <ThemeToggle />
          </div>

          <div className="mx-auto my-auto w-full max-w-[420px] py-10">
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#6B6A66]">
                Otorisasi Terbatas
              </p>
              <h2 className="font-sans text-[26px] font-semibold leading-[1.15] tracking-[-0.025em] text-[#111111] sm:text-[28px]">
                Masuk ke Console Admin
              </h2>
              <p className="text-sm leading-[1.6] text-[#6B6A66]">
                Portal Administrator &mdash; Forum Alumni SI Universitas
                Widyatama. Gunakan kredensial admin resmi Anda.
              </p>
            </div>

            <div className="mt-8">
              <Suspense fallback={null}>
                <AdminLoginForm />
              </Suspense>
            </div>
          </div>

          <footer className="flex flex-col items-start justify-between gap-2 border-t border-[#E6E5E0] pt-5 text-xs text-[#6B6A66] sm:flex-row sm:items-center">
            <span>Panel Tata Kelola Administrator</span>
            <span className="font-mono text-[11px]">
              Hanya untuk Pengurus Terotorisasi
            </span>
          </footer>
        </main>
      </div>
    </div>
  );
}
