"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useToast } from "@/components/ui/toast-provider";
import { ApiError, apiFetch } from "@/lib/api";
import type { AlumniUser, VerificationStatus } from "@/types/forum";
import {
  ArrowRightIcon,
  MailIcon,
  ShieldCheckIcon,
  SpinnerIcon,
} from "./auth-icons";
import { FormAlert, SubmitButton, TextField } from "./form-controls";

interface VerifyResponse {
  user: AlumniUser;
  verificationStatus: VerificationStatus;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function VerifyEmailForm() {
  const searchParams = useSearchParams();
  const toast = useToast();
  const tokenParam = searchParams.get("token")?.trim() ?? "";
  const emailParam = searchParams.get("email")?.trim() ?? "";

  const [email, setEmail] = useState(emailParam);
  const [otp, setOtp] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isAutoVerifying, setIsAutoVerifying] = useState(Boolean(tokenParam));
  const [resendLoading, setResendLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [verifiedResult, setVerifiedResult] = useState<VerifyResponse | null>(
    null,
  );

  const submittedTokenRef = useRef<string | null>(null);

  useEffect(() => {
    if (!tokenParam || submittedTokenRef.current === tokenParam) {
      return;
    }
    submittedTokenRef.current = tokenParam;

    apiFetch<VerifyResponse>("/api/auth/verify-email", {
      method: "POST",
      body: JSON.stringify({ token: tokenParam }),
    })
      .then((res) => {
        setVerifiedResult(res);
        setErrorMessage(null);
        const approved =
          res.verificationStatus === "APPROVED" || res.user?.isVerified;
        toast.success(
          "Email berhasil diverifikasi",
          approved
            ? "Akun Anda langsung disetujui melalui pangkalan data akademik."
            : "Silakan masuk untuk memantau status verifikasi di halaman Profil.",
        );
      })
      .catch((error) => {
        const errMsg =
          error instanceof ApiError
            ? error.message
            : "Tautan verifikasi tidak valid atau sudah kedaluwarsa. Gunakan kode OTP 6 digit di bawah ini.";
        setErrorMessage(errMsg);
        toast.error("Verifikasi tautan gagal", errMsg);
      })
      .finally(() => {
        setIsAutoVerifying(false);
      });
  }, [tokenParam, toast]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  async function handleOtpSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);

    const trimmedEmail = email.trim().toLowerCase();
    const trimmedOtp = otp.trim();

    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setErrorMessage("Masukkan alamat email yang digunakan saat mendaftar.");
      return;
    }

    if (!/^\d{6}$/.test(trimmedOtp)) {
      setErrorMessage("Kode OTP harus terdiri dari 6 digit angka.");
      return;
    }

    setIsLoading(true);
    try {
      const res = await apiFetch<VerifyResponse>("/api/auth/verify-email", {
        method: "POST",
        body: JSON.stringify({
          email: trimmedEmail,
          otp: trimmedOtp,
        }),
      });
      setVerifiedResult(res);
      const approved =
        res.verificationStatus === "APPROVED" || res.user?.isVerified;
      toast.success(
        "Email berhasil diverifikasi",
        approved
          ? "Identitas akademik terverifikasi penuh."
          : "Akun aktif. Menunggu persetujuan administrator.",
      );
    } catch (error) {
      const errMsg =
        error instanceof ApiError
          ? error.message
          : "Gagal memverifikasi kode OTP. Periksa kembali kode Anda.";
      setErrorMessage(errMsg);
      toast.error("Verifikasi OTP gagal", errMsg);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleResendOtp() {
    setErrorMessage(null);
    setInfoMessage(null);

    const trimmedEmail = email.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setErrorMessage(
        "Masukkan alamat email terdaftar terlebih dahulu untuk mengirim ulang OTP.",
      );
      return;
    }

    setResendLoading(true);
    try {
      await apiFetch("/api/auth/resend-verification", {
        method: "POST",
        body: JSON.stringify({ email: trimmedEmail }),
      });
      setCooldown(60);
      const msg = `Kode OTP baru telah dikirim ke ${trimmedEmail}. Periksa kotak masuk atau log dev-outbox Anda.`;
      setInfoMessage(msg);
      toast.info("Kode OTP dikirim ulang", `Periksa kotak masuk ${trimmedEmail}.`);
    } catch (error) {
      const errMsg =
        error instanceof ApiError
          ? error.message
          : "Gagal mengirim ulang kode verifikasi.";
      setErrorMessage(errMsg);
      toast.error("Gagal mengirim ulang OTP", errMsg);
    } finally {
      setResendLoading(false);
    }
  }

