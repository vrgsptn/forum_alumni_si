import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/admin-shell";

export const metadata: Metadata = {
  title: "Console Admin — Forum Alumni SI Universitas Widyatama",
  description:
    "Console administrator untuk verifikasi alumni, manajemen pengguna, moderasi pengajuan, laporan analitik, dan audit log Forum Alumni SI Universitas Widyatama.",
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AdminShell>{children}</AdminShell>;
}
