"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminModal,
  AdminPageHeader,
  AdminPermissionDenied,
  AdminTableSkeleton,
} from "@/components/admin/admin-ui";
import {
  CheckIcon,
  PlusIcon,
  RefreshIcon,
  ShieldCheckIcon,
} from "@/components/home/forum-icons";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import {
  formatDateTimeId,
  getAccountStatusMeta,
  getErrorMessage,
  getRoleMeta,
  unwrapItems,
} from "@/lib/formatters";
import type { AlumniUser, UserRole } from "@/types/forum";

type AdminAssignableRole =
  | "SUPER_ADMIN"
  | "ADMIN_VERIFIKATOR"
  | "ADMIN_OPERATOR"
  | "ADMIN_VIEWER";

const ADMIN_ROLE_OPTIONS: Array<{
  value: AdminAssignableRole;
  label: string;
  summary: string;
}> = [
  {
    value: "SUPER_ADMIN",
    label: "Super Admin",
    summary: "Akses penuh seluruh sistem, RBAC admin, dan audit log.",
  },
  {
    value: "ADMIN_VERIFIKATOR",
    label: "Admin Verifikator",
    summary: "Tinjau pendaftaran 5-status, registri NIM, & pengajuan data.",
  },
  {
    value: "ADMIN_OPERATOR",
    label: "Admin Operator",
    summary: "Kelola data user, konten pengumuman/acara, moderasi, & laporan.",
  },
  {
    value: "ADMIN_VIEWER",
    label: "Admin Viewer",
    summary: "Akses baca seluruh console, analitik, ekspor, & audit log.",
  },
];

const RBAC_MATRIX: Array<{
  permission: string;
  label: string;
  roles: Record<AdminAssignableRole, boolean>;
}> = [
  {
    permission: "registrations.read",
    label: "Lihat antrean pendaftaran & dokumen KTM",
    roles: {
      SUPER_ADMIN: true,
      ADMIN_VERIFIKATOR: true,
      ADMIN_OPERATOR: true,
      ADMIN_VIEWER: true,
    },
  },
  {
    permission: "registrations.review",
    label: "Ubah 5-status pendaftaran & catatan internal",
    roles: {
      SUPER_ADMIN: true,
      ADMIN_VERIFIKATOR: true,
      ADMIN_OPERATOR: false,
      ADMIN_VIEWER: false,
    },
  },
  {
    permission: "users.read",
    label: "Lihat master data alumni & user",
    roles: {
      SUPER_ADMIN: true,
      ADMIN_VERIFIKATOR: true,
      ADMIN_OPERATOR: true,
      ADMIN_VIEWER: true,
    },
  },
  {
    permission: "users.write",
    label: "Edit profil, tambah user, & suspend/nonaktifkan akun",
    roles: {
      SUPER_ADMIN: true,
      ADMIN_VERIFIKATOR: false,
      ADMIN_OPERATOR: true,
      ADMIN_VIEWER: false,
    },
  },
  {
    permission: "users.delete",
    label: "Hapus akun pengguna secara permanen",
    roles: {
      SUPER_ADMIN: true,
      ADMIN_VERIFIKATOR: false,
      ADMIN_OPERATOR: false,
      ADMIN_VIEWER: false,
    },
  },
  {
    permission: "users.role / admins.manage",
    label: "Kelola akun administrator & ubah role RBAC",
    roles: {
      SUPER_ADMIN: true,
      ADMIN_VERIFIKATOR: false,
      ADMIN_OPERATOR: false,
      ADMIN_VIEWER: false,
    },
  },
  {
    permission: "requests.review",
    label: "Setujui/tolak pengajuan perubahan data & koreksi NIM",
    roles: {
      SUPER_ADMIN: true,
      ADMIN_VERIFIKATOR: true,
      ADMIN_OPERATOR: true,
      ADMIN_VIEWER: false,
    },
  },
  {
    permission: "content.manage",
    label: "Kelola pengumuman, kegiatan, RSVP, & moderasi lowongan",
    roles: {
      SUPER_ADMIN: true,
      ADMIN_VERIFIKATOR: false,
      ADMIN_OPERATOR: true,
      ADMIN_VIEWER: false,
    },
  },
  {
    permission: "reports.manage",
    label: "Investigasi & selesaikan laporan pengguna",
    roles: {
      SUPER_ADMIN: true,
      ADMIN_VERIFIKATOR: false,
      ADMIN_OPERATOR: true,
      ADMIN_VIEWER: false,
    },
  },
  {
    permission: "registry.write",
    label: "Tambah & hapus data induk NIM akademik",
    roles: {
      SUPER_ADMIN: true,
      ADMIN_VERIFIKATOR: true,
      ADMIN_OPERATOR: true,
      ADMIN_VIEWER: false,
    },
  },
  {
    permission: "analytics.read",
    label: "Lihat ringkasan eksekutif & analitik periode",
    roles: {
      SUPER_ADMIN: true,
      ADMIN_VERIFIKATOR: true,
      ADMIN_OPERATOR: true,
      ADMIN_VIEWER: true,
    },
  },
  {
    permission: "export.data",
    label: "Ekspor data alumni ke CSV & Excel (.xlsx)",
    roles: {
      SUPER_ADMIN: true,
      ADMIN_VERIFIKATOR: false,
      ADMIN_OPERATOR: true,
      ADMIN_VIEWER: true,
    },
  },
  {
    permission: "audit.read",
    label: "Akses jejak audit aktivitas admin lengkap",
    roles: {
      SUPER_ADMIN: true,
      ADMIN_VERIFIKATOR: false,
      ADMIN_OPERATOR: false,
      ADMIN_VIEWER: true,
    },
  },
];

