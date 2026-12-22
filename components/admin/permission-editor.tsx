"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import {
  ADMIN_CONTROL_CLASS,
  AdminErrorState,
  AdminSelect,
  AdminSlideOver,
  AdminStatusDot,
  AdminTooltip,
} from "@/components/admin/admin-ui";
import {
  CheckIcon,
  LockIcon,
  RefreshIcon,
  SearchIcon,
} from "@/components/home/forum-icons";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/components/ui/toast-provider";
import { getErrorMessage, getRoleMeta } from "@/lib/formatters";
import type {
  AlumniUser,
  PermissionCatalogItem,
  PermissionEffect,
  RbacCatalogResponse,
  RbacRoleSummary,
  UserPermissionsDetail,
  UserRole,
} from "@/types/forum";

type ScopeFilter = "ALL" | "ADMIN" | "COMMUNITY";

const ROLE_ORDER: UserRole[] = [
  "SUPER_ADMIN",
  "ADMIN_VERIFIKATOR",
  "ADMIN_OPERATOR",
  "ADMIN_VIEWER",
  "ALUMNI",
];

const PRIVILEGED_PERMISSION_KEYS = new Set([
  "admins.manage",
  "permissions.manage",
  "users.role",
]);

const FALLBACK_ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  SUPER_ADMIN:
    "Akses penuh ke seluruh fitur console admin, manajemen role/izin, dan komunitas.",
  ADMIN: "Peran administrator penuh (setara Super Admin).",
  ADMIN_VERIFIKATOR:
    "Fokus meninjau pendaftaran alumni, verifikasi berkas KTM, dan data induk akademik.",
  ADMIN_OPERATOR:
    "Mengelola akun pengguna, konten komunitas, moderasi lowongan, laporan, dan ekspor data.",
  ADMIN_VIEWER:
    "Akses baca statistik, analitik, ekspor laporan, dan audit log tanpa hak ubah data.",
  ALUMNI:
    "Anggota komunitas yang dapat mengakses forum, direktori, lowongan, dan agenda setelah terverifikasi.",
};

function groupPermissionsByCategory(
  items: PermissionCatalogItem[],
): Array<{ group: string; items: PermissionCatalogItem[] }> {
  const map = new Map<string, PermissionCatalogItem[]>();
  for (const item of items) {
    const existing = map.get(item.group);
    if (existing) {
      existing.push(item);
    } else {
      map.set(item.group, [item]);
    }
  }
  return Array.from(map.entries()).map(([group, groupItems]) => ({
    group,
    items: groupItems,
  }));
}

function areSetsEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const setB = new Set(b);
  return a.every((item) => setB.has(item));
}

