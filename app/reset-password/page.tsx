import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const metadata: Metadata = {
  title: "Atur Ulang Kata Sandi — Forum Alumni SI Universitas Widyatama",
  description:
    "Buat kata sandi baru untuk memulihkan akses akun Forum Alumni Sistem Informasi Universitas Widyatama.",
};

function ResetPasswordFallback() {
  return (
    <div className="animate-pulse space-y-4 rounded-[8px] border border-[#E6E5E0] bg-[#F9F9F8] p-6">
      <div className="h-10 w-full rounded bg-[#EAEAEA]" />
      <div className="h-10 w-full rounded bg-[#EAEAEA]" />
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthShell
      eyebrow="Pemulihan Akun"
      title="Atur Ulang Kata Sandi"
      subtitle="Masukkan kata sandi baru Anda untuk menggantikan kredensial sebelumnya dan mengamankan akun."
    >
      <Suspense fallback={<ResetPasswordFallback />}>
        <ResetPasswordForm />
      </Suspense>
    </AuthShell>
  );
}
