"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRightIcon,
  ShieldCheckIcon,
} from "@/components/auth/auth-icons";
import {
  FormAlert,
  PasswordField,
  SubmitButton,
  TextField,
} from "@/components/auth/form-controls";
import { useToast } from "@/components/ui/toast-provider";
import { ApiError, apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { AlumniUser } from "@/types/forum";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NIM_PATTERN = /^\d{8,14}$/;

export function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const reason = searchParams.get("reason");
  const isIdleExpired = reason === "idle";
  const isSecurityRevoked = reason === "security";
  const { refreshUser, setUser } = useAuth();
  const toast = useToast();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [errors, setErrors] = useState<{
    identifier?: string;
    password?: string;
  }>({});
  const [statusError, setStatusError] = useState<{
    title: string;
    message: string;
  } | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  function validate() {
    const next: { identifier?: string; password?: string } = {};
    const trimmed = identifier.trim();

    if (!trimmed) {
      next.identifier = "Masukkan email atau NIM administrator.";
    } else if (!EMAIL_PATTERN.test(trimmed) && !NIM_PATTERN.test(trimmed)) {
      next.identifier =
        "Gunakan format email yang valid atau NIM numerik (8–14 digit).";
    }

    if (!password) {
      next.password = "Kata sandi wajib diisi.";
    }

    return next;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatusError(null);

    const validationErrors = validate();
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    setIsLoading(true);
    try {
      const response = await apiFetch<{ user: AlumniUser }>(
        "/api/auth/admin-login",
        {
          method: "POST",
          body: JSON.stringify({
            identifier: identifier.trim(),
            password,
            rememberMe,
          }),
        },
      );

      setUser(response.user);
      await refreshUser();
      toast.success(
        "Masuk ke Console Admin",
        `Selamat datang, ${response.user.fullName}.`,
      );
      router.replace("/admin");
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 403 && error.code === "ADMIN_REQUIRED") {
          const msg =
            "Akun ini bukan akun administrator. Silakan masuk melalui portal anggota alumni.";
          setStatusError({
            title: "Akses administrator ditolak",
            message: msg,
          });
          toast.error("Akses administrator ditolak", msg);
          return;
        }

        if (
          error.code === "ACCOUNT_SUSPENDED" ||
          error.code === "ACCOUNT_INACTIVE"
        ) {
          setStatusError({
            title: "Akun tidak aktif",
            message: error.message,
          });
          toast.error("Akun tidak aktif", error.message);
          return;
        }

        setStatusError({
          title: "Gagal masuk ke Console Admin",
          message: error.message,
        });
        toast.error("Gagal masuk ke Console Admin", error.message);
        return;
      }

      const fallbackMsg =
        "Tidak dapat terhubung ke server autentikasi. Periksa koneksi Anda lalu coba kembali.";
      setStatusError({
        title: "Koneksi terganggu",
        message: fallbackMsg,
      });
      toast.error("Koneksi terganggu", fallbackMsg);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 rounded-[8px] border border-[#EAEAEA] bg-[#F7F6F3] px-3.5 py-2.5 text-xs text-[#2F3437]">
        <ShieldCheckIcon className="h-4 w-4 shrink-0 text-[#111111]" />
        <span>
          Sesi terpisah dengan audit trail &amp; otorisasi peran administratif.
        </span>
      </div>

      {isSecurityRevoked && !statusError ? (
        <FormAlert
          variant="error"
          title="Sesi admin dihentikan demi keamanan"
          message="Aktivitas token tidak valid terdeteksi. Silakan masuk kembali dan pertimbangkan memperbarui kata sandi Anda."
        />
      ) : isIdleExpired && !statusError ? (
        <FormAlert
          variant="info"
          title="Sesi admin berakhir otomatis"
          message="Anda dikeluarkan karena tidak ada aktivitas demi keamanan Console Admin. Silakan masuk kembali."
        />
      ) : null}

      {statusError ? (
        <FormAlert
          variant="error"
          title={statusError.title}
          message={statusError.message}
        />
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <TextField
          id="admin-login-identifier"
          name="identifier"
          label="Email atau NIM Administrator"
          placeholder="admin.si@widyatama.ac.id atau NIM"
          autoComplete="username"
          value={identifier}
          onChange={(e) => {
            setIdentifier(e.target.value);
            if (errors.identifier) {
              setErrors((prev) => ({ ...prev, identifier: undefined }));
            }
          }}
          error={errors.identifier}
          disabled={isLoading}
        />

        <PasswordField
          id="admin-login-password"
          name="password"
          label="Kata Sandi"
          placeholder="Masukkan kata sandi administrator"
          autoComplete="current-password"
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

        <label className="inline-flex cursor-pointer items-center gap-2 pt-0.5 text-xs text-[#2F3437]">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            className="h-3.5 w-3.5 rounded-[3px] border border-[#CFCFCF] accent-[#111111]"
          />
          <span>Ingat sesi admin di perangkat ini</span>
        </label>

        <div className="pt-1">
          <SubmitButton
            label="Masuk ke Console Admin"
            loadingLabel="Memverifikasi hak akses..."
            isLoading={isLoading}
          />
        </div>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EAEAEA] pt-5 text-xs text-[#787774]">
        <Link
          href="/login"
          className="inline-flex items-center gap-1 font-medium text-[#111111] underline decoration-[#EAEAEA] underline-offset-4 transition-colors hover:decoration-[#111111]"
        >
          <span>Portal Masuk Alumni</span>
          <ArrowRightIcon className="h-3.5 w-3.5" />
        </Link>
        <Link href="/" className="hover:text-[#111111]">
          Website Alumni
        </Link>
      </div>
    </div>
  );
}