  if (isAutoVerifying) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-[10px] border border-[#EAEAEA] bg-[#F9F9F8] px-6 py-10 text-center">
        <SpinnerIcon className="h-6 w-6 animate-spin text-[#111111]" />
        <div className="space-y-1">
          <p className="text-sm font-medium text-[#111111]">
            Memverifikasi tautan email Anda...
          </p>
          <p className="text-xs text-[#787774]">
            Sistem sedang mencocokkan token verifikasi dan data registri akademik.
          </p>
        </div>
      </div>
    );
  }

  if (verifiedResult) {
    const isFullyVerified =
      verifiedResult.verificationStatus === "APPROVED" ||
      verifiedResult.user?.isVerified;

    return (
      <div className="space-y-6">
        <div
          className={`rounded-[10px] border p-5 space-y-3 ${
            isFullyVerified
              ? "border-[#346538]/20 bg-[#EDF3EC]/70"
              : "border-[#956400]/20 bg-[#FBF3DB]/70"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.05em] ${
                isFullyVerified
                  ? "bg-[#EDF3EC] text-[#346538]"
                  : "bg-[#FBF3DB] text-[#956400]"
              }`}
            >
              <ShieldCheckIcon className="h-3.5 w-3.5" />
              <span>
                {isFullyVerified
                  ? "Disetujui Otomatis"
                  : "Menunggu Verifikasi Admin"}
              </span>
            </span>
            <span className="font-mono text-[11px] text-[#787774]">
              NIM {verifiedResult.user.nim}
            </span>
          </div>

          <div className="space-y-1">
            <p className="text-sm font-semibold text-[#111111]">
              Email Anda telah berhasil dikonfirmasi
            </p>
            <p className="break-words text-xs leading-relaxed text-[#2F3437] [overflow-wrap:anywhere]">
              {isFullyVerified
                ? `Identitas akademik atas nama ${verifiedResult.user.fullName} cocok dengan Pangkalan Data Akademik (${verifiedResult.user.university}). Akun Anda kini berstatus disetujui dan terverifikasi penuh.`
                : `Alamat email ${verifiedResult.user.email} kini aktif. Anda dapat masuk untuk membuka Halaman Profil & Verifikasi guna memantau status persetujuan dan memperbarui data atau dokumen pendukung. Akses ke forum utama akan terbuka setelah administrator menyetujui pendaftaran Anda.`}
            </p>
          </div>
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
      {errorMessage ? (
        <FormAlert
          variant="error"
          title="Verifikasi belum berhasil"
          message={errorMessage}
        />
      ) : null}

      {infoMessage ? (
        <FormAlert
          variant="info"
          title="Kode verifikasi dikirim"
          message={infoMessage}
        />
      ) : null}

      <div className="flex items-start gap-3 rounded-[8px] border border-[#EAEAEA] bg-[#F9F9F8] p-4">
        <MailIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#2F3437]" />
        <p className="text-xs leading-relaxed text-[#2F3437]">
          Masukkan kode OTP 6 digit dari email verifikasi Anda. Kode berlaku
          selama 15 menit sejak diterbitkan.
        </p>
      </div>

      <form onSubmit={handleOtpSubmit} noValidate className="space-y-4">
        <TextField
          id="verify-email"
          name="email"
          type="email"
          label="Email Kampus Terdaftar"
          placeholder="nama.alumni@widyatama.ac.id"
          autoComplete="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (errorMessage) setErrorMessage(null);
          }}
          disabled={isLoading}
        />

        <TextField
          id="verify-otp"
          name="otp"
          label="Kode OTP (6 Digit)"
          hint="Contoh: 482910"
          placeholder="000000"
          inputMode="numeric"
          maxLength={6}
          value={otp}
          onChange={(e) => {
            setOtp(e.target.value.replace(/[^\d]/g, "").slice(0, 6));
            if (errorMessage) setErrorMessage(null);
          }}
          disabled={isLoading}
          className="font-mono text-base tracking-[0.3em]"
        />

        <SubmitButton
          label="Verifikasi Email"
          loadingLabel="Memverifikasi kode OTP..."
          isLoading={isLoading}
        />
      </form>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EAEAEA] pt-5">
        <button
          type="button"
          disabled={resendLoading || cooldown > 0}
          onClick={handleResendOtp}
          className="text-xs font-medium text-[#111111] underline decoration-[#EAEAEA] underline-offset-4 transition-colors hover:decoration-[#111111] disabled:cursor-not-allowed disabled:text-[#787774] disabled:no-underline"
        >
          {resendLoading
            ? "Mengirim ulang..."
            : cooldown > 0
              ? `Kirim ulang OTP (${cooldown}d)`
              : "Kirim Ulang Kode OTP"}
        </button>

        <Link
          href="/login"
          className="inline-flex items-center gap-1 text-xs text-[#787774] hover:text-[#111111]"
        >
          <span>Kembali ke Masuk</span>
          <ArrowRightIcon className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
