"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useToast } from "@/components/ui/toast-provider";
import { ApiError, apiFetch } from "@/lib/api";
import { ArrowRightIcon } from "./auth-icons";
import { FormAlert, PasswordField, SubmitButton } from "./form-controls";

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

export function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const toast = useToast();
  const token = searchParams.get("token")?.trim() ?? "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<{
    password?: string;
    confirmPassword?: string;
  }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const strength = getPasswordStrength(password);

  function validate() {
    const next: { password?: string; confirmPassword?: string } = {};

    if (password.length < 8) {
      next.password = "Kata sandi baru minimal 8 karakter.";
    } else if (
      !/[a-z]/.test(password) ||
      !/[A-Z]/.test(password) ||
      !/\d/.test(password)
    ) {
      next.password =
        "Kata sandi wajib memuat huruf besar, huruf kecil, dan angka.";
    }

    if (!confirmPassword) {
      next.confirmPassword = "Konfirmasi kata sandi wajib diisi.";
    } else if (confirmPassword !== password) {
      next.confirmPassword = "Konfirmasi kata sandi tidak cocok.";
    }

    return next;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);

    if (!token) {
      setSubmitError(
        "Token pengaturan ulang tidak ditemukan pada tautan ini. Silakan ajukan ulang dari halaman masuk.",
      );
      return;
    }

    const validationErrors = validate();
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    setIsLoading(true);
    try {
      await apiFetch("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({
          token,
          password,
          confirmPassword,
        }),
      });
      setIsSuccess(true);
      toast.success(
        "Kata sandi diperbarui",
        "Silakan masuk kembali menggunakan kata sandi baru Anda.",
      );
    } catch (error) {
      const errMsg =
        error instanceof ApiError
          ? error.message
          : "Gagal mengatur ulang kata sandi. Tautan mungkin sudah kedaluwarsa.";
      setSubmitError(errMsg);
      toast.error("Pengaturan ulang gagal", errMsg);
    } finally {
      setIsLoading(false);
    }
  }

  if (!token) {
    return (
      <div className="space-y-6">
        <FormAlert
          variant="error"
          title="Tautan tidak valid"
          message="Token pengaturan ulang kata sandi tidak ditemukan atau sudah tidak berlaku. Ajukan tautan pemulihan baru dari halaman masuk."
        />
        <Link
          href="/login"
          className="inline-flex w-full items-center justify-center gap-2 rounded-[6px] bg-[#111111] px-4 py-2.5 text-sm font-medium text-[#FFFFFF] transition-all duration-150 hover:bg-[#333333]"
        >
          <span>Kembali ke Halaman Masuk</span>
          <ArrowRightIcon className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  if (isSuccess) {
    return (
      <div className="space-y-6">
        <FormAlert
          variant="success"
          title="Kata sandi berhasil diperbarui"
          message="Kata sandi akun Anda telah diganti dan seluruh sesi lama telah dikeluarkan. Silakan masuk kembali menggunakan kata sandi baru."
        />
        <Link
          href="/login"
          className="inline-flex w-full items-center justify-center gap-2 rounded-[6px] bg-[#111111] px-4 py-2.5 text-sm font-medium text-[#FFFFFF] transition-all duration-150 hover:bg-[#333333] active:scale-[0.98]"
        >
          <span>Masuk ke Forum Alumni</span>
          <ArrowRightIcon className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {submitError ? (
        <FormAlert
          variant="error"
          title="Pengaturan ulang gagal"
          message={submitError}
        />
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="space-y-2">
          <PasswordField
            id="reset-password"
            name="password"
            label="Kata Sandi Baru"
            hint="Min. 8 karakter (A-z, 0-9)"
            placeholder="Masukkan kata sandi baru"
            autoComplete="new-password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (errors.password) {
                setErrors((prev) => ({ ...prev, password: undefined }));
              }
            }}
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
          id="reset-confirm-password"
          name="confirmPassword"
          label="Konfirmasi Kata Sandi Baru"
          placeholder="Ulangi kata sandi baru"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => {
            setConfirmPassword(e.target.value);
            if (errors.confirmPassword) {
              setErrors((prev) => ({ ...prev, confirmPassword: undefined }));
            }
          }}
          error={errors.confirmPassword}
          disabled={isLoading}
        />

        <div className="pt-1">
          <SubmitButton
            label="Simpan Kata Sandi Baru"
            loadingLabel="Memperbarui kata sandi..."
            isLoading={isLoading}
          />
        </div>
      </form>

      <div className="border-t border-[#EAEAEA] pt-5">
        <Link
          href="/login"
          className="inline-flex items-center gap-1 text-xs font-medium text-[#787774] hover:text-[#111111]"
        >
          <span>Kembali ke Halaman Masuk</span>
          <ArrowRightIcon className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
