"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckIcon,
  CloseIcon,
  ExternalLinkIcon,
  RefreshIcon,
  ShieldCheckIcon,
} from "@/components/home/forum-icons";
import { apiFetch, apiFetchEnvelope } from "@/lib/api";
import {
  formatDateTimeId,
  getAcademicStatusLabel,
  getErrorMessage,
  getVerificationMeta,
} from "@/lib/formatters";
import type { AlumniUser } from "@/types/forum";

interface VerificationQueueTabProps {
  onStatsChanged: () => void;
}

export function VerificationQueueTab({
  onStatsChanged,
}: VerificationQueueTabProps) {
  const [filterStatus, setFilterStatus] = useState<
    "ALL" | "PENDING_REVIEW" | "UNVERIFIED"
  >("ALL");
  const [users, setUsers] = useState<AlumniUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const [rejectTarget, setRejectTarget] = useState<AlumniUser | null>(null);
  const [rejectNote, setRejectNote] = useState("");
  const [previewUser, setPreviewUser] = useState<AlumniUser | null>(null);

  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      apiFetchEnvelope<{ items: AlumniUser[] }>(
        "/api/admin/users?verificationStatus=PENDING_REVIEW&limit=100",
      ),
      apiFetchEnvelope<{ items: AlumniUser[] }>(
        "/api/admin/users?verificationStatus=UNVERIFIED&limit=100",
      ),
    ])
      .then(([pendingRes, unverifiedRes]) => {
        if (cancelled) return;
        const pendingItems = pendingRes.data?.items ?? [];
        const unverifiedItems = unverifiedRes.data?.items ?? [];
        const mergedMap = new Map<string, AlumniUser>();
        for (const item of [...pendingItems, ...unverifiedItems]) {
          mergedMap.set(item.id, item);
        }
        setUsers(Array.from(mergedMap.values()));
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(getErrorMessage(err, "Gagal memuat antrean verifikasi."));
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  const reloadQueue = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadTick((n) => n + 1);
  }, []);

  async function handleReview(
    userId: string,
    decision: "APPROVE" | "REJECT",
    note?: string,
  ) {
    setProcessingId(userId);
    setActionError(null);
    try {
      await apiFetch(`/api/admin/verifications/${userId}/review`, {
        method: "POST",
        body: JSON.stringify({
          decision,
          note: note?.trim() || undefined,
        }),
      });
      setUsers((prev) => prev.filter((item) => item.id !== userId));
      setRejectTarget(null);
      setRejectNote("");
      onStatsChanged();
    } catch (err) {
      setActionError(
        getErrorMessage(err, "Gagal memproses keputusan verifikasi."),
      );
    } finally {
      setProcessingId(null);
    }
  }

  const displayedUsers = users.filter((u) => {
    if (filterStatus === "ALL") return true;
    return u.verificationStatus === filterStatus;
  });

  return (
    <section className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "ALL", label: `Semua Antrean (${users.length})` },
            {
              id: "PENDING_REVIEW",
              label: `Menunggu Tinjauan (${
                users.filter((u) => u.verificationStatus === "PENDING_REVIEW")
                  .length
              })`,
            },
            {
              id: "UNVERIFIED",
              label: `Belum Unggah (${
                users.filter((u) => u.verificationStatus === "UNVERIFIED")
                  .length
              })`,
            },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() =>
                setFilterStatus(
                  item.id as "ALL" | "PENDING_REVIEW" | "UNVERIFIED",
                )
              }
              className={`rounded-full border px-3 py-1 text-[11px] font-medium uppercase tracking-[0.04em] transition-colors ${
                filterStatus === item.id
                  ? "border-[#111111] bg-[#111111] text-[#FFFFFF]"
                  : "border-[#EAEAEA] bg-[#FFFFFF] text-[#787774] hover:border-[#CFCFCF] hover:text-[#111111]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={reloadQueue}
          className="inline-flex items-center gap-1.5 self-start rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#111111] hover:bg-[#F7F6F3] sm:self-auto"
        >
          <RefreshIcon className="h-3.5 w-3.5" />
          <span>Segarkan</span>
        </button>
      </div>

      {actionError ? (
        <div
          role="alert"
          className="rounded-[8px] border border-[#9F2F2D]/15 bg-[#FDEBEC] px-4 py-3 text-xs text-[#9F2F2D]"
        >
          {actionError}
        </div>
      ) : null}

      {isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="h-28 animate-pulse rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF]"
            />
          ))}
        </div>
      ) : error ? (
        <div className="bento-card rounded-[10px] p-8 text-center">
          <p className="text-sm font-medium text-[#111111]">{error}</p>
          <button
            type="button"
            onClick={reloadQueue}
            className="mt-4 rounded-[6px] border border-[#EAEAEA] px-4 py-2 text-xs font-medium text-[#111111] hover:bg-[#F7F6F3]"
          >
            Muat Ulang
          </button>
        </div>
      ) : displayedUsers.length === 0 ? (
        <div className="bento-card rounded-[10px] p-12 text-center">
          <ShieldCheckIcon className="mx-auto h-7 w-7 text-[#346538]" />
          <p className="mt-3 font-serif text-xl text-[#111111]">
            Antrean verifikasi bersih
          </p>
          <p className="mt-1.5 text-sm text-[#787774]">
            Tidak ada pengguna yang menunggu tinjauan dokumen pada kategori
            ini.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {displayedUsers.map((person) => {
            const verification = getVerificationMeta(
              person.verificationStatus,
              person.isVerified,
            );
            const hasDoc = Boolean(person.verificationDocPath);
            const docUrl = `/api/admin/verifications/${person.id}/document`;
            const isPdf = person.verificationDocPath
              ?.toLowerCase()
              .endsWith(".pdf");

            return (
              <article
                key={person.id}
                className="bento-card rounded-[10px] p-5 sm:p-6"
              >
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-[#111111]">
                        {person.fullName}
                      </h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.05em] ${verification.badgeClass}`}
                      >
                        {verification.label}
                      </span>
                      <span className="rounded-full bg-[#F7F6F3] px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.05em] text-[#2F3437]">
                        {getAcademicStatusLabel(person.academicStatus)}
                      </span>
                    </div>

                    <p className="font-mono text-xs text-[#787774]">
                      NIM {person.nim} &middot; {person.email}
                    </p>
                    <p className="text-xs text-[#2F3437]">
                      {person.studyProgram} ({person.cohortYear}) &middot;{" "}
                      {person.university}
                      {person.createdAt
                        ? ` · Terdaftar ${formatDateTimeId(person.createdAt)}`
                        : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {hasDoc ? (
                      <>
                        {!isPdf ? (
                          <button
                            type="button"
                            onClick={() => setPreviewUser(person)}
                            className="rounded-[6px] border border-[#EAEAEA] bg-[#F7F6F3] px-3 py-1.5 text-xs font-medium text-[#111111] transition-colors hover:bg-[#EAEAEA]/60"
                          >
                            Pratinjau Dokumen
                          </button>
                        ) : null}
                        <a
                          href={docUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F7F6F3]"
                        >
                          <span>Buka Berkas KTM</span>
                          <ExternalLinkIcon className="h-3 w-3" />
                        </a>
                      </>
                    ) : (
                      <span className="rounded-[6px] border border-[#EAEAEA] bg-[#F9F9F8] px-3 py-1.5 font-mono text-[11px] text-[#787774]">
                        Belum ada dokumen
                      </span>
                    )}

                    <button
                      type="button"
                      disabled={processingId === person.id}
                      onClick={() => void handleReview(person.id, "APPROVE")}
                      className="inline-flex items-center gap-1 rounded-[6px] border border-[#346538]/25 bg-[#EDF3EC] px-3 py-1.5 text-xs font-medium text-[#346538] transition-colors hover:bg-[#DCEAD9] disabled:opacity-50"
                    >
                      <CheckIcon className="h-3.5 w-3.5" />
                      <span>Setujui</span>
                    </button>

                    <button
                      type="button"
                      disabled={processingId === person.id}
                      onClick={() => {
                        setRejectTarget(person);
                        setRejectNote("");
                      }}
                      className="inline-flex items-center gap-1 rounded-[6px] border border-[#9F2F2D]/20 bg-[#FDEBEC] px-3 py-1.5 text-xs font-medium text-[#9F2F2D] transition-colors hover:bg-[#F9D6D9] disabled:opacity-50"
                    >
                      <CloseIcon className="h-3.5 w-3.5" />
                      <span>Tolak</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/25 p-4 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget && !processingId) {
              setRejectTarget(null);
            }
          }}
        >
          <div className="w-full max-w-md rounded-[12px] border border-[#EAEAEA] bg-[#FFFFFF] p-6 shadow-[0_2px_8px_rgba(0,0,0,0.04)]">
            <h3 className="font-serif text-xl text-[#111111]">
              Tolak Verifikasi Akun
            </h3>
            <p className="mt-1 text-xs text-[#787774]">
              Berikan catatan alasan penolakan untuk {rejectTarget.fullName} (NIM{" "}
              {rejectTarget.nim}) agar pengguna dapat mengunggah ulang dokumen.
            </p>
            <textarea
              rows={3}
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
              placeholder="Contoh: Foto KTM kurang jelas / NIM pada dokumen tidak terbaca."
              className="mt-4 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                disabled={Boolean(processingId)}
                onClick={() => setRejectTarget(null)}
                className="rounded-[6px] border border-[#EAEAEA] px-3.5 py-2 text-xs font-medium text-[#2F3437] hover:bg-[#F7F6F3]"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={Boolean(processingId)}
                onClick={() =>
                  void handleReview(rejectTarget.id, "REJECT", rejectNote)
                }
                className="rounded-[6px] bg-[#9F2F2D] px-4 py-2 text-xs font-medium text-[#FFFFFF] hover:opacity-90 disabled:opacity-60"
              >
                {processingId ? "Memproses..." : "Kirim Penolakan"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Image Preview Modal */}
      {previewUser ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/35 p-4 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewUser(null);
          }}
        >
          <div className="w-full max-w-2xl rounded-[12px] border border-[#EAEAEA] bg-[#FFFFFF] p-5 shadow-[0_2px_8px_rgba(0,0,0,0.04)]">
            <div className="flex items-center justify-between border-b border-[#EAEAEA] pb-3">
              <div>
                <h3 className="text-sm font-semibold text-[#111111]">
                  Dokumen Verifikasi — {previewUser.fullName}
                </h3>
                <p className="font-mono text-[11px] text-[#787774]">
                  NIM {previewUser.nim}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewUser(null)}
                aria-label="Tutup pratinjau dokumen"
                className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#EAEAEA] text-[#787774] hover:bg-[#F7F6F3]"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 overflow-hidden rounded-[8px] border border-[#EAEAEA] bg-[#F7F6F3]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/admin/verifications/${previewUser.id}/document`}
                alt={`Dokumen KTM ${previewUser.fullName}`}
                className="max-h-[65vh] w-full object-contain"
              />
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
