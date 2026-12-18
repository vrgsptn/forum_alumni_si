import Image from "next/image";
import Link from "next/link";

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

      <div className="relative mx-auto grid min-h-screen max-w-[1440px] lg:grid-cols-12 lg:items-start">
        {/* Left Editorial Column */}
        <aside className="editorial-grid-bg relative hidden flex-col justify-between border-r border-[#EAEAEA] bg-[#F7F6F3]/85 px-12 py-10 lg:col-span-6 lg:flex xl:px-14 xl:py-12">
          <div className="reveal-entry space-y-8">
            {/* Brand Header */}
            <Link
              href="/"
              prefetch={false}
              className="inline-flex items-center gap-3 text-[#111111] transition-opacity hover:opacity-80"
            >
              <span className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] p-0.5">
                <Image
                  src="/images/logo-widyatama.png"
                  alt="Logo Universitas Widyatama"
                  width={40}
                  height={40}
                  className="h-full w-full object-contain"
                  priority
                />
              </span>
              <div className="flex flex-col">
                <span className="text-sm font-semibold tracking-tight leading-none">
                  Forum Alumni SI
                </span>
                <span className="mt-1 font-mono text-[10px] uppercase tracking-[0.08em] text-[#787774]">
                  Universitas Widyatama
                </span>
              </div>
            </Link>

            {/* Editorial Headline */}
            <div className="max-w-lg space-y-4">
              <span className="inline-block rounded-full bg-[#FBF3DB] px-3 py-1 text-[11px] font-medium uppercase tracking-[0.05em] text-[#956400]">
                Jejaring Lintas Angkatan
              </span>
              <h1 className="font-serif text-[36px] font-normal leading-[1.1] tracking-[-0.03em] text-[#111111] xl:text-[42px]">
                Ruang bertukar gagasan, arsip riset, dan peluang karir alumni
                Sistem Informasi Widyatama.
              </h1>
              <p className="text-[14px] leading-[1.65] text-[#2F3437]">
                Terhubung langsung dengan praktisi produk, arsitek data, auditor
                TI, dan akademisi dari angkatan 2008 hingga lulusan terbaru
                dalam satu direktori terverifikasi.
              </p>
            </div>

            {/* Campus Banner Illustration */}
            <figure className="max-w-lg">
              <div className="overflow-hidden rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF]">
                <Image
                  src="/images/banner-widyatama.webp"
                  alt="Ilustrasi Gedung Universitas Widyatama — l'Arc d'Academia"
                  width={1024}
                  height={768}
                  priority
                  className="aspect-[16/9] w-full object-cover object-center"
                />
              </div>
              <figcaption className="mt-2 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.06em] text-[#787774]">
                <span>l&apos;Arc d&apos;Academia</span>
                <span>Universitas Widyatama, Bandung</span>
              </figcaption>
            </figure>

            {/* Community Metrics */}
            <div className="grid max-w-lg grid-cols-3 gap-4 border-y border-[#EAEAEA] py-5">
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
          <div className="mt-8 space-y-3.5">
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

        {/* Right Form Column — pinned on desktop while left editorial panel scrolls */}
        <main className="flex min-h-screen flex-col justify-between bg-[#FFFFFF] px-6 py-8 sm:px-10 lg:sticky lg:top-0 lg:col-span-6 lg:h-screen lg:overflow-y-auto lg:px-16 lg:py-12">
          {/* Mobile Brand Header */}
          <div className="flex items-center justify-between border-b border-[#EAEAEA] pb-5 lg:hidden">
            <Link
              href="/"
              prefetch={false}
              className="inline-flex items-center gap-2.5 text-[#111111]"
            >
              <span className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[6px] border border-[#EAEAEA] bg-[#F7F6F3] p-0.5">
                <Image
                  src="/images/logo-widyatama.png"
                  alt="Logo Universitas Widyatama"
                  width={36}
                  height={36}
                  className="h-full w-full object-contain"
                  priority
                />
              </span>
              <span className="flex flex-col leading-none">
                <span className="text-sm font-semibold tracking-tight">
                  Forum Alumni SI
                </span>
                <span className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.06em] text-[#787774]">
                  Universitas Widyatama
                </span>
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
            <span>Ikatan Alumni Sistem Informasi &mdash; Universitas Widyatama</span>
            <span className="font-mono text-[11px]">
              Verifikasi NIM &amp; Email Aktif
            </span>
          </footer>
        </main>
      </div>
    </div>
  );
}
