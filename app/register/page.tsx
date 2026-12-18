import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { RegisterForm } from "@/components/auth/register-form";

export const metadata: Metadata = {
  title: "Daftar Anggota — Forum Alumni SI Universitas Widyatama",
  description:
    "Registrasi akun mahasiswa dan alumni Program Studi Sistem Informasi Universitas Widyatama menggunakan NIM, email kampus, dan data akademik.",
};

export default function RegisterPage() {
  return (
    <AuthShell
      eyebrow="Registrasi Anggota"
      title="Daftar Akun Forum SI"
      subtitle="Lengkapi identitas akademik Anda untuk verifikasi keanggotaan di jaringan mahasiswa dan alumni Sistem Informasi."
    >
      <RegisterForm />
    </AuthShell>
  );
}