function DrawerSlideOver({
  targetUser,
  currentUser,
  initialCatalog,
  onClose,
  onSaved,
}: {
  targetUser: AlumniUser;
  currentUser: AlumniUser | null;
  initialCatalog?: RbacCatalogResponse | null;
  onClose: () => void;
  onSaved?: (updatedUser?: AlumniUser) => void;
}) {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const canChangeRole = hasPermission("users.role");
  const canManagePermissions = hasPermission("permissions.manage");
  const isCurrentSuperAdmin =
    currentUser?.role === "SUPER_ADMIN" || currentUser?.role === "ADMIN";
  const isSelf = currentUser?.id === targetUser.id;
  const isTargetSuperAdmin =
    targetUser.role === "SUPER_ADMIN" || targetUser.role === "ADMIN";

  const [catalog, setCatalog] = useState<RbacCatalogResponse | null>(
    initialCatalog ?? null,
  );
  const [detail, setDetail] = useState<UserPermissionsDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  // Role form state
  const [selectedRole, setSelectedRole] = useState<UserRole>(targetUser.role);
  const [clearOverridesOnRoleChange, setClearOverridesOnRoleChange] =
    useState(false);
  const [savingRole, setSavingRole] = useState(false);
  const [roleFeedback, setRoleFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Override editor state: map of permission -> effect ("GRANT" | "REVOKE")
  const [draftOverrides, setDraftOverrides] = useState<
    Record<string, PermissionEffect>
  >({});
  const [savedOverrides, setSavedOverrides] = useState<
    Record<string, PermissionEffect>
  >({});
  const [overrideReason, setOverrideReason] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>("ALL");
  const [savingPerms, setSavingPerms] = useState(false);
  const [permsFeedback, setPermsFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;

    const catalogPromise = initialCatalog
      ? Promise.resolve(initialCatalog)
      : apiFetch<RbacCatalogResponse>("/api/admin/rbac/catalog");

    const detailPromise = apiFetch<UserPermissionsDetail>(
      `/api/admin/users/${targetUser.id}/permissions`,
    );

    Promise.all([catalogPromise, detailPromise])
      .then(([resolvedCatalog, resolvedDetail]) => {
        if (cancelled) return;
        setCatalog(resolvedCatalog);
        setDetail(resolvedDetail);
        setSelectedRole(resolvedDetail.role);

        const initialMap: Record<string, PermissionEffect> = {};
        for (const ov of resolvedDetail.overrides ?? []) {
          initialMap[ov.permission] = ov.effect;
        }
        setDraftOverrides(initialMap);
        setSavedOverrides(initialMap);
        setLoadError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(
          getErrorMessage(err, "Gagal memuat konfigurasi role & izin pengguna."),
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [targetUser.id, initialCatalog, reloadTick]);

  const rolePermissionSet = useMemo(
    () => new Set(detail?.rolePermissions ?? []),
    [detail?.rolePermissions],
  );

  const effectivePermissionSet = useMemo(() => {
    if (!detail) return new Set<string>();
    if (detail.isSuperAdmin) {
      return new Set(catalog?.permissions.map((p) => p.key) ?? detail.effectivePermissions);
    }
    const next = new Set(detail.rolePermissions);
    for (const [perm, effect] of Object.entries(draftOverrides)) {
      if (effect === "GRANT") next.add(perm);
      else if (effect === "REVOKE") next.delete(perm);
    }
    return next;
  }, [detail, catalog?.permissions, draftOverrides]);

  const grantCount = useMemo(
    () =>
      Object.values(draftOverrides).filter((eff) => eff === "GRANT").length,
    [draftOverrides],
  );

  const revokeCount = useMemo(
    () =>
      Object.values(draftOverrides).filter((eff) => eff === "REVOKE").length,
    [draftOverrides],
  );

  const dirtyCount = useMemo(() => {
    const allKeys = new Set([
      ...Object.keys(draftOverrides),
      ...Object.keys(savedOverrides),
    ]);
    let changes = 0;
    for (const k of allKeys) {
      if (draftOverrides[k] !== savedOverrides[k]) changes += 1;
    }
    return changes;
  }, [draftOverrides, savedOverrides]);

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = (catalog?.permissions ?? []).filter((item) => {
      if (scopeFilter !== "ALL" && item.scope !== scopeFilter) return false;
      if (!q) return true;
      return (
        item.label.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.key.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q)
      );
    });
    return groupPermissionsByCategory(filtered);
  }, [catalog?.permissions, searchQuery, scopeFilter]);

  const assignableRoles = useMemo(() => {
    const base: UserRole[] = [
      "ALUMNI",
      "ADMIN_VIEWER",
      "ADMIN_OPERATOR",
      "ADMIN_VERIFIKATOR",
    ];
    if (isCurrentSuperAdmin) {
      base.push("SUPER_ADMIN");
    }
    return base;
  }, [isCurrentSuperAdmin]);

  async function handleSaveRole() {
    if (!canChangeRole || isSelf) return;
    setSavingRole(true);
    setRoleFeedback(null);
    try {
      const res = await apiFetch<{ user: AlumniUser }>(
        `/api/admin/users/${targetUser.id}/role`,
        {
          method: "PATCH",
          body: JSON.stringify({
            role: selectedRole,
            clearOverrides: clearOverridesOnRoleChange,
          }),
        },
      );
      const msg = `Role berhasil diperbarui menjadi ${getRoleMeta(res.user.role).label}.`;
      setRoleFeedback({
        type: "success",
        text: msg,
      });
      toast.success("Peran pengguna diperbarui", `${targetUser.fullName} kini berperan sebagai ${getRoleMeta(res.user.role).label}.`);
      setIsLoading(true);
      setReloadTick((n) => n + 1);
      onSaved?.(res.user);
    } catch (err) {
      const msg = getErrorMessage(err, "Gagal memperbarui role pengguna.");
      setRoleFeedback({
        type: "error",
        text: msg,
      });
      toast.error("Gagal memperbarui peran", msg);
    } finally {
      setSavingRole(false);
    }
  }

  async function handleSavePermissions() {
    if (!canManagePermissions || !detail || detail.isSuperAdmin) return;
    setSavingPerms(true);
    setPermsFeedback(null);
    try {
      const trimmedReason = overrideReason.trim() || null;
      const overridesPayload = Object.entries(draftOverrides).map(
        ([permission, effect]) => ({
          permission,
          effect,
          reason: trimmedReason,
        }),
      );

      const res = await apiFetch<UserPermissionsDetail & { user?: AlumniUser }>(
        `/api/admin/users/${targetUser.id}/permissions`,
        {
          method: "PUT",
          body: JSON.stringify({ overrides: overridesPayload }),
        },
      );

      const nextMap: Record<string, PermissionEffect> = {};
      for (const ov of res.overrides ?? []) {
        nextMap[ov.permission] = ov.effect;
      }
      setDetail(res);
      setDraftOverrides(nextMap);
      setSavedOverrides(nextMap);
      setOverrideReason("");
      const msg = `Penyesuaian hak akses disimpan (${res.effectivePermissions.length} izin aktif).`;
      setPermsFeedback({
        type: "success",
        text: msg,
      });
      toast.success("Hak akses pengguna disimpan", `${targetUser.fullName} memiliki ${res.effectivePermissions.length} izin aktif.`);
      onSaved?.(res.user);
    } catch (err) {
      const msg = getErrorMessage(err, "Gagal menyimpan penyesuaian izin pengguna.");
      setPermsFeedback({
        type: "error",
        text: msg,
      });
      toast.error("Gagal menyimpan izin pengguna", msg);
    } finally {
      setSavingPerms(false);
    }
  }

  function setOverrideMode(permission: string, mode: "DEFAULT" | PermissionEffect) {
    setPermsFeedback(null);
    setDraftOverrides((prev) => {
      const next = { ...prev };
      if (mode === "DEFAULT") {
        delete next[permission];
      } else {
        next[permission] = mode;
      }
      return next;
    });
  }

  if (isLoading && !detail) {
    return (
      <div className="space-y-4">
        <div className="h-28 animate-pulse rounded-[10px] bg-[#F7F6F3]" />
        <div className="h-20 animate-pulse rounded-[10px] bg-[#F7F6F3]" />
        <div className="h-64 animate-pulse rounded-[10px] bg-[#F7F6F3]" />
      </div>
    );
  }

  if (loadError) {
    return (
      <AdminErrorState
        message={loadError}
        onRetry={() => {
          setIsLoading(true);
          setLoadError(null);
          setReloadTick((n) => n + 1);
        }}
      />
    );
  }

  const selectedRoleSummary = catalog?.roles.find(
    (r) => r.role === selectedRole,
  );
  const selectedRoleDescription =
    selectedRoleSummary?.description ??
    FALLBACK_ROLE_DESCRIPTIONS[selectedRole] ??
    "";

  const roleCannotBeEdited =
    isSelf || (isTargetSuperAdmin && !isCurrentSuperAdmin);

  const showPermissionsFooter =
    !isLoading &&
    !loadError &&
    Boolean(canManagePermissions && detail && !detail.isSuperAdmin);

  const drawerFooter = showPermissionsFooter ? (
    <div className="space-y-2.5">
      <input
        type="text"
        value={overrideReason}
        onChange={(e) => setOverrideReason(e.target.value)}
        placeholder="Alasan penyesuaian hak akses untuk audit log (opsional)..."
        className={`${ADMIN_CONTROL_CLASS} w-full`}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[11px] tabular-nums text-[#6B6A66]">
          {dirtyCount > 0
            ? `${dirtyCount} perubahan belum disimpan`
            : "Semua perubahan sinkron"}
        </span>
        <button
          type="button"
          disabled={savingPerms || dirtyCount === 0}
          onClick={() => void handleSavePermissions()}
          className="inline-flex h-9 items-center whitespace-nowrap rounded-[6px] bg-[#111111] px-4 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#2A2A28] disabled:opacity-40"
        >
          {savingPerms ? "Menyimpan..." : "Simpan Permissions"}
        </button>
      </div>
    </div>
  ) : undefined;

  return (
    <AdminSlideOver
      open
      title={`Role & Hak Akses: ${targetUser.fullName}`}
      subtitle={`NIM ${targetUser.nim} · ${targetUser.email}`}
      onClose={onClose}
      footer={drawerFooter}
    >
      {isLoading && !detail ? (
        <div className="space-y-4">
          <div className="h-28 animate-pulse rounded-[10px] bg-[#F5F5F3]" />
          <div className="h-20 animate-pulse rounded-[10px] bg-[#F5F5F3]" />
          <div className="h-64 animate-pulse rounded-[10px] bg-[#F5F5F3]" />
        </div>
      ) : loadError ? (
        <AdminErrorState
          message={loadError}
          onRetry={() => {
            setIsLoading(true);
            setLoadError(null);
            setReloadTick((n) => n + 1);
          }}
        />
      ) : (
        <div className="space-y-6 text-xs">
          {/* Role Management Section */}
          {canChangeRole ? (
            <section className="rounded-[10px] border border-[#E6E5E0] bg-[#FBFBFA] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-sans text-xs font-semibold text-[#111111]">
                    Peran Utama (Role)
                  </p>
                  <p className="mt-0.5 text-xs text-[#6B6A66]">
                    Menentukan kumpulan izin dasar pengguna sebelum override
                    khusus.
                  </p>
                </div>
                <span
                  className={`inline-flex items-center whitespace-nowrap rounded-[5px] px-2 py-0.5 text-[11px] font-medium ${getRoleMeta(detail?.role ?? targetUser.role).badgeClass}`}
                >
                  {getRoleMeta(detail?.role ?? targetUser.role).label}
                </span>
              </div>

              {roleFeedback ? (
                <div
                  className={`mt-3 rounded-[6px] border px-3 py-2 text-xs ${
                    roleFeedback.type === "success"
                      ? "border-[#346538]/20 bg-[#EDF3EC] text-[#346538]"
                      : "border-[#9F2F2D]/20 bg-[#FDEBEC] text-[#9F2F2D]"
                  }`}
                >
                  {roleFeedback.text}
                </div>
              ) : null}

              {roleCannotBeEdited ? (
                <p className="mt-3 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 py-2 text-[11px] text-[#6B6A66]">
                  {isSelf
                    ? "Anda tidak dapat mengubah peran akun Anda sendiri."
                    : "Hanya Super Admin yang dapat mengubah peran akun Super Admin."}
                </p>
              ) : (
                <div className="mt-3 space-y-3">
                  <div>
                    <label
                      htmlFor="drawer-user-role"
                      className="block font-medium text-[#111111]"
                    >
                      Pilih Peran
                    </label>
                    <AdminSelect
                      id="drawer-user-role"
                      className="mt-1"
                      value={selectedRole}
                      onChange={(e) => {
                        setSelectedRole(e.target.value as UserRole);
                        setRoleFeedback(null);
                      }}
                    >
                      {assignableRoles.map((r) => (
                        <option key={r} value={r}>
                          {getRoleMeta(r).label} ({r})
                        </option>
                      ))}
                    </AdminSelect>
                    {selectedRoleDescription ? (
                      <p className="mt-1.5 text-[11px] text-[#6B6A66]">
                        {selectedRoleDescription}
                      </p>
                    ) : null}
                  </div>

                  <label className="flex items-center gap-2 text-[11px] text-[#2F3437]">
                    <input
                      type="checkbox"
                      checked={clearOverridesOnRoleChange}
                      onChange={(e) =>
                        setClearOverridesOnRoleChange(e.target.checked)
                      }
                    />
                    <span>
                      Reset penyesuaian (override) permission saat mengganti
                      role
                    </span>
                  </label>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={savingRole}
                      onClick={() => void handleSaveRole()}
                      className="inline-flex h-9 items-center whitespace-nowrap rounded-[6px] bg-[#111111] px-3.5 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#2A2A28] disabled:opacity-50"
                    >
                      {savingRole ? "Menyimpan Role..." : "Simpan Role"}
                    </button>
                  </div>
                </div>
              )}
            </section>
          ) : null}

          {/* Per-User Permission Overrides Section */}
          {canManagePermissions && detail ? (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-sans text-xs font-semibold text-[#111111]">
                    Penyesuaian Hak Akses Per Pengguna
                  </p>
                  <p className="mt-0.5 text-xs text-[#6B6A66]">
                    Tambahkan atau cabut izin spesifik tanpa mengubah role
                    utama.
                  </p>
                </div>
                {!detail.isSuperAdmin &&
                Object.keys(draftOverrides).length > 0 ? (
                  <AdminTooltip label="Hapus semua override khusus dan ikuti izin bawaan role">
                    <button
                      type="button"
                      onClick={() => {
                        setDraftOverrides({});
                        setPermsFeedback(null);
                      }}
                      className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-2.5 font-mono text-[11px] text-[#2F3437] transition-colors hover:bg-[#F5F5F3]"
                    >
                      <RefreshIcon className="h-3 w-3 shrink-0" />
                      <span>Reset ke Default Role</span>
                    </button>
                  </AdminTooltip>
                ) : null}
              </div>

              {/* Clean Hairline Summary Strip */}
              <div className="grid grid-cols-2 divide-y divide-[#EFEFED] overflow-hidden rounded-[8px] border border-[#E6E5E0] bg-[#FFFFFF] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                <div className="px-3 py-2.5">
                  <p className="text-[11px] text-[#6B6A66]">Dari Role</p>
                  <p className="mt-0.5 font-sans text-base font-semibold tabular-nums text-[#111111]">
                    {rolePermissionSet.size}
                  </p>
                </div>
                <div className="px-3 py-2.5">
                  <p className="flex items-center gap-1.5 text-[11px] text-[#6B6A66]">
                    {grantCount > 0 ? (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#16A34A]" />
                    ) : null}
                    <span>Diizinkan</span>
                  </p>
                  <p className="mt-0.5 font-sans text-base font-semibold tabular-nums text-[#111111]">
                    +{grantCount}
                  </p>
                </div>
                <div className="px-3 py-2.5">
                  <p className="flex items-center gap-1.5 text-[11px] text-[#6B6A66]">
                    {revokeCount > 0 ? (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#DC2626]" />
                    ) : null}
                    <span>Dicabut</span>
                  </p>
                  <p className="mt-0.5 font-sans text-base font-semibold tabular-nums text-[#111111]">
                    -{revokeCount}
                  </p>
                </div>
                <div className="px-3 py-2.5">
                  <p className="flex items-center gap-1.5 text-[11px] text-[#6B6A66]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#111111]" />
                    <span>Total Aktif</span>
                  </p>
                  <p className="mt-0.5 font-sans text-base font-semibold tabular-nums text-[#111111]">
                    {effectivePermissionSet.size}
                  </p>
                </div>
              </div>

              {detail.isSuperAdmin ? (
                <div className="flex items-start gap-2.5 rounded-[8px] border border-[#E6E5E0] bg-[#F5F5F3] px-3.5 py-3 text-xs text-[#2F3437]">
                  <LockIcon className="mt-0.5 h-4 w-4 shrink-0" />
                  <p>
                    Akun <strong>Super Admin</strong> memiliki seluruh hak akses
                    sistem yang dikunci secara permanen untuk mencegah lockout
                    administratif.
                  </p>
                </div>
              ) : (
                <>
                  {/* Filter & Search */}
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <div className="relative flex-1">
                      <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B6A66]" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Cari nama izin atau key (mis. threads.create)..."
                        className={`${ADMIN_CONTROL_CLASS} w-full pl-9`}
                      />
                    </div>
                    <div className="inline-flex h-9 shrink-0 items-center self-start rounded-[6px] border border-[#E6E5E0] bg-[#F5F5F3] p-0.5 sm:self-auto">
                      {(
                        [
                          { value: "ALL", label: "Semua" },
                          { value: "ADMIN", label: "Admin" },
                          { value: "COMMUNITY", label: "Komunitas" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setScopeFilter(opt.value)}
                          className={`inline-flex h-full items-center whitespace-nowrap rounded-[5px] px-2.5 text-[11px] font-medium transition-colors ${
                            scopeFilter === opt.value
                              ? "bg-[#FFFFFF] text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                              : "text-[#6B6A66] hover:text-[#111111]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {permsFeedback ? (
                    <div
                      className={`rounded-[6px] border px-3 py-2 text-xs ${
                        permsFeedback.type === "success"
                          ? "border-[#346538]/20 bg-[#EDF3EC] text-[#346538]"
                          : "border-[#9F2F2D]/20 bg-[#FDEBEC] text-[#9F2F2D]"
                      }`}
                    >
                      {permsFeedback.text}
                    </div>
                  ) : null}

                  {/* Grouped Permissions */}
                  <div className="space-y-4">
                    {filteredGroups.length === 0 ? (
                      <p className="rounded-[8px] border border-[#E6E5E0] p-4 text-center text-xs text-[#6B6A66]">
                        Tidak ada izin yang cocok dengan filter pencarian.
                      </p>
                    ) : (
                      filteredGroups.map((grp) => (
                        <div
                          key={grp.group}
                          className="overflow-hidden rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF]"
                        >
                          <div className="border-b border-[#E6E5E0] bg-[#F5F5F3] px-3.5 py-2">
                            <p className="font-sans text-[11px] font-semibold text-[#5C5C58]">
                              {grp.group}
                            </p>
                          </div>
                          <div className="divide-y divide-[#EFEFED]">
                            {grp.items.map((item) => {
                              const roleHas = rolePermissionSet.has(item.key);
                              const overrideEffect = draftOverrides[item.key];
                              const isEffective = effectivePermissionSet.has(
                                item.key,
                              );
                              const restrictedControl =
                                !isCurrentSuperAdmin &&
                                PRIVILEGED_PERMISSION_KEYS.has(item.key);

                              return (
                                <div
                                  key={item.key}
                                  className="flex flex-col justify-between gap-3 px-3.5 py-3 sm:flex-row sm:items-center"
                                >
                                  <div className="min-w-0 space-y-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="font-medium text-[#111111]">
                                        {item.label}
                                      </span>
                                      <AdminStatusDot
                                        label={
                                          isEffective ? "Aktif" : "Nonaktif"
                                        }
                                        dotClass={
                                          isEffective
                                            ? "bg-[#16A34A]"
                                            : "bg-[#9CA3AF]"
                                        }
                                        muted={!isEffective}
                                      />
                                      {overrideEffect === "GRANT" ? (
                                        <span className="rounded-[5px] border border-[#111111]/15 bg-[#111111]/[0.05] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#111111] dark:border-[#F3F3F0]/20 dark:bg-[#F3F3F0]/10">
                                          +Khusus
                                        </span>
                                      ) : overrideEffect === "REVOKE" ? (
                                        <span className="rounded-[5px] border border-[#DC2626]/20 bg-[#FDEBEC] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#9F2F2D]">
                                          -Dicabut
                                        </span>
                                      ) : null}
                                    </div>
                                    <p className="min-w-0 break-words [overflow-wrap:anywhere] text-[11px] leading-snug text-[#6B6A66]">
                                      {item.description}
                                    </p>
                                    <p className="break-all font-mono text-[10px] text-[#9A9994]">
                                      {item.key}
                                    </p>
                                  </div>

                                  {/* 3-State Segmented Control */}
                                  <div
                                    role="group"
                                    aria-label={`Atur izin ${item.label}`}
                                    className="inline-flex shrink-0 self-start rounded-[6px] border border-[#E6E5E0] bg-[#F5F5F3] p-0.5 sm:self-center"
                                  >
                                    <button
                                      type="button"
                                      disabled={restrictedControl}
                                      onClick={() =>
                                        setOverrideMode(item.key, "DEFAULT")
                                      }
                                      className={`whitespace-nowrap rounded-[5px] px-2 py-1 text-[10px] font-medium transition-colors disabled:opacity-40 ${
                                        !overrideEffect
                                          ? "bg-[#FFFFFF] text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                                          : "text-[#6B6A66] hover:text-[#111111]"
                                      }`}
                                    >
                                      Default ({roleHas ? "Ya" : "Tidak"})
                                    </button>
                                    <button
                                      type="button"
                                      disabled={restrictedControl}
                                      onClick={() =>
                                        setOverrideMode(item.key, "GRANT")
                                      }
                                      className={`whitespace-nowrap rounded-[5px] px-2 py-1 text-[10px] font-medium transition-colors disabled:opacity-40 ${
                                        overrideEffect === "GRANT"
                                          ? "bg-[#111111] text-[#FFFFFF]"
                                          : "text-[#6B6A66] hover:text-[#111111]"
                                      }`}
                                    >
                                      Izinkan
                                    </button>
                                    <button
                                      type="button"
                                      disabled={restrictedControl}
                                      onClick={() =>
                                        setOverrideMode(item.key, "REVOKE")
                                      }
                                      className={`whitespace-nowrap rounded-[5px] px-2 py-1 text-[10px] font-medium transition-colors disabled:opacity-40 ${
                                        overrideEffect === "REVOKE"
                                          ? "bg-[#DC2626] text-[#FFFFFF]"
                                          : "text-[#6B6A66] hover:text-[#111111]"
                                      }`}
                                    >
                                      Cabut
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </>
              )}
            </section>
          ) : null}
        </div>
      )}
    </AdminSlideOver>
  );
}

export function UserRolePermissionsDrawer({
  open,
  targetUser,
  currentUser,
  catalog,
  onClose,
  onSaved,
}: {
  open: boolean;
  targetUser: AlumniUser | null;
  currentUser: AlumniUser | null;
  catalog?: RbacCatalogResponse | null;
  onClose: () => void;
  onSaved?: (updatedUser?: AlumniUser) => void;
}) {
  if (!open || !targetUser) return null;

  return (
    <DrawerSlideOver
      key={targetUser.id}
      targetUser={targetUser}
      currentUser={currentUser}
      initialCatalog={catalog}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}

export function RolePermissionsMatrix({
  catalog,
  onCatalogUpdated,
}: {
  catalog: RbacCatalogResponse;
  onCatalogUpdated?: (nextCatalog: RbacCatalogResponse) => void;
}) {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const canManagePermissions = hasPermission("permissions.manage");

  const orderedRoles = useMemo(() => {
    const byKey = new Map<UserRole, RbacRoleSummary>();
    for (const roleSummary of catalog.roles) {
      byKey.set(roleSummary.role, roleSummary);
    }
    const ordered = ROLE_ORDER.map((r) => byKey.get(r)).filter(
      (r): r is RbacRoleSummary => Boolean(r),
    );
    return ordered.length > 0 ? ordered : catalog.roles;
  }, [catalog.roles]);

  const [draftRolePerms, setDraftRolePerms] = useState<Record<string, string[]>>(
    {},
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>("ALL");
  const [savingRole, setSavingRole] = useState<string | null>(null);
  const [confirmResetRole, setConfirmResetRole] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const items = catalog.permissions.filter((item) => {
      if (scopeFilter !== "ALL" && item.scope !== scopeFilter) return false;
      if (!q) return true;
      return (
        item.label.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.key.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q)
      );
    });
    return groupPermissionsByCategory(items);
  }, [catalog.permissions, searchQuery, scopeFilter]);

  function togglePermission(role: UserRole, permissionKey: string) {
    if (!canManagePermissions) return;
    setFeedback(null);
    setConfirmResetRole(null);
    setDraftRolePerms((prev) => {
      const basePerms =
        prev[role] ??
        catalog.roles.find((r) => r.role === role)?.permissions ??
        [];
      const current = new Set(basePerms);
      if (current.has(permissionKey)) {
        current.delete(permissionKey);
      } else {
        current.add(permissionKey);
      }
      return {
        ...prev,
        [role]: Array.from(current),
      };
    });
  }

  async function handleSaveRolePermissions(roleSummary: RbacRoleSummary) {
    if (!canManagePermissions || roleSummary.isLocked) return;
    setSavingRole(roleSummary.role);
    setFeedback(null);
    try {
      const nextPerms =
        draftRolePerms[roleSummary.role] ?? roleSummary.permissions;
      const res = await apiFetch<{ role: RbacRoleSummary }>(
        `/api/admin/rbac/roles/${roleSummary.role}/permissions`,
        {
          method: "PUT",
          body: JSON.stringify({ permissions: nextPerms }),
        },
      );
      const updatedRole = res.role;
      setDraftRolePerms((prev) => {
        const next = { ...prev };
        delete next[updatedRole.role];
        return next;
      });
      const updatedCatalog: RbacCatalogResponse = {
        ...catalog,
        roles: catalog.roles.map((r) =>
          r.role === updatedRole.role ? updatedRole : r,
        ),
      };
      onCatalogUpdated?.(updatedCatalog);
      const msg = `Hak akses default untuk peran ${updatedRole.label} berhasil disimpan.`;
      setFeedback({
        type: "success",
        text: msg,
      });
      toast.success("Matriks hak akses disimpan", msg);
    } catch (err) {
      const msg = getErrorMessage(
        err,
        `Gagal menyimpan hak akses peran ${roleSummary.label}.`,
      );
      setFeedback({
        type: "error",
        text: msg,
      });
      toast.error("Gagal menyimpan matriks role", msg);
    } finally {
      setSavingRole(null);
    }
  }

  async function handleResetRolePermissions(roleSummary: RbacRoleSummary) {
    if (!canManagePermissions || roleSummary.isLocked) return;
    setSavingRole(roleSummary.role);
    setFeedback(null);
    setConfirmResetRole(null);
    try {
      const res = await apiFetch<{ role: RbacRoleSummary }>(
        `/api/admin/rbac/roles/${roleSummary.role}/reset`,
        { method: "POST" },
      );
      const updatedRole = res.role;
      setDraftRolePerms((prev) => {
        const next = { ...prev };
        delete next[updatedRole.role];
        return next;
      });
      const updatedCatalog: RbacCatalogResponse = {
        ...catalog,
        roles: catalog.roles.map((r) =>
          r.role === updatedRole.role ? updatedRole : r,
        ),
      };
      onCatalogUpdated?.(updatedCatalog);
      const msg = `Peran ${updatedRole.label} dikembalikan ke konfigurasi bawaan.`;
      setFeedback({
        type: "success",
        text: msg,
      });
      toast.info("Matriks peran direset", msg);
    } catch (err) {
      const msg = getErrorMessage(
        err,
        `Gagal mereset peran ${roleSummary.label}.`,
      );
      setFeedback({
        type: "error",
        text: msg,
      });
      toast.error("Gagal mereset matriks role", msg);
    } finally {
      setSavingRole(null);
    }
  }

  const adminAccessDisabledRoles = orderedRoles.filter(
    (r) =>
      r.role !== "ALUMNI" &&
      !r.isLocked &&
      !(draftRolePerms[r.role] ?? r.permissions).includes("admin.access"),
  );

  const editableRolesNeedingAction = orderedRoles.filter((r) => {
    if (r.isLocked) return false;
    const draft = draftRolePerms[r.role] ?? r.permissions;
    const isDirty = !areSetsEqual(draft, r.permissions);
    const differsFromDefault = !areSetsEqual(draft, r.defaultPermissions);
    return isDirty || differsFromDefault;
  });

  return (
    <div className="space-y-6">
      {/* Role Summary Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {orderedRoles.map((r) => {
          const activeCount = (draftRolePerms[r.role] ?? r.permissions).length;
          const roleMeta = getRoleMeta(r.role);
          return (
            <div
              key={r.role}
              className="rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF] p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center whitespace-nowrap rounded-[5px] px-2 py-0.5 text-[11px] font-medium ${roleMeta.badgeClass}`}
                >
                  {roleMeta.shortLabel}
                </span>
                <span className="font-mono text-[10px] text-[#6B6A66]">
                  {r.isLocked ? "Terkunci" : "Editable"}
                </span>
              </div>
              <p className="mt-2.5 font-sans text-lg font-semibold tabular-nums text-[#111111]">
                {activeCount}{" "}
                <span className="text-xs font-normal text-[#6B6A66]">
                  / {catalog.permissions.length} izin
                </span>
              </p>
              <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#6B6A66]">
                {r.userCount} pengguna
              </p>
            </div>
          );
        })}
      </div>

      {/* Warning if admin.access unchecked */}
      {adminAccessDisabledRoles.length > 0 ? (
        <div className="rounded-[8px] border border-[#956400]/25 bg-[#FBF3DB] px-4 py-3 text-xs text-[#956400]">
          Perhatian: Izin <span className="font-mono">admin.access</span> sedang
          dinonaktifkan pada{" "}
          <strong>
            {adminAccessDisabledRoles.map((r) => r.label).join(", ")}
          </strong>
          . Pengguna dengan peran tersebut tidak akan dapat masuk ke Console
          Admin kecuali memiliki override khusus.
        </div>
      ) : null}

      {feedback ? (
        <div
          className={`rounded-[8px] border px-4 py-2.5 text-xs ${
            feedback.type === "success"
              ? "border-[#346538]/20 bg-[#EDF3EC] text-[#346538]"
              : "border-[#9F2F2D]/20 bg-[#FDEBEC] text-[#9F2F2D]"
          }`}
        >
          {feedback.text}
        </div>
      ) : null}

      {/* Per-role Save / Reset Action Bar */}
      {canManagePermissions && editableRolesNeedingAction.length > 0 ? (
        <div className="space-y-2 rounded-[10px] border border-[#EAEAEA] bg-[#FBFBFA] p-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#787774]">
            Tindakan Perubahan Matriks Peran
          </p>
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {editableRolesNeedingAction.map((r) => {
              const draft = draftRolePerms[r.role] ?? r.permissions;
              const isDirty = !areSetsEqual(draft, r.permissions);
              const differsFromDefault = !areSetsEqual(
                draft,
                r.defaultPermissions,
              );
              const busy = savingRole === r.role;
              const confirmingReset = confirmResetRole === r.role;

              return (
                <div
                  key={r.role}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[#EAEAEA] bg-[#FFFFFF] px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <span className="font-medium text-[#111111]">
                      {r.label}
                    </span>
                    <span className="ml-2 font-mono text-[10px] text-[#787774]">
                      {isDirty ? "Belum disimpan" : "Kustom"}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {isDirty ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleSaveRolePermissions(r)}
                        className="inline-flex h-8 items-center whitespace-nowrap rounded-[6px] bg-[#111111] px-3 text-[11px] font-medium text-[#FFFFFF] transition-colors hover:bg-[#333333] disabled:opacity-50"
                      >
                        {busy ? "Menyimpan..." : "Simpan"}
                      </button>
                    ) : null}

                    {differsFromDefault ? (
                      confirmingReset ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleResetRolePermissions(r)}
                            className="inline-flex h-8 items-center whitespace-nowrap rounded-[6px] bg-[#9F2F2D] px-2.5 text-[11px] font-medium text-[#FFFFFF] transition-colors hover:bg-[#822624] disabled:opacity-50"
                          >
                            Ya, Reset
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setConfirmResetRole(null)}
                            className="inline-flex h-8 items-center whitespace-nowrap rounded-[6px] border border-[#EAEAEA] px-2.5 text-[11px] text-[#2F3437] transition-colors hover:bg-[#F7F6F3]"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <AdminTooltip label={`Kembalikan izin ${r.label} ke konfigurasi bawaan`}>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setConfirmResetRole(r.role)}
                            className="inline-flex h-8 items-center whitespace-nowrap rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-2.5 text-[11px] font-medium text-[#2F3437] transition-colors hover:bg-[#F7F6F3] disabled:opacity-50"
                          >
                            Reset Default
                          </button>
                        </AdminTooltip>
                      )
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B6A66]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari izin, grup, atau permission key..."
            className={`${ADMIN_CONTROL_CLASS} w-full pl-9`}
          />
        </div>

        <div className="inline-flex h-9 shrink-0 items-center self-start rounded-[6px] border border-[#E6E5E0] bg-[#F5F5F3] p-0.5 sm:self-auto">
          {(
            [
              { value: "ALL", label: "Semua Scope" },
              { value: "ADMIN", label: "Admin" },
              { value: "COMMUNITY", label: "Komunitas" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setScopeFilter(opt.value)}
              className={`inline-flex h-full items-center whitespace-nowrap rounded-[5px] px-3 text-xs font-medium transition-colors ${
                scopeFilter === opt.value
                  ? "bg-[#FFFFFF] text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                  : "text-[#6B6A66] hover:text-[#111111]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Matrix Table */}
      <div className="overflow-hidden rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF]">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E6E5E0] bg-[#F5F5F3] font-sans text-[11px] font-semibold text-[#5C5C58]">
                <th className="min-w-[260px] px-4 py-3 font-semibold">
                  Izin &amp; Kapabilitas
                </th>
                {orderedRoles.map((r) => (
                  <th
                    key={r.role}
                    className="min-w-[105px] px-3 py-3 text-center font-semibold"
                  >
                    <div className="flex flex-col items-center gap-0.5">
                      <span className="text-[#111111]">
                        {getRoleMeta(r.role).shortLabel}
                      </span>
                      {r.isLocked ? (
                        <span className="text-[10px] font-normal text-[#6B6A66]">
                          Terkunci
                        </span>
                      ) : null}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEFED]">
              {filteredGroups.length === 0 ? (
                <tr>
                  <td
                    colSpan={orderedRoles.length + 1}
                    className="px-4 py-8 text-center text-xs text-[#6B6A66]"
                  >
                    Tidak ada izin yang cocok dengan filter pencarian.
                  </td>
                </tr>
              ) : (
                filteredGroups.map((grp) => (
                  <Fragment key={grp.group}>
                    <tr className="bg-[#FBFBFA]">
                      <td
                        colSpan={orderedRoles.length + 1}
                        className="px-4 py-2 font-sans text-[11px] font-semibold text-[#5C5C58]"
                      >
                        {grp.group}
                      </td>
                    </tr>
                    {grp.items.map((item) => (
                      <tr key={item.key} className="hover:bg-[#F9F9F8]">
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-medium text-[#111111]">
                              {item.label}
                            </span>
                            <span
                              className={`rounded-[4px] border px-1.5 py-0.5 font-mono text-[9px] font-medium uppercase ${
                                item.scope === "ADMIN"
                                  ? "border-[#111111]/15 bg-[#111111]/[0.05] text-[#111111] dark:border-[#F3F3F0]/20 dark:bg-[#F3F3F0]/10"
                                  : "border-[#E6E5E0] bg-[#F5F5F3] text-[#5C5C58]"
                              }`}
                            >
                              {item.scope}
                            </span>
                          </div>
                          <p className="mt-0.5 min-w-0 break-words [overflow-wrap:anywhere] text-[11px] text-[#6B6A66]">
                            {item.description}
                          </p>
                          <p className="mt-0.5 break-all font-mono text-[10px] text-[#9A9994]">
                            {item.key}
                          </p>
                        </td>

                        {orderedRoles.map((r) => {
                          const checked = (
                            draftRolePerms[r.role] ?? r.permissions
                          ).includes(item.key);

                          if (r.isLocked) {
                            return (
                              <td
                                key={r.role}
                                className="px-3 py-3 text-center"
                              >
                                <AdminTooltip label="Peran Super Admin terkunci untuk mencegah lockout sistem">
                                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] border border-[#E6E5E0] bg-[#F5F5F3] text-[#6B6A66]">
                                    <CheckIcon className="h-3.5 w-3.5" />
                                  </span>
                                </AdminTooltip>
                              </td>
                            );
                          }

                          if (!canManagePermissions) {
                            return (
                              <td
                                key={r.role}
                                className="px-3 py-3 text-center"
                              >
                                {checked ? (
                                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] border border-[#111111]/15 bg-[#111111]/[0.06] text-[#111111] dark:border-[#F3F3F0]/20 dark:bg-[#F3F3F0]/12">
                                    <CheckIcon className="h-3.5 w-3.5" />
                                  </span>
                                ) : (
                                  <span className="font-mono text-[#CFCFCF]">
                                    —
                                  </span>
                                )}
                              </td>
                            );
                          }

                          return (
                            <td key={r.role} className="px-3 py-3 text-center">
                              <button
                                type="button"
                                role="switch"
                                aria-checked={checked}
                                aria-label={`${item.label} untuk ${r.label}`}
                                disabled={savingRole === r.role}
                                onClick={() =>
                                  togglePermission(r.role, item.key)
                                }
                                className={`inline-flex h-6 w-6 items-center justify-center rounded-[6px] border transition-colors disabled:opacity-50 ${
                                  checked
                                    ? "border-[#111111] bg-[#111111] text-[#FFFFFF] hover:bg-[#333333]"
                                    : "border-[#E6E5E0] bg-[#FFFFFF] text-transparent hover:border-[#111111]/40 dark:hover:border-[#F3F3F0]/45"
                                }`}
                              >
                                <CheckIcon className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
