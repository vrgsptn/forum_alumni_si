import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = {
  title: "Masuk — Forum Alumni SI Universitas Widyatama",
  description:
    "Masuk menggunakan email atau NIM alumni untuk mengakses diskusi, direktori, dan informasi karir Forum Alumni Sistem Informasi Universitas Widyatama.",
};

export default function LoginPage() {
  return (
    <AuthShell
      eyebrow="Akses Anggota"
      title="Masuk ke Forum Alumni"
      subtitle="Gunakan email terdaftar atau NIM Anda untuk melanjutkan diskusi dan mengakses direktori lintas angkatan."
    >
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
