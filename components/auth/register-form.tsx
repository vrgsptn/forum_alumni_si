"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/toast-provider";
import { ApiError, apiFetch } from "@/lib/api";
import type { AcademicStatus, AlumniUser } from "@/types/forum";
import {
  ArrowRightIcon,
  FileIcon,
  UploadIcon,
} from "./auth-icons";
import {
  FormAlert,
  PasswordField,
  SelectField,
  SubmitButton,
  TextField,
} from "./form-controls";

interface RegisterFormState {
  fullName: string;
  nim: string;
  cohortYear: string;
  graduationYear: string;
  academicStatus: AcademicStatus;
  university: string;
  faculty: string;
  studyProgram: string;
  concentration: string;
  email: string;
  password: string;
  confirmPassword: string;
}

type RegisterErrors = Partial<
  Record<keyof RegisterFormState | "verificationDocument", string>
>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_EMAIL_SUFFIXES = ["widyatama.ac.id", ".ac.id", ".edu"];
const NIM_PATTERN = /^\d{8,14}$/;
const MAX_DOC_BYTES = 5 * 1024 * 1024;
const ALLOWED_DOC_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

const COHORT_YEARS = Array.from({ length: 19 }, (_, index) => {
  const year = String(2026 - index);
  return { value: year, label: `Angkatan ${year}` };
});

const GRADUATION_YEARS = [
  { value: "", label: "Pilih tahun lulus (opsional)" },
  ...Array.from({ length: 19 }, (_, index) => {
    const year = String(2026 - index);
    return { value: year, label: `Lulus ${year}` };
  }),
];

const STUDY_PROGRAM_OPTIONS = [
  { value: "Sistem Informasi", label: "Sistem Informasi" },
  { value: "Teknik Informatika", label: "Teknik Informatika" },
  { value: "Manajemen Bisnis", label: "Manajemen Bisnis" },
];

const CONCENTRATION_OPTIONS = [
  {
    value: "",
    label: "Pilih konsentrasi (opsional)",
  },
  {
    value: "Tata Kelola & Enterprise Architecture",
    label: "Tata Kelola & Enterprise Architecture",
  },
  {
    value: "Rekayasa Data & Analitik Bisnis",
    label: "Rekayasa Data & Analitik Bisnis",
  },
  {
    value: "Manajemen Produk & Desain Interaksi",
    label: "Manajemen Produk & Desain Interaksi",
  },
  {
    value: "Keamanan Informasi & Audit TI",
    label: "Keamanan Informasi & Audit TI",
  },
];

function isCampusEmail(email: string): boolean {
  const lower = email.trim().toLowerCase();
  const atIndex = lower.lastIndexOf("@");
  if (atIndex === -1) return false;
  const domain = lower.slice(atIndex + 1);
  return ALLOWED_EMAIL_SUFFIXES.some((suffix) =>
    suffix.startsWith(".") ? domain.endsWith(suffix) : domain === suffix || domain.endsWith(`.${suffix}`),
  );
}