export default function AdminManagementPage() {
  const { user: currentUser, hasPermission, isLoading: authLoading } =
    useAuth();
  const canManageAdmins = hasPermission("admins.manage");

  const [admins, setAdmins] = useState<AlumniUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  // Create Admin Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    nim: "",
    email: "",
    fullName: "",
    password: "",
    role: "ADMIN_VERIFIKATOR" as AdminAssignableRole,
    roleTitle: "",
  });
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  // Change Role Modal
  const [roleTarget, setRoleTarget] = useState<AlumniUser | null>(null);
  const [nextRole, setNextRole] = useState<UserRole>("ADMIN_VERIFIKATOR");
  const [roleError, setRoleError] = useState<string | null>(null);
  const [savingRole, setSavingRole] = useState(false);

  useEffect(() => {
    if (authLoading || !canManageAdmins) {
      return;
    }

    let cancelled = false;
    apiFetch<AlumniUser[] | { items: AlumniUser[] }>("/api/admin/admins")
      .then((data) => {
        if (cancelled) return;
        setAdmins(unwrapItems<AlumniUser>(data));
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(getErrorMessage(err, "Gagal memuat daftar akun admin."));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, canManageAdmins, reloadTick]);

  const reloadList = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadTick((n) => n + 1);
  }, []);

  async function handleCreateAdmin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!/^\d{8,14}$/.test(form.nim.trim())) {
      setCreateError("NIM/ID Admin harus terdiri dari 8 sampai 14 digit angka.");
      return;
    }
    if (form.password.length < 8) {
      setCreateError("Password minimal 8 karakter.");
      return;
    }

    setCreating(true);
    setCreateError(null);
    try {
      const res = await apiFetch<{ user: AlumniUser }>("/api/admin/admins", {
        method: "POST",
        body: JSON.stringify({
          nim: form.nim.trim(),
          email: form.email.trim(),
          fullName: form.fullName.trim(),
          password: form.password,
          role: form.role,
          roleTitle: form.roleTitle.trim() || null,
        }),
      });
      setAdmins((prev) => [...prev, res.user]);
      setCreateOpen(false);
      setForm({
        nim: "",
        email: "",
        fullName: "",
        password: "",
        role: "ADMIN_VERIFIKATOR",
        roleTitle: "",
      });
    } catch (err) {
      setCreateError(
        getErrorMessage(err, "Gagal membuat akun administrator baru."),
      );
    } finally {
      setCreating(false);
    }
  }

  async function handleUpdateRole(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!roleTarget) return;

    setSavingRole(true);
    setRoleError(null);
    try {
      const res = await apiFetch<{ user: AlumniUser }>(
        `/api/admin/users/${roleTarget.id}/role`,
        {
          method: "PATCH",
          body: JSON.stringify({ role: nextRole }),
        },
      );
      if (res.user.role === "ALUMNI") {
        setAdmins((prev) => prev.filter((a) => a.id !== res.user.id));
      } else {
        setAdmins((prev) =>
          prev.map((a) => (a.id === res.user.id ? res.user : a)),
        );
      }
      setRoleTarget(null);
    } catch (err) {
      setRoleError(getErrorMessage(err, "Gagal mengubah peran admin."));
    } finally {
      setSavingRole(false);
    }
  }

  if (!authLoading && !canManageAdmins) {
    return (
      <AdminPermissionDenied
        title="Halaman Khusus Super Admin"
        message="Manajemen akun administrator dan matriks RBAC hanya dapat diakses oleh pengguna dengan izin admins.manage (Super Admin)."
      />
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <AdminPageHeader
        eyebrow="Role-Based Access Control"
        title="Manajemen Administrator &amp; RBAC"
        description="Kelola daftar operator dan verifikator console admin, tetapkan peran 4-tingkat sesuai tugas, dan tinjau matriks hak akses secara transparan."
        actions={
          <>
            <button
              type="button"
              onClick={reloadList}
              className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 text-xs font-medium text-[#2F3437] hover:bg-[#F7F6F3]"
            >
              <RefreshIcon className="h-3.5 w-3.5" />
              <span>Segarkan</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setCreateError(null);
                setCreateOpen(true);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-[#111111] px-3.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#333333]"
            >
              <PlusIcon className="h-3.5 w-3.5" />
              <span>Tambah Admin</span>
            </button>
          </>
        }
      />

      {/* Admin Accounts Table */}
      <section className="space-y-3">
        <h2 className="font-serif text-lg font-normal text-[#111111]">
          Daftar Akun Administrator ({admins.length})
        </h2>

        {isLoading ? (
          <AdminTableSkeleton rows={4} />
        ) : error ? (
          <AdminErrorState message={error} onRetry={reloadList} />
        ) : admins.length === 0 ? (
          <AdminEmptyState title="Belum ada akun administrator terdaftar" />
        ) : (
          <div className="overflow-hidden rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF]">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#EAEAEA] bg-[#F7F6F3] font-mono text-[10px] uppercase tracking-[0.06em] text-[#787774]">
                    <th className="px-4 py-3 font-medium">Administrator</th>
                    <th className="px-4 py-3 font-medium">Jabatan</th>
                    <th className="px-4 py-3 font-medium">Peran RBAC</th>
                    <th className="px-4 py-3 font-medium">Status Akun</th>
                    <th className="px-4 py-3 font-medium">Login Terakhir</th>
                    <th className="px-4 py-3 text-right font-medium">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAEAEA]">
                  {admins.map((admin) => {
                    const roleMeta = getRoleMeta(admin.role);
                    const accMeta = getAccountStatusMeta(
                      admin.accountStatus,
                      admin.isActive,
                    );
                    const isSelf = admin.id === currentUser?.id;
                    return (
                      <tr
                        key={admin.id}
                        className="transition-colors hover:bg-[#F9F9F8]"
                      >
                        <td className="px-4 py-3">
                          <p className="font-medium text-[#111111]">
                            {admin.fullName}
                            {isSelf ? (
                              <span className="ml-1.5 font-mono text-[10px] text-[#787774]">
                                (Anda)
                              </span>
                            ) : null}
                          </p>
                          <p className="font-mono text-[11px] text-[#787774]">
                            {admin.nim} &middot; {admin.email}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-[#2F3437]">
                          {admin.roleTitle || roleMeta.label}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.04em] ${roleMeta.badgeClass}`}
                          >
                            {roleMeta.label}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.04em] ${accMeta.badgeClass}`}
                          >
                            {accMeta.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-[#787774]">
                          {formatDateTimeId(admin.lastLoginAt)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => {
                              setRoleTarget(admin);
                              setNextRole(admin.role);
                              setRoleError(null);
                            }}
                            className="inline-flex items-center gap-1 rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-2.5 py-1.5 text-[11px] font-medium text-[#111111] hover:bg-[#F7F6F3] disabled:opacity-40"
                          >
                            <ShieldCheckIcon className="h-3.5 w-3.5" />
                            <span>Ubah Role</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* RBAC Matrix */}
      <section className="space-y-3">
        <div>
          <h2 className="font-serif text-lg font-normal text-[#111111]">
            Matriks Hak Akses (RBAC)
          </h2>
          <p className="text-xs text-[#787774]">
            Pemetaan izin granular untuk 4 peran administrator console.
          </p>
        </div>

        <div className="overflow-hidden rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF]">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#EAEAEA] bg-[#F7F6F3] font-mono text-[10px] uppercase tracking-[0.06em] text-[#787774]">
                  <th className="px-4 py-3 font-medium">Izin &amp; Kapabilitas</th>
                  <th className="px-4 py-3 text-center font-medium">
                    Super Admin
                  </th>
                  <th className="px-4 py-3 text-center font-medium">
                    Verifikator
                  </th>
                  <th className="px-4 py-3 text-center font-medium">
                    Operator
                  </th>
                  <th className="px-4 py-3 text-center font-medium">Viewer</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAEAEA]">
                {RBAC_MATRIX.map((row) => (
                  <tr key={row.permission} className="hover:bg-[#F9F9F8]">
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#111111]">{row.label}</p>
                      <p className="font-mono text-[10px] text-[#787774]">
                        {row.permission}
                      </p>
                    </td>
                    {(
                      [
                        "SUPER_ADMIN",
                        "ADMIN_VERIFIKATOR",
                        "ADMIN_OPERATOR",
                        "ADMIN_VIEWER",
                      ] as AdminAssignableRole[]
                    ).map((roleKey) => {
                      const allowed = row.roles[roleKey];
                      return (
                        <td key={roleKey} className="px-4 py-3 text-center">
                          {allowed ? (
                            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#EDF3EC] text-[#346538]">
                              <CheckIcon className="h-3.5 w-3.5" />
                            </span>
                          ) : (
                            <span className="font-mono text-[#CFCFCF]">—</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Create Admin Modal */}
      <AdminModal
        open={createOpen}
        title="Tambah Akun Administrator"
        subtitle="Akun admin langsung aktif dan terverifikasi untuk masuk melalui /admin/login."
        maxWidthClass="max-w-lg"
        onClose={() => {
          if (!creating) setCreateOpen(false);
        }}
      >
        <form
          onSubmit={(e) => void handleCreateAdmin(e)}
          className="space-y-3.5 text-xs"
        >
          {createError ? (
            <div className="rounded-[6px] border border-[#9F2F2D]/20 bg-[#FDEBEC] px-3 py-2 text-[#9F2F2D]">
              {createError}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block font-medium text-[#111111]">
                NIM / ID Pegawai (8-14 digit)
              </label>
              <input
                type="text"
                required
                value={form.nim}
                onChange={(e) =>
                  setForm((p) => ({ ...p, nim: e.target.value }))
                }
                placeholder="9901000001"
                className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 focus:border-[#111111] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-[#111111]">
                Nama Lengkap
              </label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) =>
                  setForm((p) => ({ ...p, fullName: e.target.value }))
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
                value={form.email}
                onChange={(e) =>
                  setForm((p) => ({ ...p, email: e.target.value }))
                }
                placeholder="admin.baru@widyatama.ac.id"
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
                value={form.password}
                onChange={(e) =>
                  setForm((p) => ({ ...p, password: e.target.value }))
                }
                placeholder="Minimal 8 karakter"
                className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 focus:border-[#111111] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium text-[#111111]">
              Peran Administrator
            </label>
            <select
              value={form.role}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  role: e.target.value as AdminAssignableRole,
                }))
              }
              className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 focus:border-[#111111] focus:outline-none"
            >
              {ADMIN_ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label} ({opt.value})
                </option>
              ))}
            </select>
            <p className="mt-1 text-[11px] text-[#787774]">
              {ADMIN_ROLE_OPTIONS.find((o) => o.value === form.role)?.summary}
            </p>
          </div>

          <div>
            <label className="block font-medium text-[#111111]">
              Label Jabatan (Opsional)
            </label>
            <input
              type="text"
              value={form.roleTitle}
              onChange={(e) =>
                setForm((p) => ({ ...p, roleTitle: e.target.value }))
              }
              placeholder="Staf Verifikator Prodi SI"
              className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 focus:border-[#111111] focus:outline-none"
            />
          </div>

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
              {creating ? "Membuat..." : "Buat Akun Admin"}
            </button>
          </div>
        </form>
      </AdminModal>

      {/* Change Role Modal */}
      <AdminModal
        open={Boolean(roleTarget)}
        title="Ubah Peran Administrator"
        subtitle={
          roleTarget ? `${roleTarget.fullName} (${roleTarget.email})` : undefined
        }
        onClose={() => {
          if (!savingRole) setRoleTarget(null);
        }}
      >
        <form
          onSubmit={(e) => void handleUpdateRole(e)}
          className="space-y-4 text-xs"
        >
          {roleError ? (
            <div className="rounded-[6px] border border-[#9F2F2D]/20 bg-[#FDEBEC] px-3 py-2 text-[#9F2F2D]">
              {roleError}
            </div>
          ) : null}

          <div>
            <label className="block font-medium text-[#111111]">
              Pilih Peran Baru
            </label>
            <select
              value={nextRole}
              onChange={(e) => setNextRole(e.target.value as UserRole)}
              className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 focus:border-[#111111] focus:outline-none"
            >
              <option value="SUPER_ADMIN">Super Admin (SUPER_ADMIN)</option>
              <option value="ADMIN_VERIFIKATOR">
                Admin Verifikator (ADMIN_VERIFIKATOR)
              </option>
              <option value="ADMIN_OPERATOR">
                Admin Operator (ADMIN_OPERATOR)
              </option>
              <option value="ADMIN_VIEWER">Admin Viewer (ADMIN_VIEWER)</option>
              <option value="ALUMNI">
                Turunkan ke Anggota Alumni (ALUMNI)
              </option>
            </select>
          </div>

          <div className="flex justify-end gap-2 border-t border-[#EAEAEA] pt-4">
            <button
              type="button"
              onClick={() => setRoleTarget(null)}
              className="rounded-[6px] border border-[#EAEAEA] px-4 py-2 font-medium text-[#2F3437] hover:bg-[#F7F6F3]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingRole}
              className="rounded-[6px] bg-[#111111] px-4 py-2 font-medium text-[#FFFFFF] hover:bg-[#333333] disabled:opacity-50"
            >
              {savingRole ? "Menyimpan..." : "Simpan Peran"}
            </button>
          </div>
        </form>
      </AdminModal>
    </div>
  );
}
