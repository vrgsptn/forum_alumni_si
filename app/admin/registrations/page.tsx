"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ADMIN_CONTROL_CLASS,
  AdminEmptyState,
  AdminErrorState,
  AdminIconButton,
  AdminPageHeader,
  AdminPagination,
  AdminPermissionDenied,
  AdminSlideOver,
  AdminStatusDot,
  AdminTableSkeleton,
  AdminUserAvatar,
  EyeIcon,
} from "@/components/admin/admin-ui";
import {
  CheckIcon,
  ExternalLinkIcon,
  FileTextIcon,
  RefreshIcon,
  SearchIcon,
} from "@/components/home/forum-icons";
import { apiFetch, apiFetchEnvelope } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/components/ui/toast-provider";
import {
  formatDateId,
  formatDateTimeId,
  getAcademicStatusLabel,
  getErrorMessage,
  getRoleMeta,
  getVerificationMeta,
} from "@/lib/formatters";
import type {
  AlumniUser,
  PaginationMeta,
  RegistrationStatusHistoryItem,
  VerificationStatus,
} from "@/types/forum";

interface RegistrationDetailResponse {
  user: AlumniUser;
  history: RegistrationStatusHistoryItem[];
}

const STATUS_TABS: Array<{ value: "" | VerificationStatus; label: string }> = [
  { value: "", label: "Semua Status" },
  { value: "PENDING", label: "Pending" },
  { value: "UNDER_REVIEW", label: "Under Review" },
  { value: "NEEDS_REVISION", label: "Perlu Perbaikan" },
  { value: "APPROVED", label: "Disetujui" },
  { value: "REJECTED", label: "Ditolak" },
];

