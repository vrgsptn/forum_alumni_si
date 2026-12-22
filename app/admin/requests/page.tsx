"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ADMIN_CONTROL_CLASS,
  AdminEmptyState,
  AdminErrorState,
  AdminIconButton,
  AdminModal,
  AdminPageHeader,
  AdminPagination,
  AdminPermissionDenied,
  AdminSelect,
  AdminStatusDot,
  AdminTableSkeleton,
  EyeIcon,
} from "@/components/admin/admin-ui";
import {
  ExternalLinkIcon,
  RefreshIcon,
  SearchIcon,
  SlidersIcon,
} from "@/components/home/forum-icons";
import { useToast } from "@/components/ui/toast-provider";
import { apiFetch, apiFetchEnvelope } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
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
  Event,
  JobPosting,
  ModerationStatus,
  PaginationMeta,
  ProfileChangeRequest,
  Thread,
} from "@/types/forum";

type ActiveTab = "requests" | "jobs" | "threads" | "events";

function parseTabParam(raw: string | null): ActiveTab | null {
  if (
    raw === "requests" ||
    raw === "jobs" ||
    raw === "threads" ||
    raw === "events"
  ) {
    return raw;
  }
  return null;
}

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

function SubmissionActivityBadge({
  isEdited,
  lastEditedAt,
  isPending,
  alwaysShowCreated = false,
}: {
  isEdited?: boolean;
  lastEditedAt?: string | null;
  isPending: boolean;
  alwaysShowCreated?: boolean;
}) {
  if (isEdited || lastEditedAt) {
    return (
      <span
        title={
          lastEditedAt
            ? `Terakhir diedit: ${formatDateTimeId(lastEditedAt)}`
            : "Data telah diedit oleh pengguna"
        }
        className="inline-flex items-center whitespace-nowrap rounded-[4px] border border-[#1B2A59]/25 bg-[#1B2A59]/[0.08] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#1B2A59] dark:border-[#93B0F0]/35 dark:bg-[#93B0F0]/15 dark:text-[#B4C8F6]"
      >
        Baru Diedit
      </span>
    );
  }
  if (isPending || alwaysShowCreated) {
    return (
      <span className="inline-flex items-center whitespace-nowrap rounded-[4px] border border-[#B45309]/25 bg-[#FEF3C7]/70 px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#92400E] dark:border-[#FBBF24]/35 dark:bg-[#FBBF24]/15 dark:text-[#FCD34D]">
        Baru Dibuat
      </span>
    );
  }
  return null;
}

