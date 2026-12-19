"use client";

import { Suspense, useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeftIcon,
  InboxIcon,
  RefreshIcon,
} from "@/components/home/forum-icons";
import { PageFooter } from "@/components/home/page-footer";
import { TopNavbar } from "@/components/home/top-navbar";
import { useToast } from "@/components/ui/toast-provider";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import {
  formatDateTimeId,
  getErrorMessage,
  getReportStatusMeta,
  getReportTargetLabel,
  unwrapItems,
} from "@/lib/formatters";
import type { ReportTargetType, UserReport } from "@/types/forum";

const VALID_TARGETS: ReportTargetType[] = [
  "THREAD",
  "REPLY",
  "JOB",
  "USER",
  "GENERAL_FEEDBACK",
];

function resolveInitialTargetType(raw: string | null): ReportTargetType {
  if (raw && (VALID_TARGETS as string[]).includes(raw)) {
    return raw as ReportTargetType;
  }
  return "GENERAL_FEEDBACK";
}

function MasukanContent() {
  const searchParams = useSearchParams();
  const { canAccessCommunity } = useAuth();
  const toast = useToast();
  const initialTargetType = resolveInitialTargetType(
    searchParams.get("targetType"),
  );
  const initialTargetId = searchParams.get("targetId") ?? "";
  const initialSubject = searchParams.get("subject") ?? "";

  const [targetType, setTargetType] =
    useState<ReportTargetType>(initialTargetType);
  const [targetId, setTargetId] = useState(initialTargetId);
  const [subject, setSubject] = useState(initialSubject);
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const [reports, setReports] = useState<UserReport[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    if (!canAccessCommunity) return;
    let cancelled = false;
    apiFetch<UserReport[] | { items?: UserReport[] }>("/api/reports/me")
      .then((res) => {
        if (cancelled) return;
        setReports(unwrapItems<UserReport>(res, ["reports"]));
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(getErrorMessage(err, "Gagal memuat riwayat laporan Anda."));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [canAccessCommunity, reloadTick]);

  const reloadReports = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadTick((n) => n + 1);
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (subject.trim().length < 4) {
      setFormError("Subjek masukan atau laporan minimal 4 karakter.");
      return;
    }
    if (description.trim().length < 10) {
      setFormError("Deskripsi detail minimal 10 karakter.");
      return;
    }

    setSubmitting(true);
    setFormError(null);
    setFormSuccess(null);
    try {
      const created = await apiFetch<UserReport>("/api/reports", {
        method: "POST",
        body: JSON.stringify({
          targetType,
          targetId: targetId.trim() || null,
          subject: subject.trim(),
          description: description.trim(),
        }),
      });
      setReports((prev) => [created, ...prev]);
      setSubject("");
      setDescription("");
      setTargetId("");
      setFormSuccess(
        "Laporan atau masukan Anda berhasil dikirim dan akan ditinjau oleh administrator.",
      );
      toast.success(
        "Laporan terkirim",
        "Masukan atau laporan Anda telah masuk ke antrean moderator.",
      );
    } catch (err) {
      const message = getErrorMessage(
        err,
        "Gagal mengirim laporan. Silakan coba lagi.",
      );
      setFormError(message);
      toast.error("Gagal mengirim laporan", message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FBFBFA] text-[#111111]">
      <TopNavbar />

      <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
        <div className="mb-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-medium text-[#787774] transition-colors hover:text-[#111111]"
          >
            <ArrowLeftIcon className="h-3.5 w-3.5" />
            <span>Kembali ke Beranda</span>
          </Link>
        </div>

        <section className="border-b border-[#EAEAEA] pb-8">
          <span className="rounded-full bg-[#FDEBEC] px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.05em] text-[#9F2F2D]">
            Tata Kelola &amp; Moderasi
          </span>
          <h1 className="mt-3 font-serif text-[32px] font-normal leading-[1.12] tracking-[-0.03em] text-[#111111] sm:text-[40px]">
            Masukan &amp; Laporan Penyalahgunaan
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm leading-[1.65] text-[#787774]">
            Laporkan konten diskusi, balasan, atau lowongan yang melanggar etika
            komunitas, atau kirimkan saran pengembangan Forum Alumni SI.
          </p>
        </section>

        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          {/* Submit Report Form */}
          <section className="bento-card rounded-[12px] p-6 sm:p-8 lg:col-span-6">
            <h2 className="border-b border-[#EAEAEA] pb-4 font-serif text-xl font-normal text-[#111111]">
              Kirim Masukan atau Laporan
            </h2>

            <form
              onSubmit={(e) => void handleSubmit(e)}
              noValidate
              className="mt-5 space-y-4"
            >
              {formError ? (
                <div
                  role="alert"
                  className="rounded-[8px] border border-[#9F2F2D]/15 bg-[#FDEBEC] px-3.5 py-2.5 text-xs text-[#9F2F2D]"
                >
                  {formError}
                </div>
              ) : null}
              {formSuccess ? (
                <div
                  role="status"
                  className="rounded-[8px] border border-[#346538]/20 bg-[#EDF3EC] px-3.5 py-2.5 text-xs text-[#346538]"
                >
                  {formSuccess}
                </div>
              ) : null}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="report-target-type"
                    className="block text-xs font-medium text-[#111111]"
                  >
                    Kategori Target
                  </label>
                  <select
                    id="report-target-type"
                    value={targetType}
                    onChange={(e) =>
                      setTargetType(e.target.value as ReportTargetType)
                    }
                    className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
                  >
                    <option value="GENERAL_FEEDBACK">Masukan Umum</option>
                    <option value="THREAD">Utas Diskusi</option>
                    <option value="REPLY">Komentar / Balasan</option>
                    <option value="JOB">Lowongan Kerja</option>
                    <option value="USER">Akun Pengguna</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="report-target-id"
                    className="block text-xs font-medium text-[#111111]"
                  >
                    ID Referensi (Opsional)
                  </label>
                  <input
                    id="report-target-id"
                    type="text"
                    value={targetId}
                    onChange={(e) => setTargetId(e.target.value)}
                    placeholder="Otomatis terisi dari tombol Laporkan"
                    className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 font-mono text-xs text-[#111111] placeholder:text-[#787774]/70 focus:border-[#111111] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="report-subject"
                  className="block text-xs font-medium text-[#111111]"
                >
                  Subjek / Ringkasan Singkat
                </label>
                <input
                  id="report-subject"
                  type="text"
                  value={subject}
                  onChange={(e) => {
                    setSubject(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="Contoh: Lowongan mencurigakan / saran filter direktori"
                  className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111] placeholder:text-[#787774]/70 focus:border-[#111111] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="report-description"
                  className="block text-xs font-medium text-[#111111]"
                >
                  Deskripsi Lengkap
                </label>
                <textarea
                  id="report-description"
                  rows={5}
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="Tuliskan kronologi, tautan, atau konteks lengkap agar tim moderator dapat menindaklanjuti..."
                  className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm leading-relaxed text-[#111111] placeholder:text-[#787774]/70 focus:border-[#111111] focus:outline-none"
                />
              </div>

              <div className="flex justify-end border-t border-[#EAEAEA] pt-4">
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-[6px] bg-[#111111] px-4 py-2.5 text-xs font-medium text-[#FFFFFF] transition-all hover:bg-[#333333] active:scale-[0.98] disabled:opacity-60"
                >
                  {submitting ? "Mengirim..." : "Kirim Laporan"}
                </button>
              </div>
            </form>
          </section>

          {/* Submitted Reports History */}
          <section className="bento-card rounded-[12px] p-6 sm:p-8 lg:col-span-6">
            <div className="flex items-center justify-between border-b border-[#EAEAEA] pb-4">
              <div className="flex items-center gap-2">
                <InboxIcon className="h-4 w-4 text-[#787774]" />
                <h2 className="font-serif text-xl font-normal text-[#111111]">
                  Riwayat Laporan Saya
                </h2>
              </div>
              <button
                type="button"
                onClick={reloadReports}
                className="inline-flex items-center gap-1 font-mono text-[11px] text-[#787774] hover:text-[#111111]"
              >
                <RefreshIcon className="h-3 w-3" />
                <span>Segarkan</span>
              </button>
            </div>

            {isLoading ? (
              <div className="mt-5 space-y-3">
                {[0, 1].map((idx) => (
                  <div
                    key={idx}
                    className="h-28 animate-pulse rounded-[8px] bg-[#F7F6F3]"
                  />
                ))}
              </div>
            ) : error ? (
              <div className="mt-5 rounded-[8px] border border-[#9F2F2D]/15 bg-[#FDEBEC] p-4 text-xs text-[#9F2F2D]">
                {error}
              </div>
            ) : reports.length === 0 ? (
              <div className="mt-5 rounded-[8px] border border-[#EAEAEA] bg-[#F9F9F8] p-8 text-center text-xs text-[#787774]">
                Anda belum pernah mengirimkan laporan atau masukan.
              </div>
            ) : (
              <ul className="mt-5 space-y-3.5">
                {reports.map((report) => {
                  const statusMeta = getReportStatusMeta(report.status);
                  return (
                    <li
                      key={report.id}
                      className="rounded-[8px] border border-[#EAEAEA] bg-[#F9F9F8] p-4 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="rounded-full bg-[#FFFFFF] px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.04em] text-[#787774] border border-[#EAEAEA]">
                          {getReportTargetLabel(report.targetType)}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.04em] ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>
                      </div>

                      <h3 className="mt-2.5 text-sm font-semibold text-[#111111]">
                        {report.subject}
                      </h3>
                      <p className="mt-1 whitespace-pre-line leading-relaxed text-[#2F3437]">
                        {report.description}
                      </p>

                      {report.resolutionNote ? (
                        <div className="mt-3 rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-[11px] text-[#2F3437]">
                          <span className="font-semibold text-[#111111]">
                            Tindak Lanjut Admin:{" "}
                          </span>
                          {report.resolutionNote}
                        </div>
                      ) : null}

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-[#787774]">
                        <span>Dikirim {formatDateTimeId(report.createdAt)}</span>
                        {report.resolvedAt ? (
                          <span>
                            Ditangani {formatDateTimeId(report.resolvedAt)}
                          </span>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </main>

      <PageFooter />
    </div>
  );
}

export default function MasukanPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FBFBFA] px-5 py-14 sm:px-8">
          <div className="mx-auto max-w-6xl space-y-6">
            <div className="h-40 animate-pulse rounded-[12px] border border-[#EAEAEA] bg-[#FFFFFF]" />
            <div className="h-80 animate-pulse rounded-[12px] border border-[#EAEAEA] bg-[#FFFFFF]" />
          </div>
        </div>
      }
    >
      <MasukanContent />
    </Suspense>
  );
}
