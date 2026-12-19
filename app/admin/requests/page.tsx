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
import {
  ExternalLinkIcon,
  RefreshIcon,
  SearchIcon,
  SlidersIcon,
} from "@/components/home/forum-icons";
import { apiFetch, apiFetchEnvelope } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/components/ui/toast-provider";
import {
  formatDateTimeId,
  getChangeRequestStatusMeta,
  getChangeRequestTypeLabel,
  getErrorMessage,
  getModerationStatusMeta,
} from "@/lib/formatters";
import type {
  ChangeRequestStatus,
  ChangeRequestType,
  JobPosting,
  ModerationStatus,
  PaginationMeta,
  ProfileChangeRequest,
} from "@/types/forum";

type ActiveTab = "requests" | "jobs";

const PAYLOAD_FIELD_LABELS: Record<string, string> = {
  fullName: "Nama Lengkap",
  nim: "NIM",
  cohortYear: "Angkatan",
  graduationYear: "Tahun Lulus",
  university: "Universitas",
  faculty: "Fakultas",
  studyProgram: "Program Studi",
  concentration: "Konsentrasi",
  academicStatus: "Status Akademik",
  roleTitle: "Jabatan",
  company: "Perusahaan",
  city: "Kota",
  phone: "Telepon",
  linkedinUrl: "LinkedIn",
  bio: "Bio",
};

function formatPayloadValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Ya" : "Tidak";
  return String(value);
}