function ModerationSubmissionMeta({
  moderationStatus,
  isEdited,
  createdAt,
  lastEditedAt,
  moderatedAt,
}: {
  moderationStatus?: ModerationStatus;
  isEdited?: boolean;
  createdAt: string;
  lastEditedAt?: string | null;
  moderatedAt?: string | null;
}) {
  const statusMeta = getModerationStatusMeta(moderationStatus);
  return (
    <div className="flex flex-col gap-2 rounded-[8px] border border-[#E6E5E0] bg-[#FFFFFF] px-3.5 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <AdminStatusDot
            label={statusMeta.label}
            dotClass={statusMeta.dotClass}
            muted={moderationStatus === "ARCHIVED"}
          />
          <SubmissionActivityBadge
            isEdited={isEdited}
            lastEditedAt={lastEditedAt}
            isPending={moderationStatus === "PENDING"}
            alwaysShowCreated
          />
        </div>
        <span className="font-mono text-[10px] tabular-nums text-[#6B6A66]">
          Dibuat {formatDateTimeId(createdAt)}
        </span>
      </div>
      {lastEditedAt || moderatedAt ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[#EFEFED] pt-2 font-mono text-[10px] tabular-nums">
          {lastEditedAt ? (
            <span className="font-medium text-[#1B2A59] dark:text-[#93B0F0]">
              Terakhir diedit: {formatDateTimeId(lastEditedAt)}
            </span>
          ) : null}
          {moderatedAt ? (
            <span className="text-[#6B6A66]">
              Dimoderasi: {formatDateTimeId(moderatedAt)}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

interface ModerationFilterBarProps {
  searchValue: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder: string;
  statusValue: "" | ModerationStatus;
  onStatusChange: (status: "" | ModerationStatus) => void;
  statusAriaLabel: string;
  onReset: () => void;
}

function ModerationFilterBar({
  searchValue,
  onSearchChange,
  searchPlaceholder,
  statusValue,
  onStatusChange,
  statusAriaLabel,
  onReset,
}: ModerationFilterBarProps) {
  return (
    <div className="flex flex-col gap-2.5 rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF] p-4 sm:flex-row sm:items-center">
      <div className="relative min-w-0 flex-1">
        <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B6A66]" />
        <input
          type="text"
          value={searchValue}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
          className={`${ADMIN_CONTROL_CLASS} w-full pl-9`}
        />
      </div>

      <AdminSelect
        aria-label={statusAriaLabel}
        value={statusValue}
        onChange={(e) => onStatusChange(e.target.value as "" | ModerationStatus)}
        className="min-w-[180px]"
      >
        <option value="">Semua Status Moderasi</option>
        <option value="PENDING">Menunggu Moderasi</option>
        <option value="APPROVED">Disetujui</option>
        <option value="REJECTED">Ditolak</option>
        <option value="ARCHIVED">Diarsipkan</option>
      </AdminSelect>

      <button
        type="button"
        disabled={!searchValue.trim() && !statusValue}
        onClick={onReset}
        className="h-9 whitespace-nowrap rounded-[6px] border border-[#E6E5E0] bg-[#FBFBFA] px-3 text-xs font-medium text-[#2F3437] transition-colors hover:bg-[#F5F5F3] disabled:cursor-not-allowed disabled:opacity-40"
      >
        Reset Filter
      </button>
    </div>
  );
}

function AdminRequestsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { hasPermission, isLoading: authLoading } = useAuth();
  const toast = useToast();
  const canReadRequests = hasPermission("requests.read");
  const canReviewRequests = hasPermission("requests.review");
  const canManageContent = hasPermission("content.manage");

  const rawTabParam = searchParams.get("tab");
  const urlTab = parseTabParam(rawTabParam);
  const [optimisticTab, setOptimisticTab] = useState<{
    fromUrl: string | null;
    tab: ActiveTab;
  } | null>(null);

  const requestedTab: ActiveTab =
    (optimisticTab && optimisticTab.fromUrl === rawTabParam
      ? optimisticTab.tab
      : urlTab) ?? (canReadRequests ? "requests" : "jobs");

  const activeTab: ActiveTab =
    requestedTab === "requests" && !canReadRequests && canManageContent
      ? "jobs"
      : (requestedTab === "jobs" ||
            requestedTab === "threads" ||
            requestedTab === "events") &&
          !canManageContent &&
          canReadRequests
        ? "requests"
        : requestedTab;

  const selectTab = useCallback(
    (next: ActiveTab) => {
      setOptimisticTab({ fromUrl: rawTabParam, tab: next });
      router.replace(`/admin/requests?tab=${next}`, { scroll: false });
    },
    [rawTabParam, router],
  );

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

  const [modJobTarget, setModJobTarget] = useState<JobPosting | null>(null);
  const [modJobStatus, setModJobStatus] = useState<
    "APPROVED" | "REJECTED" | "ARCHIVED"
  >("APPROVED");
  const [modJobNote, setModJobNote] = useState("");
  const [modJobError, setModJobError] = useState<string | null>(null);
  const [submittingJob, setSubmittingJob] = useState(false);

  // Tab 3: Thread moderation state
  const [threadSearchInput, setThreadSearchInput] = useState("");
  const [debouncedThreadSearch, setDebouncedThreadSearch] = useState("");
  const [threadStatusFilter, setThreadStatusFilter] = useState<
    "" | ModerationStatus
  >("");
  const [threadPage, setThreadPage] = useState(1);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [threadMeta, setThreadMeta] = useState<PaginationMeta | null>(null);
  const [threadLoading, setThreadLoading] = useState(true);
  const [threadError, setThreadError] = useState<string | null>(null);
  const [threadReloadTick, setThreadReloadTick] = useState(0);

  const [modThreadTarget, setModThreadTarget] = useState<Thread | null>(null);
  const [modThreadStatus, setModThreadStatus] = useState<
    "APPROVED" | "REJECTED" | "ARCHIVED"
  >("APPROVED");
  const [modThreadNote, setModThreadNote] = useState("");
  const [modThreadError, setModThreadError] = useState<string | null>(null);
  const [submittingThread, setSubmittingThread] = useState(false);

  // Tab 4: Event moderation state
  const [eventSearchInput, setEventSearchInput] = useState("");
  const [debouncedEventSearch, setDebouncedEventSearch] = useState("");
  const [eventStatusFilter, setEventStatusFilter] = useState<
    "" | ModerationStatus
  >("");
  const [eventPage, setEventPage] = useState(1);
  const [events, setEvents] = useState<Event[]>([]);
  const [eventMeta, setEventMeta] = useState<PaginationMeta | null>(null);
  const [eventLoading, setEventLoading] = useState(true);
  const [eventError, setEventError] = useState<string | null>(null);
  const [eventReloadTick, setEventReloadTick] = useState(0);

  const [modEventTarget, setModEventTarget] = useState<Event | null>(null);
  const [modEventStatus, setModEventStatus] = useState<
    "APPROVED" | "REJECTED" | "ARCHIVED"
  >("APPROVED");
  const [modEventNote, setModEventNote] = useState("");
  const [modEventError, setModEventError] = useState<string | null>(null);
  const [submittingEvent, setSubmittingEvent] = useState(false);

  // Debounced search timers
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedJobSearch(jobSearchInput.trim());
      setJobPage(1);
    }, 280);
    return () => clearTimeout(timer);
  }, [jobSearchInput]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedThreadSearch(threadSearchInput.trim());
      setThreadPage(1);
    }, 280);
    return () => clearTimeout(timer);
  }, [threadSearchInput]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedEventSearch(eventSearchInput.trim());
      setEventPage(1);
    }, 280);
    return () => clearTimeout(timer);
  }, [eventSearchInput]);

  // Fetch Tab 1: Change requests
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

  // Fetch Tab 2: Jobs moderation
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

  // Fetch Tab 3: Threads moderation
  useEffect(() => {
    if (authLoading || !canManageContent) {
      return;
    }

    let cancelled = false;
    const params = new URLSearchParams();
    if (threadStatusFilter) params.set("moderationStatus", threadStatusFilter);
    if (debouncedThreadSearch) params.set("search", debouncedThreadSearch);
    params.set("page", String(threadPage));
    params.set("limit", "20");

    apiFetchEnvelope<{ items: Thread[]; meta?: PaginationMeta }>(
      `/api/admin/moderation/threads?${params.toString()}`,
    )
      .then((env) => {
        if (cancelled) return;
        setThreads(env.data?.items ?? []);
        setThreadMeta(env.meta ?? env.data?.meta ?? null);
        setThreadError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setThreadError(
          getErrorMessage(err, "Gagal memuat antrean moderasi utas diskusi."),
        );
      })
      .finally(() => {
        if (!cancelled) setThreadLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    authLoading,
    canManageContent,
    threadStatusFilter,
    debouncedThreadSearch,
    threadPage,
    threadReloadTick,
  ]);

  // Fetch Tab 4: Events moderation
  useEffect(() => {
    if (authLoading || !canManageContent) {
      return;
    }

    let cancelled = false;
    const params = new URLSearchParams();
    if (eventStatusFilter) params.set("moderationStatus", eventStatusFilter);
    if (debouncedEventSearch) params.set("search", debouncedEventSearch);
    params.set("page", String(eventPage));
    params.set("limit", "20");

    apiFetchEnvelope<{ items: Event[]; meta?: PaginationMeta }>(
      `/api/admin/moderation/events?${params.toString()}`,
    )
      .then((env) => {
        if (cancelled) return;
        setEvents(env.data?.items ?? []);
        setEventMeta(env.meta ?? env.data?.meta ?? null);
        setEventError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setEventError(
          getErrorMessage(err, "Gagal memuat antrean moderasi kegiatan."),
        );
      })
      .finally(() => {
        if (!cancelled) setEventLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    authLoading,
    canManageContent,
    eventStatusFilter,
    debouncedEventSearch,
    eventPage,
    eventReloadTick,
  ]);

  const reloadAll = useCallback(() => {
    if (activeTab === "requests") {
      setReqLoading(true);
      setReqError(null);
      setReqReloadTick((n) => n + 1);
    } else if (activeTab === "jobs") {
      setJobLoading(true);
      setJobError(null);
      setJobReloadTick((n) => n + 1);
    } else if (activeTab === "threads") {
      setThreadLoading(true);
      setThreadError(null);
      setThreadReloadTick((n) => n + 1);
    } else {
      setEventLoading(true);
      setEventError(null);
      setEventReloadTick((n) => n + 1);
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
    setModJobError(null);
    try {
      const updated = await apiFetch<JobPosting>(
        `/api/admin/moderation/jobs/${modJobTarget.id}`,
        {
          method: "POST",
          body: JSON.stringify({
            moderationStatus: modJobStatus,
            moderationNote: modJobNote.trim() || null,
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
      setModJobError(msg);
      toast.error("Gagal memoderasi lowongan", msg);
    } finally {
      setSubmittingJob(false);
    }
  }

  async function handleModerateThread(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!modThreadTarget || !canManageContent) return;

    setSubmittingThread(true);
    setModThreadError(null);
    try {
      const updated = await apiFetch<Thread>(
        `/api/admin/moderation/threads/${modThreadTarget.id}`,
        {
          method: "POST",
          body: JSON.stringify({
            moderationStatus: modThreadStatus,
            moderationNote: modThreadNote.trim() || null,
          }),
        },
      );
      setThreads((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      setModThreadTarget(null);
      toast.success(
        "Moderasi utas tersimpan",
        `${updated.title} · ${getModerationStatusMeta(updated.moderationStatus).label}`,
      );
    } catch (err) {
      const msg = getErrorMessage(err, "Gagal memoderasi utas diskusi.");
      setModThreadError(msg);
      toast.error("Gagal memoderasi utas", msg);
    } finally {
      setSubmittingThread(false);
    }
  }

  async function handleModerateEvent(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!modEventTarget || !canManageContent) return;

    setSubmittingEvent(true);
    setModEventError(null);
    try {
      const updated = await apiFetch<Event>(
        `/api/admin/moderation/events/${modEventTarget.id}`,
        {
          method: "POST",
          body: JSON.stringify({
            moderationStatus: modEventStatus,
            moderationNote: modEventNote.trim() || null,
          }),
        },
      );
      setEvents((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      setModEventTarget(null);
      toast.success(
        "Moderasi kegiatan tersimpan",
        `${updated.title} · ${getModerationStatusMeta(updated.moderationStatus).label}`,
      );
    } catch (err) {
      const msg = getErrorMessage(err, "Gagal memoderasi kegiatan.");
      setModEventError(msg);
      toast.error("Gagal memoderasi kegiatan", msg);
    } finally {
      setSubmittingEvent(false);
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
        title="Pengajuan Perubahan & Moderasi Konten"
        description="Tinjau permintaan pembaruan biodata, koreksi akademik, atau penonaktifan akun serta moderasi lowongan, utas diskusi, dan kegiatan alumni sebelum tampil ke publik."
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
        className="inline-flex min-h-9 max-w-full flex-wrap items-center gap-0.5 rounded-[7px] border border-[#E6E5E0] bg-[#F5F5F3] p-0.5"
      >
        {canReadRequests ? (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "requests"}
            onClick={() => selectTab("requests")}
            className={`inline-flex h-8 items-center whitespace-nowrap rounded-[5px] px-3.5 text-xs font-medium transition-colors ${
              activeTab === "requests"
                ? "bg-[#FFFFFF] text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                : "text-[#6B6A66] hover:text-[#111111]"
            }`}
          >
            Pengajuan Data
          </button>
        ) : null}

        {canManageContent ? (
          <>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "jobs"}
              onClick={() => selectTab("jobs")}
              className={`inline-flex h-8 items-center whitespace-nowrap rounded-[5px] px-3.5 text-xs font-medium transition-colors ${
                activeTab === "jobs"
                  ? "bg-[#FFFFFF] text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                  : "text-[#6B6A66] hover:text-[#111111]"
              }`}
            >
              Moderasi Lowongan
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "threads"}
              onClick={() => selectTab("threads")}
              className={`inline-flex h-8 items-center whitespace-nowrap rounded-[5px] px-3.5 text-xs font-medium transition-colors ${
                activeTab === "threads"
                  ? "bg-[#FFFFFF] text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                  : "text-[#6B6A66] hover:text-[#111111]"
              }`}
            >
              Moderasi Utas
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "events"}
              onClick={() => selectTab("events")}
              className={`inline-flex h-8 items-center whitespace-nowrap rounded-[5px] px-3.5 text-xs font-medium transition-colors ${
                activeTab === "events"
                  ? "bg-[#FFFFFF] text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                  : "text-[#6B6A66] hover:text-[#111111]"
              }`}
            >
              Moderasi Kegiatan
            </button>
          </>
        ) : null}
      </div>

      {/* TAB 1: CHANGE REQUESTS */}
      {activeTab === "requests" && canReadRequests ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2.5 rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF] p-4">
            <AdminSelect
              aria-label="Filter status pengajuan"
              value={reqStatusFilter}
              onChange={(e) => {
                setReqLoading(true);
                setReqStatusFilter(e.target.value as "" | ChangeRequestStatus);
                setReqPage(1);
              }}
              className="min-w-[160px]"
            >
              <option value="">Semua Status</option>
              <option value="PENDING">Menunggu</option>
              <option value="UNDER_REVIEW">Sedang Ditinjau</option>
              <option value="APPROVED">Disetujui</option>
              <option value="REJECTED">Ditolak</option>
            </AdminSelect>

            <AdminSelect
              aria-label="Filter jenis pengajuan"
              value={reqTypeFilter}
              onChange={(e) => {
                setReqLoading(true);
                setReqTypeFilter(e.target.value as "" | ChangeRequestType);
                setReqPage(1);
              }}
              className="min-w-[200px]"
            >
              <option value="">Semua Jenis Pengajuan</option>
              <option value="PROFILE_UPDATE">Pembaruan Biodata</option>
              <option value="ACADEMIC_CORRECTION">Koreksi Data Akademik</option>
              <option value="ACCOUNT_DELETION">Permintaan Hapus Akun</option>
            </AdminSelect>

            <button
              type="button"
              disabled={!reqStatusFilter && !reqTypeFilter}
              onClick={() => {
                setReqLoading(true);
                setReqStatusFilter("");
                setReqTypeFilter("");
                setReqPage(1);
              }}
              className="h-9 whitespace-nowrap rounded-[6px] border border-[#E6E5E0] bg-[#FBFBFA] px-3 text-xs font-medium text-[#2F3437] transition-colors hover:bg-[#F5F5F3] disabled:cursor-not-allowed disabled:opacity-40 sm:ml-auto"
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
            <div className="overflow-hidden rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF]">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E6E5E0] bg-[#F5F5F3] font-sans text-[11px] font-semibold text-[#5C5C58]">
                      <th className="px-4 py-3 font-semibold">Pemohon</th>
                      <th className="px-4 py-3 font-semibold">
                        Jenis &amp; Perubahan
                      </th>
                      <th className="px-4 py-3 font-semibold">Alasan</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Waktu</th>
                      <th className="px-4 py-3 text-right font-semibold">
                        Aksi
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEFED]">
                    {requests.map((item) => {
                      const sMeta = getChangeRequestStatusMeta(item.status);
                      const payloadEntries = Object.entries(item.payload ?? {});
                      return (
                        <tr
                          key={item.id}
                          className="transition-colors hover:bg-[#F9F9F8]"
                        >
                          <td className="max-w-[200px] px-4 py-3">
                            <p className="min-w-0 break-words [overflow-wrap:anywhere] font-medium text-[#111111]">
                              {item.user?.fullName ?? "Pengguna"}
                            </p>
                            <p className="min-w-0 break-words [overflow-wrap:anywhere] font-mono text-[11px] text-[#787774]">
                              {item.user?.nim ?? "-"} &middot;{" "}
                              {item.user?.studyProgram ?? "-"}
                            </p>
                          </td>
                          <td className="max-w-[260px] px-4 py-3">
                            <p className="min-w-0 break-words font-medium text-[#111111]">
                              {getChangeRequestTypeLabel(item.type)}
                            </p>
                            {payloadEntries.length > 0 ? (
                              <p className="mt-0.5 min-w-0 break-words [overflow-wrap:anywhere] font-mono text-[10px] text-[#787774]">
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
                            <p className="line-clamp-2 min-w-0 break-words [overflow-wrap:anywhere]">
                              {item.reason}
                            </p>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <div className="flex flex-col items-start gap-1">
                              <AdminStatusDot
                                label={sMeta.label}
                                dotClass={sMeta.dotClass}
                              />
                              <SubmissionActivityBadge
                                isPending={item.status === "PENDING"}
                              />
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-[#787774]">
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
          <ModerationFilterBar
            searchValue={jobSearchInput}
            onSearchChange={setJobSearchInput}
            searchPlaceholder="Cari posisi, perusahaan, atau lokasi..."
            statusValue={jobStatusFilter}
            onStatusChange={(next) => {
              setJobLoading(true);
              setJobStatusFilter(next);
              setJobPage(1);
            }}
            statusAriaLabel="Filter status moderasi lowongan"
            onReset={() => {
              if (debouncedJobSearch || jobStatusFilter) {
                setJobLoading(true);
              }
              setJobSearchInput("");
              setDebouncedJobSearch("");
              setJobStatusFilter("");
              setJobPage(1);
            }}
          />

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
            <div className="overflow-hidden rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF]">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E6E5E0] bg-[#F5F5F3] font-sans text-[11px] font-semibold text-[#5C5C58]">
                      <th className="px-4 py-3 font-semibold">
                        Posisi &amp; Perusahaan
                      </th>
                      <th className="px-4 py-3 font-semibold">Pengirim</th>
                      <th className="px-4 py-3 font-semibold">
                        Status Moderasi
                      </th>
                      <th className="px-4 py-3 font-semibold">Tanggal</th>
                      <th className="px-4 py-3 text-right font-semibold">
                        Aksi
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEFED]">
                    {jobs.map((job) => {
                      const mMeta = getModerationStatusMeta(
                        job.moderationStatus,
                      );
                      return (
                        <tr
                          key={job.id}
                          className="transition-colors hover:bg-[#F9F9F8]"
                        >
                          <td className="max-w-sm px-4 py-3">
                            <Link
                              href={`/lowongan/${job.id}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex min-w-0 max-w-full items-center gap-1.5 font-medium text-[#111111] hover:underline"
                            >
                              <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                                {job.roleTitle}
                              </span>
                              <ExternalLinkIcon className="h-3 w-3 shrink-0 text-[#6B6A66]" />
                            </Link>
                            <p className="mt-0.5 min-w-0 break-words [overflow-wrap:anywhere] font-mono text-[11px] text-[#787774]">
                              {job.company} &middot; {job.workMode} &middot;{" "}
                              {job.location}
                            </p>
                          </td>
                          <td className="max-w-[180px] px-4 py-3 text-[#2F3437]">
                            <span className="block min-w-0 break-words [overflow-wrap:anywhere]">
                              {job.referrer?.fullName ?? "Alumni"}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <div className="flex flex-col items-start gap-1">
                              <AdminStatusDot
                                label={mMeta.label}
                                dotClass={mMeta.dotClass}
                                muted={job.moderationStatus === "ARCHIVED"}
                              />
                              <SubmissionActivityBadge
                                isEdited={job.isEdited}
                                lastEditedAt={job.lastEditedAt}
                                isPending={job.moderationStatus === "PENDING"}
                              />
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-[#787774]">
                            <div>{formatDateTimeId(job.createdAt)}</div>
                            {job.lastEditedAt ? (
                              <div className="mt-0.5 text-[10px] text-[#1B2A59] dark:text-[#93B0F0]">
                                Diedit {formatDateTimeId(job.lastEditedAt)}
                              </div>
                            ) : null}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <AdminIconButton
                              icon={<SlidersIcon className="h-3.5 w-3.5" />}
                              label="Moderasi Lowongan"
                              onClick={() => {
                                setModJobTarget(job);
                                setModJobStatus(
                                  job.moderationStatus === "REJECTED" ||
                                    job.moderationStatus === "ARCHIVED"
                                    ? job.moderationStatus
                                    : "APPROVED",
                                );
                                setModJobNote(job.moderationNote ?? "");
                                setModJobError(null);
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

      {/* TAB 3: THREAD MODERATION */}
      {activeTab === "threads" && canManageContent ? (
        <div className="space-y-4">
          <ModerationFilterBar
            searchValue={threadSearchInput}
            onSearchChange={setThreadSearchInput}
            searchPlaceholder="Cari judul utas, isi diskusi, atau penulis..."
            statusValue={threadStatusFilter}
            onStatusChange={(next) => {
              setThreadLoading(true);
              setThreadStatusFilter(next);
              setThreadPage(1);
            }}
            statusAriaLabel="Filter status moderasi utas"
            onReset={() => {
              if (debouncedThreadSearch || threadStatusFilter) {
                setThreadLoading(true);
              }
              setThreadSearchInput("");
              setDebouncedThreadSearch("");
              setThreadStatusFilter("");
              setThreadPage(1);
            }}
          />

          {threadLoading ? (
            <AdminTableSkeleton rows={6} />
          ) : threadError ? (
            <AdminErrorState message={threadError} onRetry={reloadAll} />
          ) : threads.length === 0 ? (
            <AdminEmptyState
              title="Belum ada utas pada filter ini"
              description="Utas diskusi yang dibuat alumni akan muncul di sini untuk ditinjau sebelum terbit ke beranda."
            />
          ) : (
            <div className="overflow-hidden rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF]">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E6E5E0] bg-[#F5F5F3] font-sans text-[11px] font-semibold text-[#5C5C58]">
                      <th className="px-4 py-3 font-semibold">Judul Utas</th>
                      <th className="px-4 py-3 font-semibold">Kategori</th>
                      <th className="px-4 py-3 font-semibold">Penulis</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Tanggal</th>
                      <th className="px-4 py-3 text-right font-semibold">
                        Aksi
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEFED]">
                    {threads.map((thread) => {
                      const mMeta = getModerationStatusMeta(
                        thread.moderationStatus,
                      );
                      return (
                        <tr
                          key={thread.id}
                          className="transition-colors hover:bg-[#F9F9F8]"
                        >
                          <td className="max-w-sm px-4 py-3">
                            <Link
                              href={`/threads/${thread.id}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex min-w-0 max-w-full items-center gap-1.5 font-medium text-[#111111] hover:underline"
                            >
                              <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                                {thread.title}
                              </span>
                              <ExternalLinkIcon className="h-3 w-3 shrink-0 text-[#6B6A66]" />
                            </Link>
                            <p className="mt-0.5 line-clamp-1 min-w-0 break-words [overflow-wrap:anywhere] text-[11px] text-[#787774]">
                              {thread.body}
                            </p>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <span className="inline-flex items-center rounded-[5px] border border-[#E6E5E0] bg-[#F5F5F3] px-2 py-0.5 text-[11px] font-medium text-[#2F3437]">
                              {thread.category?.name ?? "Diskusi"}
                            </span>
                          </td>
                          <td className="max-w-[180px] px-4 py-3 text-[#2F3437]">
                            <p className="min-w-0 break-words [overflow-wrap:anywhere]">
                              {thread.author?.fullName ?? "Alumni"}
                            </p>
                            {thread.author?.cohortYear ? (
                              <p className="font-mono text-[10px] text-[#787774]">
                                Angkatan {thread.author.cohortYear}
                              </p>
                            ) : null}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <div className="flex flex-col items-start gap-1">
                              <AdminStatusDot
                                label={mMeta.label}
                                dotClass={mMeta.dotClass}
                                muted={thread.moderationStatus === "ARCHIVED"}
                              />
                              <SubmissionActivityBadge
                                isEdited={thread.isEdited}
                                lastEditedAt={thread.lastEditedAt}
                                isPending={thread.moderationStatus === "PENDING"}
                              />
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-[#787774]">
                            <div>{formatDateTimeId(thread.createdAt)}</div>
                            {thread.lastEditedAt ? (
                              <div className="mt-0.5 text-[10px] text-[#1B2A59] dark:text-[#93B0F0]">
                                Diedit {formatDateTimeId(thread.lastEditedAt)}
                              </div>
                            ) : null}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <AdminIconButton
                              icon={<SlidersIcon className="h-3.5 w-3.5" />}
                              label="Moderasi Utas"
                              onClick={() => {
                                setModThreadTarget(thread);
                                setModThreadStatus(
                                  thread.moderationStatus === "REJECTED" ||
                                    thread.moderationStatus === "ARCHIVED"
                                    ? thread.moderationStatus
                                    : "APPROVED",
                                );
                                setModThreadNote(thread.moderationNote ?? "");
                                setModThreadError(null);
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
                meta={threadMeta}
                onPageChange={(next) => {
                  setThreadLoading(true);
                  setThreadPage(next);
                }}
                itemLabel="utas"
              />
            </div>
          )}
        </div>
      ) : null}

      {/* TAB 4: EVENT MODERATION */}
      {activeTab === "events" && canManageContent ? (
        <div className="space-y-4">
          <ModerationFilterBar
            searchValue={eventSearchInput}
            onSearchChange={setEventSearchInput}
            searchPlaceholder="Cari judul kegiatan, lokasi, atau penyelenggara..."
            statusValue={eventStatusFilter}
            onStatusChange={(next) => {
              setEventLoading(true);
              setEventStatusFilter(next);
              setEventPage(1);
            }}
            statusAriaLabel="Filter status moderasi kegiatan"
            onReset={() => {
              if (debouncedEventSearch || eventStatusFilter) {
                setEventLoading(true);
              }
              setEventSearchInput("");
              setDebouncedEventSearch("");
              setEventStatusFilter("");
              setEventPage(1);
            }}
          />

          {eventLoading ? (
            <AdminTableSkeleton rows={6} />
          ) : eventError ? (
            <AdminErrorState message={eventError} onRetry={reloadAll} />
          ) : events.length === 0 ? (
            <AdminEmptyState
              title="Belum ada kegiatan pada filter ini"
              description="Usulan acara atau kegiatan dari alumni akan tampil di sini untuk ditinjau sebelum terbit."
            />
          ) : (
            <div className="overflow-hidden rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF]">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E6E5E0] bg-[#F5F5F3] font-sans text-[11px] font-semibold text-[#5C5C58]">
                      <th className="px-4 py-3 font-semibold">
                        Judul Kegiatan
                      </th>
                      <th className="px-4 py-3 font-semibold">
                        Format &amp; Lokasi
                      </th>
                      <th className="px-4 py-3 font-semibold">Pengaju</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Tanggal</th>
                      <th className="px-4 py-3 text-right font-semibold">
                        Aksi
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEFED]">
                    {events.map((evt) => {
                      const mMeta = getModerationStatusMeta(
                        evt.moderationStatus,
                      );
                      return (
                        <tr
                          key={evt.id}
                          className="transition-colors hover:bg-[#F9F9F8]"
                        >
                          <td className="max-w-xs px-4 py-3">
                            <Link
                              href={`/kegiatan/${evt.id}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex min-w-0 max-w-full items-center gap-1.5 font-medium text-[#111111] hover:underline"
                            >
                              <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                                {evt.title}
                              </span>
                              <ExternalLinkIcon className="h-3 w-3 shrink-0 text-[#6B6A66]" />
                            </Link>
                            <p className="mt-0.5 font-mono text-[10px] text-[#787774]">
                              Jadwal: {formatDateTimeId(evt.eventDate)}
                            </p>
                          </td>
                          <td className="max-w-[220px] px-4 py-3">
                            <span className="inline-flex items-center rounded-[4px] border border-[#E6E5E0] bg-[#F5F5F3] px-1.5 py-0.5 text-[10px] font-medium text-[#2F3437]">
                              {evt.format}
                            </span>
                            <p className="mt-1 min-w-0 break-words [overflow-wrap:anywhere] text-[11px] text-[#6B6A66]">
                              {evt.location}
                            </p>
                          </td>
                          <td className="max-w-[180px] px-4 py-3 text-[#2F3437]">
                            <span className="block min-w-0 break-words [overflow-wrap:anywhere]">
                              {evt.creator?.fullName ?? "Alumni"}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <div className="flex flex-col items-start gap-1">
                              <AdminStatusDot
                                label={mMeta.label}
                                dotClass={mMeta.dotClass}
                                muted={evt.moderationStatus === "ARCHIVED"}
                              />
                              <SubmissionActivityBadge
                                isEdited={evt.isEdited}
                                lastEditedAt={evt.lastEditedAt}
                                isPending={evt.moderationStatus === "PENDING"}
                              />
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-[#787774]">
                            <div>{formatDateTimeId(evt.createdAt)}</div>
                            {evt.lastEditedAt ? (
                              <div className="mt-0.5 text-[10px] text-[#1B2A59] dark:text-[#93B0F0]">
                                Diedit {formatDateTimeId(evt.lastEditedAt)}
                              </div>
                            ) : null}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <AdminIconButton
                              icon={<SlidersIcon className="h-3.5 w-3.5" />}
                              label="Moderasi Kegiatan"
                              onClick={() => {
                                setModEventTarget(evt);
                                setModEventStatus(
                                  evt.moderationStatus === "REJECTED" ||
                                    evt.moderationStatus === "ARCHIVED"
                                    ? evt.moderationStatus
                                    : "APPROVED",
                                );
                                setModEventNote(evt.moderationNote ?? "");
                                setModEventError(null);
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
                meta={eventMeta}
                onPageChange={(next) => {
                  setEventLoading(true);
                  setEventPage(next);
                }}
                itemLabel="kegiatan"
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
            <div className="rounded-[8px] border border-[#E6E5E0] bg-[#FBFBFA] p-3.5">
              <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#787774]">
                Alasan Pemohon
              </p>
              <p className="mt-1 min-w-0 break-words [overflow-wrap:anywhere] leading-relaxed text-[#111111]">
                {reviewReqTarget.reason}
              </p>
            </div>

            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#787774]">
                Detail Perubahan yang Diajukan (Payload)
              </p>
              {Object.keys(reviewReqTarget.payload ?? {}).length === 0 ? (
                <p className="mt-1.5 rounded-[8px] border border-[#E6E5E0] p-3 text-[#787774]">
                  {reviewReqTarget.type === "ACCOUNT_DELETION"
                    ? "Permintaan penonaktifan / penghapusan akun pengguna."
                    : "Tidak ada perubahan field spesifik."}
                </p>
              ) : (
                <div className="mt-1.5 overflow-hidden rounded-[8px] border border-[#E6E5E0]">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#E6E5E0] bg-[#F5F5F3] font-sans text-[11px] font-semibold text-[#5C5C58]">
                        <th className="px-3 py-2 font-semibold">Field</th>
                        <th className="px-3 py-2 font-semibold">
                          Nilai Diajukan
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFEFED]">
                      {Object.entries(reviewReqTarget.payload ?? {}).map(
                        ([key, val]) => (
                          <tr key={key}>
                            <td className="px-3 py-2 font-medium text-[#787774]">
                              {PAYLOAD_FIELD_LABELS[key] ?? key}
                            </td>
                            <td className="px-3 py-2 font-mono text-[11px] text-[#111111] break-words [overflow-wrap:anywhere]">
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
                  <div className="rounded-[6px] border border-[#9F2F2D]/20 bg-[#FDEBEC] px-3 py-2 text-[#9F2F2D] break-words [overflow-wrap:anywhere]">
                    {reviewReqError}
                  </div>
                ) : null}

                <div>
                  <label className="block font-medium text-[#111111]">
                    Keputusan Admin
                  </label>
                  <AdminSelect
                    className="mt-1"
                    value={reviewDecision}
                    onChange={(e) =>
                      setReviewDecision(
                        e.target.value as
                          | "UNDER_REVIEW"
                          | "APPROVED"
                          | "REJECTED",
                      )
                    }
                  >
                    <option value="UNDER_REVIEW">
                      Sedang Ditinjau (UNDER_REVIEW)
                    </option>
                    <option value="APPROVED">
                      Setujui &amp; Terapkan Perubahan (APPROVED)
                    </option>
                    <option value="REJECTED">Tolak Pengajuan (REJECTED)</option>
                  </AdminSelect>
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
                    className="mt-1 w-full rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 py-2 text-[#111111] focus:border-[#111111] focus:outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2 border-t border-[#E6E5E0] pt-4">
                  <button
                    type="button"
                    onClick={() => setReviewReqTarget(null)}
                    className="rounded-[6px] border border-[#E6E5E0] px-4 py-2 font-medium text-[#2F3437] hover:bg-[#F5F5F3]"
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
            <ModerationSubmissionMeta
              moderationStatus={modJobTarget.moderationStatus}
              isEdited={modJobTarget.isEdited}
              createdAt={modJobTarget.createdAt}
              lastEditedAt={modJobTarget.lastEditedAt}
              moderatedAt={modJobTarget.moderatedAt}
            />

            <div className="space-y-2 rounded-[8px] border border-[#E6E5E0] bg-[#FBFBFA] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="min-w-0 break-words [overflow-wrap:anywhere] font-mono text-[11px] text-[#787774]">
                  {modJobTarget.workMode} &middot; {modJobTarget.location}
                </span>
                {modJobTarget.applicationUrl ? (
                  <a
                    href={modJobTarget.applicationUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex max-w-full items-center gap-1 break-all font-mono text-[11px] text-[#1F6C9F] hover:underline"
                  >
                    <span>Tautan Lamaran</span>
                    <ExternalLinkIcon className="h-3 w-3 shrink-0" />
                  </a>
                ) : null}
              </div>
              <p className="whitespace-pre-line break-words [overflow-wrap:anywhere] leading-relaxed text-[#2F3437]">
                {modJobTarget.description}
              </p>
            </div>

            {modJobError ? (
              <div className="rounded-[6px] border border-[#9F2F2D]/20 bg-[#FDEBEC] px-3 py-2 text-[#9F2F2D] break-words [overflow-wrap:anywhere]">
                {modJobError}
              </div>
            ) : null}

            <div>
              <label className="block font-medium text-[#111111]">
                Status Moderasi
              </label>
              <AdminSelect
                className="mt-1"
                value={modJobStatus}
                onChange={(e) =>
                  setModJobStatus(
                    e.target.value as "APPROVED" | "REJECTED" | "ARCHIVED",
                  )
                }
              >
                <option value="APPROVED">
                  Setujui &amp; Tayangkan (APPROVED)
                </option>
                <option value="REJECTED">Tolak Lowongan (REJECTED)</option>
                <option value="ARCHIVED">Arsipkan (ARCHIVED)</option>
              </AdminSelect>
            </div>

            <div>
              <label className="block font-medium text-[#111111]">
                Catatan Moderasi
              </label>
              <textarea
                rows={3}
                value={modJobNote}
                onChange={(e) => setModJobNote(e.target.value)}
                placeholder="Alasan penolakan atau catatan untuk alumni pengirim..."
                className="mt-1 w-full rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 py-2 text-[#111111] focus:border-[#111111] focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-[#E6E5E0] pt-4">
              <button
                type="button"
                onClick={() => setModJobTarget(null)}
                className="rounded-[6px] border border-[#E6E5E0] px-4 py-2 font-medium text-[#2F3437] hover:bg-[#F5F5F3]"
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

      {/* Moderate Thread Modal */}
      <AdminModal
        open={Boolean(modThreadTarget)}
        title="Moderasi Utas Diskusi"
        subtitle={
          modThreadTarget
            ? `${modThreadTarget.author?.fullName ?? "Alumni"} · ${modThreadTarget.category?.name ?? "Diskusi"}`
            : undefined
        }
        maxWidthClass="max-w-xl"
        onClose={() => {
          if (!submittingThread) setModThreadTarget(null);
        }}
      >
        {modThreadTarget ? (
          <form
            onSubmit={(e) => void handleModerateThread(e)}
            className="space-y-4 text-xs"
          >
            <ModerationSubmissionMeta
              moderationStatus={modThreadTarget.moderationStatus}
              isEdited={modThreadTarget.isEdited}
              createdAt={modThreadTarget.createdAt}
              lastEditedAt={modThreadTarget.lastEditedAt}
              moderatedAt={modThreadTarget.moderatedAt}
            />

            <div className="space-y-2 rounded-[8px] border border-[#E6E5E0] bg-[#FBFBFA] p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="min-w-0 flex-1 break-words [overflow-wrap:anywhere] text-sm font-semibold text-[#111111]">
                  {modThreadTarget.title}
                </p>
                <Link
                  href={`/threads/${modThreadTarget.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] text-[#2F3437] hover:text-[#111111] hover:underline"
                >
                  <span>Buka Utas</span>
                  <ExternalLinkIcon className="h-3 w-3" />
                </Link>
              </div>
              <p className="whitespace-pre-line break-words [overflow-wrap:anywhere] leading-relaxed text-[#2F3437]">
                {modThreadTarget.body}
              </p>
            </div>

            {modThreadError ? (
              <div className="rounded-[6px] border border-[#9F2F2D]/20 bg-[#FDEBEC] px-3 py-2 text-[#9F2F2D] break-words [overflow-wrap:anywhere]">
                {modThreadError}
              </div>
            ) : null}

            <div>
              <label className="block font-medium text-[#111111]">
                Status Moderasi
              </label>
              <AdminSelect
                className="mt-1"
                value={modThreadStatus}
                onChange={(e) =>
                  setModThreadStatus(
                    e.target.value as "APPROVED" | "REJECTED" | "ARCHIVED",
                  )
                }
              >
                <option value="APPROVED">
                  Setujui &amp; Tayangkan (APPROVED)
                </option>
                <option value="REJECTED">Tolak Utas (REJECTED)</option>
                <option value="ARCHIVED">Arsipkan (ARCHIVED)</option>
              </AdminSelect>
            </div>

            <div>
              <label className="block font-medium text-[#111111]">
                Catatan Moderasi
              </label>
              <textarea
                rows={3}
                value={modThreadNote}
                onChange={(e) => setModThreadNote(e.target.value)}
                placeholder="Alasan penolakan atau catatan untuk penulis utas..."
                className="mt-1 w-full rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 py-2 text-[#111111] focus:border-[#111111] focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-[#E6E5E0] pt-4">
              <button
                type="button"
                onClick={() => setModThreadTarget(null)}
                className="rounded-[6px] border border-[#E6E5E0] px-4 py-2 font-medium text-[#2F3437] hover:bg-[#F5F5F3]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submittingThread}
                className="rounded-[6px] bg-[#111111] px-4 py-2 font-medium text-[#FFFFFF] hover:bg-[#333333] disabled:opacity-50"
              >
                {submittingThread ? "Menyimpan..." : "Simpan Moderasi"}
              </button>
            </div>
          </form>
        ) : null}
      </AdminModal>

      {/* Moderate Event Modal */}
      <AdminModal
        open={Boolean(modEventTarget)}
        title="Moderasi Kegiatan Alumni"
        subtitle={
          modEventTarget
            ? `${modEventTarget.creator?.fullName ?? "Alumni"} · ${modEventTarget.format}`
            : undefined
        }
        maxWidthClass="max-w-xl"
        onClose={() => {
          if (!submittingEvent) setModEventTarget(null);
        }}
      >
        {modEventTarget ? (
          <form
            onSubmit={(e) => void handleModerateEvent(e)}
            className="space-y-4 text-xs"
          >
            <ModerationSubmissionMeta
              moderationStatus={modEventTarget.moderationStatus}
              isEdited={modEventTarget.isEdited}
              createdAt={modEventTarget.createdAt}
              lastEditedAt={modEventTarget.lastEditedAt}
              moderatedAt={modEventTarget.moderatedAt}
            />

            <div className="space-y-2 rounded-[8px] border border-[#E6E5E0] bg-[#FBFBFA] p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="min-w-0 flex-1 break-words [overflow-wrap:anywhere] text-sm font-semibold text-[#111111]">
                  {modEventTarget.title}
                </p>
                <Link
                  href={`/kegiatan/${modEventTarget.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] text-[#2F3437] hover:text-[#111111] hover:underline"
                >
                  <span>Buka Kegiatan</span>
                  <ExternalLinkIcon className="h-3 w-3" />
                </Link>
              </div>
              <p className="min-w-0 break-words [overflow-wrap:anywhere] font-mono text-[11px] text-[#787774]">
                {formatDateTimeId(modEventTarget.eventDate)} &middot;{" "}
                {modEventTarget.location}
              </p>
              <p className="whitespace-pre-line break-words [overflow-wrap:anywhere] leading-relaxed text-[#2F3437]">
                {modEventTarget.description}
              </p>
            </div>

            {modEventError ? (
              <div className="rounded-[6px] border border-[#9F2F2D]/20 bg-[#FDEBEC] px-3 py-2 text-[#9F2F2D] break-words [overflow-wrap:anywhere]">
                {modEventError}
              </div>
            ) : null}

            <div>
              <label className="block font-medium text-[#111111]">
                Status Moderasi
              </label>
              <AdminSelect
                className="mt-1"
                value={modEventStatus}
                onChange={(e) =>
                  setModEventStatus(
                    e.target.value as "APPROVED" | "REJECTED" | "ARCHIVED",
                  )
                }
              >
                <option value="APPROVED">
                  Setujui &amp; Tayangkan (APPROVED)
                </option>
                <option value="REJECTED">Tolak Kegiatan (REJECTED)</option>
                <option value="ARCHIVED">Arsipkan (ARCHIVED)</option>
              </AdminSelect>
            </div>

            <div>
              <label className="block font-medium text-[#111111]">
                Catatan Moderasi
              </label>
              <textarea
                rows={3}
                value={modEventNote}
                onChange={(e) => setModEventNote(e.target.value)}
                placeholder="Alasan penolakan atau catatan untuk penyelenggara..."
                className="mt-1 w-full rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 py-2 text-[#111111] focus:border-[#111111] focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-[#E6E5E0] pt-4">
              <button
                type="button"
                onClick={() => setModEventTarget(null)}
                className="rounded-[6px] border border-[#E6E5E0] px-4 py-2 font-medium text-[#2F3437] hover:bg-[#F5F5F3]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submittingEvent}
                className="rounded-[6px] bg-[#111111] px-4 py-2 font-medium text-[#FFFFFF] hover:bg-[#333333] disabled:opacity-50"
              >
                {submittingEvent ? "Menyimpan..." : "Simpan Moderasi"}
              </button>
            </div>
          </form>
        ) : null}
      </AdminModal>
    </div>
  );
}

export default function AdminRequestsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl space-y-6">
          <AdminPageHeader
            title="Pengajuan Perubahan & Moderasi Konten"
            description="Memuat antrean pengajuan perubahan dan moderasi konten..."
          />
          <AdminTableSkeleton rows={6} />
        </div>
      }
    >
      <AdminRequestsContent />
    </Suspense>
  );
}