function getPasswordStrength(password: string): {
  label: string;
  badgeClass: string;
} | null {
  if (!password) return null;
  if (password.length < 8) {
    return {
      label: "Terlalu pendek",
      badgeClass: "bg-[#FDEBEC] text-[#9F2F2D]",
    };
  }
  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasSymbol = /[^A-Za-z0-9]/.test(password);

  if (!hasLower || !hasUpper || !hasNumber) {
    return {
      label: "Perlu huruf besar, kecil & angka",
      badgeClass: "bg-[#FDEBEC] text-[#9F2F2D]",
    };
  }

  if (password.length >= 10 && hasSymbol) {
    return { label: "Kuat", badgeClass: "bg-[#EDF3EC] text-[#346538]" };
  }
  return { label: "Memenuhi syarat", badgeClass: "bg-[#FBF3DB] text-[#956400]" };
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function RegisterForm() {
  const router = useRouter();
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState<RegisterFormState>({
    fullName: "",
    nim: "",
    cohortYear: "",
    graduationYear: "",
    academicStatus: "ALUMNI",
    university: "Universitas Widyatama",
    faculty: "Fakultas Teknik",
    studyProgram: "Sistem Informasi",
    concentration: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [verificationDocument, setVerificationDocument] = useState<File | null>(
    null,
  );
  const [errors, setErrors] = useState<RegisterErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const strength = getPasswordStrength(form.password);

  function updateField<K extends keyof RegisterFormState>(
    key: K,
    value: RegisterFormState[K],
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: undefined }));
    }
    if (submitError) {
      setSubmitError(null);
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    if (!file) {
      setVerificationDocument(null);
      return;
    }

    if (!ALLOWED_DOC_TYPES.has(file.type)) {
      setErrors((prev) => ({
        ...prev,
        verificationDocument:
          "Format berkas harus JPG, PNG, WEBP, atau PDF.",
      }));
      event.target.value = "";
      return;
    }

    if (file.size > MAX_DOC_BYTES) {
      setErrors((prev) => ({
        ...prev,
        verificationDocument: "Ukuran berkas maksimal 5 MB.",
      }));
      event.target.value = "";
      return;
    }

    setErrors((prev) => ({ ...prev, verificationDocument: undefined }));
    setVerificationDocument(file);
  }

  function validate(): RegisterErrors {
    const next: RegisterErrors = {};

    if (form.fullName.trim().length < 3) {
      next.fullName = "Nama lengkap minimal terdiri dari 3 karakter.";
    }

    if (!NIM_PATTERN.test(form.nim.trim())) {
      next.nim = "Masukkan NIM numerik 8–14 digit tanpa spasi.";
    }

    if (!form.cohortYear) {
      next.cohortYear = "Pilih tahun angkatan masuk Anda.";
    }

    if (form.graduationYear && form.cohortYear) {
      const grad = Number(form.graduationYear);
      const cohort = Number(form.cohortYear);
      if (grad < cohort) {
        next.graduationYear =
          "Tahun lulus tidak boleh lebih awal dari tahun angkatan.";
      }
    }

    if (!form.university.trim()) {
      next.university = "Nama universitas wajib diisi.";
    }

    if (!form.faculty.trim()) {
      next.faculty = "Nama fakultas wajib diisi.";
    }

    if (!form.studyProgram.trim()) {
      next.studyProgram = "Pilih program studi Anda.";
    }

    const trimmedEmail = form.email.trim();
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      next.email = "Masukkan alamat email yang valid.";
    }
    // else if (!isCampusEmail(trimmedEmail)) {
    //   next.email =
    //     "Gunakan email kampus atau institusi (.ac.id, @widyatama.ac.id, atau .edu).";
    // }

    if (form.password.length < 8) {
      next.password = "Kata sandi minimal 8 karakter.";
    } else if (
      !/[a-z]/.test(form.password) ||
      !/[A-Z]/.test(form.password) ||
      !/\d/.test(form.password)
    ) {
      next.password =
        "Kata sandi wajib memuat huruf besar, huruf kecil, dan angka.";
    }

    if (!form.confirmPassword) {
      next.confirmPassword = "Konfirmasi kata sandi wajib diisi.";
    } else if (form.confirmPassword !== form.password) {
      next.confirmPassword = "Konfirmasi kata sandi tidak cocok.";
    }

    return next;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);

    const validationErrors = validate();
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    setIsLoading(true);
    try {
      const payload = new FormData();
      payload.append("fullName", form.fullName.trim());
      payload.append("nim", form.nim.trim());
      payload.append("cohortYear", form.cohortYear);
      if (form.academicStatus === "ALUMNI" && form.graduationYear) {
        payload.append("graduationYear", form.graduationYear);
      }
      payload.append("academicStatus", form.academicStatus);
      payload.append("university", form.university.trim());
      payload.append("faculty", form.faculty.trim());
      payload.append("studyProgram", form.studyProgram.trim());
      if (form.studyProgram === "Sistem Informasi" && form.concentration.trim()) {
        payload.append("concentration", form.concentration.trim());
      }
      payload.append("email", form.email.trim().toLowerCase());
      payload.append("password", form.password);
      payload.append("confirmPassword", form.confirmPassword);
      if (verificationDocument) {
        payload.append("verificationDocument", verificationDocument);
      }

      await apiFetch<{
        user: AlumniUser;
        requiresEmailVerification: boolean;
        registryMatched?: boolean;
      }>("/api/auth/register", {
        method: "POST",
        body: payload,
      });

      const encodedEmail = encodeURIComponent(form.email.trim().toLowerCase());
      toast.success(
        "Pendaftaran berhasil",
        "Kode verifikasi 6 digit telah dikirimkan ke email Anda.",
      );
      router.push(`/verify-email?email=${encodedEmail}`);
    } catch (error) {
      const errMsg =
        error instanceof ApiError
          ? error.message
          : "Tidak dapat memproses pendaftaran. Periksa koneksi Anda lalu coba kembali.";
      setSubmitError(errMsg);
      toast.error("Pendaftaran gagal", errMsg);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      {submitError ? (
        <FormAlert
          variant="error"
          title="Pendaftaran belum berhasil"
          message={submitError}
        />
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        {/* 1. Identitas Dasar */}
        <div className="space-y-4">
          <TextField
            id="register-fullname"
            name="fullName"
            label="Nama Lengkap"
            placeholder="Nama sesuai ijazah atau KTM"
            autoComplete="name"
            value={form.fullName}
            onChange={(e) => updateField("fullName", e.target.value)}
            error={errors.fullName}
            disabled={isLoading}
          />

          <div className="space-y-1.5">
            <span className="block text-sm font-medium text-[#111111]">
              Status Keanggotaan
            </span>
            <div
              role="radiogroup"
              aria-label="Status Keanggotaan"
              className="grid grid-cols-2 gap-2.5"
            >
              {(
                [
                  { value: "STUDENT", label: "Mahasiswa Aktif" },
                  { value: "ALUMNI", label: "Alumni" },
                ] as const
              ).map((option) => {
                const selected = form.academicStatus === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={isLoading}
                    onClick={() => updateField("academicStatus", option.value)}
                    className={`rounded-[6px] border px-3 py-2.5 text-xs font-medium transition-colors ${
                      selected
                        ? "border-[#111111] bg-[#111111] text-[#FFFFFF]"
                        : "border-[#EAEAEA] bg-[#FFFFFF] text-[#2F3437] hover:bg-[#F7F6F3]"
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="register-nim"
              name="nim"
              label="NIM"
              hint="8–14 digit"
              placeholder="1906341820"
              inputMode="numeric"
              value={form.nim}
              onChange={(e) =>
                updateField("nim", e.target.value.replace(/[^\d]/g, ""))
              }
              error={errors.nim}
              disabled={isLoading}
            />

            <SelectField
              id="register-cohort"
              name="cohortYear"
              label="Angkatan Tahun"
              options={COHORT_YEARS}
              value={form.cohortYear}
              onChange={(e) => updateField("cohortYear", e.target.value)}
              error={errors.cohortYear}
              disabled={isLoading}
            />
          </div>

          {form.academicStatus === "ALUMNI" ? (
            <SelectField
              id="register-graduation-year"
              name="graduationYear"
              label="Tahun Lulus"
              hint="Opsional"
              options={GRADUATION_YEARS}
              value={form.graduationYear}
              onChange={(e) => updateField("graduationYear", e.target.value)}
              error={errors.graduationYear}
              disabled={isLoading}
            />
          ) : null}
        </div>

        {/* 2. Data Akademik */}
        <div className="space-y-4 border-t border-[#EAEAEA] pt-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="register-university"
              name="university"
              label="Universitas"
              value={form.university}
              onChange={(e) => updateField("university", e.target.value)}
              error={errors.university}
              disabled={isLoading}
            />

            <TextField
              id="register-faculty"
              name="faculty"
              label="Fakultas"
              value={form.faculty}
              onChange={(e) => updateField("faculty", e.target.value)}
              error={errors.faculty}
              disabled={isLoading}
            />
          </div>

          <SelectField
            id="register-study-program"
            name="studyProgram"
            label="Program Studi"
            options={STUDY_PROGRAM_OPTIONS}
            value={form.studyProgram}
            onChange={(e) => updateField("studyProgram", e.target.value)}
            error={errors.studyProgram}
            disabled={isLoading}
          />

          {form.studyProgram === "Sistem Informasi" ? (
            <SelectField
              id="register-concentration"
              name="concentration"
              label="Konsentrasi"
              hint="Opsional"
              options={CONCENTRATION_OPTIONS}
              value={form.concentration}
              onChange={(e) => updateField("concentration", e.target.value)}
              error={errors.concentration}
              disabled={isLoading}
            />
          ) : null}
        </div>

        {/* 3. Akun & Keamanan */}
        <div className="space-y-4 border-t border-[#EAEAEA] pt-5">
          <div className="space-y-1.5">
            <TextField
              id="register-email"
              name="email"
              type="email"
              label="Email Kampus / Institusi"
              hint=".ac.id / @widyatama.ac.id"
              placeholder="nama.mahasiswa@widyatama.ac.id"
              autoComplete="email"
              value={form.email}
              onChange={(e) => updateField("email", e.target.value)}
              error={errors.email}
              disabled={isLoading}
            />
            <p className="text-xs leading-relaxed text-[#787774]">
              Kode OTP verifikasi 6 digit akan dikirimkan ke email ini.
            </p>
          </div>

          <div className="space-y-2">
            <PasswordField
              id="register-password"
              name="password"
              label="Kata Sandi"
              hint="Min. 8 karakter (A-z, 0-9)"
              placeholder="Buat kata sandi akun"
              autoComplete="new-password"
              value={form.password}
              onChange={(e) => updateField("password", e.target.value)}
              error={errors.password}
              disabled={isLoading}
            />
            {strength ? (
              <div className="flex items-center justify-between text-xs text-[#787774]">
                <span>Kekuatan kata sandi</span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.05em] ${strength.badgeClass}`}
                >
                  {strength.label}
                </span>
              </div>
            ) : null}
          </div>

          <PasswordField
            id="register-confirm-password"
            name="confirmPassword"
            label="Konfirmasi Kata Sandi"
            placeholder="Ulangi kata sandi di atas"
            autoComplete="new-password"
            value={form.confirmPassword}
            onChange={(e) => updateField("confirmPassword", e.target.value)}
            error={errors.confirmPassword}
            disabled={isLoading}
          />
        </div>

        {/* 4. Dokumen Verifikasi */}
        <div className="space-y-2 border-t border-[#EAEAEA] pt-5">
          <div className="flex items-baseline justify-between gap-2">
            <label
              htmlFor="register-verification-doc"
              className="block text-sm font-medium text-[#111111]"
            >
              Dokumen Verifikasi (KTM / Ijazah)
            </label>
            <span className="font-mono text-[11px] text-[#787774]">
              Opsional &middot; Maks. 5 MB
            </span>
          </div>

          <input
            ref={fileInputRef}
            id="register-verification-doc"
            name="verificationDocument"
            type="file"
            accept=".jpg,.jpeg,.png,.webp,.pdf"
            onChange={handleFileChange}
            disabled={isLoading}
            className="sr-only"
          />

          {verificationDocument ? (
            <div className="flex items-center justify-between gap-3 rounded-[6px] border border-[#EAEAEA] bg-[#F9F9F8] px-3.5 py-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <FileIcon className="h-4 w-4 shrink-0 text-[#2F3437]" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-[#111111]">
                    {verificationDocument.name}
                  </p>
                  <p className="font-mono text-[10px] text-[#787774]">
                    {formatFileSize(verificationDocument.size)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setVerificationDocument(null);
                  if (fileInputRef.current) {
                    fileInputRef.current.value = "";
                  }
                }}
                className="shrink-0 font-mono text-[11px] text-[#9F2F2D] hover:underline"
              >
                Hapus
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={isLoading}
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-[6px] border border-dashed border-[#CFCFCF] bg-[#FFFFFF] px-4 py-3 text-xs text-[#787774] transition-colors hover:border-[#111111] hover:bg-[#F9F9F8] hover:text-[#111111]"
            >
              <UploadIcon className="h-4 w-4 shrink-0" />
              <span>
                Unggah foto KTM atau bukti mahasiswa/alumni (JPG, PNG, WEBP, PDF)
              </span>
            </button>
          )}

          {errors.verificationDocument ? (
            <p role="alert" className="text-xs text-[#9F2F2D]">
              {errors.verificationDocument}
            </p>
          ) : (
            <p className="text-xs text-[#787774]">
              Membantu verifikasi manual apabila NIM Anda belum tercatat otomatis di pangkalan data akademik.
            </p>
          )}
        </div>

        <div className="pt-1">
          <SubmitButton
            label="Daftarkan Akun"
            loadingLabel="Memproses pendaftaran..."
            isLoading={isLoading}
          />
        </div>
      </form>

      {/* Login Link */}
      <div className="border-t border-[#EAEAEA] pt-5">
        <p className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#787774]">
          <span>Sudah memiliki akun Forum Alumni SI?</span>
          <Link
            href="/login"
            className="inline-flex items-center gap-1 font-medium text-[#111111] underline decoration-[#EAEAEA] underline-offset-4 transition-colors hover:decoration-[#111111]"
          >
            <span>Masuk di sini</span>
            <ArrowRightIcon className="h-3.5 w-3.5" />
          </Link>
        </p>
      </div>
    </div>
  );
}
