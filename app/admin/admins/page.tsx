"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from "react";
import { useSearchParams } from "next/navigation";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminIconButton,
  AdminModal,
  AdminPageHeader,
  AdminPermissionDenied,
  AdminTableSkeleton,
} from "@/components/admin/admin-ui";
import {
  RolePermissionsMatrix,
  UserRolePermissionsDrawer,
} from "@/components/admin/permission-editor";
import {
  PlusIcon,
  RefreshIcon,
  ShieldCheckIcon,
} from "@/components/home/forum-icons";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/components/ui/toast-provider";
import {
  formatDateTimeId,
  getAccountStatusMeta,
  getErrorMessage,
  getRoleMeta,
  unwrapItems,
} from "@/lib/formatters";
import type { AlumniUser, RbacCatalogResponse } from "@/types/forum";

type AdminAssignableRole =
  | "SUPER_ADMIN"
  | "ADMIN_VERIFIKATOR"
  | "ADMIN_OPERATOR"
  | "ADMIN_VIEWER";

type AdminsTab = "accounts" | "rbac";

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

function AdminsManagementContent() {
  const searchParams = useSearchParams();
  const initialTabParam = searchParams.get("tab");

  const { user: currentUser, hasPermission, isLoading: authLoading } =
    useAuth();
  const toast = useToast();
  const canManageAdmins = hasPermission("admins.manage");
  const canManagePermissions = hasPermission("permissions.manage");
  const canChangeRole = hasPermission("users.role");
  const canAccessPage = canManageAdmins || canManagePermissions;
  const isCurrentSuperAdmin =
    currentUser?.role === "SUPER_ADMIN" || currentUser?.role === "ADMIN";

  const [tabState, setTabState] = useState<AdminsTab>(
    initialTabParam === "rbac" ? "rbac" : "accounts",
  );
  const activeTab: AdminsTab =
    tabState === "accounts" && !canManageAdmins && canManagePermissions
      ? "rbac"
      : tabState;

  // Admin accounts state
  const [admins, setAdmins] = useState<AlumniUser[]>([]);
  const [adminsLoading, setAdminsLoading] = useState(true);
  const [adminsError, setAdminsError] = useState<string | null>(null);
  const [adminsReloadTick, setAdminsReloadTick] = useState(0);

  // RBAC catalog state
  const [catalog, setCatalog] = useState<RbacCatalogResponse | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogReloadTick, setCatalogReloadTick] = useState(0);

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

  // Per-admin Role & Permissions Drawer
  const [drawerTarget, setDrawerTarget] = useState<AlumniUser | null>(null);

  useEffect(() => {
    if (authLoading || !canManageAdmins) {
      return;
    }

    let cancelled = false;
    apiFetch<AlumniUser[] | { items: AlumniUser[] }>("/api/admin/admins")
      .then((data) => {
        if (cancelled) return;
        setAdmins(unwrapItems<AlumniUser>(data));
        setAdminsError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setAdminsError(getErrorMessage(err, "Gagal memuat daftar akun admin."));
      })
      .finally(() => {
        if (!cancelled) setAdminsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, canManageAdmins, adminsReloadTick]);

  useEffect(() => {
    if (authLoading || !canAccessPage) {
      return;
    }

    let cancelled = false;
    apiFetch<RbacCatalogResponse>("/api/admin/rbac/catalog")
      .then((data) => {
        if (cancelled) return;
        setCatalog(data);
        setCatalogError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setCatalogError(
          getErrorMessage(err, "Gagal memuat katalog role dan hak akses."),
        );
      })
      .finally(() => {
        if (!cancelled) setCatalogLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, canAccessPage, catalogReloadTick]);

  const reloadCurrentTab = useCallback(() => {
    if (activeTab === "accounts") {
      setAdminsLoading(true);
      setAdminsError(null);
      setAdminsReloadTick((n) => n + 1);
    } else {
      setCatalogLoading(true);
      setCatalogError(null);
      setCatalogReloadTick((n) => n + 1);
    }
  }, [activeTab]);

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
      toast.success(
        "Akun administrator dibuat",
        `${res.user.fullName} ditambahkan sebagai ${getRoleMeta(res.user.role).label}.`,
      );
      setForm({
        nim: "",
        email: "",
        fullName: "",
        password: "",
        role: "ADMIN_VERIFIKATOR",
        roleTitle: "",
      });
    } catch (err) {
      const msg = getErrorMessage(
        err,
        "Gagal membuat akun administrator baru.",
      );
      setCreateError(msg);
      toast.error("Gagal membuat akun admin", msg);
    } finally {
      setCreating(false);
    }
  }

  if (!authLoading && !canAccessPage) {
    return (
      <AdminPermissionDenied
        title="Halaman Manajemen Admin &amp; RBAC Terbatas"
        message="Halaman ini memerlukan izin admins.manage atau permissions.manage."
      />
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <AdminPageHeader
        eyebrow="Role-Based Access Control"
        title="Admin &amp; Manajemen Hak Akses"
        description="Kelola akun administrator, atur izin default setiap peran pada matriks RBAC, dan berikan penyesuaian izin per pengguna secara granular."
        actions={
          <>
            <AdminIconButton
              size="md"
              onClick={reloadCurrentTab}
              label="Segarkan data"
              icon={<RefreshIcon className="h-3.5 w-3.5" />}
            />
            {canManageAdmins && activeTab === "accounts" ? (
              <button
                type="button"
                onClick={() => {
                  setCreateError(null);
                  setCreateOpen(true);
                }}
                className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-[6px] bg-[#111111] px-3.5 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#333333]"
              >
                <PlusIcon className="h-3.5 w-3.5 shrink-0" />
                <span>Tambah Admin</span>
              </button>
            ) : null}
          </>
        }
      />

      {/* Sub-tabs */}
      <div
        role="tablist"
        aria-label="Submenu manajemen admin dan RBAC"
        className="inline-flex flex-wrap gap-1 rounded-[8px] border border-[#EAEAEA] bg-[#F7F6F3] p-1"
      >
        {canManageAdmins ? (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "accounts"}
            onClick={() => setTabState("accounts")}
            className={`rounded-[6px] px-4 py-2 text-xs font-medium transition-colors ${
              activeTab === "accounts"
                ? "bg-[#FFFFFF] text-[#111111]"
                : "text-[#787774] hover:text-[#111111]"
            }`}
          >
            Akun Administrator
          </button>
        ) : null}

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "rbac"}
          onClick={() => setTabState("rbac")}
          className={`rounded-[6px] px-4 py-2 text-xs font-medium transition-colors ${
            activeTab === "rbac"
              ? "bg-[#FFFFFF] text-[#111111]"
              : "text-[#787774] hover:text-[#111111]"
          }`}
        >
          Role &amp; Matriks Permissions
        </button>
      </div>

      {/* TAB 1: ADMIN ACCOUNTS */}
      {activeTab === "accounts" && canManageAdmins ? (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-normal text-[#111111]">
              Daftar Akun Administrator ({admins.length})
            </h2>
          </div>

          {adminsLoading ? (
            <AdminTableSkeleton rows={4} />
          ) : adminsError ? (
            <AdminErrorState message={adminsError} onRetry={reloadCurrentTab} />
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
                      <th className="px-4 py-3 font-medium">
                        Peran &amp; Hak Akses
                      </th>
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
                      const targetIsSuperAdmin =
                        admin.role === "SUPER_ADMIN" || admin.role === "ADMIN";
                      const canEditThisAdmin =
                        (canChangeRole || canManagePermissions) &&
                        !isSelf &&
                        (!targetIsSuperAdmin || isCurrentSuperAdmin);
                      const permCount = admin.permissions?.length;
                      const overrideCount = admin.overrideCount ?? 0;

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
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.04em] ${roleMeta.badgeClass}`}
                              >
                                {roleMeta.label}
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
                              className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.04em] ${accMeta.badgeClass}`}
                            >
                              {accMeta.label}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono text-[11px] text-[#787774]">
                            {formatDateTimeId(admin.lastLoginAt)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <AdminIconButton
                              tone="info"
                              disabled={!canEditThisAdmin}
                              onClick={() => setDrawerTarget(admin)}
                              label={
                                isSelf
                                  ? "Tidak dapat mengubah izin akun sendiri"
                                  : !canEditThisAdmin
                                    ? "Peran terkunci untuk akun Anda"
                                    : "Atur Role & Permissions"
                              }
                              icon={<ShieldCheckIcon className="h-3.5 w-3.5" />}
                            />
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
      ) : null}

      {/* TAB 2: LIVE ROLE & PERMISSIONS MATRIX */}
      {activeTab === "rbac" ? (
        <section className="space-y-4">
          <div>
            <h2 className="font-serif text-lg font-normal text-[#111111]">
              Matriks Hak Akses Role (Live Database)
            </h2>
            <p className="text-xs text-[#787774]">
              Atur hak akses bawaan per peran di seluruh konsol admin dan portal
              komunitas alumni.
            </p>
          </div>

          {!canManagePermissions ? (
            <div className="rounded-[8px] border border-[#EAEAEA] bg-[#F7F6F3] px-4 py-2.5 text-xs text-[#787774]">
              Mode baca saja: Diperlukan izin{" "}
              <span className="font-mono">permissions.manage</span> untuk
              mengubah konfigurasi hak akses peran.
            </div>
          ) : null}

          {catalogLoading ? (
            <AdminTableSkeleton rows={8} />
          ) : catalogError ? (
            <AdminErrorState
              message={catalogError}
              onRetry={reloadCurrentTab}
            />
          ) : catalog ? (
            <RolePermissionsMatrix
              catalog={catalog}
              onCatalogUpdated={(nextCatalog) => {
                setCatalog(nextCatalog);
              }}
            />
          ) : null}
        </section>
      ) : null}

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
              {ADMIN_ROLE_OPTIONS.filter(
                (opt) => opt.value !== "SUPER_ADMIN" || isCurrentSuperAdmin,
              ).map((opt) => (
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

      {/* Role & Permissions Slide-over Drawer */}
      <UserRolePermissionsDrawer
        open={Boolean(drawerTarget)}
        targetUser={drawerTarget}
        currentUser={currentUser}
        catalog={catalog}
        onClose={() => setDrawerTarget(null)}
        onSaved={(updatedUser) => {
          if (updatedUser) {
            if (updatedUser.role === "ALUMNI") {
              setAdmins((prev) => prev.filter((a) => a.id !== updatedUser.id));
            } else {
              setAdmins((prev) =>
                prev.map((a) => (a.id === updatedUser.id ? updatedUser : a)),
              );
            }
          } else {
            setAdminsLoading(true);
            setAdminsReloadTick((n) => n + 1);
          }
        }}
      />
    </div>
  );
}

export default function AdminManagementPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl space-y-6">
          <AdminTableSkeleton rows={6} />
        </div>
      }
    >
      <AdminsManagementContent />
    </Suspense>
  );
}
