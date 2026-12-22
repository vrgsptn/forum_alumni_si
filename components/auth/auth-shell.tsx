import Image from "next/image";
import Link from "next/link";
import { ThemeToggle } from "@/components/ui/theme-provider";

interface AuthShellProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  wide?: boolean;
  children: React.ReactNode;
}

const COMMUNITY_METRICS = [
  { value: "2.480+", label: "Alumni Terverifikasi" },
  { value: "18", label: "Angkatan (2008–2025)" },
  { value: "340+", label: "Utas Karir & Riset" },
];

export function AuthShell({
  eyebrow,
  title,
  subtitle,
  wide = false,
  children,
}: AuthShellProps) {
  return (
    <div className="relative min-h-screen bg-[#FBFBFA] text-[#111111] lg:h-screen lg:overflow-hidden">
      <div className="relative mx-auto grid min-h-screen w-full lg:h-screen lg:grid-cols-12 lg:overflow-hidden">
        {/* Left Full-Bleed Campus Hero Background (matching homepage banner) */}
        <aside
          className="relative hidden flex-col justify-between overflow-hidden bg-cover bg-center p-10 text-white lg:col-span-6 lg:flex xl:p-12"
          style={{ backgroundImage: "url('/images/banner-widyatama.webp')" }}
        >
          {/* Cinematic Gradient Scrim: vivid at top, dark at bottom for crisp text */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/88 via-black/35 to-black/20" />

          {/* Top Brand Header over background */}
          <div className="relative z-10 flex items-center justify-between">
            <Link
              href="/"
              prefetch={false}
              className="inline-flex items-center gap-3 rounded-[10px] border border-white/20 bg-black/35 px-3.5 py-2 text-white backdrop-blur-md transition-colors hover:bg-black/50"
            >
              <Image
                src="/images/logo-widyatama.png"
                alt="Logo Universitas Widyatama"
                width={34}
                height={34}
                className="h-8 w-8 shrink-0 object-contain"
                priority
              />
              <div className="flex flex-col leading-none">
                <span className="text-[13px] font-semibold tracking-tight text-white">
                  Forum Alumni SI
                </span>
                <span className="mt-1 text-[10px] text-white/75">
                  Universitas Widyatama
                </span>
              </div>
            </Link>

            <span className="rounded-[6px] border border-white/25 bg-black/35 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-white/90 backdrop-blur-md">
              l&apos;Arc d&apos;Academia
            </span>
          </div>

          {/* Bottom Content directly over background scrim */}
          <div className="relative z-10 max-w-xl space-y-5">
            <span className="inline-block rounded-[5px] border border-white/30 bg-black/40 px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-white backdrop-blur-md">
              Jejaring Lintas Angkatan
            </span>

            <h1 className="font-sans text-[30px] font-semibold leading-[1.15] tracking-[-0.03em] text-white drop-shadow-md xl:text-[36px]">
              Ruang bertukar gagasan, arsip riset, dan peluang karir alumni
              Sistem Informasi Widyatama.
            </h1>

            <p className="text-sm leading-[1.6] text-white/90 drop-shadow">
              Terhubung langsung dengan praktisi produk, arsitek data, auditor
              TI, dan akademisi dari angkatan 2008 hingga lulusan terbaru dalam
              satu direktori terverifikasi.
            </p>

            {/* Community Metrics */}
            <div className="grid grid-cols-3 gap-4 border-t border-white/25 pt-4">
              {COMMUNITY_METRICS.map((metric) => (
                <div key={metric.label} className="space-y-0.5">
                  <p className="font-mono text-xl font-semibold tracking-tight text-white drop-shadow">
                    {metric.value}
                  </p>
                  <p className="text-[11px] text-white/80">{metric.label}</p>
                </div>
              ))}
            </div>
          </div>
        </aside>

        {/* Right Form Column — locked to 1 viewport height on desktop */}
        <main className="flex min-h-screen flex-col justify-between bg-[#FFFFFF] px-6 py-5 sm:px-10 lg:col-span-6 lg:h-screen lg:overflow-hidden lg:px-12 lg:py-5 xl:px-14">
          {/* Mobile Brand Header */}
          <div className="flex items-center justify-between border-b border-[#E6E5E0] pb-4 lg:hidden">
            <Link
              href="/"
              prefetch={false}
              className="inline-flex items-center gap-2.5 text-[#111111]"
            >
              <Image
                src="/images/logo-widyatama.png"
                alt="Logo Universitas Widyatama"
                width={32}
                height={32}
                className="h-8 w-8 shrink-0 object-contain"
                priority
              />
              <span className="flex flex-col leading-none">
                <span className="text-sm font-semibold tracking-tight">
                  Forum Alumni SI
                </span>
                <span className="mt-0.5 text-[11px] text-[#6B6A66]">
                  Universitas Widyatama
                </span>
              </span>
            </Link>
            <ThemeToggle />
          </div>

          <div className="hidden items-center justify-end lg:flex">
            <ThemeToggle />
          </div>

          {/* Form Container */}
          <div
            className={`mx-auto my-auto w-full py-4 lg:py-2 ${
              wide ? "max-w-[600px]" : "max-w-[420px]"
            }`}
          >
            <div className="reveal-entry space-y-1">
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#1B2A59]">
                {eyebrow}
              </p>
              <h2 className="font-sans text-[22px] font-semibold leading-[1.18] tracking-[-0.025em] text-[#111111] sm:text-[24px]">
                {title}
              </h2>
              <p className="text-xs leading-[1.5] text-[#6B6A66] sm:text-[13px]">
                {subtitle}
              </p>
            </div>

            <div className={`reveal-entry ${wide ? "mt-3.5" : "mt-5"}`}>
              {children}
            </div>
          </div>

          {/* Minimalist Footer */}
          <footer className="flex flex-col items-start justify-between gap-1 border-t border-[#E6E5E0] pt-3 text-[11px] text-[#6B6A66] sm:flex-row sm:items-center">
            <span>Ikatan Alumni Sistem Informasi &mdash; Universitas Widyatama</span>
            <span className="font-mono text-[10px]">
              Verifikasi NIM &amp; Email Aktif
            </span>
          </footer>
        </main>
      </div>
    </div>
  );
}