function RegistrationsContent() {
  const searchParams = useSearchParams();
  const initialUserId = searchParams.get("userId");
  const { hasPermission, isLoading: authLoading } = useAuth();
  const toast = useToast();

  const canRead = hasPermission("registrations.read");
  const canReview = hasPermission("registrations.review");

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | VerificationStatus>("");
  const [studyProgram, setStudyProgram] = useState("");
  const [debouncedStudyProgram, setDebouncedStudyProgram] = useState("");
  const [graduationYear, setGraduationYear] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<AlumniUser[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  // Slide-over drawer state
  const [selectedUserId, setSelectedUserId] = useState<string | null>(
    initialUserId,
  );
  const [detail, setDetail] = useState<RegistrationDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(Boolean(initialUserId));
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailReloadTick, setDetailReloadTick] = useState(0);
  const [docImageError, setDocImageError] = useState(false);

  // Internal note & review form state
  const [internalNoteDraft, setInternalNoteDraft] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [noteFeedback, setNoteFeedback] = useState<string | null>(null);

  const [statusReason, setStatusReason] = useState("");
  const [statusInternalNote, setStatusInternalNote] = useState("");
  const [submittingStatus, setSubmittingStatus] =
    useState<VerificationStatus | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setDebouncedStudyProgram(studyProgram.trim());
      setPage(1);
    }, 280);
    return () => clearTimeout(timer);
  }, [searchInput, studyProgram]);

  useEffect(() => {
    if (authLoading || !canRead) {
      return;
    }

    let cancelled = false;
    const params = new URLSearchParams();
    if (debouncedSearch) params.set("search", debouncedSearch);
    if (statusFilter) params.set("status", statusFilter);
    if (debouncedStudyProgram) params.set("studyProgram", debouncedStudyProgram);
    if (graduationYear.trim()) params.set("graduationYear", graduationYear.trim());
    if (dateFrom) params.set("dateFrom", dateFrom);
    if (dateTo) params.set("dateTo", dateTo);
    params.set("page", String(page));
    params.set("limit", "20");

    apiFetchEnvelope<{ items: AlumniUser[]; meta?: PaginationMeta }>(
      `/api/admin/registrations?${params.toString()}`,
    )
      .then((env) => {
        if (cancelled) return;
        setItems(env.data?.items ?? []);
        setMeta(env.meta ?? env.data?.meta ?? null);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          getErrorMessage(err, "Gagal memuat daftar pendaftaran alumni."),
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    authLoading,
    canRead,
    debouncedSearch,
    statusFilter,
    debouncedStudyProgram,
    graduationYear,
    dateFrom,
    dateTo,
    page,
    reloadTick,
  ]);

  const openDetailDrawer = useCallback((userId: string) => {
    setSelectedUserId(userId);
    setDetailLoading(true);
    setDetailError(null);
    setDocImageError(false);
    setNoteFeedback(null);
    setActionError(null);
    setActionSuccess(null);
  }, []);

  const reloadDetail = useCallback(() => {
    if (!selectedUserId) return;
    setDetailLoading(true);
    setDetailError(null);
    setDocImageError(false);
    setDetailReloadTick((n) => n + 1);
  }, [selectedUserId]);

  useEffect(() => {
    if (!selectedUserId || !canRead) return;
    let cancelled = false;

    apiFetch<RegistrationDetailResponse>(
      `/api/admin/registrations/${selectedUserId}`,
    )
      .then((data) => {
        if (cancelled) return;
        setDetail(data);
        setInternalNoteDraft(data.user.internalAdminNote ?? "");
        setStatusReason(data.user.verificationNote ?? "");
        setStatusInternalNote("");
        setDetailError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setDetailError(
          getErrorMessage(err, "Gagal memuat detail pendaftar."),
        );
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedUserId, canRead, detailReloadTick]);

  const reloadList = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadTick((n) => n + 1);
  }, []);

  const hasActiveFilters = Boolean(
    searchInput.trim() ||
      statusFilter ||
      studyProgram.trim() ||
      graduationYear.trim() ||
      dateFrom ||
      dateTo,
  );

  const handleResetFilters = useCallback(() => {
    const queryChanged = Boolean(
      debouncedSearch ||
        statusFilter ||
        debouncedStudyProgram ||
        graduationYear.trim() ||
        dateFrom ||
        dateTo,
    );
    if (queryChanged) {
      setIsLoading(true);
    }
    setSearchInput("");
    setDebouncedSearch("");
    setStatusFilter("");
    setStudyProgram("");
    setDebouncedStudyProgram("");
    setGraduationYear("");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  }, [
    debouncedSearch,
    statusFilter,
    debouncedStudyProgram,
    graduationYear,
    dateFrom,
    dateTo,
  ]);

  async function handleSaveInternalNote() {
    if (!selectedUserId || !canReview) return;
    setSavingNote(true);
    setNoteFeedback(null);
    setActionError(null);
    try {
      const res = await apiFetch<{ user: AlumniUser }>(
        `/api/admin/registrations/${selectedUserId}/note`,
        {
          method: "PATCH",
          body: JSON.stringify({
            internalAdminNote: internalNoteDraft.trim() || null,
          }),
        },
      );
      setDetail((prev) => (prev ? { ...prev, user: res.user } : prev));
      setItems((prev) =>
        prev.map((u) => (u.id === res.user.id ? res.user : u)),
      );
      setNoteFeedback("Catatan internal admin tersimpan.");
      toast.success(
        "Catatan internal tersimpan",
        `Catatan untuk ${res.user.fullName} telah diperbarui.`,
      );
    } catch (err) {
      const msg = getErrorMessage(err, "Gagal menyimpan catatan internal.");
      setActionError(msg);
      toast.error("Gagal menyimpan catatan internal", msg);
    } finally {
      setSavingNote(false);
    }
  }

  async function handleStatusTransition(nextStatus: VerificationStatus) {
    if (!selectedUserId || !canReview) return;

    if (
      (nextStatus === "NEEDS_REVISION" || nextStatus === "REJECTED") &&
      !statusReason.trim()
    ) {
      setActionError(
        "Alasan atau instruksi perbaikan wajib diisi saat meminta revisi atau menolak pendaftaran.",
      );
      return;
    }

    setSubmittingStatus(nextStatus);
    setActionError(null);
    setActionSuccess(null);

    try {
      const payload: {
        status: VerificationStatus;
        reason?: string | null;
        internalNote?: string | null;
      } = {
        status: nextStatus,
        reason: statusReason.trim() || null,
      };
      if (statusInternalNote.trim()) {
        payload.internalNote = statusInternalNote.trim();
      }

      const res = await apiFetch<{ user: AlumniUser }>(
        `/api/admin/registrations/${selectedUserId}/status`,
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
      );

      setItems((prev) =>
        prev.map((u) => (u.id === res.user.id ? res.user : u)),
      );
      const refreshedDetail = await apiFetch<RegistrationDetailResponse>(
        `/api/admin/registrations/${selectedUserId}`,
      );
      setDetail(refreshedDetail);
      setInternalNoteDraft(refreshedDetail.user.internalAdminNote ?? "");
      setStatusReason(refreshedDetail.user.verificationNote ?? "");
      setStatusInternalNote("");
      const successMsg = `Status pendaftaran berhasil diperbarui menjadi ${getVerificationMeta(nextStatus).label}.`;
      setActionSuccess(successMsg);
      toast.success(
        "Status verifikasi diperbarui",
        `${res.user.fullName} · ${getVerificationMeta(nextStatus).label}`,
      );
    } catch (err) {
      const msg = getErrorMessage(err, "Gagal memperbarui status pendaftaran.");
      setActionError(msg);
      toast.error("Gagal memperbarui status verifikasi", msg);
    } finally {
      setSubmittingStatus(null);
    }
  }

  if (!authLoading && !canRead) {
    return (
      <AdminPermissionDenied message="Anda memerlukan izin registrations.read untuk mengakses antrean pendaftaran alumni." />
    );
  }

  const drawerUser = detail?.user;
  const docUrl = drawerUser
    ? `/api/admin/verifications/${drawerUser.id}/document`
    : null;
  const isPdfDoc = Boolean(
    drawerUser?.verificationDocPath?.toLowerCase().endsWith(".pdf"),
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <AdminPageHeader
        title="Manajemen Pendaftaran Alumni"
        description="Tinjau berkas KTM atau ijazah pendaftar melalui alur 5-status, simpan catatan internal tim verifikator, dan kirimkan umpan balik perbaikan secara terstruktur."
        actions={
          <AdminIconButton
            size="md"
            icon={<RefreshIcon className="h-4 w-4" />}
            label="Segarkan antrean pendaftaran"
            onClick={reloadList}
          />
        }
      />

      {!canReview ? (
        <div className="rounded-[8px] border border-[#EAEAEA] bg-[#F7F6F3] px-4 py-2.5 text-xs text-[#787774]">
          Mode baca saja: Peran Anda dapat melihat detail pendaftaran dan riwayat status, tetapi tidak memiliki izin <span className="font-mono">registrations.review</span> untuk mengubah status verifikasi.
        </div>
      ) : null}

      {/* Status Tabs & Filters */}
      <section className="space-y-3 rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF] p-4 sm:p-5">
        <div
          role="tablist"
          aria-label="Filter status verifikasi"
          className="flex flex-wrap gap-1.5 border-b border-[#E6E5E0] pb-3.5"
        >
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.value;
            return (
              <button
                key={tab.label}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  if (tab.value === statusFilter && page === 1) return;
                  setIsLoading(true);
                  setStatusFilter(tab.value);
                  setPage(1);
                }}
                className={`inline-flex h-8 items-center whitespace-nowrap rounded-[6px] px-3 text-xs font-medium transition-colors ${
                  active
                    ? "bg-[#111111] text-[#FFFFFF]"
                    : "border border-[#EAEAEA] bg-[#FFFFFF] text-[#2F3437] hover:bg-[#F7F6F3]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative sm:col-span-2 lg:col-span-5">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#787774]" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari nama, NIM, email, atau universitas..."
              className={`${ADMIN_CONTROL_CLASS} w-full pl-9`}
            />
          </div>

          <input
            type="text"
            value={studyProgram}
            onChange={(e) => setStudyProgram(e.target.value)}
            placeholder="Filter Program Studi..."
            className={`${ADMIN_CONTROL_CLASS} lg:col-span-4`}
          />

          <input
            type="number"
            value={graduationYear}
            onChange={(e) => {
              setGraduationYear(e.target.value);
              setPage(1);
            }}
            placeholder="Tahun Lulus (mis. 2024)"
            className={`${ADMIN_CONTROL_CLASS} lg:col-span-3`}
          />

          <input
            type="date"
            aria-label="Dari tanggal"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              setPage(1);
            }}
            className={`${ADMIN_CONTROL_CLASS} w-full font-mono text-[11px] lg:col-span-4`}
          />

          <input
            type="date"
            aria-label="Sampai tanggal"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              setPage(1);
            }}
            className={`${ADMIN_CONTROL_CLASS} w-full font-mono text-[11px] lg:col-span-4`}
          />

          <button
            type="button"
            disabled={!hasActiveFilters}
            onClick={handleResetFilters}
            className="h-9 w-full whitespace-nowrap rounded-[6px] border border-[#EAEAEA] bg-[#FBFBFA] px-3 text-xs font-medium text-[#2F3437] transition-colors hover:bg-[#F7F6F3] disabled:cursor-not-allowed disabled:opacity-40 sm:justify-self-end lg:col-span-4 lg:justify-self-stretch"
          >
            Reset Filter
          </button>
        </div>
      </section>

      {isLoading ? (
        <AdminTableSkeleton rows={7} />
      ) : error ? (
        <AdminErrorState message={error} onRetry={reloadList} />
      ) : items.length === 0 ? (
        <AdminEmptyState
          title="Tidak ada pendaftaran ditemukan"
          description="Coba ubah filter status, pencarian, atau rentang tanggal."
        />
      ) : (
        <div className="overflow-hidden rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF]">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E6E5E0] bg-[#F5F5F3] font-sans text-[11px] font-semibold text-[#5C5C58]">
                  <th className="px-4 py-3 font-semibold">Pendaftar</th>
                  <th className="px-4 py-3 font-semibold">Akademik</th>
                  <th className="px-4 py-3 font-semibold">Berkas KTM</th>
                  <th className="px-4 py-3 font-semibold">Status Verifikasi</th>
                  <th className="px-4 py-3 font-semibold">Tgl Daftar</th>
                  <th className="px-4 py-3 text-right font-semibold">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEFED]">
                {items.map((row) => {
                  const vMeta = getVerificationMeta(
                    row.verificationStatus,
                    row.isVerified,
                  );
                  return (
                    <tr
                      key={row.id}
                      onClick={() => openDetailDrawer(row.id)}
                      className="cursor-pointer transition-colors hover:bg-[#F9F9F8]"
                    >
                      <td className="max-w-[260px] px-4 py-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <AdminUserAvatar
                            fullName={row.fullName}
                            avatarUrl={row.avatarUrl}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="min-w-0 break-words [overflow-wrap:anywhere] font-medium text-[#111111]">
                              {row.fullName}
                            </p>
                            <p className="min-w-0 break-all font-mono text-[11px] text-[#787774]">
                              {row.nim} &middot; {row.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="max-w-[210px] px-4 py-3">
                        <p className="min-w-0 break-words [overflow-wrap:anywhere] text-[#111111]">
                          {row.studyProgram}
                        </p>
                        <p className="min-w-0 break-words font-mono text-[11px] text-[#787774]">
                          {getAcademicStatusLabel(row.academicStatus)} &middot;
                          Angk. {row.cohortYear}
                          {row.graduationYear
                            ? ` · Lulus ${row.graduationYear}`
                            : ""}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        {row.verificationDocPath ? (
                          <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-[5px] border border-[#16A34A]/20 bg-[#EDF3EC] px-2 py-0.5 font-mono text-[10px] font-medium text-[#346538]">
                            <FileTextIcon className="h-3 w-3 shrink-0" />
                            <span>Terunggah</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center whitespace-nowrap rounded-[5px] border border-[#E6E5E0] bg-[#F5F5F3] px-2 py-0.5 font-mono text-[10px] text-[#6B6A66]">
                            Belum Ada
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <AdminStatusDot
                          label={vMeta.label}
                          dotClass={vMeta.dotClass}
                        />
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-[#787774]">
                        {formatDateId(row.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <AdminIconButton
                          icon={<EyeIcon className="h-3.5 w-3.5" />}
                          label="Tinjau Berkas & Status Verifikasi"
                          onClick={(e) => {
                            e.stopPropagation();
                            openDetailDrawer(row.id);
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
            itemLabel="pendaftar"
          />
        </div>
      )}

      {/* Slide-over Detail Drawer */}
      <AdminSlideOver
        open={Boolean(selectedUserId)}
        title={drawerUser?.fullName ?? "Detail Pendaftaran"}
        subtitle={
          drawerUser
            ? `NIM ${drawerUser.nim} · ${drawerUser.email}`
            : undefined
        }
        onClose={() => setSelectedUserId(null)}
      >
        {detailLoading ? (
          <div className="space-y-4">
            <div className="h-24 animate-pulse rounded-[8px] bg-[#F7F6F3]" />
            <div className="h-48 animate-pulse rounded-[8px] bg-[#F7F6F3]" />
            <div className="h-32 animate-pulse rounded-[8px] bg-[#F7F6F3]" />
          </div>
        ) : detailError ? (
          <AdminErrorState
            message={detailError}
            onRetry={reloadDetail}
          />
        ) : drawerUser ? (
          <div className="space-y-6">
            {/* Current Status Banner */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#E6E5E0] bg-[#FBFBFA] p-4">
              <div className="flex min-w-0 items-center gap-3">
                <AdminUserAvatar
                  fullName={drawerUser.fullName}
                  avatarUrl={drawerUser.avatarUrl}
                  size="md"
                />
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-[#6B6A66]">
                    Status Verifikasi Saat Ini
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
                    <AdminStatusDot
                      label={
                        getVerificationMeta(
                          drawerUser.verificationStatus,
                          drawerUser.isVerified,
                        ).label
                      }
                      dotClass={
                        getVerificationMeta(
                          drawerUser.verificationStatus,
                          drawerUser.isVerified,
                        ).dotClass
                      }
                    />
                    <span className="font-mono text-[11px] text-[#6B6A66]">
                      Terdaftar {formatDateTimeId(drawerUser.createdAt)}
                    </span>
                  </div>
                </div>
              </div>
              {drawerUser.verificationNote ? (
                <p className="w-full min-w-0 break-words [overflow-wrap:anywhere] border-t border-[#E6E5E0] pt-2.5 text-xs text-[#2F3437]">
                  <span className="font-medium text-[#111111]">
                    Catatan ke Pendaftar:
                  </span>{" "}
                  {drawerUser.verificationNote}
                </p>
              ) : null}
            </div>

            {/* Academic & Personal Info */}
            <section>
              <h3 className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#787774]">
                Informasi Akademik &amp; Pribadi
              </h3>
              <dl className="mt-2.5 grid grid-cols-1 gap-3 rounded-[10px] border border-[#E6E5E0] p-4 text-xs sm:grid-cols-2">
                <div className="min-w-0">
                  <dt className="text-[#787774]">Universitas / Fakultas</dt>
                  <dd className="mt-0.5 break-words [overflow-wrap:anywhere] font-medium text-[#111111]">
                    {drawerUser.university} &middot; {drawerUser.faculty}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-[#787774]">Program Studi</dt>
                  <dd className="mt-0.5 break-words [overflow-wrap:anywhere] font-medium text-[#111111]">
                    {drawerUser.studyProgram}
                    {drawerUser.concentration
                      ? ` (${drawerUser.concentration})`
                      : ""}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-[#787774]">Status Akademik</dt>
                  <dd className="mt-0.5 break-words [overflow-wrap:anywhere] font-medium text-[#111111]">
                    {getAcademicStatusLabel(drawerUser.academicStatus)} &middot;
                    Angkatan {drawerUser.cohortYear}
                    {drawerUser.graduationYear
                      ? ` · Lulus ${drawerUser.graduationYear}`
                      : ""}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-[#787774]">Kontak &amp; Domisili</dt>
                  <dd className="mt-0.5 break-words [overflow-wrap:anywhere] font-medium text-[#111111]">
                    {drawerUser.phone || "-"} &middot;{" "}
                    {drawerUser.city || "Kota belum diisi"}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-[#787774]">Pekerjaan / Perusahaan</dt>
                  <dd className="mt-0.5 break-words [overflow-wrap:anywhere] font-medium text-[#111111]">
                    {drawerUser.roleTitle || "-"}
                    {drawerUser.company ? ` @ ${drawerUser.company}` : ""}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-[#787774]">Verifikasi Email</dt>
                  <dd className="mt-0.5 font-mono text-[11px] text-[#111111]">
                    {drawerUser.emailVerifiedAt
                      ? formatDateTimeId(drawerUser.emailVerifiedAt)
                      : "Belum terverifikasi"}
                  </dd>
                </div>
              </dl>
            </section>

            {/* Inline KTM Document Preview */}
            <section>
              <div className="flex items-center justify-between">
                <h3 className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#787774]">
                  Pratinjau Dokumen KTM / Bukti Alumni
                </h3>
                {drawerUser.verificationDocPath && docUrl ? (
                  <a
                    href={docUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-[11px] text-[#111111] hover:underline"
                  >
                    <span>Buka di Tab Baru</span>
                    <ExternalLinkIcon className="h-3 w-3" />
                  </a>
                ) : null}
              </div>

              <div className="mt-2.5 overflow-hidden rounded-[10px] border border-[#EAEAEA] bg-[#FBFBFA]">
                {!drawerUser.verificationDocPath || !docUrl ? (
                  <div className="p-6 text-center text-xs text-[#787774]">
                    Pendaftar belum mengunggah dokumen KTM atau bukti kelulusan.
                  </div>
                ) : isPdfDoc ? (
                  <div className="space-y-2 p-3">
                    <iframe
                      src={docUrl}
                      title="Dokumen PDF verifikasi"
                      className="h-72 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF]"
                    />
                  </div>
                ) : docImageError ? (
                  <div className="p-6 text-center text-xs text-[#787774]">
                    Pratinjau gambar tidak dapat ditampilkan inline.{" "}
                    <a
                      href={docUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-[#111111] underline"
                    >
                      Buka berkas dokumen
                    </a>
                  </div>
                ) : (
                  <div className="p-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={docUrl}
                      alt={`Dokumen verifikasi ${drawerUser.fullName}`}
                      onError={() => setDocImageError(true)}
                      className="max-h-80 w-full rounded-[6px] object-contain bg-[#FFFFFF]"
                    />
                  </div>
                )}
              </div>
            </section>

            {/* Internal Admin Note */}
            <section className="rounded-[10px] border border-[#EAEAEA] p-4">
              <label
                htmlFor="internal-admin-note"
                className="block font-mono text-[10px] uppercase tracking-[0.08em] text-[#787774]"
              >
                Catatan Internal Admin (Rahasia Tim)
              </label>
              <textarea
                id="internal-admin-note"
                rows={2}
                disabled={!canReview || savingNote}
                value={internalNoteDraft}
                onChange={(e) => setInternalNoteDraft(e.target.value)}
                placeholder="Catatan internal verifikator (tidak ditampilkan ke alumni)..."
                className="mt-2 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-xs text-[#111111] focus:border-[#111111] focus:outline-none disabled:bg-[#F7F6F3]"
              />
              {noteFeedback ? (
                <p className="mt-1.5 text-[11px] text-[#346538]">
                  {noteFeedback}
                </p>
              ) : null}
              {canReview ? (
                <div className="mt-2.5 flex justify-end">
                  <button
                    type="button"
                    disabled={savingNote}
                    onClick={() => void handleSaveInternalNote()}
                    className="rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#111111] hover:bg-[#F7F6F3] disabled:opacity-50"
                  >
                    {savingNote ? "Menyimpan..." : "Simpan Catatan Internal"}
                  </button>
                </div>
              ) : null}
            </section>

            {/* Review Actions */}
            {canReview ? (
              <section className="rounded-[10px] border border-[#EAEAEA] bg-[#FBFBFA] p-4">
                <h3 className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#787774]">
                  Keputusan Verifikasi
                </h3>

                {actionError ? (
                  <div
                    role="alert"
                    className="mt-2.5 rounded-[6px] border border-[#9F2F2D]/20 bg-[#FDEBEC] px-3 py-2 text-xs text-[#9F2F2D]"
                  >
                    {actionError}
                  </div>
                ) : null}

                {actionSuccess ? (
                  <div className="mt-2.5 rounded-[6px] border border-[#346538]/20 bg-[#EDF3EC] px-3 py-2 text-xs text-[#346538]">
                    {actionSuccess}
                  </div>
                ) : null}

                <div className="mt-3 space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-[#111111]">
                      Alasan / Catatan untuk Pendaftar{" "}
                      <span className="font-normal text-[#787774]">
                        (Wajib untuk Minta Perbaikan &amp; Tolak)
                      </span>
                    </label>
                    <textarea
                      rows={2}
                      value={statusReason}
                      onChange={(e) => setStatusReason(e.target.value)}
                      placeholder="Contoh: Foto KTM buram, mohon unggah ulang dengan pencahayaan jelas..."
                      className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#111111]">
                      Catatan Internal Transisi (Opsional)
                    </label>
                    <input
                      type="text"
                      value={statusInternalNote}
                      onChange={(e) => setStatusInternalNote(e.target.value)}
                      placeholder="Catatan log perubahan status..."
                      className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      disabled={submittingStatus !== null}
                      onClick={() => void handleStatusTransition("UNDER_REVIEW")}
                      className="rounded-[6px] border border-[#1F6C9F]/30 bg-[#E1F3FE] px-3 py-2 text-xs font-medium text-[#1F6C9F] transition-colors hover:bg-[#d2ecfc] dark:border-[#60A5FA]/35 dark:hover:bg-[#3B82F6]/25 disabled:opacity-50"
                    >
                      {submittingStatus === "UNDER_REVIEW"
                        ? "Memproses..."
                        : "Tandai Under Review"}
                    </button>

                    <button
                      type="button"
                      disabled={submittingStatus !== null}
                      onClick={() => void handleStatusTransition("APPROVED")}
                      className="inline-flex items-center justify-center gap-1.5 rounded-[6px] bg-[#111111] px-3 py-2 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#333333] disabled:opacity-50"
                    >
                      <CheckIcon className="h-3.5 w-3.5" />
                      <span>
                        {submittingStatus === "APPROVED"
                          ? "Memproses..."
                          : "Setujui (Approved)"}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={submittingStatus !== null}
                      onClick={() =>
                        void handleStatusTransition("NEEDS_REVISION")
                      }
                      className="rounded-[6px] border border-[#956400]/30 bg-[#FBF3DB] px-3 py-2 text-xs font-medium text-[#956400] transition-colors hover:bg-[#f7ebc7] dark:border-[#FBBF24]/35 dark:hover:bg-[#F59E0B]/25 disabled:opacity-50"
                    >
                      {submittingStatus === "NEEDS_REVISION"
                        ? "Memproses..."
                        : "Minta Perbaikan"}
                    </button>

                    <button
                      type="button"
                      disabled={submittingStatus !== null}
                      onClick={() => void handleStatusTransition("REJECTED")}
                      className="rounded-[6px] border border-[#9F2F2D]/30 bg-[#FDEBEC] px-3 py-2 text-xs font-medium text-[#9F2F2D] transition-colors hover:bg-[#fadadd] dark:border-[#F87171]/35 dark:hover:bg-[#EF4444]/25 disabled:opacity-50"
                    >
                      {submittingStatus === "REJECTED"
                        ? "Memproses..."
                        : "Tolak (Rejected)"}
                    </button>
                  </div>
                </div>
              </section>
            ) : null}

            {/* Status History Timeline */}
            <section>
              <h3 className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#787774]">
                Riwayat Perubahan Status ({detail?.history.length ?? 0})
              </h3>
              {!detail?.history || detail.history.length === 0 ? (
                <p className="mt-2 text-xs text-[#787774]">
                  Belum ada riwayat perubahan status.
                </p>
              ) : (
                <ol className="mt-3 space-y-3">
                  {detail.history.map((item) => {
                    const toMeta = getVerificationMeta(item.toStatus);
                    const fromMeta = item.fromStatus
                      ? getVerificationMeta(item.fromStatus)
                      : null;
                    return (
                      <li
                        key={item.id}
                        className="rounded-[8px] border border-[#EAEAEA] bg-[#FFFFFF] p-3 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            {fromMeta ? (
                              <>
                                <AdminStatusDot
                                  label={fromMeta.label}
                                  dotClass={fromMeta.dotClass}
                                  muted
                                />
                                <span className="text-[#6B6A66]">&rarr;</span>
                              </>
                            ) : null}
                            <AdminStatusDot
                              label={toMeta.label}
                              dotClass={toMeta.dotClass}
                            />
                          </div>
                          <span className="font-mono text-[10px] text-[#787774]">
                            {formatDateTimeId(item.createdAt)}
                          </span>
                        </div>

                        {item.changedBy ? (
                          <p className="mt-1.5 font-mono text-[11px] text-[#787774]">
                            Oleh: {item.changedBy.fullName} (
                            {getRoleMeta(item.changedBy.role).shortLabel})
                          </p>
                        ) : null}

                        {item.reason ? (
                          <p className="mt-1.5 min-w-0 break-words [overflow-wrap:anywhere] text-[#2F3437]">
                            Alasan: {item.reason}
                          </p>
                        ) : null}

                        {item.internalNote ? (
                          <p className="mt-1 min-w-0 break-words [overflow-wrap:anywhere] rounded-[4px] bg-[#F5F5F3] px-2 py-1 text-[11px] text-[#787774]">
                            Catatan internal: {item.internalNote}
                          </p>
                        ) : null}
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>
          </div>
        ) : null}
      </AdminSlideOver>
    </div>
  );
}

export default function AdminRegistrationsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl space-y-6">
          <AdminTableSkeleton rows={6} />
        </div>
      }
    >
      <RegistrationsContent />
    </Suspense>
  );
}
