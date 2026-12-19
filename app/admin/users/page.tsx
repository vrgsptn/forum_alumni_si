"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminModal,
  AdminPageHeader,
  AdminPagination,
  AdminPermissionDenied,
  AdminTableSkeleton,
  BanIcon,
  EyeIcon,
} from "@/components/admin/admin-ui";
import { UserRolePermissionsDrawer } from "@/components/admin/permission-editor";
import {
  EditIcon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
  ShieldCheckIcon,
  TrashIcon,
} from "@/components/home/forum-icons";
import { apiFetch, apiFetchEnvelope } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import {
  formatDateTimeId,
  getAcademicStatusLabel,
  getAccountStatusMeta,
  getChangeRequestStatusMeta,
  getChangeRequestTypeLabel,
  getErrorMessage,
  getRoleMeta,
  getVerificationMeta,
  isAdminRole,
} from "@/lib/formatters";
import type {
  AcademicStatus,
  AccountStatus,
  AlumniUser,
  AuditLogItem,
  PaginationMeta,
  ProfileChangeRequest,
  RegistrationStatusHistoryItem,
  UserRole,
  VerificationStatus,
} from "@/types/forum";

interface UserDetailPayload {
  user: AlumniUser;
  registrationHistory: RegistrationStatusHistoryItem[];
  changeRequests: ProfileChangeRequest[];
  recentAuditLogs: AuditLogItem[];
  counts: {
    threads: number;
    replies: number;
    jobs: number;
    rsvps: number;
  };
}

