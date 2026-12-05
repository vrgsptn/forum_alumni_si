"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { setClientSession } from "@/lib/auth-session";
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

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NIM_PATTERN = /^\d{8,14}$/;

export function LoginForm() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [errors, setErrors] = useState<LoginErrors>({});
  const [isLoading, setIsLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    variant: "error" | "success" | "info";
    title: string;
    message: string;
  } | null>(null);

  const [showForgot, setShowForgot] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetSent, setResetSent] = useState(false);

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
    } else if (password.length < 6) {
      nextErrors.password = "Kata sandi minimal terdiri dari 6 karakter.";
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
    await new Promise((resolve) => setTimeout(resolve, 800));

    // Simulasi validasi kredensial agar state error mudah diuji
    if (password === "salah123" || identifier.trim() === "gagal@alumni-si.ac.id") {
      setIsLoading(false);
      setStatusMessage({
        variant: "error",
        title: "Gagal memverifikasi akun",
        message:
          "Kombinasi email/NIM dan kata sandi tidak ditemukan. Periksa kembali data Anda atau gunakan tautan pemulihan kata sandi.",
      });
      return;
    }

    setClientSession(rememberMe);
    setIsLoading(false);
    setStatusMessage({
      variant: "success",
      title: "Berhasil masuk",
      message:
        "Sesi alumni terverifikasi. Mengarahkan Anda ke beranda Forum Alumni SI...",
    });

    setTimeout(() => {
      router.replace("/");
      router.refresh();
    }, 550);
  }

  function handleResetRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!EMAIL_PATTERN.test(resetEmail.trim())) {
      setStatusMessage({
        variant: "error",
        title: "Email pemulihan tidak valid",
        message: "Masukkan alamat email alumni yang terdaftar untuk menerima tautan reset.",
      });
      return;
    }
    setStatusMessage(null);
    setResetSent(true);
  }

  return (
    <div className="space-y-6">
      {statusMessage ? (
        <FormAlert
          variant={statusMessage.variant}
          title={statusMessage.title}
          message={statusMessage.message}
        />
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <TextField
          id="login-identifier"
          name="identifier"
          label="Email atau NIM"
          hint="Contoh: 1906341820"
          placeholder="raka.pradipta@widyatama.ac.id atau NIM"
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
        <div className="rounded-[8px] border border-[#EAEAEA] bg-[#F9F9F8] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-[#111111]">
              Pemulihan Kata Sandi Alumni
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
              Tautan pengaturan ulang kata sandi telah dikirim ke{" "}
              <span className="font-mono font-medium">{resetEmail}</span>.
              Periksa kotak masuk atau folder spam Anda.
            </p>
          ) : (
            <form onSubmit={handleResetRequest} noValidate className="space-y-3">
              <p className="text-xs leading-relaxed text-[#787774]">
                Masukkan email yang terdaftar pada data alumni SI untuk menerima
                tautan pengaturan ulang kata sandi.
              </p>
              <div className="flex gap-2">
                <input
                  type="email"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="nama.alumni@domain.id"
                  aria-label="Email pemulihan"
                  className="w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-xs text-[#111111] placeholder:text-[#787774]/70 focus:border-[#111111] focus:outline-none"
                />
                <button
                  type="submit"
                  className="shrink-0 rounded-[6px] border border-[#111111] bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#FFFFFF]"
                >
                  Kirim
                </button>
              </div>
            </form>
          )}
        </div>
      ) : null}

      {/* Register Link */}
      <div className="border-t border-[#EAEAEA] pt-5">
        <p className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#787774]">
          <span>Belum terdaftar sebagai anggota forum?</span>
          <Link
            href="/register"
            className="inline-flex items-center gap-1 font-medium text-[#111111] underline decoration-[#EAEAEA] underline-offset-4 transition-colors hover:decoration-[#111111]"
          >
            <span>Daftar akun alumni</span>
            <ArrowRightIcon className="h-3.5 w-3.5" />
          </Link>
        </p>
      </div>
    </div>
  );
}
