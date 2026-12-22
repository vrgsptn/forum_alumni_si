"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AdminStatusDot } from "@/components/admin/admin-ui";
import { CommentSection } from "@/components/comments/comment-section";
import {
  ArrowLeftIcon,
  ExternalLinkIcon,
  MapPinIcon,
  RefreshIcon,
  TrashIcon,
} from "@/components/home/forum-icons";
import { PageFooter } from "@/components/home/page-footer";
import { TopNavbar } from "@/components/home/top-navbar";
import { useToast } from "@/components/ui/toast-provider";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { getInitials } from "@/lib/auth-session";
import {
  formatDateTimeId,
  formatRelativeTime,
  getAuthorHeadline,
  getErrorMessage,
  getModerationStatusMeta,
} from "@/lib/formatters";
import type { JobPosting } from "@/types/forum";

function getSafeExternalUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return null;
}

function LowonganDetailContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const jobId = params?.id;
  const { user, canAccessCommunity, hasPermission } = useAuth();
  const toast = useToast();

  const [job, setJob] = useState<JobPosting | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!jobId || !canAccessCommunity) return;
    let cancelled = false;

    apiFetch<JobPosting | { job: JobPosting }>(`/api/jobs/${jobId}`)
      .then((res) => {
        if (cancelled) return;
        const resolved =
          res && typeof res === "object" && "job" in res
            ? res.job
            : (res as JobPosting);
        setJob(resolved);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          getErrorMessage(err, "Lowongan tidak ditemukan atau gagal dimuat."),
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [jobId, canAccessCommunity, reloadTick]);

  const reloadJob = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadTick((n) => n + 1);
  }, []);

  const canManageContent = hasPermission("content.manage");
  const canDelete = Boolean(
    user && job && (user.id === job.referrerId || canManageContent),
  );

  async function handleDelete() {
    if (!job || isDeleting) return;
    setIsDeleting(true);
    try {
      await apiFetch(`/api/jobs/${job.id}`, { method: "DELETE" });
      toast.success("Lowongan dihapus", "Lowongan kerja telah dihapus.");
      router.replace("/lowongan");
    } catch (err) {
      toast.error(
        "Gagal menghapus lowongan",
        getErrorMessage(err, "Tidak dapat menghapus lowongan kerja."),
      );
      setIsDeleting(false);
      setConfirmDelete(false);
    }
  }

  const safeApplyUrl = getSafeExternalUrl(job?.applicationUrl);
  const moderationMeta =
    job?.moderationStatus && job.moderationStatus !== "APPROVED"
      ? getModerationStatusMeta(job.moderationStatus)
      : null;
  const moderationAccent =
    job?.moderationStatus === "REJECTED"
      ? "border-l-[#DC2626]"
      : job?.moderationStatus === "ARCHIVED"
        ? "border-l-[#9CA3AF]"
        : "border-l-[#D97706]";

  return (
    <div className="min-h-screen bg-[#FBFBFA] text-[#111111]">
      <TopNavbar activeNav="lowongan" />

      <main className="mx-auto max-w-4xl px-5 py-10 sm:px-8 sm:py-14">
        <div className="mb-6">
          <Link
            href="/lowongan"
            className="inline-flex items-center gap-2 text-xs font-medium text-[#6B6A66] transition-colors hover:text-[#111111]"
          >
            <ArrowLeftIcon className="h-3.5 w-3.5" />
            <span>Kembali ke Lowongan</span>
          </Link>
        </div>

        {isLoading ? (
          <div className="space-y-6">
            <div className="animate-pulse rounded-[12px] border border-[#E6E5E0] bg-[#FFFFFF] p-8">
              <div className="h-5 w-24 rounded-[5px] bg-[#F5F5F3]" />
              <div className="mt-4 h-8 w-3/4 rounded bg-[#F5F5F3]" />
              <div className="mt-5 space-y-2.5">
                <div className="h-4 w-full rounded bg-[#F5F5F3]" />
                <div className="h-4 w-5/6 rounded bg-[#F5F5F3]" />
              </div>
            </div>
            <div className="h-40 animate-pulse rounded-[12px] border border-[#E6E5E0] bg-[#FFFFFF]" />
          </div>
        ) : error || !job ? (
          <div className="bento-card rounded-[12px] p-10 text-center">
            <h1 className="font-sans text-[20px] font-semibold tracking-[-0.015em] text-[#111111]">
              Lowongan tidak tersedia
            </h1>
            <p className="mt-2 text-sm text-[#6B6A66]">
              {error || "Lowongan yang Anda cari mungkin telah dihapus."}
            </p>
            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={reloadJob}
                className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F5F5F3]"
              >
                <RefreshIcon className="h-3.5 w-3.5" />
                <span>Muat Ulang</span>
              </button>
              <Link
                href="/lowongan"
                className="rounded-[6px] bg-[#111111] px-4 py-2 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#333333]"
              >
                Ke Lowongan
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-8">
            {moderationMeta ? (
              <section
                aria-label="Status moderasi lowongan"
                className={`rounded-[10px] border border-[#E6E5E0] border-l-[3px] ${moderationAccent} bg-[#FFFFFF] p-5`}
              >
                <div className="flex flex-wrap items-center gap-2.5">
                  <AdminStatusDot
                    label={moderationMeta.label}
                    dotClass={moderationMeta.dotClass}
                  />
                  <span className="text-xs text-[#6B6A66]">
                    {job.moderationStatus === "PENDING"
                      ? "Lowongan ini sedang menunggu persetujuan administrator sebelum tayang untuk seluruh anggota."
                      : job.moderationStatus === "REJECTED"
                        ? "Lowongan ini ditolak oleh administrator dan tidak ditayangkan ke publik."
                        : "Lowongan ini diarsipkan dan tidak ditampilkan di daftar aktif."}
                  </span>
                </div>
                {job.moderationNote ? (
                  <p className="mt-2.5 break-words [overflow-wrap:anywhere] rounded-[6px] border border-[#E6E5E0] bg-[#FBFBFA] px-3 py-2 text-xs text-[#2F3437]">
                    <span className="font-semibold text-[#111111]">
                      Catatan Moderator:{" "}
                    </span>
                    {job.moderationNote}
                  </p>
                ) : null}
              </section>
            ) : null}

            <article className="bento-card rounded-[12px] p-6 sm:p-9">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="whitespace-nowrap rounded-[4px] bg-[#F5F5F3] px-2.5 py-0.5 text-[11px] font-medium text-[#5C5C58]">
                  {job.workMode}
                </span>
                <time
                  dateTime={job.createdAt}
                  className="font-mono text-[11px] text-[#6B6A66]"
                  title={formatDateTimeId(job.createdAt)}
                >
                  {formatRelativeTime(job.createdAt)}
                </time>
              </div>

              <h1 className="mt-4 min-w-0 break-words [overflow-wrap:anywhere] font-sans text-[24px] font-semibold leading-[1.22] tracking-[-0.025em] text-[#111111] sm:text-[30px]">
                {job.roleTitle}
              </h1>

              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-[#2F3437]">
                <span className="min-w-0 break-words [overflow-wrap:anywhere] font-semibold text-[#111111]">
                  {job.company}
                </span>
                <span className="text-[#6B6A66]">&middot;</span>
                <span className="inline-flex min-w-0 items-center gap-1.5 text-[#6B6A66]">
                  <MapPinIcon className="h-4 w-4 shrink-0" />
                  <span className="break-words [overflow-wrap:anywhere]">
                    {job.location}
                  </span>
                </span>
              </div>

              <div className="mt-6 whitespace-pre-line break-words [overflow-wrap:anywhere] text-[15px] leading-[1.7] text-[#2F3437]">
                {job.description}
              </div>

              {safeApplyUrl ? (
                <div className="mt-6 rounded-[8px] border border-[#E6E5E0] bg-[#FBFBFA] p-4">
                  <p className="text-xs font-medium text-[#111111]">
                    Tautan Pendaftaran
                  </p>
                  <p className="mt-1 break-all font-mono text-xs text-[#6B6A66]">
                    {safeApplyUrl}
                  </p>
                </div>
              ) : null}

              <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-[#E6E5E0] pt-5">
                {(() => {
                  const referrerId = (job.referrer?.id || job.referrerId || "").trim();
                  const referrerName = job.referrer?.fullName || "Rujukan Alumni SI";
                  const inner = (
                    <>
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[6px] border border-[#E6E5E0] bg-[#F5F5F3] font-mono text-xs font-medium text-[#111111] transition-colors ${
                          referrerId ? "group-hover:border-[#CFCFCF]" : ""
                        }`}
                      >
                        {job.referrer?.avatarUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={job.referrer.avatarUrl}
                            alt={referrerName}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          getInitials(job.referrer?.fullName)
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`break-words text-xs font-semibold text-[#111111] ${
                              referrerId
                                ? "underline-offset-2 group-hover:underline"
                                : ""
                            }`}
                          >
                            {referrerName}
                          </span>
                          {job.referrer?.cohortYear ? (
                            <span className="font-mono text-[11px] text-[#6B6A66]">
                              SI &apos;{String(job.referrer.cohortYear).slice(-2)}
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 break-words text-xs text-[#6B6A66]">
                          {getAuthorHeadline(job.referrer)}
                        </p>
                      </div>
                    </>
                  );
                  return referrerId ? (
                    <Link
                      href={`/alumni/${referrerId}`}
                      title={`Lihat profil ${referrerName}`}
                      className="group flex min-w-0 items-center gap-3 rounded-[6px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A59]/30"
                    >
                      {inner}
                    </Link>
                  ) : (
                    <div className="flex min-w-0 items-center gap-3">{inner}</div>
                  );
                })()}

                <div className="flex flex-wrap items-center gap-2">
                  {safeApplyUrl ? (
                    <a
                      href={safeApplyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#111111] px-3.5 py-2 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#333333]"
                    >
                      <span>Lamar Sekarang</span>
                      <ExternalLinkIcon className="h-3.5 w-3.5" />
                    </a>
                  ) : null}

                  <Link
                    href={`/masukan?targetType=JOB&targetId=${encodeURIComponent(job.id)}&subject=${encodeURIComponent(`Laporan lowongan: ${job.roleTitle} - ${job.company}`)}`}
                    className="inline-flex items-center rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 py-2 text-xs text-[#6B6A66] transition-colors hover:bg-[#F5F5F3] hover:text-[#111111]"
                  >
                    Laporkan
                  </Link>

                  {canDelete ? (
                    confirmDelete ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => void handleDelete()}
                          className="rounded-[6px] bg-[#9F2F2D] px-3 py-2 text-xs font-medium text-[#FFFFFF] hover:opacity-90 disabled:opacity-60"
                        >
                          {isDeleting ? "Menghapus..." : "Ya, Hapus"}
                        </button>
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => setConfirmDelete(false)}
                          className="rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-2.5 py-2 text-xs text-[#6B6A66] hover:text-[#111111]"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(true)}
                        className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 py-2 text-xs text-[#9F2F2D] transition-colors hover:bg-[#FDEBEC]"
                      >
                        <TrashIcon className="h-3.5 w-3.5" />
                        <span>Hapus</span>
                      </button>
                    )
                  ) : null}
                </div>
              </div>
            </article>

            <CommentSection
              mode="content"
              targetType="JOB"
              targetId={job.id}
              postAuthorId={job.referrerId}
              totalCountHint={job.commentCount}
            />
          </div>
        )}
      </main>

      <PageFooter />
    </div>
  );
}

export default function LowonganDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FBFBFA] px-5 py-14 sm:px-8">
          <div className="mx-auto max-w-4xl space-y-6">
            <div className="h-64 animate-pulse rounded-[12px] border border-[#E6E5E0] bg-[#FFFFFF]" />
            <div className="h-40 animate-pulse rounded-[12px] border border-[#E6E5E0] bg-[#FFFFFF]" />
          </div>
        </div>
      }
    >
      <LowonganDetailContent />
    </Suspense>
  );
}
