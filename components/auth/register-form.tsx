"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRightIcon } from "./auth-icons";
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
  email: string;
  concentration: string;
  password: string;
  confirmPassword: string;
}

type RegisterErrors = Partial<Record<keyof RegisterFormState, string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NIM_PATTERN = /^\d{8,14}$/;

const COHORT_YEARS = Array.from({ length: 18 }, (_, index) => {
  const year = String(2025 - index);
  return { value: year, label: `Angkatan ${year}` };
});

const CONCENTRATION_OPTIONS = [
  {
    value: "tata-kelola-ea",
    label: "Sistem Informasi — Tata Kelola & Enterprise Architecture",
  },
  {
    value: "rekayasa-data",
    label: "Sistem Informasi — Rekayasa Data & Analitik Bisnis",
  },
  {
    value: "manajemen-produk-ux",
    label: "Sistem Informasi — Manajemen Produk & Desain Interaksi",
  },
  {
    value: "keamanan-audit-ti",
    label: "Sistem Informasi — Keamanan Informasi & Audit TI",
  },
];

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
  const hasNumber = /\d/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasSymbol = /[^A-Za-z0-9]/.test(password);
  const score = [hasNumber, hasUpper, hasSymbol].filter(Boolean).length;

  if (score >= 2 && password.length >= 10) {
    return { label: "Kuat", badgeClass: "bg-[#EDF3EC] text-[#346538]" };
  }
  return { label: "Cukup", badgeClass: "bg-[#FBF3DB] text-[#956400]" };
}

export function RegisterForm() {
  const [form, setForm] = useState<RegisterFormState>({
    fullName: "",
    nim: "",
    cohortYear: "",
    email: "",
    concentration: "",
    password: "",
    confirmPassword: "",
  });

  const [errors, setErrors] = useState<RegisterErrors>({});
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const strength = getPasswordStrength(form.password);

  function updateField<K extends keyof RegisterFormState>(
    key: K,
    value: RegisterFormState[K],
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: undefined }));
    }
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

    if (!EMAIL_PATTERN.test(form.email.trim())) {
      next.email = "Masukkan alamat email aktif yang valid.";
    }

    if (!form.concentration) {
      next.concentration = "Pilih program studi atau konsentrasi Anda.";
    }

    if (form.password.length < 8) {
      next.password = "Kata sandi minimal 8 karakter.";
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
    const validationErrors = validate();
    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    setIsLoading(true);
    await new Promise((resolve) => setTimeout(resolve, 900));
    setIsLoading(false);
    setIsSubmitted(true);
  }

  if (isSubmitted) {
    return (
      <div className="space-y-6">
        <FormAlert
          variant="success"
          title="Pendaftaran akun alumni diterima"
          message={`Data atas nama ${form.fullName.trim()} (NIM ${form.nim.trim()}, Angkatan ${form.cohortYear}) telah dicatat untuk verifikasi. Tautan aktivasi dikirim ke ${form.email.trim()}.`}
        />

        <div className="rounded-[8px] border border-[#EAEAEA] bg-[#F9F9F8] p-5 space-y-3 text-xs text-[#2F3437]">
          <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#787774]">
            Ringkasan Pendaftaran
          </p>
          <dl className="grid grid-cols-2 gap-y-2.5 gap-x-4">
            <div>
              <dt className="text-[#787774]">Nama Lengkap</dt>
              <dd className="font-medium text-[#111111]">{form.fullName}</dd>
            </div>
            <div>
              <dt className="text-[#787774]">NIM / Angkatan</dt>
              <dd className="font-mono font-medium text-[#111111]">
                {form.nim} / {form.cohortYear}
              </dd>
            </div>
          </dl>
        </div>

        <Link
          href="/login"
          className="inline-flex w-full items-center justify-center gap-2 rounded-[6px] bg-[#111111] px-4 py-2.5 text-sm font-medium text-[#FFFFFF] transition-all duration-150 hover:bg-[#333333] active:scale-[0.98]"
        >
          <span>Lanjut ke Halaman Masuk</span>
          <ArrowRightIcon className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <TextField
          id="register-fullname"
          name="fullName"
          label="Nama Lengkap"
          placeholder="Contoh: Raka Pradipta"
          autoComplete="name"
          value={form.fullName}
          onChange={(e) => updateField("fullName", e.target.value)}
          error={errors.fullName}
          disabled={isLoading}
        />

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
            placeholder="Pilih angkatan"
            options={COHORT_YEARS}
            value={form.cohortYear}
            onChange={(e) => updateField("cohortYear", e.target.value)}
            error={errors.cohortYear}
            disabled={isLoading}
          />
        </div>

        <TextField
          id="register-email"
          name="email"
          type="email"
          label="Email Aktif"
          placeholder="raka.pradipta@perusahaan.co.id"
          autoComplete="email"
          value={form.email}
          onChange={(e) => updateField("email", e.target.value)}
          error={errors.email}
          disabled={isLoading}
        />

        <SelectField
          id="register-concentration"
          name="concentration"
          label="Program Studi / Konsentrasi"
          placeholder="Pilih konsentrasi Sistem Informasi"
          options={CONCENTRATION_OPTIONS}
          value={form.concentration}
          onChange={(e) => updateField("concentration", e.target.value)}
          error={errors.concentration}
          disabled={isLoading}
        />

        <div className="space-y-2">
          <PasswordField
            id="register-password"
            name="password"
            label="Kata Sandi"
            hint="Minimal 8 karakter"
            placeholder="Buat kata sandi akun"
            autoComplete="new-password"
            value={form.password}
            onChange={(e) => updateField("password", e.target.value)}
            error={errors.password}
            disabled={isLoading}
          />
          {strength ? (
            <div className="flex items-center justify-between text-[11px] text-[#787774]">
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

        <div className="pt-2">
          <SubmitButton
            label="Daftarkan Akun Alumni"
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