export default function AdminUsersPage() {
  const { user: currentUser, hasPermission, isLoading: authLoading } =
    useAuth();

  const canRead = hasPermission("users.read");
  const canWrite = hasPermission("users.write");
  const canChangeRole = hasPermission("users.role");
  const canDelete = hasPermission("users.delete");
  const canManagePermissions = hasPermission("permissions.manage");
  const canManageAdmins = hasPermission("admins.manage");
  const canReviewRegistrations = hasPermission("registrations.review");
  const isCurrentSuperAdmin =
    currentUser?.role === "SUPER_ADMIN" || currentUser?.role === "ADMIN";

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"" | UserRole>("");
  const [verificationFilter, setVerificationFilter] = useState<
    "" | VerificationStatus
  >("");
  const [accountStatusFilter, setAccountStatusFilter] = useState<
    "" | AccountStatus
  >("");
  const [academicFilter, setAcademicFilter] = useState<"" | AcademicStatus>("");
  const [graduationYearFilter, setGraduationYearFilter] = useState("");
  const [page, setPage] = useState(1);

  const [users, setUsers] = useState<AlumniUser[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  // Detail modal
  const [detailTargetId, setDetailTargetId] = useState<string | null>(null);
  const [detailData, setDetailData] = useState<UserDetailPayload | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  // Add user modal
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    nim: "",
    email: "",
    fullName: "",
    password: "",
    cohortYear: "2020",
    graduationYear: "2024",
    university: "Universitas Widyatama",
    faculty: "Fakultas Teknik",
    studyProgram: "Sistem Informasi",
    academicStatus: "ALUMNI" as AcademicStatus,
    role: "ALUMNI" as UserRole,
    verificationStatus: "PENDING" as VerificationStatus,
    accountStatus: "ACTIVE" as AccountStatus,
    roleTitle: "",
    company: "",
    city: "",
  });
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  // Edit user modal
  const [editTarget, setEditTarget] = useState<AlumniUser | null>(null);
  const [editForm, setEditForm] = useState({
    fullName: "",
    nim: "",
    email: "",
    cohortYear: "2020",
    graduationYear: "",
    university: "",
    faculty: "",
    studyProgram: "",
    concentration: "",
    academicStatus: "ALUMNI" as AcademicStatus,
    verificationStatus: "PENDING" as VerificationStatus,
    roleTitle: "",
    company: "",
    city: "",
    phone: "",
    linkedinUrl: "",
    internalAdminNote: "",
    unlockAccount: false,
  });
  const [editError, setEditError] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Account status modal
  const [statusTarget, setStatusTarget] = useState<AlumniUser | null>(null);
  const [nextAccountStatus, setNextAccountStatus] =
    useState<AccountStatus>("ACTIVE");
  const [statusReason, setStatusReason] = useState("");
  const [statusError, setStatusError] = useState<string | null>(null);
  const [savingStatus, setSavingStatus] = useState(false);

  // Role & Permissions drawer
  const [permTarget, setPermTarget] = useState<AlumniUser | null>(null);

  // Delete confirm modal
  const [deleteTarget, setDeleteTarget] = useState<AlumniUser | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 280);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (authLoading || !canRead) {
      return;
    }

    let cancelled = false;
    const params = new URLSearchParams();
    if (debouncedSearch) params.set("search", debouncedSearch);
    if (roleFilter) params.set("role", roleFilter);
    if (verificationFilter)
      params.set("verificationStatus", verificationFilter);
    if (accountStatusFilter) params.set("accountStatus", accountStatusFilter);
    if (academicFilter) params.set("academicStatus", academicFilter);
    if (graduationYearFilter.trim()) {
      params.set("graduationYear", graduationYearFilter.trim());
    }
    params.set("page", String(page));
    params.set("limit", "20");

    apiFetchEnvelope<{ items: AlumniUser[]; meta?: PaginationMeta }>(
      `/api/admin/users?${params.toString()}`,
    )
      .then((env) => {
        if (cancelled) return;
        setUsers(env.data?.items ?? []);
        setMeta(env.meta ?? env.data?.meta ?? null);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(getErrorMessage(err, "Gagal memuat master data pengguna."));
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
    roleFilter,
    verificationFilter,
    accountStatusFilter,
    academicFilter,
    graduationYearFilter,
    page,
    reloadTick,
  ]);

  const reloadList = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadTick((n) => n + 1);
  }, []);

  async function openDetailModal(userId: string) {
    setDetailTargetId(userId);
    setDetailLoading(true);
    setDetailError(null);
    setDetailData(null);
    try {
      const data = await apiFetch<UserDetailPayload>(
        `/api/admin/users/${userId}/detail`,
      );
      setDetailData(data);
    } catch (err) {
      setDetailError(getErrorMessage(err, "Gagal memuat detail pengguna."));
    } finally {
      setDetailLoading(false);
    }
  }

  function openEditModal(u: AlumniUser) {
    setEditTarget(u);
    setEditError(null);
    setEditForm({
      fullName: u.fullName,
      nim: u.nim,
      email: u.email,
      cohortYear: String(u.cohortYear),
      graduationYear: u.graduationYear ? String(u.graduationYear) : "",
      university: u.university,
      faculty: u.faculty,
      studyProgram: u.studyProgram,
      concentration: u.concentration ?? "",
      academicStatus: u.academicStatus,
      verificationStatus: u.verificationStatus,
      roleTitle: u.roleTitle ?? "",
      company: u.company ?? "",
      city: u.city ?? "",
      phone: u.phone ?? "",
      linkedinUrl: u.linkedinUrl ?? "",
      internalAdminNote: u.internalAdminNote ?? "",
      unlockAccount: false,
    });
  }

  async function handleCreateUser(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!/^\d{8,14}$/.test(createForm.nim.trim())) {
      setCreateError("NIM harus terdiri dari 8 sampai 14 digit angka.");
      return;
    }
    if (createForm.password.length < 8) {
      setCreateError("Password minimal 8 karakter.");
      return;
    }

    setCreating(true);
    setCreateError(null);
    try {
      const resolvedVerification: VerificationStatus = canReviewRegistrations
        ? createForm.verificationStatus
        : "PENDING";

      const res = await apiFetch<{ user: AlumniUser }>("/api/admin/users", {
        method: "POST",
        body: JSON.stringify({
          nim: createForm.nim.trim(),
          email: createForm.email.trim(),
          fullName: createForm.fullName.trim(),
          password: createForm.password,
          cohortYear: Number(createForm.cohortYear),
          graduationYear: createForm.graduationYear.trim()
            ? Number(createForm.graduationYear)
            : null,
          university: createForm.university.trim(),
          faculty: createForm.faculty.trim(),
          studyProgram: createForm.studyProgram.trim(),
          academicStatus: createForm.academicStatus,
          role: canChangeRole
            ? !isCurrentSuperAdmin &&
              (createForm.role === "SUPER_ADMIN" || createForm.role === "ADMIN")
              ? "ALUMNI"
              : createForm.role
            : "ALUMNI",
          verificationStatus: resolvedVerification,
          isVerified: resolvedVerification === "APPROVED",
          accountStatus: createForm.accountStatus,
          isActive: createForm.accountStatus === "ACTIVE",
          roleTitle: createForm.roleTitle.trim() || null,
          company: createForm.company.trim() || null,
          city: createForm.city.trim() || null,
        }),
      });
      setUsers((prev) => [res.user, ...prev]);
      setCreateOpen(false);
      setCreateForm((prev) => ({
        ...prev,
        nim: "",
        email: "",
        fullName: "",
        password: "",
        role: "ALUMNI",
        roleTitle: "",
        company: "",
        city: "",
      }));
    } catch (err) {
      setCreateError(getErrorMessage(err, "Gagal menambahkan pengguna baru."));
    } finally {
      setCreating(false);
    }
  }

  async function handleSaveEdit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editTarget) return;
    setSavingEdit(true);
    setEditError(null);
    try {
      const res = await apiFetch<{ user: AlumniUser }>(
        `/api/admin/users/${editTarget.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            fullName: editForm.fullName.trim(),
            nim: editForm.nim.trim(),
            email: editForm.email.trim(),
            cohortYear: Number(editForm.cohortYear),
            graduationYear: editForm.graduationYear.trim()
              ? Number(editForm.graduationYear)
              : null,
            university: editForm.university.trim(),
            faculty: editForm.faculty.trim(),
            studyProgram: editForm.studyProgram.trim(),
            concentration: editForm.concentration.trim() || null,
            academicStatus: editForm.academicStatus,
            ...(canReviewRegistrations
              ? {
                  verificationStatus: editForm.verificationStatus,
                  isVerified: editForm.verificationStatus === "APPROVED",
                }
              : {}),
            roleTitle: editForm.roleTitle.trim() || null,
            company: editForm.company.trim() || null,
            city: editForm.city.trim() || null,
            phone: editForm.phone.trim() || null,
            linkedinUrl: editForm.linkedinUrl.trim() || null,
            internalAdminNote: editForm.internalAdminNote.trim() || null,
            ...(editForm.unlockAccount ? { unlockAccount: true } : {}),
          }),
        },
      );
      setUsers((prev) =>
        prev.map((u) => (u.id === res.user.id ? res.user : u)),
      );
      setEditTarget(null);
    } catch (err) {
      setEditError(getErrorMessage(err, "Gagal memperbarui data pengguna."));
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleUpdateAccountStatus(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!statusTarget) return;
    if (
      (nextAccountStatus === "SUSPENDED" ||
        nextAccountStatus === "INACTIVE") &&
      !statusReason.trim()
    ) {
      setStatusError(
        "Mohon cantumkan alasan penangguhan atau penonaktifan akun.",
      );
      return;
    }

    setSavingStatus(true);
    setStatusError(null);
    try {
      const res = await apiFetch<{ user: AlumniUser }>(
        `/api/admin/users/${statusTarget.id}/account-status`,
        {
          method: "PATCH",
          body: JSON.stringify({
            accountStatus: nextAccountStatus,
            reason: statusReason.trim() || null,
          }),
        },
      );
      setUsers((prev) =>
        prev.map((u) => (u.id === res.user.id ? res.user : u)),
      );
      setStatusTarget(null);
    } catch (err) {
      setStatusError(getErrorMessage(err, "Gagal mengubah status akun."));
    } finally {
      setSavingStatus(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await apiFetch(`/api/admin/users/${deleteTarget.id}`, {
        method: "DELETE",
      });
      setUsers((prev) => prev.filter((u) => u.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(getErrorMessage(err, "Gagal menghapus pengguna."));
    } finally {
      setDeleting(false);
    }
  }

  if (!authLoading && !canRead) {
    return (
      <AdminPermissionDenied message="Anda memerlukan izin users.read untuk melihat data alumni dan pengguna." />
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <AdminPageHeader
        eyebrow="User & Alumni Directory"
        title="Manajemen Alumni &amp; Pengguna"
        description="Kelola profil akademik, pisahkan status verifikasi berkas dengan status operasional akun, serta atur peran dan penyesuaian hak akses."
        actions={
          <>
            {canManagePermissions ? (
              <Link
                href="/admin/admins?tab=rbac"
                className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 text-xs font-medium text-[#111111] hover:bg-[#F7F6F3]"
              >
                <ShieldCheckIcon className="h-3.5 w-3.5" />
                <span>Matriks Role &amp; Permissions</span>
              </Link>
            ) : null}
            <button
              type="button"
              onClick={reloadList}
              className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 text-xs font-medium text-[#2F3437] hover:bg-[#F7F6F3]"
            >
              <RefreshIcon className="h-3.5 w-3.5" />
              <span>Segarkan</span>
            </button>
            {canWrite ? (
              <button
                type="button"
                onClick={() => {
                  setCreateError(null);
                  setCreateForm((prev) => ({
                    ...prev,
                    verificationStatus: canReviewRegistrations
                      ? "APPROVED"
                      : "PENDING",
                  }));
                  setCreateOpen(true);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-[#111111] px-3.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#333333]"
              >
                <PlusIcon className="h-3.5 w-3.5" />
                <span>Tambah User</span>
              </button>
            ) : null}
          </>
        }
      />

      {/* Filter Bar */}
      <section className="grid grid-cols-1 gap-3 rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF] p-4 sm:grid-cols-2 lg:grid-cols-6 sm:p-5">
        <div className="relative lg:col-span-2">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#787774]" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Cari nama, NIM, email, perusahaan..."
            className="w-full rounded-[6px] border border-[#EAEAEA] py-2 pl-9 pr-3 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter peran"
          value={roleFilter}
          onChange={(e) => {
            setRoleFilter(e.target.value as "" | UserRole);
            setPage(1);
          }}
          className="rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-2.5 py-2 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
        >
          <option value="">Semua Peran</option>
          <option value="ALUMNI">Alumni / Mahasiswa</option>
          <option value="SUPER_ADMIN">Super Admin</option>
          <option value="ADMIN_VERIFIKATOR">Admin Verifikator</option>
          <option value="ADMIN_OPERATOR">Admin Operator</option>
          <option value="ADMIN_VIEWER">Admin Viewer</option>
        </select>

        <select
          aria-label="Filter status verifikasi"
          value={verificationFilter}
          onChange={(e) => {
            setVerificationFilter(e.target.value as "" | VerificationStatus);
            setPage(1);
          }}
          className="rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-2.5 py-2 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
        >
          <option value="">Semua Verifikasi</option>
          <option value="PENDING">Pending</option>
          <option value="UNDER_REVIEW">Sedang Ditinjau</option>
          <option value="NEEDS_REVISION">Perlu Perbaikan</option>
          <option value="APPROVED">Disetujui</option>
          <option value="REJECTED">Ditolak</option>
        </select>

        <select
          aria-label="Filter status akun"
          value={accountStatusFilter}
          onChange={(e) => {
            setAccountStatusFilter(e.target.value as "" | AccountStatus);
            setPage(1);
          }}
          className="rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-2.5 py-2 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
        >
          <option value="">Semua Status Akun</option>
          <option value="ACTIVE">Aktif</option>
          <option value="INACTIVE">Nonaktif</option>
          <option value="SUSPENDED">Ditangguhkan</option>
        </select>

        <div className="flex gap-2">
          <select
            aria-label="Filter status akademik"
            value={academicFilter}
            onChange={(e) => {
              setAcademicFilter(e.target.value as "" | AcademicStatus);
              setPage(1);
            }}
            className="w-1/2 rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-2 py-2 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
          >
            <option value="">Semua</option>
            <option value="ALUMNI">Alumni</option>
            <option value="STUDENT">Mhs</option>
          </select>
          <input
            type="number"
            value={graduationYearFilter}
            onChange={(e) => {
              setGraduationYearFilter(e.target.value);
              setPage(1);
            }}
            placeholder="Lulus"
            className="w-1/2 rounded-[6px] border border-[#EAEAEA] px-2.5 py-2 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
          />
        </div>
      </section>

      {isLoading ? (
        <AdminTableSkeleton rows={8} />
      ) : error ? (
        <AdminErrorState message={error} onRetry={reloadList} />
      ) : users.length === 0 ? (
        <AdminEmptyState
          title="Tidak ada pengguna yang cocok"
          description="Sesuaikan filter pencarian atau status untuk melihat data lainnya."
        />
      ) : (
        <div className="overflow-hidden rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF]">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#EAEAEA] bg-[#F7F6F3] font-mono text-[10px] uppercase tracking-[0.06em] text-[#787774]">
                  <th className="px-4 py-3 font-medium">Pengguna</th>
                  <th className="px-4 py-3 font-medium">Akademik</th>
                  <th className="px-4 py-3 font-medium">Peran &amp; Hak Akses</th>
                  <th className="px-4 py-3 font-medium">Status Verifikasi</th>
                  <th className="px-4 py-3 font-medium">Status Akun</th>
                  <th className="px-4 py-3 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAEAEA]">
                {users.map((row) => {
                  const roleMeta = getRoleMeta(row.role);
                  const vMeta = getVerificationMeta(
                    row.verificationStatus,
                    row.isVerified,
                  );
                  const aMeta = getAccountStatusMeta(
                    row.accountStatus,
                    row.isActive,
                  );
                  const isSelf = row.id === currentUser?.id;
                  const targetIsAdmin = isAdminRole(row.role);
                  const targetIsSuperAdmin =
                    row.role === "SUPER_ADMIN" || row.role === "ADMIN";
                  const canMutateTarget =
                    canWrite && (!targetIsAdmin || canManageAdmins);
                  const canDeleteTarget =
                    canDelete && !isSelf && (!targetIsAdmin || canManageAdmins);
                  const canOpenRolePermDrawer =
                    (canChangeRole || canManagePermissions) &&
                    !isSelf &&
                    (!targetIsSuperAdmin || isCurrentSuperAdmin);

                  const permCount = row.permissions?.length;
                  const overrideCount = row.overrideCount ?? 0;

                  return (
                    <tr
                      key={row.id}
                      className="transition-colors hover:bg-[#F9F9F8]"
                    >
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#111111]">
                          {row.fullName}
                          {isSelf ? (
                            <span className="ml-1.5 font-mono text-[10px] text-[#787774]">
                              (Anda)
                            </span>
                          ) : null}
                        </p>
                        <p className="font-mono text-[11px] text-[#787774]">
                          {row.nim} &middot; {row.email}
                        </p>
                      </td>

                      <td className="px-4 py-3">
                        <p className="text-[#111111]">{row.studyProgram}</p>
                        <p className="font-mono text-[11px] text-[#787774]">
                          {getAcademicStatusLabel(row.academicStatus)} &middot;
                          Angk. {row.cohortYear}
                          {row.graduationYear
                            ? ` · Lulus ${row.graduationYear}`
                            : ""}
                        </p>
                      </td>

                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.04em] ${roleMeta.badgeClass}`}
                          >
                            {roleMeta.shortLabel}
                          </span>
                          {typeof permCount === "number" ? (
                            <span className="font-mono text-[10px] text-[#787774]">
                              {permCount} izin
                            </span>
                          ) : null}
                          {overrideCount > 0 ? (
                            <span className="rounded-full bg-[#E1F3FE] px-2 py-0.5 font-mono text-[9px] font-medium text-[#1F6C9F]">
                              {overrideCount} override
                            </span>
                          ) : null}
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.04em] ${vMeta.badgeClass}`}
                        >
                          {vMeta.label}
                        </span>
                      </td>

                      <td className="px-4 py-3">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.04em] ${aMeta.badgeClass}`}
                        >
                          {aMeta.label}
                        </span>
                      </td>

                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => void openDetailModal(row.id)}
                            title="Detail Pengguna"
                            aria-label={`Detail ${row.fullName}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-[5px] border border-[#EAEAEA] text-[#2F3437] hover:bg-[#F7F6F3] hover:text-[#111111]"
                          >
                            <EyeIcon className="h-3.5 w-3.5" />
                          </button>

                          {canMutateTarget ? (
                            <button
                              type="button"
                              onClick={() => openEditModal(row)}
                              title="Edit Informasi"
                              aria-label={`Edit ${row.fullName}`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-[5px] border border-[#EAEAEA] text-[#2F3437] hover:bg-[#F7F6F3] hover:text-[#111111]"
                            >
                              <EditIcon className="h-3.5 w-3.5" />
                            </button>
                          ) : null}

                          {canMutateTarget && !isSelf ? (
                            <button
                              type="button"
                              onClick={() => {
                                setStatusTarget(row);
                                setNextAccountStatus(row.accountStatus);
                                setStatusReason(row.suspendReason ?? "");
                                setStatusError(null);
                              }}
                              title="Ubah Status Akun / Suspend"
                              aria-label={`Ubah status akun ${row.fullName}`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-[5px] border border-[#EAEAEA] text-[#956400] hover:bg-[#FBF3DB]"
                            >
                              <BanIcon className="h-3.5 w-3.5" />
                            </button>
                          ) : null}

                          {canOpenRolePermDrawer ? (
                            <button
                              type="button"
                              onClick={() => setPermTarget(row)}
                              title="Atur Role & Permissions"
                              aria-label={`Atur Role dan Permissions ${row.fullName}`}
                              className="inline-flex h-7 items-center gap-1 rounded-[5px] border border-[#EAEAEA] bg-[#FFFFFF] px-2 text-[11px] font-medium text-[#1F6C9F] hover:bg-[#E1F3FE]"
                            >
                              <ShieldCheckIcon className="h-3.5 w-3.5" />
                              <span className="hidden xl:inline">
                                Atur Role &amp; Permissions
                              </span>
                            </button>
                          ) : null}

                          {canDeleteTarget ? (
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteTarget(row);
                                setDeleteError(null);
                              }}
                              title="Hapus User"
                              aria-label={`Hapus ${row.fullName}`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-[5px] border border-[#EAEAEA] text-[#9F2F2D] hover:bg-[#FDEBEC]"
                            >
                              <TrashIcon className="h-3.5 w-3.5" />
                            </button>
                          ) : null}
                        </div>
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
            itemLabel="pengguna"
          />
        </div>
      )}

      {/* Detail Modal */}
      <AdminModal
        open={Boolean(detailTargetId)}
        title={detailData?.user.fullName ?? "Detail Pengguna"}
        subtitle={
          detailData
            ? `NIM ${detailData.user.nim} · ${detailData.user.email}`
            : undefined
        }
        maxWidthClass="max-w-2xl"
        onClose={() => setDetailTargetId(null)}
      >
        {detailLoading ? (
          <div className="space-y-3">
            <div className="h-20 animate-pulse rounded-[8px] bg-[#F7F6F3]" />
            <div className="h-28 animate-pulse rounded-[8px] bg-[#F7F6F3]" />
          </div>
        ) : detailError ? (
          <AdminErrorState message={detailError} />
        ) : detailData ? (
          <div className="space-y-5 text-xs">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: "Utas", value: detailData.counts.threads },
                { label: "Balasan", value: detailData.counts.replies },
                { label: "Lowongan", value: detailData.counts.jobs },
                { label: "RSVP Acara", value: detailData.counts.rsvps },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-[8px] border border-[#EAEAEA] bg-[#FBFBFA] p-3"
                >
                  <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#787774]">
                    {stat.label}
                  </p>
                  <p className="mt-1 font-mono text-xl font-medium text-[#111111]">
                    {stat.value}
                  </p>
                </div>
              ))}
            </div>

            <dl className="grid grid-cols-1 gap-3 rounded-[8px] border border-[#EAEAEA] p-4 sm:grid-cols-2">
              <div>
                <dt className="text-[#787774]">Program Studi &amp; Angkatan</dt>
                <dd className="mt-0.5 font-medium text-[#111111]">
                  {detailData.user.studyProgram} ({detailData.user.cohortYear})
                  {detailData.user.graduationYear
                    ? ` · Lulus ${detailData.user.graduationYear}`
                    : ""}
                </dd>
              </div>
              <div>
                <dt className="text-[#787774]">Pekerjaan &amp; Kota</dt>
                <dd className="mt-0.5 font-medium text-[#111111]">
                  {detailData.user.roleTitle || "-"}{" "}
                  {detailData.user.company ? `@ ${detailData.user.company}` : ""}{" "}
                  {detailData.user.city ? `· ${detailData.user.city}` : ""}
                </dd>
              </div>
              <div>
                <dt className="text-[#787774]">Login Terakhir</dt>
                <dd className="mt-0.5 font-mono text-[11px] text-[#111111]">
                  {formatDateTimeId(detailData.user.lastLoginAt)}
                </dd>
              </div>
              <div>
                <dt className="text-[#787774]">Alasan Suspend</dt>
                <dd className="mt-0.5 text-[#9F2F2D]">
                  {detailData.user.suspendReason || "-"}
                </dd>
              </div>
            </dl>

            {/* Effective Permissions & Overrides */}
            <div>
              <div className="flex items-center justify-between">
                <h4 className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#787774]">
                  Hak Akses Efektif ({detailData.user.permissions?.length ?? 0})
                </h4>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-medium uppercase ${getRoleMeta(detailData.user.role).badgeClass}`}
                >
                  {getRoleMeta(detailData.user.role).label}
                </span>
              </div>
              {detailData.user.permissions &&
              detailData.user.permissions.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {detailData.user.permissions.map((perm) => {
                    const isGrantedOverride =
                      detailData.user.permissionOverrides?.some(
                        (ov) => ov.permission === perm && ov.effect === "GRANT",
                      );
                    return (
                      <span
                        key={perm}
                        className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
                          isGrantedOverride
                            ? "bg-[#E1F3FE] text-[#1F6C9F]"
                            : "border border-[#EAEAEA] bg-[#F7F6F3] text-[#2F3437]"
                        }`}
                      >
                        {perm}
                        {isGrantedOverride ? " (+)" : ""}
                      </span>
                    );
                  })}
                  {detailData.user.permissionOverrides
                    ?.filter((ov) => ov.effect === "REVOKE")
                    .map((ov) => (
                      <span
                        key={`rev-${ov.permission}`}
                        className="rounded-full bg-[#FDEBEC] px-2 py-0.5 font-mono text-[10px] text-[#9F2F2D] line-through"
                      >
                        {ov.permission} (-)
                      </span>
                    ))}
                </div>
              ) : (
                <p className="mt-1.5 text-[#787774]">
                  Tidak ada hak akses aktif.
                </p>
              )}
            </div>

            <div>
              <h4 className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#787774]">
                Riwayat Status Verifikasi (
                {detailData.registrationHistory.length})
              </h4>
              {detailData.registrationHistory.length === 0 ? (
                <p className="mt-1.5 text-[#787774]">Belum ada riwayat.</p>
              ) : (
                <div className="mt-2 space-y-2">
                  {detailData.registrationHistory.slice(0, 4).map((h) => (
                    <div
                      key={h.id}
                      className="flex items-center justify-between rounded-[6px] border border-[#EAEAEA] px-3 py-2"
                    >
                      <span>
                        <span className="font-medium text-[#111111]">
                          {getVerificationMeta(h.toStatus).label}
                        </span>
                        {h.reason ? ` — ${h.reason}` : ""}
                      </span>
                      <span className="font-mono text-[10px] text-[#787774]">
                        {formatDateTimeId(h.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {detailData.changeRequests.length > 0 ? (
              <div>
                <h4 className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#787774]">
                  Pengajuan Perubahan Data ({detailData.changeRequests.length})
                </h4>
                <div className="mt-2 space-y-2">
                  {detailData.changeRequests.slice(0, 4).map((cr) => {
                    const crMeta = getChangeRequestStatusMeta(cr.status);
                    return (
                      <div
                        key={cr.id}
                        className="flex items-center justify-between rounded-[6px] border border-[#EAEAEA] px-3 py-2"
                      >
                        <span>{getChangeRequestTypeLabel(cr.type)}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-medium uppercase ${crMeta.badgeClass}`}
                        >
                          {crMeta.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {detailData.recentAuditLogs.length > 0 ? (
              <div>
                <h4 className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#787774]">
                  Audit Terkait
                </h4>
                <div className="mt-2 space-y-1.5">
                  {detailData.recentAuditLogs.slice(0, 5).map((a) => (
                    <div
                      key={a.id}
                      className="flex items-center justify-between gap-3 rounded-[6px] bg-[#FBFBFA] px-3 py-1.5"
                    >
                      <span className="truncate text-[#2F3437]">
                        <span className="font-mono text-[10px] text-[#787774]">
                          [{a.action}]
                        </span>{" "}
                        {a.summary}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-[#787774]">
                        {formatDateTimeId(a.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </AdminModal>

      {/* Add User Modal */}
      <AdminModal
        open={createOpen}
        title="Tambah Pengguna Baru"
        subtitle="Buat akun alumni, mahasiswa, atau pengguna secara langsung."
        maxWidthClass="max-w-xl"
        onClose={() => {
          if (!creating) setCreateOpen(false);
        }}
      >
        <form
          onSubmit={(e) => void handleCreateUser(e)}
          className="space-y-3.5 text-xs"
        >
          {createError ? (
            <div className="rounded-[6px] border border-[#9F2F2D]/20 bg-[#FDEBEC] px-3 py-2 text-[#9F2F2D]">
              {createError}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block font-medium text-[#111111]">NIM</label>
              <input
                type="text"
                required
                value={createForm.nim}
                onChange={(e) =>
                  setCreateForm((p) => ({ ...p, nim: e.target.value }))
                }
                placeholder="2006123001"
                className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 focus:border-[#111111] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-[#111111]">Email</label>
              <input
                type="email"
                required
                value={createForm.email}
                onChange={(e) =>
                  setCreateForm((p) => ({ ...p, email: e.target.value }))
                }
                placeholder="nama@widyatama.ac.id"
                className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 focus:border-[#111111] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block font-medium text-[#111111]">
                Nama Lengkap
              </label>
              <input
                type="text"
                required
                value={createForm.fullName}
                onChange={(e) =>
                  setCreateForm((p) => ({ ...p, fullName: e.target.value }))
                }
                className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 focus:border-[#111111] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-[#111111]">
                Password Awal
              </label>
              <input
                type="password"
                required
                value={createForm.password}
                onChange={(e) =>
                  setCreateForm((p) => ({ ...p, password: e.target.value }))
                }
                placeholder="Minimal 8 karakter"
                className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 focus:border-[#111111] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block font-medium text-[#111111]">
                Angkatan
              </label>
              <input
                type="number"
                required
                value={createForm.cohortYear}
                onChange={(e) =>
                  setCreateForm((p) => ({ ...p, cohortYear: e.target.value }))
                }
                className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 focus:border-[#111111] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-[#111111]">
                Tahun Lulus
              </label>
              <input
                type="number"
                value={createForm.graduationYear}
                onChange={(e) =>
                  setCreateForm((p) => ({
                    ...p,
                    graduationYear: e.target.value,
                  }))
                }
                className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 focus:border-[#111111] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-[#111111]">
                Status Akademik
              </label>
              <select
                value={createForm.academicStatus}
                onChange={(e) =>
                  setCreateForm((p) => ({
                    ...p,
                    academicStatus: e.target.value as AcademicStatus,
                  }))
                }
                className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 focus:border-[#111111] focus:outline-none"
              >
                <option value="ALUMNI">Alumni</option>
                <option value="STUDENT">Mahasiswa</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block font-medium text-[#111111]">
                Program Studi
              </label>
              <input
                type="text"
                value={createForm.studyProgram}
                onChange={(e) =>
                  setCreateForm((p) => ({ ...p, studyProgram: e.target.value }))
                }
                className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 focus:border-[#111111] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-[#111111]">
                Status Verifikasi Awal
              </label>
              <select
                disabled={!canReviewRegistrations}
                value={
                  canReviewRegistrations
                    ? createForm.verificationStatus
                    : "PENDING"
                }
                onChange={(e) =>
                  setCreateForm((p) => ({
                    ...p,
                    verificationStatus: e.target.value as VerificationStatus,
                  }))
                }
                className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 focus:border-[#111111] focus:outline-none disabled:bg-[#F7F6F3] disabled:text-[#787774]"
              >
                {canReviewRegistrations ? (
                  <option value="APPROVED">Disetujui</option>
                ) : null}
                <option value="PENDING">Pending</option>
                {canReviewRegistrations ? (
                  <option value="UNDER_REVIEW">Sedang Ditinjau</option>
                ) : null}
              </select>
              {!canReviewRegistrations ? (
                <p className="mt-1 text-[11px] text-[#787774]">
                  Membutuhkan izin <span className="font-mono">registrations.review</span> untuk langsung menyetujui akun.
                </p>
              ) : null}
            </div>
          </div>

          {canChangeRole ? (
            <div>
              <label className="block font-medium text-[#111111]">
                Peran Awal
              </label>
              <select
                value={createForm.role}
                onChange={(e) =>
                  setCreateForm((p) => ({
                    ...p,
                    role: e.target.value as UserRole,
                  }))
                }
                className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 focus:border-[#111111] focus:outline-none"
              >
                <option value="ALUMNI">Anggota Alumni (ALUMNI)</option>
                <option value="ADMIN_VIEWER">Admin Viewer (ADMIN_VIEWER)</option>
                <option value="ADMIN_OPERATOR">
                  Admin Operator (ADMIN_OPERATOR)
                </option>
                <option value="ADMIN_VERIFIKATOR">
                  Admin Verifikator (ADMIN_VERIFIKATOR)
                </option>
                {isCurrentSuperAdmin ? (
                  <option value="SUPER_ADMIN">Super Admin (SUPER_ADMIN)</option>
                ) : null}
              </select>
            </div>
          ) : null}

          <div className="flex justify-end gap-2 border-t border-[#EAEAEA] pt-4">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-[6px] border border-[#EAEAEA] px-4 py-2 font-medium text-[#2F3437] hover:bg-[#F7F6F3]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={creating}
              className="rounded-[6px] bg-[#111111] px-4 py-2 font-medium text-[#FFFFFF] hover:bg-[#333333] disabled:opacity-50"
            >
              {creating ? "Menyimpan..." : "Simpan Pengguna"}
            </button>
          </div>
        </form>
      </AdminModal>

      {/* Edit User Modal */}
      <AdminModal
        open={Boolean(editTarget)}
        title="Edit Informasi Pengguna"
        subtitle={editTarget ? `NIM ${editTarget.nim}` : undefined}
        maxWidthClass="max-w-xl"
        onClose={() => {
          if (!savingEdit) setEditTarget(null);
        }}
      >
        <form
          onSubmit={(e) => void handleSaveEdit(e)}
          className="space-y-3.5 text-xs"
        >
          {editError ? (
            <div className="rounded-[6px] border border-[#9F2F2D]/20 bg-[#FDEBEC] px-3 py-2 text-[#9F2F2D]">
              {editError}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block font-medium text-[#111111]">
                Nama Lengkap
              </label>
              <input
                type="text"
                required
                value={editForm.fullName}
                onChange={(e) =>
                  setEditForm((p) => ({ ...p, fullName: e.target.value }))
                }
                className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 focus:border-[#111111] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-[#111111]">NIM</label>
              <input
                type="text"
                required
                value={editForm.nim}
                onChange={(e) =>
                  setEditForm((p) => ({ ...p, nim: e.target.value }))
                }
                className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 focus:border-[#111111] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block font-medium text-[#111111]">Email</label>
              <input
                type="email"
                required
                value={editForm.email}
                onChange={(e) =>
                  setEditForm((p) => ({ ...p, email: e.target.value }))
                }
                className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 focus:border-[#111111] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-[#111111]">
                Program Studi
              </label>
              <input
                type="text"
                required
                value={editForm.studyProgram}
                onChange={(e) =>
                  setEditForm((p) => ({ ...p, studyProgram: e.target.value }))
                }
                className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 focus:border-[#111111] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block font-medium text-[#111111]">
                Angkatan
              </label>
              <input
                type="number"
                required
                value={editForm.cohortYear}
                onChange={(e) =>
                  setEditForm((p) => ({ ...p, cohortYear: e.target.value }))
                }
                className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 focus:border-[#111111] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-[#111111]">
                Tahun Lulus
              </label>
              <input
                type="number"
                value={editForm.graduationYear}
                onChange={(e) =>
                  setEditForm((p) => ({ ...p, graduationYear: e.target.value }))
                }
                className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 focus:border-[#111111] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-[#111111]">
                Status Verifikasi
              </label>
              <select
                disabled={!canReviewRegistrations}
                value={editForm.verificationStatus}
                onChange={(e) =>
                  setEditForm((p) => ({
                    ...p,
                    verificationStatus: e.target.value as VerificationStatus,
                  }))
                }
                className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 focus:border-[#111111] focus:outline-none disabled:bg-[#F7F6F3] disabled:text-[#787774]"
              >
                <option value="PENDING">Pending</option>
                <option value="UNDER_REVIEW">Sedang Ditinjau</option>
                <option value="NEEDS_REVISION">Perlu Perbaikan</option>
                <option value="APPROVED">Disetujui</option>
                <option value="REJECTED">Ditolak</option>
              </select>
            </div>
          </div>

          {!canReviewRegistrations ? (
            <p className="rounded-[6px] border border-[#EAEAEA] bg-[#F7F6F3] px-3 py-2 text-[11px] text-[#787774]">
              Status verifikasi hanya dapat diubah oleh akun yang memiliki izin{" "}
              <span className="font-mono">registrations.review</span>.
            </p>
          ) : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block font-medium text-[#111111]">
                Jabatan
              </label>
              <input
                type="text"
                value={editForm.roleTitle}
                onChange={(e) =>
                  setEditForm((p) => ({ ...p, roleTitle: e.target.value }))
                }
                className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 focus:border-[#111111] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-[#111111]">
                Perusahaan
              </label>
              <input
                type="text"
                value={editForm.company}
                onChange={(e) =>
                  setEditForm((p) => ({ ...p, company: e.target.value }))
                }
                className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 focus:border-[#111111] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-[#111111]">Kota</label>
              <input
                type="text"
                value={editForm.city}
                onChange={(e) =>
                  setEditForm((p) => ({ ...p, city: e.target.value }))
                }
                className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 focus:border-[#111111] focus:outline-none"
              />
            </div>
          </div>

          {editTarget?.lockedUntil ? (
            <label className="flex items-center gap-2 rounded-[6px] border border-[#EAEAEA] bg-[#FBF3DB] px-3 py-2 text-[#956400]">
              <input
                type="checkbox"
                checked={editForm.unlockAccount}
                onChange={(e) =>
                  setEditForm((p) => ({
                    ...p,
                    unlockAccount: e.target.checked,
                  }))
                }
              />
              <span>Buka kunci login sementara akibat batas percobaan gagal</span>
            </label>
          ) : null}

          <div className="flex justify-end gap-2 border-t border-[#EAEAEA] pt-4">
            <button
              type="button"
              onClick={() => setEditTarget(null)}
              className="rounded-[6px] border border-[#EAEAEA] px-4 py-2 font-medium text-[#2F3437] hover:bg-[#F7F6F3]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingEdit}
              className="rounded-[6px] bg-[#111111] px-4 py-2 font-medium text-[#FFFFFF] hover:bg-[#333333] disabled:opacity-50"
            >
              {savingEdit ? "Menyimpan..." : "Simpan Perubahan"}
            </button>
          </div>
        </form>
      </AdminModal>

      {/* Account Status / Suspend Modal */}
      <AdminModal
        open={Boolean(statusTarget)}
        title="Ubah Status Akun"
        subtitle={
          statusTarget
            ? `${statusTarget.fullName} (${statusTarget.nim})`
            : undefined
        }
        onClose={() => {
          if (!savingStatus) setStatusTarget(null);
        }}
      >
        <form
          onSubmit={(e) => void handleUpdateAccountStatus(e)}
          className="space-y-4 text-xs"
        >
          {statusError ? (
            <div className="rounded-[6px] border border-[#9F2F2D]/20 bg-[#FDEBEC] px-3 py-2 text-[#9F2F2D]">
              {statusError}
            </div>
          ) : null}

          <div>
            <label className="block font-medium text-[#111111]">
              Status Operasional Akun
            </label>
            <select
              value={nextAccountStatus}
              onChange={(e) =>
                setNextAccountStatus(e.target.value as AccountStatus)
              }
              className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 focus:border-[#111111] focus:outline-none"
            >
              <option value="ACTIVE">Aktif (ACTIVE)</option>
              <option value="INACTIVE">Nonaktif (INACTIVE)</option>
              <option value="SUSPENDED">Ditangguhkan (SUSPENDED)</option>
            </select>
          </div>

          <div>
            <label className="block font-medium text-[#111111]">
              Alasan Perubahan Status{" "}
              {nextAccountStatus !== "ACTIVE" ? (
                <span className="text-[#9F2F2D]">*</span>
              ) : null}
            </label>
            <textarea
              rows={3}
              value={statusReason}
              onChange={(e) => setStatusReason(e.target.value)}
              placeholder="Tuliskan alasan penangguhan/penonaktifan agar tercatat di audit log..."
              className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 focus:border-[#111111] focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-[#EAEAEA] pt-4">
            <button
              type="button"
              onClick={() => setStatusTarget(null)}
              className="rounded-[6px] border border-[#EAEAEA] px-4 py-2 font-medium text-[#2F3437] hover:bg-[#F7F6F3]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingStatus}
              className="rounded-[6px] bg-[#111111] px-4 py-2 font-medium text-[#FFFFFF] hover:bg-[#333333] disabled:opacity-50"
            >
              {savingStatus ? "Menyimpan..." : "Terapkan Status"}
            </button>
          </div>
        </form>
      </AdminModal>

      {/* Role & Permissions Slide-over Drawer */}
      <UserRolePermissionsDrawer
        open={Boolean(permTarget)}
        targetUser={permTarget}
        currentUser={currentUser}
        onClose={() => setPermTarget(null)}
        onSaved={(updatedUser) => {
          if (updatedUser) {
            setUsers((prev) =>
              prev.map((u) => (u.id === updatedUser.id ? updatedUser : u)),
            );
          } else {
            reloadList();
          }
        }}
      />

      {/* Delete Confirm Modal */}
      <AdminModal
        open={Boolean(deleteTarget)}
        title="Hapus Akun Pengguna"
        subtitle={
          deleteTarget
            ? `${deleteTarget.fullName} · NIM ${deleteTarget.nim}`
            : undefined
        }
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
      >
        <div className="space-y-4 text-xs">
          {deleteError ? (
            <div className="rounded-[6px] border border-[#9F2F2D]/20 bg-[#FDEBEC] px-3 py-2 text-[#9F2F2D]">
              {deleteError}
            </div>
          ) : null}
          <p className="leading-relaxed text-[#2F3437]">
            Tindakan ini akan menghapus akun{" "}
            <strong className="text-[#111111]">{deleteTarget?.fullName}</strong>{" "}
            secara permanen beserta dokumen verifikasinya. Gunakan penangguhan
            akun jika Anda ingin menonaktifkan akses tanpa menghapus histori.
          </p>
          <div className="flex justify-end gap-2 border-t border-[#EAEAEA] pt-4">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="rounded-[6px] border border-[#EAEAEA] px-4 py-2 font-medium text-[#2F3437] hover:bg-[#F7F6F3]"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => void handleConfirmDelete()}
              className="rounded-[6px] bg-[#9F2F2D] px-4 py-2 font-medium text-[#FFFFFF] hover:bg-[#822624] disabled:opacity-50"
            >
              {deleting ? "Menghapus..." : "Hapus Permanen"}
            </button>
          </div>
        </div>
      </AdminModal>
    </div>
  );
}
