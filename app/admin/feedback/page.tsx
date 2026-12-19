"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  ADMIN_CONTROL_CLASS,
  AdminEmptyState,
  AdminErrorState,
  AdminIconButton,
  AdminModal,
  AdminPageHeader,
  AdminPagination,
  AdminPermissionDenied,
  AdminTableSkeleton,
  EyeIcon,
} from "@/components/admin/admin-ui";
import { RefreshIcon, SlidersIcon } from "@/components/home/forum-icons";
import { apiFetch, apiFetchEnvelope } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/components/ui/toast-provider";
import {
  formatDateTimeId,
  getErrorMessage,
  getReportStatusMeta,
  getReportTargetLabel,
} from "@/lib/formatters";
import type {
  PaginationMeta,
  ReportStatus,
  ReportTargetType,
  UserReport,
} from "@/types/forum";

export default function AdminFeedbackPage() {
  const { hasPermission, isLoading: authLoading } = useAuth();
  const toast = useToast();
  const canRead = hasPermission("reports.read");
  const canManage = hasPermission("reports.manage");

  const [statusFilter, setStatusFilter] = useState<"" | ReportStatus>("");
  const [targetTypeFilter, setTargetTypeFilter] = useState<
    "" | ReportTargetType
  >("");
  const [page, setPage] = useState(1);

  const [reports, setReports] = useState<UserReport[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  // Review modal
  const [reviewTarget, setReviewTarget] = useState<UserReport | null>(null);
  const [nextStatus, setNextStatus] = useState<
    "INVESTIGATING" | "RESOLVED" | "DISMISSED"
  >("RESOLVED");
  const [resolutionNote, setResolutionNote] = useState("");
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (authLoading || !canRead) {
      return;
    }

    let cancelled = false;
    const params = new URLSearchParams();
    if (statusFilter) params.set("status", statusFilter);
    if (targetTypeFilter) params.set("targetType", targetTypeFilter);
    params.set("page", String(page));
    params.set("limit", "20");

    apiFetchEnvelope<{ items: UserReport[]; meta?: PaginationMeta }>(
      `/api/admin/reports?${params.toString()}`,
    )
      .then((env) => {
        if (cancelled) return;
        setReports(env.data?.items ?? []);
        setMeta(env.meta ?? env.data?.meta ?? null);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          getErrorMessage(err, "Gagal memuat daftar masukan dan laporan."),
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, canRead, statusFilter, targetTypeFilter, page, reloadTick]);

  const reloadList = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadTick((n) => n + 1);
  }, []);

  async function handleReviewSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!reviewTarget || !canManage) return;

    setSubmitting(true);
    setReviewError(null);
    try {
      const updated = await apiFetch<UserReport>(
        `/api/admin/reports/${reviewTarget.id}/review`,
        {
          method: "POST",
          body: JSON.stringify({
            status: nextStatus,
            resolutionNote: resolutionNote.trim() || null,
          }),
        },
      );
      setReports((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      setReviewTarget(null);
      toast.success(
        "Status laporan diperbarui",
        `${updated.subject} · ${getReportStatusMeta(updated.status).label}`,
      );
    } catch (err) {
      const msg = getErrorMessage(err, "Gagal memperbarui status laporan.");
      setReviewError(msg);
      toast.error("Gagal memperbarui laporan", msg);
    } finally {
      setSubmitting(false);
    }
  }

  if (!authLoading && !canRead) {
    return (
      <AdminPermissionDenied message="Anda memerlukan izin reports.read untuk melihat masukan dan laporan pengguna." />
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <AdminPageHeader
        eyebrow="Community Safety & Feedback"
        title="Masukan &amp; Laporan Pengguna"
        description="Kelola aspirasi pengembangan platform, laporan konten tidak pantas, dan pengaduan penyalahgunaan dari anggota forum alumni."
        actions={
          <AdminIconButton
            size="md"
            icon={<RefreshIcon className="h-4 w-4" />}
            label="Segarkan daftar laporan"
            onClick={reloadList}
          />
        }
      />

      {!canManage ? (
        <div className="rounded-[8px] border border-[#EAEAEA] bg-[#F7F6F3] px-4 py-2.5 text-xs text-[#787774]">
          Mode baca saja: Peran Anda tidak memiliki izin{" "}
          <span className="font-mono">reports.manage</span> untuk menyelesaikan
          atau menutup laporan.
        </div>
      ) : null}

      {/* Filter Bar */}
      <section className="flex flex-wrap items-center gap-2.5 rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF] p-4">
        <select
          aria-label="Filter status laporan"
          value={statusFilter}
          onChange={(e) => {
            setIsLoading(true);
            setStatusFilter(e.target.value as "" | ReportStatus);
            setPage(1);
          }}
          className={ADMIN_CONTROL_CLASS}
        >
          <option value="">Semua Status</option>
          <option value="OPEN">Terbuka (OPEN)</option>
          <option value="INVESTIGATING">Investigasi (INVESTIGATING)</option>
          <option value="RESOLVED">Diselesaikan (RESOLVED)</option>
          <option value="DISMISSED">Ditutup (DISMISSED)</option>
        </select>

        <select
          aria-label="Filter jenis target laporan"
          value={targetTypeFilter}
          onChange={(e) => {
            setIsLoading(true);
            setTargetTypeFilter(e.target.value as "" | ReportTargetType);
            setPage(1);
          }}
          className={ADMIN_CONTROL_CLASS}
        >
          <option value="">Semua Kategori Target</option>
          <option value="GENERAL_FEEDBACK">Masukan Umum</option>
          <option value="THREAD">Utas Diskusi</option>
          <option value="REPLY">Komentar / Balasan</option>
          <option value="JOB">Lowongan Kerja</option>
          <option value="USER">Akun Pengguna</option>
        </select>

        <button
          type="button"
          disabled={!statusFilter && !targetTypeFilter}
          onClick={() => {
            setIsLoading(true);
            setStatusFilter("");
            setTargetTypeFilter("");
            setPage(1);
          }}
          className="h-9 whitespace-nowrap rounded-[6px] border border-[#EAEAEA] bg-[#FBFBFA] px-3 text-xs font-medium text-[#2F3437] transition-colors hover:bg-[#F7F6F3] disabled:cursor-not-allowed disabled:opacity-40 sm:ml-auto"
        >
          Reset Filter
        </button>
      </section>

      {isLoading ? (
        <AdminTableSkeleton rows={6} />
      ) : error ? (
        <AdminErrorState message={error} onRetry={reloadList} />
      ) : reports.length === 0 ? (
        <AdminEmptyState
          title="Belum ada masukan atau laporan"
          description="Semua laporan pengguna telah tertangani atau belum ada entri untuk filter ini."
        />
      ) : (
        <div className="overflow-hidden rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF]">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#EAEAEA] bg-[#F7F6F3] font-mono text-[10px] uppercase tracking-[0.06em] text-[#787774]">
                  <th className="px-4 py-3 font-medium">Pelapor</th>
                  <th className="px-4 py-3 font-medium">Kategori</th>
                  <th className="px-4 py-3 font-medium">Subjek &amp; Ringkasan</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Waktu</th>
                  <th className="px-4 py-3 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAEAEA]">
                {reports.map((report) => {
                  const sMeta = getReportStatusMeta(report.status);
                  return (
                    <tr
                      key={report.id}
                      className="transition-colors hover:bg-[#F9F9F8]"
                    >
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#111111]">
                          {report.reporter?.fullName ?? "Pengguna"}
                        </p>
                        <p className="font-mono text-[11px] text-[#787774]">
                          {report.reporter?.nim ?? "-"}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-[#F7F6F3] px-2 py-0.5 font-mono text-[10px] font-medium text-[#2F3437]">
                          {getReportTargetLabel(report.targetType)}
                        </span>
                      </td>
                      <td className="max-w-sm px-4 py-3">
                        <p className="font-medium text-[#111111]">
                          {report.subject}
                        </p>
                        <p className="mt-0.5 line-clamp-2 text-[#787774]">
                          {report.description}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.04em] ${sMeta.badgeClass}`}
                        >
                          {sMeta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-[#787774]">
                        {formatDateTimeId(report.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <AdminIconButton
                          icon={
                            canManage ? (
                              <SlidersIcon className="h-3.5 w-3.5" />
                            ) : (
                              <EyeIcon className="h-3.5 w-3.5" />
                            )
                          }
                          label={
                            canManage
                              ? "Tindak Lanjuti Laporan"
                              : "Lihat Detail Laporan"
                          }
                          onClick={() => {
                            setReviewTarget(report);
                            setNextStatus(
                              report.status === "INVESTIGATING" ||
                                report.status === "RESOLVED" ||
                                report.status === "DISMISSED"
                                ? report.status
                                : "RESOLVED",
                            );
                            setResolutionNote(report.resolutionNote ?? "");
                            setReviewError(null);
                          }}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <AdminPagination
            meta={meta}
            onPageChange={(next) => {
              setIsLoading(true);
              setPage(next);
            }}
            itemLabel="laporan"
          />
        </div>
      )}

      {/* Review Modal */}
      <AdminModal
        open={Boolean(reviewTarget)}
        title="Tinjauan Masukan &amp; Laporan"
        subtitle={
          reviewTarget
            ? `${getReportTargetLabel(reviewTarget.targetType)} · ${reviewTarget.reporter?.fullName ?? "Pelapor"}`
            : undefined
        }
        maxWidthClass="max-w-xl"
        onClose={() => {
          if (!submitting) setReviewTarget(null);
        }}
      >
        {reviewTarget ? (
          <form
            onSubmit={(e) => void handleReviewSubmit(e)}
            className="space-y-4 text-xs"
          >
            <div className="space-y-2 rounded-[8px] border border-[#EAEAEA] bg-[#FBFBFA] p-4">
              <p className="font-medium text-[#111111]">
                {reviewTarget.subject}
              </p>
              <p className="whitespace-pre-line leading-relaxed text-[#2F3437]">
                {reviewTarget.description}
              </p>
              {reviewTarget.targetId ? (
                <p className="font-mono text-[10px] text-[#787774]">
                  Target ID: {reviewTarget.targetId}
                </p>
              ) : null}
            </div>

            {canManage ? (
              <>
                {reviewError ? (
                  <div className="rounded-[6px] border border-[#9F2F2D]/20 bg-[#FDEBEC] px-3 py-2 text-[#9F2F2D]">
                    {reviewError}
                  </div>
                ) : null}

                <div>
                  <label className="block font-medium text-[#111111]">
                    Status Penanganan
                  </label>
                  <select
                    value={nextStatus}
                    onChange={(e) =>
                      setNextStatus(
                        e.target.value as
                          | "INVESTIGATING"
                          | "RESOLVED"
                          | "DISMISSED",
                      )
                    }
                    className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 focus:border-[#111111] focus:outline-none"
                  >
                    <option value="INVESTIGATING">
                      Investigasi (INVESTIGATING)
                    </option>
                    <option value="RESOLVED">Diselesaikan (RESOLVED)</option>
                    <option value="DISMISSED">Ditutup / Abaikan (DISMISSED)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-[#111111]">
                    Catatan Penyelesaian
                  </label>
                  <textarea
                    rows={3}
                    value={resolutionNote}
                    onChange={(e) => setResolutionNote(e.target.value)}
                    placeholder="Ringkasan tindakan atau tanggapan untuk pelapor..."
                    className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 focus:border-[#111111] focus:outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2 border-t border-[#EAEAEA] pt-4">
                  <button
                    type="button"
                    onClick={() => setReviewTarget(null)}
                    className="rounded-[6px] border border-[#EAEAEA] px-4 py-2 font-medium text-[#2F3437] hover:bg-[#F7F6F3]"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-[6px] bg-[#111111] px-4 py-2 font-medium text-[#FFFFFF] hover:bg-[#333333] disabled:opacity-50"
                  >
                    {submitting ? "Menyimpan..." : "Simpan Status"}
                  </button>
                </div>
              </>
            ) : reviewTarget.resolutionNote ? (
              <div className="rounded-[8px] border border-[#EAEAEA] p-3">
                <p className="font-mono text-[10px] uppercase text-[#787774]">
                  Catatan Penyelesaian
                </p>
                <p className="mt-1 text-[#111111]">
                  {reviewTarget.resolutionNote}
                </p>
              </div>
            ) : null}
          </form>
        ) : null}
      </AdminModal>
    </div>
  );
}
