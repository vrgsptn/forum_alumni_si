import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { RegisterForm } from "@/components/auth/register-form";

export const metadata: Metadata = {
  title: "Daftar Alumni — Forum Alumni SI Universitas Widyatama",
  description:
    "Registrasi akun alumni Program Studi Sistem Informasi Universitas Widyatama menggunakan NIM, angkatan, dan konsentrasi studi.",
};

export default function RegisterPage() {
  return (
    <AuthShell
      eyebrow="Registrasi Anggota / 02"
      title="Daftar Akun Alumni SI"
      subtitle="Lengkapi identitas akademik Anda untuk verifikasi keanggotaan di jaringan alumni Sistem Informasi."
    >
      <RegisterForm />
    </AuthShell>
  );
}
