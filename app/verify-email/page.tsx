import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { VerifyEmailForm } from "@/components/auth/verify-email-form";

export const metadata: Metadata = {
  title: "Verifikasi Email — Forum Alumni SI Universitas Widyatama",
  description:
    "Konfirmasi alamat email kampus dengan kode OTP 6 digit atau tautan verifikasi untuk mengaktifkan akun Forum Alumni SI Universitas Widyatama.",
};

function VerifyEmailFallback() {
  return (
    <div className="animate-pulse space-y-4 rounded-[8px] border border-[#E6E5E0] bg-[#F9F9F8] p-6">
      <div className="h-4 w-40 rounded bg-[#EAEAEA]" />
      <div className="h-10 w-full rounded bg-[#EAEAEA]" />
      <div className="h-10 w-full rounded bg-[#EAEAEA]" />
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <AuthShell
      eyebrow="Verifikasi Email"
      title="Aktifkan Akun Kampus Anda"
      subtitle="Masukkan kode OTP 6 digit yang dikirimkan ke email institusi Anda untuk menyelesaikan verifikasi email dan pencocokan registri akademik."
    >
      <Suspense fallback={<VerifyEmailFallback />}>
        <VerifyEmailForm />
      </Suspense>
    </AuthShell>
  );
}
