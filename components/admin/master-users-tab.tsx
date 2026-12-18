"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  CloseIcon,
  DownloadIcon,
  EditIcon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
  TrashIcon,
} from "@/components/home/forum-icons";
import { apiFetch, apiFetchEnvelope } from "@/lib/api";
import {
  getAcademicStatusLabel,
  getErrorMessage,
  getVerificationMeta,
} from "@/lib/formatters";
import type {
  AcademicStatus,
  AlumniUser,
  PaginationMeta,
  UserRole,
  VerificationStatus,
} from "@/types/forum";

interface MasterUsersTabProps {
  currentUserId?: string;
  onStatsChanged: () => void;
}

export function MasterUsersTab({
  currentUserId,
  onStatsChanged,
}: MasterUsersTabProps) {
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"" | UserRole>("");
  const [statusFilter, setStatusFilter] = useState<"" | VerificationStatus>("");
  const [academicFilter, setAcademicFilter] = useState<"" | AcademicStatus>("");
  const [page, setPage] = useState(1);

  const [users, setUsers] = useState<AlumniUser[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Add User Modal
  const [addOpen, setAddOpen] = useState(false);
  const [newNim, setNewNim] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newFullName, setNewFullName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newCohort, setNewCohort] = useState("2020");
  const [newAcademicStatus, setNewAcademicStatus] =
    useState<AcademicStatus>("ALUMNI");
  const [newRole, setNewRole] = useState<UserRole>("ALUMNI");
  const [newRoleTitle, setNewRoleTitle] = useState("");
  const [newCompany, setNewCompany] = useState("");
  const [newVerified, setNewVerified] = useState(true);
  const [addError, setAddError] = useState<string | null>(null);
  const [addSubmitting, setAddSubmitting] = useState(false);

  // Edit User Modal
  const [editUser, setEditUser] = useState<AlumniUser | null>(null);
  const [editFullName, setEditFullName] = useState("");
  const [editRole, setEditRole] = useState<UserRole>("ALUMNI");
  const [editAcademicStatus, setEditAcademicStatus] =
    useState<AcademicStatus>("ALUMNI");
  const [editVerificationStatus, setEditVerificationStatus] =
    useState<VerificationStatus>("UNVERIFIED");
  const [editIsActive, setEditIsActive] = useState(true);
  const [editUnlockAccount, setEditUnlockAccount] = useState(false);
  const [editNote, setEditNote] = useState("");
  const [editError, setEditError] = useState<string | null>(null);
  const [editSubmitting, setEditSubmitting] = useState(false);

  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 280);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    if (debouncedSearch) params.set("search", debouncedSearch);
    if (roleFilter) params.set("role", roleFilter);
    if (statusFilter) params.set("verificationStatus", statusFilter);
    if (academicFilter) params.set("academicStatus", academicFilter);
    params.set("page", String(page));
    params.set("limit", "20");

    apiFetchEnvelope<{
      items: AlumniUser[];
      meta?: PaginationMeta;
    }>(`/api/admin/users?${params.toString()}`)
      .then((envelope) => {
        if (cancelled) return;
        setUsers(envelope.data?.items ?? []);
        setMeta(envelope.meta ?? envelope.data?.meta ?? null);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(getErrorMessage(err, "Gagal memuat master data pengguna."));
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    debouncedSearch,
    roleFilter,
    statusFilter,
    academicFilter,
    page,
    reloadTick,
  ]);

  const reloadUsers = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadTick((n) => n + 1);
  }, []);

  function openEditModal(target: AlumniUser) {
    setEditUser(target);
    setEditFullName(target.fullName);
    setEditRole(target.role);
    setEditAcademicStatus(target.academicStatus);
    setEditVerificationStatus(target.verificationStatus);
    setEditIsActive(target.isActive);
    setEditUnlockAccount(false);
    setEditNote(target.verificationNote ?? "");
    setEditError(null);
  }

  async function handleCreateUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!/^\d{8,14}$/.test(newNim.trim())) {
      setAddError("NIM harus terdiri dari 8 sampai 14 digit angka.");
      return;
    }
    if (newFullName.trim().length < 2) {
      setAddError("Nama lengkap minimal 2 karakter.");
      return;
    }
    if (!newEmail.includes("@")) {
      setAddError("Format email tidak valid.");
      return;
    }
    if (newPassword.length < 8) {
      setAddError("Password minimal 8 karakter.");
      return;
    }

    setAddSubmitting(true);
    setAddError(null);
    try {
      await apiFetch("/api/admin/users", {
        method: "POST",
        body: JSON.stringify({
          nim: newNim.trim(),
          email: newEmail.trim().toLowerCase(),
          fullName: newFullName.trim(),
          password: newPassword,
          cohortYear: Number(newCohort),
          academicStatus: newAcademicStatus,
          role: newRole,
          roleTitle: newRoleTitle.trim() || null,
          company: newCompany.trim() || null,
          isVerified: newVerified,
          verificationStatus: newVerified ? "VERIFIED" : "UNVERIFIED",
          isActive: true,
        }),
      });
      setAddOpen(false);
      setNewNim("");
      setNewEmail("");
      setNewFullName("");
      setNewPassword("");
      setNewRoleTitle("");
      setNewCompany("");
      reloadUsers();
      onStatsChanged();
    } catch (err) {
      setAddError(getErrorMessage(err, "Gagal menambahkan pengguna."));
    } finally {
      setAddSubmitting(false);
    }
  }

  async function handleSaveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editUser) return;

    setEditSubmitting(true);
    setEditError(null);
    try {
      await apiFetch(`/api/admin/users/${editUser.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          fullName: editFullName.trim(),
          role: editRole,
          academicStatus: editAcademicStatus,
          verificationStatus: editVerificationStatus,
          isVerified: editVerificationStatus === "VERIFIED",
          isActive: editIsActive,
          verificationNote: editNote.trim() || null,
          unlockAccount: editUnlockAccount || undefined,
        }),
      });
      setEditUser(null);
      reloadUsers();
      onStatsChanged();
    } catch (err) {
      setEditError(getErrorMessage(err, "Gagal memperbarui data pengguna."));
    } finally {
      setEditSubmitting(false);
    }
  }

  async function handleDeleteUser(target: AlumniUser) {
    if (
      typeof window !== "undefined" &&
      !window.confirm(`Hapus akun ${target.fullName} (NIM ${target.nim})?`)
    ) {
      return;
    }

    setDeletingId(target.id);
    try {
      await apiFetch(`/api/admin/users/${target.id}`, { method: "DELETE" });
      setUsers((prev) => prev.filter((item) => item.id !== target.id));
      onStatsChanged();
    } catch (err) {
      setError(getErrorMessage(err, "Gagal menghapus pengguna."));
    } finally {
      setDeletingId(null);
    }
  }

  function buildExportUrl(format: "csv" | "xlsx"): string {
    const params = new URLSearchParams();
    params.set("format", format);
    if (debouncedSearch) params.set("search", debouncedSearch);
    if (statusFilter) params.set("verificationStatus", statusFilter);
    if (academicFilter) params.set("academicStatus", academicFilter);
    return `/api/admin/export/users?${params.toString()}`;
  }

  return (
    <section className="space-y-5">
      {/* Toolbar: Search, Filters, Export & Add User */}
      <div className="rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF] p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <label htmlFor="admin-user-search" className="sr-only">
              Cari nama, NIM, atau email
            </label>
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#787774]" />
            <input
              id="admin-user-search"
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari nama, NIM, email..."
              className="w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 pl-9 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter Peran"
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value as "" | UserRole);
              setPage(1);
            }}
            className="rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
          >
            <option value="">Semua Peran</option>
            <option value="ALUMNI">ALUMNI</option>
            <option value="ADMIN">ADMIN</option>
          </select>

          <select
            aria-label="Filter Status Verifikasi"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as "" | VerificationStatus);
              setPage(1);
            }}
            className="rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
          >
            <option value="">Semua Verifikasi</option>
            <option value="VERIFIED">Terverifikasi</option>
            <option value="PENDING_REVIEW">Menunggu Tinjauan</option>
            <option value="UNVERIFIED">Belum Verifikasi</option>
            <option value="REJECTED">Ditolak</option>
          </select>

          <select
            aria-label="Filter Status Akademik"
            value={academicFilter}
            onChange={(e) => {
              setAcademicFilter(e.target.value as "" | AcademicStatus);
              setPage(1);
            }}
            className="rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
          >
            <option value="">Semua Status</option>
            <option value="ALUMNI">Alumni</option>
            <option value="STUDENT">Mahasiswa</option>
          </select>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#EAEAEA] pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={buildExportUrl("csv")}
              download
              className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F7F6F3]"
            >
              <DownloadIcon className="h-3.5 w-3.5" />
              <span>Ekspor CSV</span>
            </a>
            <a
              href={buildExportUrl("xlsx")}
              download
              className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F7F6F3]"
            >
              <DownloadIcon className="h-3.5 w-3.5" />
              <span>Ekspor Excel (.xlsx)</span>
            </a>
          </div>

          <button
            type="button"
            onClick={() => {
              setAddError(null);
              setAddOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#111111] px-3.5 py-2 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#333333]"
          >
            <PlusIcon className="h-3.5 w-3.5" />
            <span>Tambah User</span>
          </button>
        </div>
      </div>

      {/* Users Table */}
      {isLoading ? (
        <div className="h-72 animate-pulse rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF]" />
      ) : error ? (
        <div className="bento-card rounded-[10px] p-8 text-center">
          <p className="text-sm text-[#111111]">{error}</p>
          <button
            type="button"
            onClick={reloadUsers}
            className="mt-4 inline-flex items-center gap-1.5 rounded-[6px] border border-[#EAEAEA] px-4 py-2 text-xs font-medium text-[#111111] hover:bg-[#F7F6F3]"
          >
            <RefreshIcon className="h-3.5 w-3.5" />
            <span>Muat Ulang</span>
          </button>
        </div>
      ) : users.length === 0 ? (
        <div className="bento-card rounded-[10px] p-10 text-center text-xs text-[#787774]">
          Tidak ada data pengguna yang cocok dengan filter.
        </div>
      ) : (
        <div className="overflow-hidden rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF]">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#EAEAEA] bg-[#F7F6F3] font-mono text-[10px] uppercase tracking-[0.06em] text-[#787774]">
                  <th className="px-4 py-3 font-medium">Pengguna</th>
                  <th className="px-4 py-3 font-medium">NIM / Angkatan</th>
                  <th className="px-4 py-3 font-medium">Peran &amp; Status</th>
                  <th className="px-4 py-3 font-medium">Verifikasi</th>
                  <th className="px-4 py-3 font-medium">Akun</th>
                  <th className="px-4 py-3 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAEAEA]">
                {users.map((person) => {
                  const verification = getVerificationMeta(
                    person.verificationStatus,
                    person.isVerified,
                  );
                  const isSelf = person.id === currentUserId;

                  return (
                    <tr
                      key={person.id}
                      className="transition-colors hover:bg-[#F9F9F8]"
                    >
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-[#111111]">
                          {person.fullName}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#787774]">
                          {person.email}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[11px] text-[#2F3437]">
                        <div>{person.nim}</div>
                        <div className="text-[#787774]">
                          SI {person.cohortYear}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap gap-1.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.04em] ${
                              person.role === "ADMIN"
                                ? "bg-[#E1F3FE] text-[#1F6C9F]"
                                : "bg-[#F7F6F3] text-[#2F3437]"
                            }`}
                          >
                            {person.role}
                          </span>
                          <span className="rounded-full bg-[#F7F6F3] px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.04em] text-[#787774]">
                            {getAcademicStatusLabel(person.academicStatus)}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.04em] ${verification.badgeClass}`}
                        >
                          {verification.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.04em] ${
                            person.isActive
                              ? "bg-[#EDF3EC] text-[#346538]"
                              : "bg-[#FDEBEC] text-[#9F2F2D]"
                          }`}
                        >
                          {person.isActive ? "Aktif" : "Nonaktif"}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(person)}
                            aria-label={`Edit ${person.fullName}`}
                            className="inline-flex items-center gap-1 rounded-[5px] border border-[#EAEAEA] bg-[#FFFFFF] px-2.5 py-1 text-[11px] font-medium text-[#111111] hover:bg-[#F7F6F3]"
                          >
                            <EditIcon className="h-3 w-3" />
                            <span>Edit</span>
                          </button>

                          {!isSelf ? (
                            <button
                              type="button"
                              disabled={deletingId === person.id}
                              onClick={() => void handleDeleteUser(person)}
                              aria-label={`Hapus ${person.fullName}`}
                              className="inline-flex items-center gap-1 rounded-[5px] border border-[#EAEAEA] bg-[#FFFFFF] px-2 py-1 text-[11px] font-medium text-[#9F2F2D] hover:bg-[#FDEBEC] disabled:opacity-50"
                            >
                              <TrashIcon className="h-3 w-3" />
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

          {meta && meta.totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-[#EAEAEA] px-4 py-3">
              <span className="font-mono text-[11px] text-[#787774]">
                Halaman {meta.page} dari {meta.totalPages} ({meta.total} user)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={meta.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-[5px] border border-[#EAEAEA] px-2.5 py-1 text-xs font-medium text-[#111111] hover:bg-[#F7F6F3] disabled:opacity-40"
                >
                  Sebelumnya
                </button>
                <button
                  type="button"
                  disabled={meta.page >= meta.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-[5px] border border-[#EAEAEA] px-2.5 py-1 text-xs font-medium text-[#111111] hover:bg-[#F7F6F3] disabled:opacity-40"
                >
                  Berikutnya
                </button>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* Add User Modal */}
      {addOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/25 p-4 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget && !addSubmitting) setAddOpen(false);
          }}
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-[12px] border border-[#EAEAEA] bg-[#FFFFFF] p-6 shadow-[0_2px_8px_rgba(0,0,0,0.04)] sm:p-7">
            <div className="flex items-center justify-between border-b border-[#EAEAEA] pb-3.5">
              <h3 className="font-serif text-xl text-[#111111]">
                Tambah Pengguna Baru
              </h3>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#EAEAEA] text-[#787774] hover:bg-[#F7F6F3]"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => void handleCreateUser(e)}
              className="mt-4 space-y-3.5"
            >
              {addError ? (
                <div
                  role="alert"
                  className="rounded-[8px] border border-[#9F2F2D]/15 bg-[#FDEBEC] px-3.5 py-2.5 text-xs text-[#9F2F2D]"
                >
                  {addError}
                </div>
              ) : null}

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#111111]">
                    NIM
                  </label>
                  <input
                    type="text"
                    value={newNim}
                    onChange={(e) => setNewNim(e.target.value)}
                    placeholder="1906341820"
                    className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-xs focus:border-[#111111] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#111111]">
                    Angkatan
                  </label>
                  <input
                    type="number"
                    value={newCohort}
                    onChange={(e) => setNewCohort(e.target.value)}
                    className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-xs focus:border-[#111111] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#111111]">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-xs focus:border-[#111111] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#111111]">
                    Email
                  </label>
                  <input
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-xs focus:border-[#111111] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#111111]">
                    Password Awal
                  </label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-xs focus:border-[#111111] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#111111]">
                    Status Akademik
                  </label>
                  <select
                    value={newAcademicStatus}
                    onChange={(e) =>
                      setNewAcademicStatus(e.target.value as AcademicStatus)
                    }
                    className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-xs focus:border-[#111111] focus:outline-none"
                  >
                    <option value="ALUMNI">Alumni</option>
                    <option value="STUDENT">Mahasiswa</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#111111]">
                    Peran Sistem
                  </label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as UserRole)}
                    className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-xs focus:border-[#111111] focus:outline-none"
                  >
                    <option value="ALUMNI">ALUMNI</option>
                    <option value="ADMIN">ADMIN</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#111111]">
                    Jabatan (Opsional)
                  </label>
                  <input
                    type="text"
                    value={newRoleTitle}
                    onChange={(e) => setNewRoleTitle(e.target.value)}
                    className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-xs focus:border-[#111111] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#111111]">
                    Perusahaan (Opsional)
                  </label>
                  <input
                    type="text"
                    value={newCompany}
                    onChange={(e) => setNewCompany(e.target.value)}
                    className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-xs focus:border-[#111111] focus:outline-none"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-[#2F3437]">
                <input
                  type="checkbox"
                  checked={newVerified}
                  onChange={(e) => setNewVerified(e.target.checked)}
                  className="h-4 w-4 rounded border-[#EAEAEA] accent-[#111111]"
                />
                <span>Tandai langsung sebagai Terverifikasi (VERIFIED)</span>
              </label>

              <div className="flex justify-end gap-2 border-t border-[#EAEAEA] pt-4">
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  className="rounded-[6px] border border-[#EAEAEA] px-4 py-2 text-xs font-medium text-[#2F3437] hover:bg-[#F7F6F3]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={addSubmitting}
                  className="rounded-[6px] bg-[#111111] px-4 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#333333] disabled:opacity-60"
                >
                  {addSubmitting ? "Menyimpan..." : "Simpan User"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Edit User Modal */}
      {editUser ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/25 p-4 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget && !editSubmitting) {
              setEditUser(null);
            }
          }}
        >
          <div className="w-full max-w-lg rounded-[12px] border border-[#EAEAEA] bg-[#FFFFFF] p-6 shadow-[0_2px_8px_rgba(0,0,0,0.04)]">
            <div className="flex items-center justify-between border-b border-[#EAEAEA] pb-3.5">
              <div>
                <h3 className="font-serif text-xl text-[#111111]">
                  Kelola Pengguna
                </h3>
                <p className="font-mono text-[11px] text-[#787774]">
                  NIM {editUser.nim} &middot; {editUser.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditUser(null)}
                className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#EAEAEA] text-[#787774] hover:bg-[#F7F6F3]"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => void handleSaveEdit(e)}
              className="mt-4 space-y-3.5"
            >
              {editError ? (
                <div
                  role="alert"
                  className="rounded-[8px] border border-[#9F2F2D]/15 bg-[#FDEBEC] px-3.5 py-2.5 text-xs text-[#9F2F2D]"
                >
                  {editError}
                </div>
              ) : null}

              <div>
                <label className="block text-xs font-medium text-[#111111]">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-xs focus:border-[#111111] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#111111]">
                    Peran Sistem
                  </label>
                  <select
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value as UserRole)}
                    className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-xs focus:border-[#111111] focus:outline-none"
                  >
                    <option value="ALUMNI">ALUMNI</option>
                    <option value="ADMIN">ADMIN</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#111111]">
                    Status Akademik
                  </label>
                  <select
                    value={editAcademicStatus}
                    onChange={(e) =>
                      setEditAcademicStatus(e.target.value as AcademicStatus)
                    }
                    className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-xs focus:border-[#111111] focus:outline-none"
                  >
                    <option value="ALUMNI">Alumni</option>
                    <option value="STUDENT">Mahasiswa</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#111111]">
                  Status Verifikasi
                </label>
                <select
                  value={editVerificationStatus}
                  onChange={(e) =>
                    setEditVerificationStatus(
                      e.target.value as VerificationStatus,
                    )
                  }
                  className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-xs focus:border-[#111111] focus:outline-none"
                >
                  <option value="VERIFIED">Terverifikasi (VERIFIED)</option>
                  <option value="PENDING_REVIEW">
                    Menunggu Tinjauan (PENDING_REVIEW)
                  </option>
                  <option value="UNVERIFIED">
                    Belum Verifikasi (UNVERIFIED)
                  </option>
                  <option value="REJECTED">Ditolak (REJECTED)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#111111]">
                  Catatan Verifikasi (Opsional)
                </label>
                <input
                  type="text"
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-xs focus:border-[#111111] focus:outline-none"
                />
              </div>

              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-2 text-xs text-[#2F3437]">
                  <input
                    type="checkbox"
                    checked={editIsActive}
                    onChange={(e) => setEditIsActive(e.target.checked)}
                    className="h-4 w-4 rounded border-[#EAEAEA] accent-[#111111]"
                  />
                  <span>Akun aktif (dapat masuk ke forum)</span>
                </label>

                <label className="flex items-center gap-2 text-xs text-[#2F3437]">
                  <input
                    type="checkbox"
                    checked={editUnlockAccount}
                    onChange={(e) => setEditUnlockAccount(e.target.checked)}
                    className="h-4 w-4 rounded border-[#EAEAEA] accent-[#111111]"
                  />
                  <span>
                    Buka kunci akun &amp; reset percobaan gagal login
                  </span>
                </label>
              </div>

              <div className="flex justify-end gap-2 border-t border-[#EAEAEA] pt-4">
                <button
                  type="button"
                  onClick={() => setEditUser(null)}
                  className="rounded-[6px] border border-[#EAEAEA] px-4 py-2 text-xs font-medium text-[#2F3437] hover:bg-[#F7F6F3]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={editSubmitting}
                  className="rounded-[6px] bg-[#111111] px-4 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#333333] disabled:opacity-60"
                >
                  {editSubmitting ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </section>
  );
}
