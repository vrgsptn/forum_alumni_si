"use client";

import { useState, type FormEvent } from "react";
import {
  LockIcon,
  ShieldCheckIcon,
  UploadIcon,
} from "@/components/home/forum-icons";
import { PageFooter } from "@/components/home/page-footer";
import { TopNavbar } from "@/components/home/top-navbar";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { getInitials } from "@/lib/auth-session";
import {
  formatDateTimeId,
  getAcademicStatusLabel,
  getErrorMessage,
  getVerificationMeta,
} from "@/lib/formatters";
import type { AlumniUser } from "@/types/forum";

interface ProfilContentProps {
  user: AlumniUser;
  refreshUser: () => Promise<AlumniUser | null>;
  setUser: (user: AlumniUser | null) => void;
}

function ProfilContent({ user, refreshUser, setUser }: ProfilContentProps) {
  // Profile form state initialized directly from user prop
  const [fullName, setFullName] = useState(user.fullName ?? "");
  const [roleTitle, setRoleTitle] = useState(user.roleTitle ?? "");
  const [company, setCompany] = useState(user.company ?? "");
  const [concentration, setConcentration] = useState(user.concentration ?? "");
  const [city, setCity] = useState(user.city ?? "");
  const [phone, setPhone] = useState(user.phone ?? "");
  const [linkedinUrl, setLinkedinUrl] = useState(user.linkedinUrl ?? "");
  const [bio, setBio] = useState(user.bio ?? "");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);

  // Document upload state
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docUploading, setDocUploading] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);
  const [docSuccess, setDocSuccess] = useState<string | null>(null);

  // Password form state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSuccess, setPwSuccess] = useState<string | null>(null);

  async function handleSaveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (fullName.trim().length < 2) {
      setProfileError("Nama lengkap minimal 2 karakter.");
      return;
    }

    setProfileSaving(true);
    setProfileError(null);
    setProfileSuccess(null);
    try {
      await apiFetch<{ user: AlumniUser }>("/api/users/me", {
        method: "PATCH",
        body: JSON.stringify({
          fullName: fullName.trim(),
          roleTitle: roleTitle.trim() || null,
          company: company.trim() || null,
          concentration: concentration.trim() || null,
          bio: bio.trim() || null,
          phone: phone.trim() || null,
          linkedinUrl: linkedinUrl.trim() || null,
          city: city.trim() || null,
        }),
      });
      await refreshUser();
      setProfileSuccess("Biodata profil berhasil diperbarui.");
    } catch (err) {
      setProfileError(getErrorMessage(err, "Gagal memperbarui biodata profil."));
    } finally {
      setProfileSaving(false);
    }
  }

  async function handleUploadDocument(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!docFile) {
      setDocError(
        "Pilih berkas KTM atau dokumen bukti mahasiswa/alumni terlebih dahulu.",
      );
      return;
    }

    setDocUploading(true);
    setDocError(null);
    setDocSuccess(null);
    try {
      const formData = new FormData();
      formData.append("verificationDocument", docFile);

      const res = await apiFetch<{ user?: AlumniUser }>(
        "/api/users/me/verification-document",
        {
          method: "POST",
          body: formData,
        },
      );

      if (res?.user) {
        setUser(res.user);
      } else {
        await refreshUser();
      }
      setDocFile(null);
      setDocSuccess(
        "Dokumen verifikasi berhasil diunggah dan masuk ke antrean peninjauan admin.",
      );
    } catch (err) {
      setDocError(getErrorMessage(err, "Gagal mengunggah dokumen verifikasi."));
    } finally {
      setDocUploading(false);
    }
  }

  async function handleChangePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!currentPassword) {
      setPwError("Kata sandi saat ini wajib diisi.");
      return;
    }
    if (newPassword.length < 8) {
      setPwError("Kata sandi baru minimal 8 karakter.");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwError("Konfirmasi kata sandi baru tidak cocok.");
      return;
    }

    setPwSaving(true);
    setPwError(null);
    setPwSuccess(null);
    try {
      await apiFetch("/api/users/me/change-password", {
        method: "POST",
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmNewPassword,
        }),
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      setPwSuccess("Kata sandi berhasil diperbarui.");
    } catch (err) {
      setPwError(getErrorMessage(err, "Gagal mengubah kata sandi."));
    } finally {
      setPwSaving(false);
    }
  }

  const verificationMeta = getVerificationMeta(
    user.verificationStatus,
    user.isVerified,
  );

  return (
    <div className="mt-8 space-y-8">
      {/* Academic & Verification Identity Card */}
      <section className="bento-card rounded-[12px] p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
          <div className="flex items-start gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[8px] border border-[#EAEAEA] bg-[#111111] font-mono text-base font-semibold text-[#FFFFFF]">
              {getInitials(user.fullName)}
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-serif text-2xl font-normal text-[#111111]">
                  {user.fullName}
                </h2>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.05em] ${verificationMeta.badgeClass}`}
                >
                  {verificationMeta.label}
                </span>
              </div>
              <p className="mt-1 font-mono text-xs text-[#787774]">
                NIM {user.nim} &middot; {user.email}
              </p>
              <p className="mt-1 text-xs text-[#2F3437]">
                {getAcademicStatusLabel(user.academicStatus)} &middot;{" "}
                {user.studyProgram} ({user.cohortYear}) &middot;{" "}
                {user.university}
              </p>
            </div>
          </div>

          <div className="rounded-[8px] border border-[#EAEAEA] bg-[#F9F9F8] px-4 py-3 font-mono text-[11px] text-[#787774]">
            <div>
              Email Terkonfirmasi:{" "}
              <span className="text-[#111111]">
                {user.emailVerifiedAt
                  ? formatDateTimeId(user.emailVerifiedAt)
                  : "Belum terkonfirmasi"}
              </span>
            </div>
            <div className="mt-1">
              Peran Akun: <span className="text-[#111111]">{user.role}</span>
            </div>
          </div>
        </div>

        {user.verificationNote ? (
          <div className="mt-5 rounded-[8px] border border-[#956400]/20 bg-[#FBF3DB] px-4 py-3 text-xs text-[#956400]">
            <span className="font-semibold">Catatan Peninjau: </span>
            {user.verificationNote}
          </div>
        ) : null}
      </section>

      {/* Upload / Re-upload KTM when not yet VERIFIED */}
      {user.verificationStatus !== "VERIFIED" ? (
        <section className="bento-card rounded-[12px] p-6 sm:p-8">
          <div className="flex items-start gap-3 border-b border-[#EAEAEA] pb-4">
            <ShieldCheckIcon className="mt-0.5 h-5 w-5 shrink-0 text-[#787774]" />
            <div>
              <h2 className="font-serif text-xl font-normal text-[#111111]">
                Unggah Dokumen Bukti Mahasiswa / Alumni (KTM / Ijazah)
              </h2>
              <p className="mt-1 text-xs text-[#787774]">
                Jika NIM Anda belum otomatis cocok dengan data induk akademik,
                unggah pindaian KTM, transkrip, atau ijazah (JPG/PNG/PDF, maks.
                5 MB) untuk ditinjau admin.
              </p>
            </div>
          </div>

          <form
            onSubmit={(e) => void handleUploadDocument(e)}
            className="mt-5 space-y-4"
          >
            {docError ? (
              <div
                role="alert"
                className="rounded-[8px] border border-[#9F2F2D]/15 bg-[#FDEBEC] px-3.5 py-2.5 text-xs text-[#9F2F2D]"
              >
                {docError}
              </div>
            ) : null}
            {docSuccess ? (
              <div
                role="status"
                className="rounded-[8px] border border-[#346538]/20 bg-[#EDF3EC] px-3.5 py-2.5 text-xs text-[#346538]"
              >
                {docSuccess}
              </div>
            ) : null}

            {user.verificationDocPath ? (
              <p className="font-mono text-[11px] text-[#787774]">
                Berkas tersimpan saat ini:{" "}
                <span className="text-[#111111]">
                  {user.verificationDocPath.split("/").pop()}
                </span>
              </p>
            ) : null}

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <label className="flex flex-1 cursor-pointer items-center gap-3 rounded-[8px] border border-dashed border-[#CFCFCF] bg-[#F9F9F8] px-4 py-3 text-xs text-[#2F3437] transition-colors hover:border-[#111111]">
                <UploadIcon className="h-4 w-4 shrink-0 text-[#787774]" />
                <span className="truncate">
                  {docFile
                    ? docFile.name
                    : "Pilih berkas gambar atau PDF (KTM / Ijazah)..."}
                </span>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => {
                    setDocFile(e.target.files?.[0] ?? null);
                    setDocError(null);
                  }}
                  className="sr-only"
                />
              </label>

              <button
                type="submit"
                disabled={docUploading || !docFile}
                className="rounded-[6px] bg-[#111111] px-4 py-3 text-xs font-medium text-[#FFFFFF] transition-all hover:bg-[#333333] disabled:opacity-50"
              >
                {docUploading ? "Mengunggah..." : "Unggah Dokumen"}
              </button>
            </div>
          </form>
        </section>
      ) : null}

      {/* Edit Biodata + Change Password Grid */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* Form Edit Biodata */}
        <section className="bento-card rounded-[12px] p-6 sm:p-8 lg:col-span-7">
          <h2 className="border-b border-[#EAEAEA] pb-4 font-serif text-xl font-normal text-[#111111]">
            Ubah Biodata &amp; Informasi Karir
          </h2>

          <form
            onSubmit={(e) => void handleSaveProfile(e)}
            className="mt-5 space-y-4"
          >
            {profileError ? (
              <div
                role="alert"
                className="rounded-[8px] border border-[#9F2F2D]/15 bg-[#FDEBEC] px-3.5 py-2.5 text-xs text-[#9F2F2D]"
              >
                {profileError}
              </div>
            ) : null}
            {profileSuccess ? (
              <div
                role="status"
                className="rounded-[8px] border border-[#346538]/20 bg-[#EDF3EC] px-3.5 py-2.5 text-xs text-[#346538]"
              >
                {profileSuccess}
              </div>
            ) : null}

            <div>
              <label
                htmlFor="prof-fullname"
                className="block text-xs font-medium text-[#111111]"
              >
                Nama Lengkap
              </label>
              <input
                id="prof-fullname"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="prof-role"
                  className="block text-xs font-medium text-[#111111]"
                >
                  Jabatan / Peran
                </label>
                <input
                  id="prof-role"
                  type="text"
                  value={roleTitle}
                  onChange={(e) => setRoleTitle(e.target.value)}
                  placeholder="Contoh: Product Systems Analyst"
                  className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="prof-company"
                  className="block text-xs font-medium text-[#111111]"
                >
                  Perusahaan / Instansi
                </label>
                <input
                  id="prof-company"
                  type="text"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Contoh: Amartha"
                  className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="prof-concentration"
                  className="block text-xs font-medium text-[#111111]"
                >
                  Konsentrasi Studi
                </label>
                <input
                  id="prof-concentration"
                  type="text"
                  value={concentration}
                  onChange={(e) => setConcentration(e.target.value)}
                  placeholder="Contoh: Enterprise Architecture"
                  className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="prof-city"
                  className="block text-xs font-medium text-[#111111]"
                >
                  Kota Domisili
                </label>
                <input
                  id="prof-city"
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Contoh: Bandung"
                  className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="prof-phone"
                  className="block text-xs font-medium text-[#111111]"
                >
                  Nomor Telepon
                </label>
                <input
                  id="prof-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Contoh: +62 812 3456 7890"
                  className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="prof-linkedin"
                  className="block text-xs font-medium text-[#111111]"
                >
                  URL Profil LinkedIn
                </label>
                <input
                  id="prof-linkedin"
                  type="url"
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                  placeholder="https://linkedin.com/in/nama-anda"
                  className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="prof-bio"
                className="block text-xs font-medium text-[#111111]"
              >
                Ringkasan Profil / Bio
              </label>
              <textarea
                id="prof-bio"
                rows={4}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Ceritakan fokus keahlian, pengalaman proyek, atau bidang yang ingin Anda bagikan..."
                className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm leading-relaxed text-[#111111] focus:border-[#111111] focus:outline-none"
              />
            </div>

            <div className="flex justify-end border-t border-[#EAEAEA] pt-4">
              <button
                type="submit"
                disabled={profileSaving}
                className="rounded-[6px] bg-[#111111] px-4 py-2 text-xs font-medium text-[#FFFFFF] transition-all hover:bg-[#333333] active:scale-[0.98] disabled:opacity-60"
              >
                {profileSaving ? "Menyimpan..." : "Simpan Perubahan"}
              </button>
            </div>
          </form>
        </section>

        {/* Form Ganti Kata Sandi */}
        <section className="bento-card rounded-[12px] p-6 sm:p-8 lg:col-span-5">
          <div className="flex items-center gap-2 border-b border-[#EAEAEA] pb-4">
            <LockIcon className="h-4 w-4 text-[#787774]" />
            <h2 className="font-serif text-xl font-normal text-[#111111]">
              Ganti Kata Sandi
            </h2>
          </div>

          <form
            onSubmit={(e) => void handleChangePassword(e)}
            className="mt-5 space-y-4"
          >
            {pwError ? (
              <div
                role="alert"
                className="rounded-[8px] border border-[#9F2F2D]/15 bg-[#FDEBEC] px-3.5 py-2.5 text-xs text-[#9F2F2D]"
              >
                {pwError}
              </div>
            ) : null}
            {pwSuccess ? (
              <div
                role="status"
                className="rounded-[8px] border border-[#346538]/20 bg-[#EDF3EC] px-3.5 py-2.5 text-xs text-[#346538]"
              >
                {pwSuccess}
              </div>
            ) : null}

            <div>
              <label
                htmlFor="pw-current"
                className="block text-xs font-medium text-[#111111]"
              >
                Kata Sandi Saat Ini
              </label>
              <input
                id="pw-current"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="pw-new"
                className="block text-xs font-medium text-[#111111]"
              >
                Kata Sandi Baru
              </label>
              <input
                id="pw-new"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
              />
              <p className="mt-1 font-mono text-[10px] text-[#787774]">
                Minimal 8 karakter dengan kombinasi huruf dan angka.
              </p>
            </div>

            <div>
              <label
                htmlFor="pw-confirm"
                className="block text-xs font-medium text-[#111111]"
              >
                Konfirmasi Kata Sandi Baru
              </label>
              <input
                id="pw-confirm"
                type="password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
              />
            </div>

            <div className="flex justify-end border-t border-[#EAEAEA] pt-4">
              <button
                type="submit"
                disabled={pwSaving}
                className="rounded-[6px] border border-[#111111] bg-[#111111] px-4 py-2 text-xs font-medium text-[#FFFFFF] transition-all hover:bg-[#333333] active:scale-[0.98] disabled:opacity-60"
              >
                {pwSaving ? "Memproses..." : "Perbarui Kata Sandi"}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}

export default function ProfilPage() {
  const { user, isLoading, refreshUser, setUser } = useAuth();

  return (
    <div className="min-h-screen bg-[#FBFBFA] text-[#111111]">
      <TopNavbar />

      <main className="mx-auto max-w-5xl px-5 py-10 sm:px-8 sm:py-14">
        <section className="border-b border-[#EAEAEA] pb-8">
          <span className="rounded-full bg-[#F7F6F3] px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.05em] text-[#787774]">
            Akun &amp; Identitas Akademik
          </span>
          <h1 className="mt-3 font-serif text-[32px] font-normal leading-[1.12] tracking-[-0.03em] text-[#111111] sm:text-[40px]">
            Profil &amp; Verifikasi Saya
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm leading-[1.65] text-[#787774]">
            Kelola informasi profesional Anda di direktori alumni, pantau status
            verifikasi keanggotaan, dan perbarui keamanan akun.
          </p>
        </section>

        {isLoading || !user ? (
          <div className="mt-8 space-y-6">
            <div className="h-44 animate-pulse rounded-[12px] border border-[#EAEAEA] bg-[#FFFFFF]" />
            <div className="h-80 animate-pulse rounded-[12px] border border-[#EAEAEA] bg-[#FFFFFF]" />
          </div>
        ) : (
          <ProfilContent
            key={`${user.id}:${user.updatedAt ?? ""}`}
            user={user}
            refreshUser={refreshUser}
            setUser={setUser}
          />
        )}
      </main>

      <PageFooter />
    </div>
  );
}
