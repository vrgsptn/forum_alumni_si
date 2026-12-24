"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useToast } from "@/components/ui/toast-provider";
import { ApiError, apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { AlumniUser } from "@/types/forum";
import { ArrowRightIcon } from "./auth-icons";
import {
  FormAlert,
  PasswordField,
  SubmitButton,
  TextField,
} from "./form-controls";

interface LoginErrors {
  identifier?: string;
  password?: string;
}

interface StatusMessage {
  variant: "error" | "success" | "info";
  title: string;
  message: string;
  verifyEmail?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NIM_PATTERN = /^\d{8,14}$/;

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const reason = searchParams.get("reason");
  const isIdleExpired = reason === "idle";
  const isSecurityRevoked = reason === "security";
  const { setUser } = useAuth();
  const toast = useToast();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [errors, setErrors] = useState<LoginErrors>({});
  const [isLoading, setIsLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<StatusMessage | null>(null);

  const [showForgot, setShowForgot] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetLoading, setResetLoading] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  function validate(): LoginErrors {
    const nextErrors: LoginErrors = {};
    const trimmed = identifier.trim();

    if (!trimmed) {
      nextErrors.identifier = "Masukkan alamat email atau NIM alumni Anda.";
    } else if (!EMAIL_PATTERN.test(trimmed) && !NIM_PATTERN.test(trimmed)) {
      nextErrors.identifier =
        "Gunakan format email yang valid atau NIM numerik (8–14 digit).";
    }

    if (!password) {
      nextErrors.password = "Kata sandi wajib diisi.";
    }

    return nextErrors;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatusMessage(null);

    const validationErrors = validate();
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    setIsLoading(true);
    try {
      const response = await apiFetch<{ user: AlumniUser }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          identifier: identifier.trim(),
          password,
          rememberMe,
        }),
      });

      const loggedInUser = response.user;
      setUser(loggedInUser);
      setStatusMessage(null);

      const hasAdminAccess = Array.isArray(loggedInUser.permissions)
        ? loggedInUser.permissions.includes("admin.access")
        : loggedInUser.role === "ADMIN" || loggedInUser.role === "SUPER_ADMIN";
      const isVerifiedUser =
        loggedInUser.verificationStatus === "APPROVED" &&
        loggedInUser.isVerified === true;
      const canEnterCommunity =
        hasAdminAccess ||
        (isVerifiedUser &&
          (Array.isArray(loggedInUser.permissions)
            ? loggedInUser.permissions.includes("community.access")
            : true));

      toast.success(
        "Berhasil masuk",
        canEnterCommunity
          ? `Selamat datang kembali, ${loggedInUser.fullName}.`
          : "Mengarahkan ke halaman profil & status verifikasi Anda.",
      );
      router.replace(canEnterCommunity ? "/" : "/profil");
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 403 && error.code === "EMAIL_NOT_VERIFIED") {
          const detailsEmail =
            error.details &&
            typeof error.details === "object" &&
            "email" in error.details &&
            typeof (error.details as { email?: unknown }).email === "string"
              ? (error.details as { email: string }).email
              : EMAIL_PATTERN.test(identifier.trim())
                ? identifier.trim()
                : "";

          const msg =
            error.message ||
            "Akun Anda belum mengonfirmasi alamat email kampus. Verifikasikan email Anda melalui kode OTP atau tautan verifikasi untuk melanjutkan.";
          setStatusMessage({
            variant: "info",
            title: "Email belum diverifikasi",
            message: msg,
            verifyEmail: detailsEmail,
          });
          toast.info("Email belum diverifikasi", msg);
          return;
        }

        if (
          error.status === 423 ||
          error.status === 429 ||
          error.code === "ACCOUNT_LOCKED" ||
          error.code === "RATE_LIMITED"
        ) {
          setStatusMessage({
            variant: "error",
            title: "Akses ditangguhkan sementara",
            message: error.message,
          });
          toast.error("Akses ditangguhkan sementara", error.message);
          return;
        }

        setStatusMessage({
          variant: "error",
          title: "Gagal masuk ke akun",
          message: error.message,
        });
        toast.error("Gagal masuk ke akun", error.message);
        return;
      }

      const fallbackMsg =
        "Tidak dapat terhubung ke server autentikasi. Periksa koneksi Anda lalu coba kembali.";
      setStatusMessage({
        variant: "error",
        title: "Koneksi terganggu",
        message: fallbackMsg,
      });
      toast.error("Koneksi terganggu", fallbackMsg);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleResetRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedEmail = resetEmail.trim();
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setStatusMessage({
        variant: "error",
        title: "Email pemulihan tidak valid",
        message:
          "Masukkan alamat email yang terdaftar untuk menerima tautan pengaturan ulang kata sandi.",
      });
      return;
    }

    setStatusMessage(null);
    setResetLoading(true);
    try {
      const response = await apiFetch<{ message?: string } | undefined>(
        "/api/auth/forgot-password",
        {
          method: "POST",
          body: JSON.stringify({ email: trimmedEmail }),
        },
      );
      const msg =
        response?.message ||
        `Jika email ${trimmedEmail} terdaftar, tautan pengaturan ulang kata sandi telah dikirimkan ke kotak masuk Anda.`;
      setResetSent(true);
      setResetMessage(msg);
      toast.success("Permintaan pemulihan dikirim", msg);
    } catch (error) {
      const errMsg =
        error instanceof ApiError
          ? error.message
          : "Terjadi kesalahan saat memproses permintaan pemulihan kata sandi.";
      setStatusMessage({
        variant: "error",
        title: "Gagal mengirim tautan pemulihan",
        message: errMsg,
      });
      toast.error("Gagal mengirim tautan pemulihan", errMsg);
    } finally {
      setResetLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      {isSecurityRevoked && !statusMessage ? (
        <FormAlert
          variant="error"
          title="Sesi dihentikan demi keamanan"
          message="Aktivitas token tidak valid terdeteksi. Silakan masuk kembali dan pertimbangkan memperbarui kata sandi Anda."
        />
      ) : isIdleExpired && !statusMessage ? (
        <FormAlert
          variant="info"
          title="Sesi berakhir otomatis"
          message="Anda dikeluarkan karena tidak ada aktivitas demi keamanan akun. Silakan masuk kembali."
        />
      ) : null}
      {statusMessage ? (
        <div className="space-y-2.5">
          <FormAlert
            variant={statusMessage.variant}
            title={statusMessage.title}
            message={statusMessage.message}
          />
          {statusMessage.verifyEmail !== undefined ? (
            <Link
              href={
                statusMessage.verifyEmail
                  ? `/verify-email?email=${encodeURIComponent(statusMessage.verifyEmail)}`
                  : "/verify-email"
              }
              className="inline-flex w-full items-center justify-center gap-2 rounded-[6px] border border-[#1F6C9F]/30 bg-[#E1F3FE]/60 px-3.5 py-2 text-xs font-medium text-[#1F6C9F] transition-colors hover:bg-[#E1F3FE]"
            >
              <span>Buka Halaman Verifikasi Email</span>
              <ArrowRightIcon className="h-3.5 w-3.5" />
            </Link>
          ) : null}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
        <TextField
          id="login-identifier"
          name="identifier"
          label="Email atau NIM"
          hint="NIM 8–14 digit"
          placeholder="nama.alumni@widyatama.ac.id atau NIM"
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

        <div className="space-y-2">
          <PasswordField
            id="login-password"
            name="password"
            label="Kata Sandi"
            placeholder="Masukkan kata sandi Anda"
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

          <div className="flex items-center justify-between pt-1">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#2F3437]">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-3.5 w-3.5 rounded-[3px] border border-[#CFCFCF] accent-[#111111]"
              />
              <span>Tetap masuk di perangkat ini</span>
            </label>

            <button
              type="button"
              onClick={() => {
                setShowForgot((prev) => !prev);
                setResetSent(false);
                setResetMessage(null);
                setStatusMessage(null);
              }}
              className="text-xs font-medium text-[#787774] underline decoration-[#EAEAEA] underline-offset-4 transition-colors hover:text-[#111111] hover:decoration-[#111111]"
            >
              Lupa kata sandi?
            </button>
          </div>
        </div>

        <SubmitButton
          label="Masuk ke Forum"
          loadingLabel="Memverifikasi kredensial..."
          isLoading={isLoading}
        />
      </form>

      {/* Inline Forgot Password Drawer */}
      {showForgot ? (
        <div className="space-y-3 rounded-[8px] border border-[#EAEAEA] bg-[#F9F9F8] p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-[#111111]">
              Pemulihan Kata Sandi
            </p>
            <button
              type="button"
              onClick={() => setShowForgot(false)}
              className="font-mono text-[11px] text-[#787774] hover:text-[#111111]"
            >
              Tutup
            </button>
          </div>

          {resetSent ? (
            <p className="text-xs leading-relaxed text-[#346538]">
              {resetMessage}
            </p>
          ) : (
            <form onSubmit={handleResetRequest} noValidate className="space-y-3">
              <p className="text-xs leading-relaxed text-[#787774]">
                Masukkan email yang terdaftar pada akun Forum Alumni SI untuk
                menerima tautan pengaturan ulang kata sandi.
              </p>
              <div className="flex gap-2">
                <input
                  type="email"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="nama.anda@widyatama.ac.id"
                  aria-label="Email pemulihan"
                  disabled={resetLoading}
                  className="w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-xs text-[#111111] placeholder:text-[#787774]/70 focus:border-[#111111] focus:outline-none disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={resetLoading}
                  className="shrink-0 rounded-[6px] border border-[#111111] bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#FFFFFF] disabled:opacity-60"
                >
                  {resetLoading ? "Mengirim..." : "Kirim"}
                </button>
              </div>
            </form>
          )}
        </div>
      ) : null}

      {/* Register Link */}
      <div className="border-t border-[#EAEAEA] pt-3.5">
        <p className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#787774]">
          <span>Belum terdaftar sebagai anggota forum?</span>
          <Link
            href="/register"
            className="inline-flex items-center gap-1 font-medium text-[#111111] underline decoration-[#EAEAEA] underline-offset-4 transition-colors hover:decoration-[#111111]"
          >
            <span>Daftar akun anggota</span>
            <ArrowRightIcon className="h-3.5 w-3.5" />
          </Link>
        </p>
      </div>
    </div>
  );
}
