import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { AdminLoginForm } from "@/components/admin/admin-login-form";

export const metadata: Metadata = {
  title: "Masuk Administrator — Forum Alumni SI Universitas Widyatama",
  description:
    "Portal autentikasi khusus administrator untuk pengelolaan verifikasi alumni, tata kelola akun, moderasi, dan analitik Forum Alumni SI Universitas Widyatama.",
};

const ADMIN_ROLE_CARDS = [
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
        {/* Left Charcoal Console Authority Panel */}
        <aside className="hidden flex-col justify-between border-r border-[#2A2A28] bg-[#141413] px-12 py-12 text-[#FBFBFA] lg:col-span-6 lg:flex xl:px-14">
          <div className="space-y-8">
            <div className="flex items-center justify-between">
              <Link
                href="/"
                prefetch={false}
                className="inline-flex items-center gap-3 transition-opacity hover:opacity-85"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[6px] border border-[#2A2A28] bg-[#FFFFFF] p-0.5">
                  <Image
                    src="/images/logo-widyatama.png"
                    alt="Logo Universitas Widyatama"
                    width={40}
                    height={40}
                    className="h-full w-full object-contain"
                    priority
                  />
                </span>
                <div className="flex flex-col leading-none">
                  <span className="text-sm font-semibold tracking-tight text-[#FFFFFF]">
                    Console Admin
                  </span>
                  <span className="mt-1 font-mono text-[10px] uppercase tracking-[0.08em] text-[#A4A39E]">
                    Forum Alumni SI Widyatama
                  </span>
                </div>
              </Link>

              <span className="rounded-full border border-[#2A2A28] bg-[#1F1F1D] px-3 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-[#D4D3CE]">
                RBAC Governance
              </span>
            </div>

            <div className="max-w-lg space-y-4 pt-4">
              <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#A4A39E]">
                Portal Administrator — Forum Alumni SI Universitas Widyatama
              </p>
              <h1 className="font-serif text-[38px] font-normal leading-[1.1] tracking-[-0.03em] text-[#FFFFFF]">
                Pusat tata kelola verifikasi, direktori, dan keamanan komunitas
                alumni.
              </h1>
              <p className="text-sm leading-[1.65] text-[#C8C7C2]">
                Akses konsol administratif terpisah dengan pemisahan wewenang
                berbasis peran, pencatatan audit log menyeluruh, serta tinjauan
                dokumen akademik mahasiswa dan alumni.
              </p>
            </div>

            <div className="grid max-w-lg grid-cols-2 gap-3 pt-2">
              {ADMIN_ROLE_CARDS.map((item) => (
                <div
                  key={item.role}
                  className="rounded-[8px] border border-[#2A2A28] bg-[#1B1B19] p-4"
                >
                  <p className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#FFFFFF]">
                    {item.role}
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#A4A39E]">
                    {item.scope}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <footer className="flex items-center justify-between border-t border-[#2A2A28] pt-6 font-mono text-[11px] text-[#A4A39E]">
            <span>Universitas Widyatama &middot; Program Studi SI</span>
            <span>Audit Trail &amp; CSRF Protected</span>
          </footer>
        </aside>

        {/* Right Login Form Panel */}
        <main className="flex min-h-screen flex-col justify-between bg-[#FFFFFF] px-6 py-8 sm:px-10 lg:col-span-6 lg:px-16 lg:py-12">
          <div className="flex items-center justify-between border-b border-[#EAEAEA] pb-5 lg:hidden">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[6px] border border-[#EAEAEA] bg-[#F7F6F3] p-0.5">
                <Image
                  src="/images/logo-widyatama.png"
                  alt="Logo Universitas Widyatama"
                  width={36}
                  height={36}
                  className="h-full w-full object-contain"
                  priority
                />
              </span>
              <div className="flex flex-col leading-none">
                <span className="text-sm font-semibold tracking-tight text-[#111111]">
                  Console Admin
                </span>
                <span className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.06em] text-[#787774]">
                  Forum Alumni SI
                </span>
              </div>
            </div>
            <span className="rounded-full bg-[#F7F6F3] px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.05em] text-[#2F3437]">
              Admin
            </span>
          </div>

          <div className="mx-auto my-auto w-full max-w-[420px] py-10">
            <div className="space-y-2.5">
              <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#787774]">
                Otorisasi Terbatas
              </p>
              <h2 className="font-serif text-[32px] font-normal leading-[1.12] tracking-[-0.025em] text-[#111111]">
                Masuk ke Console Admin
              </h2>
              <p className="text-sm leading-[1.6] text-[#787774]">
                Portal Administrator — Forum Alumni SI Universitas Widyatama.
                Gunakan kredensial admin resmi Anda.
              </p>
            </div>

            <div className="mt-8">
              <AdminLoginForm />
            </div>
          </div>

          <footer className="flex flex-col items-start justify-between gap-2 border-t border-[#EAEAEA] pt-5 text-xs text-[#787774] sm:flex-row sm:items-center">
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