export default function AdminRequestsPage() {
  const { hasPermission, isLoading: authLoading } = useAuth();
  const toast = useToast();
  const canReadRequests = hasPermission("requests.read");
  const canReviewRequests = hasPermission("requests.review");
  const canManageContent = hasPermission("content.manage");

  const [activeTabState, setActiveTabState] = useState<ActiveTab>("requests");
  const activeTab: ActiveTab =
    activeTabState === "requests" && !canReadRequests && canManageContent
      ? "jobs"
      : activeTabState === "jobs" && !canManageContent && canReadRequests
        ? "requests"
        : activeTabState;

  // Tab 1: Change requests state
  const [reqStatusFilter, setReqStatusFilter] = useState<
    "" | ChangeRequestStatus
  >("");
  const [reqTypeFilter, setReqTypeFilter] = useState<"" | ChangeRequestType>(
    "",
  );
  const [reqPage, setReqPage] = useState(1);
  const [requests, setRequests] = useState<ProfileChangeRequest[]>([]);
  const [reqMeta, setReqMeta] = useState<PaginationMeta | null>(null);
  const [reqLoading, setReqLoading] = useState(true);
  const [reqError, setReqError] = useState<string | null>(null);
  const [reqReloadTick, setReqReloadTick] = useState(0);

  // Review change request modal
  const [reviewReqTarget, setReviewReqTarget] =
    useState<ProfileChangeRequest | null>(null);
  const [reviewDecision, setReviewDecision] = useState<
    "UNDER_REVIEW" | "APPROVED" | "REJECTED"
  >("APPROVED");
  const [reviewNote, setReviewNote] = useState("");
  const [reviewReqError, setReviewReqError] = useState<string | null>(null);
  const [submittingReq, setSubmittingReq] = useState(false);

  // Tab 2: Job moderation state
  const [jobSearchInput, setJobSearchInput] = useState("");
  const [debouncedJobSearch, setDebouncedJobSearch] = useState("");
  const [jobStatusFilter, setJobStatusFilter] = useState<"" | ModerationStatus>(
    "",
  );
  const [jobPage, setJobPage] = useState(1);
  const [jobs, setJobs] = useState<JobPosting[]>([]);
  const [jobMeta, setJobMeta] = useState<PaginationMeta | null>(null);
  const [jobLoading, setJobLoading] = useState(true);
  const [jobError, setJobError] = useState<string | null>(null);
  const [jobReloadTick, setJobReloadTick] = useState(0);

  // Moderate job modal
  const [modJobTarget, setModJobTarget] = useState<JobPosting | null>(null);
  const [modStatus, setModStatus] = useState<
    "APPROVED" | "REJECTED" | "ARCHIVED"
  >("APPROVED");
  const [modNote, setModNote] = useState("");
  const [modError, setModError] = useState<string | null>(null);
  const [submittingJob, setSubmittingJob] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedJobSearch(jobSearchInput.trim());
      setJobPage(1);
    }, 280);
    return () => clearTimeout(timer);
  }, [jobSearchInput]);

  useEffect(() => {
    if (authLoading || !canReadRequests) {
      return;
    }

    let cancelled = false;
    const params = new URLSearchParams();
    if (reqStatusFilter) params.set("status", reqStatusFilter);
    if (reqTypeFilter) params.set("type", reqTypeFilter);
    params.set("page", String(reqPage));
    params.set("limit", "20");

    apiFetchEnvelope<{
      items: ProfileChangeRequest[];
      meta?: PaginationMeta;
    }>(`/api/admin/change-requests?${params.toString()}`)
      .then((env) => {
        if (cancelled) return;
        setRequests(env.data?.items ?? []);
        setReqMeta(env.meta ?? env.data?.meta ?? null);
        setReqError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setReqError(
          getErrorMessage(err, "Gagal memuat pengajuan perubahan data."),
        );
      })
      .finally(() => {
        if (!cancelled) setReqLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    authLoading,
    canReadRequests,
    reqStatusFilter,
    reqTypeFilter,
    reqPage,
    reqReloadTick,
  ]);

  useEffect(() => {
    if (authLoading || !canManageContent) {
      return;
    }

    let cancelled = false;
    const params = new URLSearchParams();
    if (jobStatusFilter) params.set("moderationStatus", jobStatusFilter);
    if (debouncedJobSearch) params.set("search", debouncedJobSearch);
    params.set("page", String(jobPage));
    params.set("limit", "20");

    apiFetchEnvelope<{ items: JobPosting[]; meta?: PaginationMeta }>(
      `/api/admin/moderation/jobs?${params.toString()}`,
    )
      .then((env) => {
        if (cancelled) return;
        setJobs(env.data?.items ?? []);
        setJobMeta(env.meta ?? env.data?.meta ?? null);
        setJobError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setJobError(getErrorMessage(err, "Gagal memuat antrean lowongan."));
      })
      .finally(() => {
        if (!cancelled) setJobLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    authLoading,
    canManageContent,
    jobStatusFilter,
    debouncedJobSearch,
    jobPage,
    jobReloadTick,
  ]);

  const reloadAll = useCallback(() => {
    if (activeTab === "requests") {
      setReqLoading(true);
      setReqError(null);
      setReqReloadTick((n) => n + 1);
    } else {
      setJobLoading(true);
      setJobError(null);
      setJobReloadTick((n) => n + 1);
    }
  }, [activeTab]);

  async function handleReviewRequest(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!reviewReqTarget || !canReviewRequests) return;

    setSubmittingReq(true);
    setReviewReqError(null);
    try {
      const updated = await apiFetch<ProfileChangeRequest>(
        `/api/admin/change-requests/${reviewReqTarget.id}/review`,
        {
          method: "POST",
          body: JSON.stringify({
            decision: reviewDecision,
            reviewNote: reviewNote.trim() || null,
          }),
        },
      );
      setRequests((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      setReviewReqTarget(null);
      toast.success(
        "Pengajuan perubahan ditinjau",
        `${updated.user?.fullName ?? "Pemohon"} · ${getChangeRequestStatusMeta(updated.status).label}`,
      );
    } catch (err) {
      const msg = getErrorMessage(
        err,
        "Gagal memproses keputusan pengajuan.",
      );
      setReviewReqError(msg);
      toast.error("Gagal meninjau pengajuan", msg);
    } finally {
      setSubmittingReq(false);
    }
  }

  async function handleModerateJob(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!modJobTarget || !canManageContent) return;

    setSubmittingJob(true);
    setModError(null);
    try {
      const updated = await apiFetch<JobPosting>(
        `/api/admin/moderation/jobs/${modJobTarget.id}`,
        {
          method: "POST",
          body: JSON.stringify({
            moderationStatus: modStatus,
            moderationNote: modNote.trim() || null,
          }),
        },
      );
      setJobs((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      setModJobTarget(null);
      toast.success(
        "Moderasi lowongan tersimpan",
        `${updated.roleTitle} · ${getModerationStatusMeta(updated.moderationStatus).label}`,
      );
    } catch (err) {
      const msg = getErrorMessage(err, "Gagal memoderasi lowongan kerja.");
      setModError(msg);
      toast.error("Gagal memoderasi lowongan", msg);
    } finally {
      setSubmittingJob(false);
    }
  }

  if (!authLoading && !canReadRequests && !canManageContent) {
    return (
      <AdminPermissionDenied message="Peran Anda tidak memiliki izin requests.read atau content.manage untuk mengelola antrean pengajuan dan moderasi." />
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <AdminPageHeader
        eyebrow="Governance & Moderation"
        title="Pengajuan Perubahan &amp; Moderasi Lowongan"
        description="Tinjau permintaan pembaruan biodata, koreksi akademik, atau penonaktifan akun dari alumni serta moderasi lowongan karier sebelum tampil ke publik."
        actions={
          <AdminIconButton
            size="md"
            icon={<RefreshIcon className="h-4 w-4" />}
            label="Segarkan antrean"
            onClick={reloadAll}
          />
        }
      />

      {/* Sub-tabs */}
      <div
        role="tablist"
        aria-label="Pilih kategori moderasi"
        className="inline-flex flex-wrap gap-1 rounded-[8px] border border-[#EAEAEA] bg-[#F7F6F3] p-1"
      >
        {canReadRequests ? (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "requests"}
            onClick={() => setActiveTabState("requests")}
            className={`rounded-[6px] px-4 py-2 text-xs font-medium transition-colors ${
              activeTab === "requests"
                ? "bg-[#FFFFFF] text-[#111111]"
                : "text-[#787774] hover:text-[#111111]"
            }`}
          >
            Pengajuan Perubahan Data
          </button>
        ) : null}

        {canManageContent ? (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "jobs"}
            onClick={() => setActiveTabState("jobs")}
            className={`rounded-[6px] px-4 py-2 text-xs font-medium transition-colors ${
              activeTab === "jobs"
                ? "bg-[#FFFFFF] text-[#111111]"
                : "text-[#787774] hover:text-[#111111]"
            }`}
          >
            Moderasi Lowongan
          </button>
        ) : null}
      </div>

      {/* TAB 1: CHANGE REQUESTS */}
      {activeTab === "requests" && canReadRequests ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2.5 rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF] p-4">
            <select
              aria-label="Filter status pengajuan"
              value={reqStatusFilter}
              onChange={(e) => {
                setReqLoading(true);
                setReqStatusFilter(e.target.value as "" | ChangeRequestStatus);
                setReqPage(1);
              }}
              className={`${ADMIN_CONTROL_CLASS} min-w-[160px]`}
            >
              <option value="">Semua Status</option>
              <option value="PENDING">Menunggu</option>
              <option value="UNDER_REVIEW">Sedang Ditinjau</option>
              <option value="APPROVED">Disetujui</option>
              <option value="REJECTED">Ditolak</option>
            </select>

            <select
              aria-label="Filter jenis pengajuan"
              value={reqTypeFilter}
              onChange={(e) => {
                setReqLoading(true);
                setReqTypeFilter(e.target.value as "" | ChangeRequestType);
                setReqPage(1);
              }}
              className={`${ADMIN_CONTROL_CLASS} min-w-[200px]`}
            >
              <option value="">Semua Jenis Pengajuan</option>
              <option value="PROFILE_UPDATE">Pembaruan Biodata</option>
              <option value="ACADEMIC_CORRECTION">Koreksi Data Akademik</option>
              <option value="ACCOUNT_DELETION">Permintaan Hapus Akun</option>
            </select>

            <button
              type="button"
              disabled={!reqStatusFilter && !reqTypeFilter}
              onClick={() => {
                setReqLoading(true);
                setReqStatusFilter("");
                setReqTypeFilter("");
                setReqPage(1);
              }}
              className="h-9 whitespace-nowrap rounded-[6px] border border-[#EAEAEA] bg-[#FBFBFA] px-3 text-xs font-medium text-[#2F3437] transition-colors hover:bg-[#F7F6F3] disabled:cursor-not-allowed disabled:opacity-40 sm:ml-auto"
            >
              Reset Filter
            </button>
          </div>

          {reqLoading ? (
            <AdminTableSkeleton rows={6} />
          ) : reqError ? (
            <AdminErrorState message={reqError} onRetry={reloadAll} />
          ) : requests.length === 0 ? (
            <AdminEmptyState
              title="Belum ada pengajuan perubahan data"
              description="Pengajuan koreksi NIM, angkatan, atau hapus akun dari pengguna akan muncul di sini."
            />
          ) : (
            <div className="overflow-hidden rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF]">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#EAEAEA] bg-[#F7F6F3] font-mono text-[10px] uppercase tracking-[0.06em] text-[#787774]">
                      <th className="px-4 py-3 font-medium">Pemohon</th>
                      <th className="px-4 py-3 font-medium">Jenis &amp; Perubahan</th>
                      <th className="px-4 py-3 font-medium">Alasan</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 font-medium">Waktu</th>
                      <th className="px-4 py-3 text-right font-medium">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAEAEA]">
                    {requests.map((item) => {
                      const sMeta = getChangeRequestStatusMeta(item.status);
                      const payloadEntries = Object.entries(item.payload ?? {});
                      return (
                        <tr
                          key={item.id}
                          className="transition-colors hover:bg-[#F9F9F8]"
                        >
                          <td className="px-4 py-3">
                            <p className="font-medium text-[#111111]">
                              {item.user?.fullName ?? "Pengguna"}
                            </p>
                            <p className="font-mono text-[11px] text-[#787774]">
                              {item.user?.nim ?? "-"} &middot;{" "}
                              {item.user?.studyProgram ?? "-"}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-[#111111]">
                              {getChangeRequestTypeLabel(item.type)}
                            </p>
                            {payloadEntries.length > 0 ? (
                              <p className="mt-0.5 font-mono text-[10px] text-[#787774]">
                                {payloadEntries
                                  .slice(0, 2)
                                  .map(
                                    ([k, v]) =>
                                      `${PAYLOAD_FIELD_LABELS[k] ?? k}: ${formatPayloadValue(v)}`,
                                  )
                                  .join(" · ")}
                                {payloadEntries.length > 2
                                  ? ` (+${payloadEntries.length - 2})`
                                  : ""}
                              </p>
                            ) : null}
                          </td>
                          <td className="max-w-xs px-4 py-3 text-[#2F3437]">
                            <p className="line-clamp-2">{item.reason}</p>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.04em] ${sMeta.badgeClass}`}
                            >
                              {sMeta.label}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono text-[11px] text-[#787774]">
                            {formatDateTimeId(item.createdAt)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <AdminIconButton
                              icon={
                                canReviewRequests ? (
                                  <SlidersIcon className="h-3.5 w-3.5" />
                                ) : (
                                  <EyeIcon className="h-3.5 w-3.5" />
                                )
                              }
                              label={
                                canReviewRequests
                                  ? "Tinjau Pengajuan"
                                  : "Lihat Detail Pengajuan"
                              }
                              onClick={() => {
                                setReviewReqTarget(item);
                                setReviewDecision(
                                  item.status === "APPROVED" ||
                                    item.status === "REJECTED"
                                    ? item.status
                                    : "APPROVED",
                                );
                                setReviewNote(item.reviewNote ?? "");
                                setReviewReqError(null);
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
                meta={reqMeta}
                onPageChange={(next) => {
                  setReqLoading(true);
                  setReqPage(next);
                }}
                itemLabel="pengajuan"
              />
            </div>
          )}
        </div>
      ) : null}

      {/* TAB 2: JOB MODERATION */}
      {activeTab === "jobs" && canManageContent ? (
        <div className="space-y-4">
          <div className="flex flex-col gap-2.5 rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF] p-4 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#787774]" />
              <input
                type="text"
                value={jobSearchInput}
                onChange={(e) => setJobSearchInput(e.target.value)}
                placeholder="Cari posisi, perusahaan, atau lokasi..."
                className={`${ADMIN_CONTROL_CLASS} w-full pl-9`}
              />
            </div>

            <select
              aria-label="Filter status moderasi lowongan"
              value={jobStatusFilter}
              onChange={(e) => {
                setJobLoading(true);
                setJobStatusFilter(e.target.value as "" | ModerationStatus);
                setJobPage(1);
              }}
              className={ADMIN_CONTROL_CLASS}
            >
              <option value="">Semua Status Moderasi</option>
              <option value="PENDING">Menunggu Moderasi</option>
              <option value="APPROVED">Disetujui</option>
              <option value="REJECTED">Ditolak</option>
              <option value="ARCHIVED">Diarsipkan</option>
            </select>

            <button
              type="button"
              disabled={!jobSearchInput.trim() && !jobStatusFilter}
              onClick={() => {
                if (debouncedJobSearch || jobStatusFilter) {
                  setJobLoading(true);
                }
                setJobSearchInput("");
                setDebouncedJobSearch("");
                setJobStatusFilter("");
                setJobPage(1);
              }}
              className="h-9 whitespace-nowrap rounded-[6px] border border-[#EAEAEA] bg-[#FBFBFA] px-3 text-xs font-medium text-[#2F3437] transition-colors hover:bg-[#F7F6F3] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Reset Filter
            </button>
          </div>

          {jobLoading ? (
            <AdminTableSkeleton rows={6} />
          ) : jobError ? (
            <AdminErrorState message={jobError} onRetry={reloadAll} />
          ) : jobs.length === 0 ? (
            <AdminEmptyState
              title="Belum ada lowongan pada filter ini"
              description="Lowongan yang diajukan alumni akan tampil untuk moderasi."
            />
          ) : (
            <div className="overflow-hidden rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF]">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#EAEAEA] bg-[#F7F6F3] font-mono text-[10px] uppercase tracking-[0.06em] text-[#787774]">
                      <th className="px-4 py-3 font-medium">Posisi &amp; Perusahaan</th>
                      <th className="px-4 py-3 font-medium">Pengirim</th>
                      <th className="px-4 py-3 font-medium">Status Moderasi</th>
                      <th className="px-4 py-3 font-medium">Tanggal</th>
                      <th className="px-4 py-3 text-right font-medium">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAEAEA]">
                    {jobs.map((job) => {
                      const mMeta = getModerationStatusMeta(
                        job.moderationStatus,
                      );
                      return (
                        <tr
                          key={job.id}
                          className="transition-colors hover:bg-[#F9F9F8]"
                        >
                          <td className="px-4 py-3">
                            <p className="font-medium text-[#111111]">
                              {job.roleTitle}
                            </p>
                            <p className="font-mono text-[11px] text-[#787774]">
                              {job.company} &middot; {job.workMode} &middot;{" "}
                              {job.location}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-[#2F3437]">
                            {job.referrer?.fullName ?? "Alumni"}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.04em] ${mMeta.badgeClass}`}
                            >
                              {mMeta.label}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono text-[11px] text-[#787774]">
                            {formatDateTimeId(job.createdAt)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <AdminIconButton
                              icon={<SlidersIcon className="h-3.5 w-3.5" />}
                              label="Moderasi Lowongan"
                              onClick={() => {
                                setModJobTarget(job);
                                setModStatus(
                                  job.moderationStatus === "REJECTED" ||
                                    job.moderationStatus === "ARCHIVED"
                                    ? job.moderationStatus
                                    : "APPROVED",
                                );
                                setModNote(job.moderationNote ?? "");
                                setModError(null);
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
                meta={jobMeta}
                onPageChange={(next) => {
                  setJobLoading(true);
                  setJobPage(next);
                }}
                itemLabel="lowongan"
              />
            </div>
          )}
        </div>
      ) : null}

      {/* Review Change Request Modal */}
      <AdminModal
        open={Boolean(reviewReqTarget)}
        title="Tinjau Pengajuan Perubahan Data"
        subtitle={
          reviewReqTarget
            ? `${reviewReqTarget.user?.fullName ?? "Pengguna"} · ${getChangeRequestTypeLabel(reviewReqTarget.type)}`
            : undefined
        }
        maxWidthClass="max-w-xl"
        onClose={() => {
          if (!submittingReq) setReviewReqTarget(null);
        }}
      >
        {reviewReqTarget ? (
          <form
            onSubmit={(e) => void handleReviewRequest(e)}
            className="space-y-4 text-xs"
          >
            <div className="rounded-[8px] border border-[#EAEAEA] bg-[#FBFBFA] p-3.5">
              <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#787774]">
                Alasan Pemohon
              </p>
              <p className="mt-1 leading-relaxed text-[#111111]">
                {reviewReqTarget.reason}
              </p>
            </div>

            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#787774]">
                Detail Perubahan yang Diajukan (Payload)
              </p>
              {Object.keys(reviewReqTarget.payload ?? {}).length === 0 ? (
                <p className="mt-1.5 rounded-[8px] border border-[#EAEAEA] p-3 text-[#787774]">
                  {reviewReqTarget.type === "ACCOUNT_DELETION"
                    ? "Permintaan penonaktifan / penghapusan akun pengguna."
                    : "Tidak ada perubahan field spesifik."}
                </p>
              ) : (
                <div className="mt-1.5 overflow-hidden rounded-[8px] border border-[#EAEAEA]">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#EAEAEA] bg-[#F7F6F3] font-mono text-[10px] uppercase text-[#787774]">
                        <th className="px-3 py-2 font-medium">Field</th>
                        <th className="px-3 py-2 font-medium">Nilai Diajukan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EAEAEA]">
                      {Object.entries(reviewReqTarget.payload ?? {}).map(
                        ([key, val]) => (
                          <tr key={key}>
                            <td className="px-3 py-2 font-medium text-[#787774]">
                              {PAYLOAD_FIELD_LABELS[key] ?? key}
                            </td>
                            <td className="px-3 py-2 font-mono text-[11px] text-[#111111]">
                              {formatPayloadValue(val)}
                            </td>
                          </tr>
                        ),
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {canReviewRequests ? (
              <>
                {reviewReqError ? (
                  <div className="rounded-[6px] border border-[#9F2F2D]/20 bg-[#FDEBEC] px-3 py-2 text-[#9F2F2D]">
                    {reviewReqError}
                  </div>
                ) : null}

                <div>
                  <label className="block font-medium text-[#111111]">
                    Keputusan Admin
                  </label>
                  <select
                    value={reviewDecision}
                    onChange={(e) =>
                      setReviewDecision(
                        e.target.value as
                          | "UNDER_REVIEW"
                          | "APPROVED"
                          | "REJECTED",
                      )
                    }
                    className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 focus:border-[#111111] focus:outline-none"
                  >
                    <option value="UNDER_REVIEW">
                      Sedang Ditinjau (UNDER_REVIEW)
                    </option>
                    <option value="APPROVED">
                      Setujui &amp; Terapkan Perubahan (APPROVED)
                    </option>
                    <option value="REJECTED">Tolak Pengajuan (REJECTED)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-[#111111]">
                    Catatan Tinjauan
                  </label>
                  <textarea
                    rows={3}
                    value={reviewNote}
                    onChange={(e) => setReviewNote(e.target.value)}
                    placeholder="Catatan keputusan untuk pengguna..."
                    className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 focus:border-[#111111] focus:outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2 border-t border-[#EAEAEA] pt-4">
                  <button
                    type="button"
                    onClick={() => setReviewReqTarget(null)}
                    className="rounded-[6px] border border-[#EAEAEA] px-4 py-2 font-medium text-[#2F3437] hover:bg-[#F7F6F3]"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={submittingReq}
                    className="rounded-[6px] bg-[#111111] px-4 py-2 font-medium text-[#FFFFFF] hover:bg-[#333333] disabled:opacity-50"
                  >
                    {submittingReq ? "Menyimpan..." : "Simpan Keputusan"}
                  </button>
                </div>
              </>
            ) : null}
          </form>
        ) : null}
      </AdminModal>

      {/* Moderate Job Modal */}
      <AdminModal
        open={Boolean(modJobTarget)}
        title="Moderasi Lowongan Kerja"
        subtitle={
          modJobTarget
            ? `${modJobTarget.roleTitle} · ${modJobTarget.company}`
            : undefined
        }
        maxWidthClass="max-w-xl"
        onClose={() => {
          if (!submittingJob) setModJobTarget(null);
        }}
      >
        {modJobTarget ? (
          <form
            onSubmit={(e) => void handleModerateJob(e)}
            className="space-y-4 text-xs"
          >
            <div className="space-y-2 rounded-[8px] border border-[#EAEAEA] bg-[#FBFBFA] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-[#787774]">
                  {modJobTarget.workMode} &middot; {modJobTarget.location}
                </span>
                {modJobTarget.applicationUrl ? (
                  <a
                    href={modJobTarget.applicationUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-[11px] text-[#1F6C9F] hover:underline"
                  >
                    <span>Tautan Lamaran</span>
                    <ExternalLinkIcon className="h-3 w-3" />
                  </a>
                ) : null}
              </div>
              <p className="whitespace-pre-line leading-relaxed text-[#2F3437]">
                {modJobTarget.description}
              </p>
            </div>

            {modError ? (
              <div className="rounded-[6px] border border-[#9F2F2D]/20 bg-[#FDEBEC] px-3 py-2 text-[#9F2F2D]">
                {modError}
              </div>
            ) : null}

            <div>
              <label className="block font-medium text-[#111111]">
                Status Moderasi
              </label>
              <select
                value={modStatus}
                onChange={(e) =>
                  setModStatus(
                    e.target.value as "APPROVED" | "REJECTED" | "ARCHIVED",
                  )
                }
                className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 focus:border-[#111111] focus:outline-none"
              >
                <option value="APPROVED">
                  Setujui &amp; Tayangkan (APPROVED)
                </option>
                <option value="REJECTED">Tolak Lowongan (REJECTED)</option>
                <option value="ARCHIVED">Arsipkan (ARCHIVED)</option>
              </select>
            </div>

            <div>
              <label className="block font-medium text-[#111111]">
                Catatan Moderasi
              </label>
              <textarea
                rows={3}
                value={modNote}
                onChange={(e) => setModNote(e.target.value)}
                placeholder="Alasan penolakan atau catatan untuk alumni pengirim..."
                className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 focus:border-[#111111] focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-[#EAEAEA] pt-4">
              <button
                type="button"
                onClick={() => setModJobTarget(null)}
                className="rounded-[6px] border border-[#EAEAEA] px-4 py-2 font-medium text-[#2F3437] hover:bg-[#F7F6F3]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submittingJob}
                className="rounded-[6px] bg-[#111111] px-4 py-2 font-medium text-[#FFFFFF] hover:bg-[#333333] disabled:opacity-50"
              >
                {submittingJob ? "Menyimpan..." : "Simpan Moderasi"}
              </button>
            </div>
          </form>
        ) : null}
      </AdminModal>
    </div>
  );
}
