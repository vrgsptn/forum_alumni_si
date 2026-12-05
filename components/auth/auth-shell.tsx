import Link from "next/link";
import { BrandMarkIcon } from "./auth-icons";

interface AuthShellProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

const TESTIMONIALS = [
  {
    quote:
      "Diskusi arsitektur sistem dan rujukan lowongan di forum ini membantu saya transisi dari analis bisnis ke manajemen produk dalam waktu empat bulan.",
    name: "Nadira Kusuma",
    meta: "SI 2016 — Principal Product Manager, Bank Jago",
  },
  {
    quote:
      "Arsip ulasan skripsi dan catatan studi kasus dari senior membuat proses bimbingan mahasiswa tingkat akhir di tim kami jauh lebih terarah.",
    name: "Bagas Prakoso",
    meta: "SI 2014 — Lead Data Architect, Telkom Indonesia",
  },
];

const COMMUNITY_METRICS = [
  { value: "2.480+", label: "Alumni Terverifikasi" },
  { value: "18", label: "Angkatan (2008–2025)" },
  { value: "340+", label: "Utas Karir & Riset" },
];

export function AuthShell({
  eyebrow,
  title,
  subtitle,
  children,
}: AuthShellProps) {
  return (
    <div className="relative min-h-screen bg-[#FBFBFA] text-[#111111]">
      {/* Subtle fixed ambient warm light spot */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div
          className="absolute -left-24 -top-24 h-[520px] w-[520px] rounded-full opacity-[0.035]"
          style={{
            background:
              "radial-gradient(circle, #956400 0%, rgba(149, 100, 0, 0) 70%)",
          }}
        />
      </div>

      <div className="relative mx-auto grid min-h-screen max-w-[1440px] lg:grid-cols-12">
        {/* Left Editorial Column */}
        <aside className="editorial-grid-bg relative hidden flex-col justify-between border-r border-[#EAEAEA] bg-[#F7F6F3]/85 px-12 py-12 lg:col-span-6 lg:flex xl:px-16 xl:py-14">
          <div className="reveal-entry space-y-12">
            {/* Brand Header */}
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 text-[#111111] transition-opacity hover:opacity-80"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF]">
                <BrandMarkIcon className="h-4 w-4 text-[#111111]" />
              </span>
              <div className="flex flex-col">
                <span className="text-sm font-semibold tracking-tight leading-none">
                  Forum Alumni SI
                </span>
                <span className="mt-1 font-mono text-[10px] uppercase tracking-[0.08em] text-[#787774]">
                  Program Studi Sistem Informasi
                </span>
              </div>
            </Link>

            {/* Editorial Headline */}
            <div className="max-w-lg space-y-5">
              <span className="inline-block rounded-full bg-[#FBF3DB] px-3 py-1 text-[11px] font-medium uppercase tracking-[0.05em] text-[#956400]">
                Jejaring Lintas Angkatan
              </span>
              <h1 className="font-serif text-[40px] font-normal leading-[1.1] tracking-[-0.03em] text-[#111111] xl:text-[46px]">
                Ruang bertukar gagasan, arsip riset, dan peluang karir alumni
                Sistem Informasi.
              </h1>
              <p className="text-[15px] leading-[1.65] text-[#2F3437]">
                Terhubung langsung dengan praktisi produk, arsitek data, auditor
                TI, dan akademisi dari angkatan 2008 hingga lulusan terbaru
                dalam satu direktori terverifikasi.
              </p>
            </div>

            {/* Community Metrics */}
            <div className="grid max-w-lg grid-cols-3 gap-4 border-y border-[#EAEAEA] py-6">
              {COMMUNITY_METRICS.map((metric) => (
                <div key={metric.label} className="space-y-1">
                  <p className="font-mono text-xl font-medium tracking-tight text-[#111111]">
                    {metric.value}
                  </p>
                  <p className="text-xs text-[#787774]">{metric.label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Testimonials */}
          <div className="mt-12 space-y-4">
            <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#787774]">
              Catatan dari Alumni
            </p>
            <div className="grid gap-4">
              {TESTIMONIALS.map((item, idx) => (
                <figure
                  key={item.name}
                  style={{ "--index": idx + 1 } as React.CSSProperties}
                  className="reveal-stagger editorial-card rounded-[10px] bg-[#FFFFFF] p-6"
                >
                  <blockquote className="font-serif text-[17px] italic leading-[1.5] text-[#111111]">
                    &ldquo;{item.quote}&rdquo;
                  </blockquote>
                  <figcaption className="mt-4 flex items-center justify-between border-t border-[#EAEAEA] pt-3">
                    <span className="text-xs font-semibold text-[#111111]">
                      {item.name}
                    </span>
                    <span className="font-mono text-[11px] text-[#787774]">
                      {item.meta}
                    </span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </aside>

        {/* Right Form Column */}
        <main className="flex flex-col justify-between bg-[#FFFFFF] px-6 py-8 sm:px-10 lg:col-span-6 lg:px-16 lg:py-12">
          {/* Mobile Brand Header */}
          <div className="flex items-center justify-between border-b border-[#EAEAEA] pb-5 lg:hidden">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 text-[#111111]"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#EAEAEA] bg-[#F7F6F3]">
                <BrandMarkIcon className="h-4 w-4 text-[#111111]" />
              </span>
              <span className="text-sm font-semibold tracking-tight">
                Forum Alumni SI
              </span>
            </Link>
            <span className="rounded-full bg-[#EDF3EC] px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.05em] text-[#346538]">
              Portal Alumni
            </span>
          </div>

          {/* Form Container */}
          <div className="mx-auto my-auto w-full max-w-[440px] py-10 lg:py-8">
            <div className="reveal-entry space-y-2.5">
              <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#787774]">
                {eyebrow}
              </p>
              <h2 className="font-serif text-[32px] font-normal leading-[1.12] tracking-[-0.025em] text-[#111111]">
                {title}
              </h2>
              <p className="text-sm leading-[1.6] text-[#787774]">{subtitle}</p>
            </div>

            <div className="reveal-entry mt-8">{children}</div>
          </div>

          {/* Minimalist Footer */}
          <footer className="flex flex-col items-start justify-between gap-2 border-t border-[#EAEAEA] pt-5 text-xs text-[#787774] sm:flex-row sm:items-center">
            <span>Ikatan Alumni Sistem Informasi</span>
            <span className="font-mono text-[11px]">
              Verifikasi NIM &amp; Email Aktif
            </span>
          </footer>
        </main>
      </div>
    </div>
  );
}
