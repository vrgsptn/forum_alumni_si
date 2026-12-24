"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ADMIN_CONTROL_CLASS,
  AdminStatusDot,
} from "@/components/admin/admin-ui";
import {
  ActivityIcon,
  BellIcon,
  BookmarkIcon,
  CommentIcon,
  ExternalLinkIcon,
  FileTextIcon,
  LockIcon,
  LogOutIcon,
  RefreshIcon,
  SearchIcon,
  SettingsIcon,
  ShieldCheckIcon,
  SlidersIcon,
  TrashIcon,
  UsersIcon,
} from "@/components/home/forum-icons";
import { PageFooter } from "@/components/home/page-footer";
import { TopNavbar } from "@/components/home/top-navbar";
import { ThemeToggle, useTheme } from "@/components/ui/theme-provider";
import { useToast } from "@/components/ui/toast-provider";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import {
  formatDateTimeId,
  formatRelativeTime,
  getErrorMessage,
  getModerationStatusMeta,
  getThreadReplyCount,
  getThreadSupportCount,
  getVerificationMeta,
  parseUserAgentLabel,
  unwrapItems,
  type EventWithAttendance,
} from "@/lib/formatters";
import type {
  ActiveSessionItem,
  AlumniUser,
  JobPosting,
  Thread,
} from "@/types/forum";

type SettingsTab =
  | "umum"
  | "keamanan"
  | "privasi"
  | "tampilan"
  | "kiriman"
  | "tersimpan"
  | "aktivitas"
  | "sesi";

interface NavGroup {
  title: string;
  items: Array<{
    id: SettingsTab;
    label: string;
    description: string;
    Icon: typeof SettingsIcon;
    restrictedHidden?: boolean;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: "Akun & Preferensi",
    items: [
      {
        id: "umum",
        label: "Umum",
        description: "Info akun & profil",
        Icon: SettingsIcon,
      },
      {
        id: "keamanan",
        label: "Keamanan & Login",
        description: "Kata sandi & sesi",
        Icon: LockIcon,
      },
      {
        id: "privasi",
        label: "Privasi",
        description: "Kontrol direktori",
        Icon: ShieldCheckIcon,
      },
      {
        id: "tampilan",
        label: "Tampilan",
        description: "Tema terang & gelap",
        Icon: SlidersIcon,
      },
    ],
  },
  {
    title: "Aktivitas Anda",
    items: [
      {
        id: "kiriman",
        label: "Kiriman Saya",
        description: "Utas, lowongan & kegiatan",
        Icon: FileTextIcon,
        restrictedHidden: true,
      },
      {
        id: "tersimpan",
        label: "Tersimpan",
        description: "Utas yang dibookmark",
        Icon: BookmarkIcon,
        restrictedHidden: true,
      },
      {
        id: "aktivitas",
        label: "Bantuan & Notifikasi",
        description: "Laporan & tandai terbaca",
        Icon: ActivityIcon,
        restrictedHidden: true,
      },
    ],
  },
  {
    title: "Pengelolaan Akun",
    items: [
      {
        id: "sesi",
        label: "Sesi & Hapus Akun",
        description: "Keluar & penonaktifan",
        Icon: LogOutIcon,
      },
    ],
  },
];

function parseTab(raw: string | null): SettingsTab {
  if (
    raw === "umum" ||
    raw === "keamanan" ||
    raw === "privasi" ||
    raw === "tampilan" ||
    raw === "kiriman" ||
    raw === "tersimpan" ||
    raw === "aktivitas" ||
    raw === "sesi"
  ) {
    return raw;
  }
  return "umum";
}

export function SettingsClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();
  const { theme, resolvedTheme } = useTheme();
  const { user, isLoading: authLoading, canAccessCommunity, setUser, logout } =
    useAuth();

  const urlTab = parseTab(searchParams.get("tab"));
  const activeTab: SettingsTab =
    !canAccessCommunity &&
    (urlTab === "kiriman" || urlTab === "tersimpan" || urlTab === "aktivitas")
      ? "umum"
      : urlTab;

  // Privacy state
  const [savingPrivacyKey, setSavingPrivacyKey] = useState<string | null>(null);

  // Password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  // Saved threads state
  const [savedThreads, setSavedThreads] = useState<Thread[]>([]);
  const [savedLoading, setSavedLoading] = useState(activeTab === "tersimpan");
  const [savedError, setSavedError] = useState<string | null>(null);
  const [savedSearch, setSavedSearch] = useState("");
  const [savedReloadTick, setSavedReloadTick] = useState(0);

  // My submissions state
  const [myThreads, setMyThreads] = useState<Thread[]>([]);
  const [myJobs, setMyJobs] = useState<JobPosting[]>([]);
  const [myEvents, setMyEvents] = useState<EventWithAttendance[]>([]);
  const [myTypeFilter, setMyTypeFilter] = useState<
    "ALL" | "THREAD" | "JOB" | "EVENT"
  >("ALL");
  const [myLoading, setMyLoading] = useState(activeTab === "kiriman");
  const [myError, setMyError] = useState<string | null>(null);
  const [myReloadTick, setMyReloadTick] = useState(0);

  // Active sessions state (security tab)
  const [sessions, setSessions] = useState<ActiveSessionItem[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(
    activeTab === "keamanan",
  );
  const [sessionsError, setSessionsError] = useState<string | null>(null);
  const [sessionsReloadTick, setSessionsReloadTick] = useState(0);
  const [revokingSessionId, setRevokingSessionId] = useState<string | null>(
    null,
  );
  const [confirmLogoutOthers, setConfirmLogoutOthers] = useState(false);
  const [loggingOutOthers, setLoggingOutOthers] = useState(false);

  // Notifications action state
  const [markingRead, setMarkingRead] = useState(false);

  // Account deletion request state
  const [deleteReason, setDeleteReason] = useState("");
  const [sendingDeleteReq, setSendingDeleteReq] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  // Logout state
  const [loggingOut, setLoggingOut] = useState(false);

  const selectTab = useCallback(
    (next: SettingsTab) => {
      if (next === "tersimpan") {
        setSavedLoading(true);
        setSavedError(null);
      } else if (next === "kiriman") {
        setMyLoading(true);
        setMyError(null);
      } else if (next === "keamanan") {
        setSessionsLoading(true);
        setSessionsError(null);
        setConfirmLogoutOthers(false);
      }
      const target =
        next === "umum" ? "/settings" : `/settings?tab=${next}`;
      router.replace(target, { scroll: false });
    },
    [router],
  );

  useEffect(() => {
    if (activeTab !== "tersimpan" || !canAccessCommunity) return;
    let cancelled = false;

    apiFetch<Thread[] | { items?: Thread[]; threads?: Thread[] }>(
      "/api/threads?bookmarked=true&limit=50",
    )
      .then((res) => {
        if (cancelled) return;
        setSavedThreads(unwrapItems<Thread>(res, ["threads"]));
      })
      .catch((err) => {
        if (cancelled) return;
        setSavedError(
          getErrorMessage(err, "Gagal memuat postingan tersimpan."),
        );
      })
      .finally(() => {
        if (!cancelled) setSavedLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeTab, canAccessCommunity, savedReloadTick]);

  useEffect(() => {
    if (activeTab !== "keamanan" || !user) return;
    let cancelled = false;

    apiFetch<{ items?: ActiveSessionItem[] } | ActiveSessionItem[]>(
      "/api/auth/sessions",
    )
      .then((res) => {
        if (cancelled) return;
        setSessions(unwrapItems<ActiveSessionItem>(res, ["sessions"]));
        setSessionsError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setSessionsError(
          getErrorMessage(err, "Gagal memuat daftar sesi aktif."),
        );
      })
      .finally(() => {
        if (!cancelled) setSessionsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeTab, user, sessionsReloadTick]);

  useEffect(() => {
    if (activeTab !== "kiriman" || !canAccessCommunity) return;
    let cancelled = false;

    Promise.all([
      apiFetch<Thread[] | { items?: Thread[]; threads?: Thread[] }>(
        "/api/threads?mine=true&limit=50",
      ),
      apiFetch<JobPosting[] | { items?: JobPosting[]; jobs?: JobPosting[] }>(
        "/api/jobs?mine=true&limit=50",
      ),
      apiFetch<
        | EventWithAttendance[]
        | { items?: EventWithAttendance[]; events?: EventWithAttendance[] }
      >("/api/events?mine=true"),
    ])
      .then(([threadRes, jobRes, eventRes]) => {
        if (cancelled) return;
        setMyThreads(unwrapItems<Thread>(threadRes, ["threads"]));
        setMyJobs(unwrapItems<JobPosting>(jobRes, ["jobs"]));
        setMyEvents(unwrapItems<EventWithAttendance>(eventRes, ["events"]));
        setMyError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setMyError(getErrorMessage(err, "Gagal memuat kiriman Anda."));
      })
      .finally(() => {
        if (!cancelled) setMyLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeTab, canAccessCommunity, myReloadTick]);

  const myUnifiedItems = useMemo(() => {
    const items = [
      ...myThreads.map((t) => ({
        key: `THREAD:${t.id}`,
        type: "THREAD" as const,
        typeLabel: "Utas Diskusi",
        title: t.title,
        meta: t.category?.name ?? "Diskusi",
        status: t.moderationStatus ?? "APPROVED",
        href: `/threads/${t.id}`,
        createdAt: t.createdAt,
        createdAtMs: Date.parse(t.createdAt) || 0,
      })),
      ...myJobs.map((j) => ({
        key: `JOB:${j.id}`,
        type: "JOB" as const,
        typeLabel: "Lowongan",
        title: j.roleTitle,
        meta: `${j.company} · ${j.workMode}`,
        status: j.moderationStatus ?? "APPROVED",
        href: `/lowongan/${j.id}`,
        createdAt: j.createdAt,
        createdAtMs: Date.parse(j.createdAt) || 0,
      })),
      ...myEvents.map((ev) => ({
        key: `EVENT:${ev.id}`,
        type: "EVENT" as const,
        typeLabel: "Kegiatan",
        title: ev.title,
        meta: `${ev.format} · ${ev.location}`,
        status: ev.moderationStatus ?? "APPROVED",
        href: `/kegiatan/${ev.id}`,
        createdAt: ev.createdAt,
        createdAtMs: Date.parse(ev.createdAt) || 0,
      })),
    ].sort((a, b) => b.createdAtMs - a.createdAtMs);

    return myTypeFilter === "ALL"
      ? items
      : items.filter((item) => item.type === myTypeFilter);
  }, [myThreads, myJobs, myEvents, myTypeFilter]);

  const filteredSavedThreads = useMemo(() => {
    const q = savedSearch.trim().toLowerCase();
    if (!q) return savedThreads;
    return savedThreads.filter((item) => {
      const hay =
        `${item.title} ${item.body} ${item.category?.name ?? ""} ${item.author?.fullName ?? ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [savedThreads, savedSearch]);

  async function handleTogglePrivacy(
    field:
      | "isVisibleInDirectory"
      | "showEmailInDirectory"
      | "showPhoneInDirectory",
    nextValue: boolean,
  ) {
    if (!user) return;
    setSavingPrivacyKey(field);
    try {
      const res = await apiFetch<{ user?: AlumniUser } | AlumniUser>(
        "/api/users/me/privacy",
        {
          method: "PATCH",
          body: JSON.stringify({ [field]: nextValue }),
        },
      );
      const updated =
        res && typeof res === "object" && "user" in res && res.user
          ? res.user
          : (res as AlumniUser);
      if (updated?.id) setUser(updated);
      toast.success("Pengaturan privasi diperbarui");
    } catch (err) {
      toast.error(
        "Gagal memperbarui privasi",
        getErrorMessage(err, "Silakan coba beberapa saat lagi."),
      );
    } finally {
      setSavingPrivacyKey(null);
    }
  }

  async function handleChangePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!currentPassword || !newPassword || !confirmNewPassword) {
      toast.warning("Lengkapi semua kolom kata sandi");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      toast.error("Konfirmasi kata sandi baru tidak cocok");
      return;
    }
    setSavingPassword(true);
    try {
      await apiFetch("/api/users/me/change-password", {
        method: "POST",
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmNewPassword,
        }),
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      toast.success(
        "Kata sandi berhasil diubah",
        "Gunakan kata sandi baru saat login berikutnya.",
      );
    } catch (err) {
      toast.error(
        "Gagal mengubah kata sandi",
        getErrorMessage(err, "Periksa kata sandi saat ini Anda."),
      );
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleRemoveBookmark(thread: Thread) {
    const previous = savedThreads;
    setSavedThreads((prev) => prev.filter((item) => item.id !== thread.id));
    try {
      await apiFetch(`/api/threads/${thread.id}/bookmark`, { method: "POST" });
      toast.info(
        "Dihapus dari Tersimpan",
        `"${thread.title}" tidak lagi berada di daftar tersimpan.`,
      );
    } catch (err) {
      setSavedThreads(previous);
      toast.error(
        "Gagal memperbarui bookmark",
        getErrorMessage(err, "Silakan coba beberapa saat lagi."),
      );
    }
  }

  async function handleMarkAllNotificationsRead() {
    setMarkingRead(true);
    try {
      await apiFetch("/api/notifications/read-all", { method: "PATCH" });
      toast.success("Semua notifikasi ditandai terbaca");
    } catch (err) {
      toast.error(
        "Gagal memperbarui notifikasi",
        getErrorMessage(err, "Silakan coba beberapa saat lagi."),
      );
    } finally {
      setMarkingRead(false);
    }
  }

  async function handleSubmitDeleteRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (deleteReason.trim().length < 10) {
      toast.warning(
        "Alasan terlalu singkat",
        "Tuliskan minimal 10 karakter alasan penghapusan akun.",
      );
      return;
    }
    setSendingDeleteReq(true);
    try {
      await apiFetch("/api/requests", {
        method: "POST",
        body: JSON.stringify({
          type: "ACCOUNT_DELETION",
          payload: { requestedAt: new Date().toISOString() },
          reason: deleteReason.trim(),
        }),
      });
      setDeleteReason("");
      setConfirmDeleteOpen(false);
      toast.success(
        "Permintaan penghapusan dikirim",
        "Administrator akan meninjau pengajuan Anda.",
      );
    } catch (err) {
      toast.error(
        "Gagal mengirim permintaan",
        getErrorMessage(err, "Silakan coba beberapa saat lagi."),
      );
    } finally {
      setSendingDeleteReq(false);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    await logout();
    toast.info("Anda telah keluar", "Sesi akun berhasil diakhiri.");
    router.replace("/login");
    router.refresh();
  }

  async function handleRevokeSession(sessionId: string) {
    setRevokingSessionId(sessionId);
    try {
      await apiFetch(`/api/auth/sessions/${sessionId}`, { method: "DELETE" });
      setSessions((prev) => prev.filter((item) => item.id !== sessionId));
      toast.success("Sesi dicabut", "Perangkat tersebut telah dikeluarkan.");
    } catch (err) {
      toast.error(
        "Gagal mencabut sesi",
        getErrorMessage(err, "Silakan coba beberapa saat lagi."),
      );
    } finally {
      setRevokingSessionId(null);
    }
  }

  async function handleLogoutOtherDevices() {
    setLoggingOutOthers(true);
    try {
      const res = await apiFetch<{ revokedCount?: number }>(
        "/api/auth/logout-all",
        {
          method: "POST",
          body: JSON.stringify({ includeCurrent: false }),
        },
      );
      setSessions((prev) => prev.filter((item) => item.isCurrent));
      setConfirmLogoutOthers(false);
      toast.success(
        "Perangkat lain dikeluarkan",
        `${res?.revokedCount ?? 0} sesi lainnya berhasil diakhiri.`,
      );
    } catch (err) {
      toast.error(
        "Gagal mengeluarkan perangkat lain",
        getErrorMessage(err, "Silakan coba beberapa saat lagi."),
      );
    } finally {
      setLoggingOutOthers(false);
    }
  }

  const otherSessionsCount = sessions.filter((s) => !s.isCurrent).length;

  const verificationMeta = user
    ? getVerificationMeta(user.verificationStatus, user.isVerified)
    : null;

  return (
    <div className="min-h-screen bg-[#FBFBFA] text-[#111111]">
      <TopNavbar />

      <main className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-10">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Left Settings Navigation (Facebook Web style) */}
          <aside className="lg:sticky lg:top-20 lg:col-span-4 xl:col-span-3">
            <div className="bento-card rounded-[12px] p-4">
              <div className="border-b border-[#E6E5E0] px-2 pb-3">
                <h1 className="font-sans text-[19px] font-semibold tracking-[-0.02em] text-[#111111]">
                  Pengaturan
                </h1>
                <p className="mt-0.5 text-xs text-[#6B6A66]">
                  Kelola akun, privasi, dan konten tersimpan.
                </p>
              </div>

              <nav aria-label="Menu pengaturan" className="mt-3 space-y-4">
                {NAV_GROUPS.map((group) => {
                  const visibleItems = group.items.filter(
                    (item) => !(item.restrictedHidden && !canAccessCommunity),
                  );
                  if (visibleItems.length === 0) return null;
                  return (
                    <div key={group.title}>
                      <p className="px-2 pb-1.5 font-mono text-[10px] uppercase tracking-wider text-[#6B6A66]">
                        {group.title}
                      </p>
                      <ul className="space-y-0.5">
                        {visibleItems.map(({ id, label, description, Icon }) => {
                          const active = activeTab === id;
                          return (
                            <li key={id}>
                              <button
                                type="button"
                                onClick={() => selectTab(id)}
                                className={`flex w-full items-center gap-3 rounded-[8px] px-2.5 py-2.5 text-left transition-colors ${
                                  active
                                    ? "bg-[#F5F5F3] text-[#111111]"
                                    : "text-[#5C5C58] hover:bg-[#F5F5F3]/70 hover:text-[#111111]"
                                }`}
                              >
                                <span
                                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[7px] border ${
                                    active
                                      ? "border-[#111111] bg-[#111111] text-[#FFFFFF]"
                                      : "border-[#E6E5E0] bg-[#FFFFFF] text-[#5C5C58]"
                                  }`}
                                >
                                  <Icon className="h-4 w-4" />
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-xs font-semibold">
                                    {label}
                                  </span>
                                  <span className="block truncate text-[11px] text-[#6B6A66]">
                                    {description}
                                  </span>
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                })}
              </nav>
            </div>
          </aside>

          {/* Right Settings Content Panel */}
          <section className="min-w-0 lg:col-span-8 xl:col-span-9">
            {authLoading || !user ? (
              <div className="h-80 animate-pulse rounded-[12px] border border-[#E6E5E0] bg-[#FFFFFF]" />
            ) : activeTab === "umum" ? (
              <div className="bento-card rounded-[12px] p-6 sm:p-7">
                <div className="border-b border-[#E6E5E0] pb-4">
                  <h2 className="font-sans text-[20px] font-semibold tracking-[-0.015em] text-[#111111]">
                    Pengaturan Umum Akun
                  </h2>
                  <p className="mt-1 text-xs text-[#6B6A66]">
                    Ringkasan identitas utama akun Anda di Forum Alumni SI.
                  </p>
                </div>

                <dl className="mt-5 divide-y divide-[#E6E5E0] text-sm">
                  <div className="flex flex-col justify-between gap-1 py-3.5 sm:flex-row sm:items-center">
                    <dt className="text-xs font-medium text-[#6B6A66]">
                      Nama Lengkap
                    </dt>
                    <dd className="min-w-0 break-words text-sm font-medium text-[#111111]">
                      {user.fullName}
                    </dd>
                  </div>
                  <div className="flex flex-col justify-between gap-1 py-3.5 sm:flex-row sm:items-center">
                    <dt className="text-xs font-medium text-[#6B6A66]">NIM</dt>
                    <dd className="font-mono text-xs font-medium text-[#111111]">
                      {user.nim}
                    </dd>
                  </div>
                  <div className="flex flex-col justify-between gap-1 py-3.5 sm:flex-row sm:items-center">
                    <dt className="text-xs font-medium text-[#6B6A66]">
                      Email Terdaftar
                    </dt>
                    <dd className="min-w-0 break-all font-mono text-xs text-[#111111]">
                      {user.email}
                    </dd>
                  </div>
                  <div className="flex flex-col justify-between gap-1 py-3.5 sm:flex-row sm:items-center">
                    <dt className="text-xs font-medium text-[#6B6A66]">
                      Status Verifikasi
                    </dt>
                    <dd>
                      {verificationMeta ? (
                        <AdminStatusDot
                          label={verificationMeta.label}
                          dotClass={verificationMeta.dotClass}
                        />
                      ) : null}
                    </dd>
                  </div>
                </dl>

                <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-[#E6E5E0] pt-5">
                  <Link
                    href="/profil"
                    className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-[#111111] px-4 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#333333]"
                  >
                    <span>Kelola Profil, Foto &amp; Portofolio</span>
                  </Link>
                  {canAccessCommunity ? (
                    <Link
                      href={`/alumni/${user.id}`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-4 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F5F5F3]"
                    >
                      <span>Lihat Profil Publik</span>
                      <ExternalLinkIcon className="h-3.5 w-3.5" />
                    </Link>
                  ) : null}
                </div>
              </div>
            ) : activeTab === "keamanan" ? (
              <div className="space-y-6">
                <div className="bento-card rounded-[12px] p-6 sm:p-7">
                  <div className="border-b border-[#E6E5E0] pb-4">
                    <h2 className="font-sans text-[20px] font-semibold tracking-[-0.015em] text-[#111111]">
                      Keamanan &amp; Kata Sandi
                    </h2>
                    <p className="mt-1 text-xs text-[#6B6A66]">
                      Perbarui kata sandi secara berkala untuk menjaga keamanan
                      akun Anda.
                    </p>
                  </div>

                  <form
                    onSubmit={(e) => void handleChangePassword(e)}
                    className="mt-5 max-w-md space-y-4"
                  >
                    <div>
                      <label
                        htmlFor="settings-current-pw"
                        className="mb-1.5 block text-xs font-medium text-[#111111]"
                      >
                        Kata Sandi Saat Ini
                      </label>
                      <input
                        id="settings-current-pw"
                        type="password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        className={`${ADMIN_CONTROL_CLASS} w-full`}
                        autoComplete="current-password"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="settings-new-pw"
                        className="mb-1.5 block text-xs font-medium text-[#111111]"
                      >
                        Kata Sandi Baru
                      </label>
                      <input
                        id="settings-new-pw"
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className={`${ADMIN_CONTROL_CLASS} w-full`}
                        autoComplete="new-password"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="settings-confirm-pw"
                        className="mb-1.5 block text-xs font-medium text-[#111111]"
                      >
                        Konfirmasi Kata Sandi Baru
                      </label>
                      <input
                        id="settings-confirm-pw"
                        type="password"
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        className={`${ADMIN_CONTROL_CLASS} w-full`}
                        autoComplete="new-password"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={savingPassword}
                      className="inline-flex h-9 items-center rounded-[6px] bg-[#111111] px-4 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#333333] disabled:opacity-60"
                    >
                      {savingPassword ? "Menyimpan..." : "Simpan Kata Sandi"}
                    </button>
                  </form>
                </div>

                <div className="bento-card rounded-[12px] p-6 sm:p-7">
                  <div className="flex flex-col justify-between gap-3 border-b border-[#E6E5E0] pb-4 sm:flex-row sm:items-center">
                    <div>
                      <h3 className="font-sans text-[17px] font-semibold tracking-[-0.015em] text-[#111111]">
                        Sesi &amp; Perangkat Aktif
                      </h3>
                      <p className="mt-1 text-xs text-[#6B6A66]">
                        Token akses diperbarui otomatis dengan rotasi refresh
                        token untuk melindungi akun Anda.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                      <button
                        type="button"
                        onClick={() => {
                          setSessionsLoading(true);
                          setSessionsError(null);
                          setSessionsReloadTick((n) => n + 1);
                        }}
                        className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F5F5F3]"
                      >
                        <RefreshIcon className="h-3.5 w-3.5" />
                        <span>Muat Ulang</span>
                      </button>

                      {otherSessionsCount > 0 ? (
                        confirmLogoutOthers ? (
                          <div className="inline-flex items-center gap-1.5">
                            <span className="text-[11px] text-[#6B6A66]">
                              Yakin?
                            </span>
                            <button
                              type="button"
                              disabled={loggingOutOthers}
                              onClick={() => void handleLogoutOtherDevices()}
                              className="inline-flex h-8 items-center rounded-[6px] bg-[#9F2F2D] px-2.5 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#822422] disabled:opacity-60"
                            >
                              {loggingOutOthers ? "Memproses..." : "Ya"}
                            </button>
                            <button
                              type="button"
                              disabled={loggingOutOthers}
                              onClick={() => setConfirmLogoutOthers(false)}
                              className="inline-flex h-8 items-center rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-2.5 text-xs font-medium text-[#2F3437] transition-colors hover:bg-[#F5F5F3]"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmLogoutOthers(true)}
                            className="inline-flex h-8 items-center rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 text-xs font-medium text-[#9F2F2D] transition-colors hover:bg-[#FDEBEC]"
                          >
                            Keluar Perangkat Lain
                          </button>
                        )
                      ) : null}
                    </div>
                  </div>

                  {sessionsLoading ? (
                    <div className="mt-4 space-y-2.5">
                      {[0, 1].map((idx) => (
                        <div
                          key={idx}
                          className="h-16 animate-pulse rounded-[8px] border border-[#E6E5E0] bg-[#FBFBFA]"
                        />
                      ))}
                    </div>
                  ) : sessionsError ? (
                    <p className="mt-4 text-xs text-[#9F2F2D]">
                      {sessionsError}
                    </p>
                  ) : sessions.length === 0 ? (
                    <p className="mt-4 text-xs text-[#6B6A66]">
                      Tidak ada sesi aktif yang tercatat.
                    </p>
                  ) : (
                    <ul className="mt-2 divide-y divide-[#E6E5E0]">
                      {sessions.map((item) => {
                        const isRevoking = revokingSessionId === item.id;
                        return (
                          <li
                            key={item.id}
                            className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="truncate text-sm font-medium text-[#111111]">
                                  {parseUserAgentLabel(item.userAgent)}
                                </span>
                                {item.isCurrent ? (
                                  <span className="inline-flex items-center rounded-[5px] border border-[#E6E5E0] bg-[#F5F5F3] px-2 py-0.5 font-mono text-[10px] font-medium text-[#111111]">
                                    Perangkat ini
                                  </span>
                                ) : null}
                              </div>
                              <p className="mt-1 break-words font-mono text-[11px] text-[#6B6A66]">
                                IP {item.ipAddress || "—"} &middot; Aktif{" "}
                                {formatRelativeTime(item.lastActivityAt)} &middot;
                                Berlaku s.d. {formatDateTimeId(item.expiresAt)}
                              </p>
                            </div>

                            {!item.isCurrent ? (
                              <button
                                type="button"
                                disabled={isRevoking}
                                onClick={() => void handleRevokeSession(item.id)}
                                className="inline-flex h-8 shrink-0 items-center self-start rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 text-xs font-medium text-[#9F2F2D] transition-colors hover:bg-[#FDEBEC] disabled:opacity-60 sm:self-auto"
                              >
                                {isRevoking ? "Mencabut..." : "Cabut"}
                              </button>
                            ) : null}
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  <dl className="mt-4 grid gap-2 border-t border-[#E6E5E0] pt-4 text-xs sm:grid-cols-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <dt className="text-[#6B6A66]">Login terakhir</dt>
                      <dd className="font-mono text-[#111111]">
                        {user.lastLoginAt
                          ? formatDateTimeId(user.lastLoginAt)
                          : "Sesi saat ini"}
                      </dd>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <dt className="text-[#6B6A66]">Verifikasi email</dt>
                      <dd className="font-mono text-[#111111]">
                        {user.emailVerifiedAt
                          ? `Terverifikasi (${formatDateTimeId(user.emailVerifiedAt)})`
                          : "Belum terverifikasi"}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
            ) : activeTab === "privasi" ? (
              <div className="bento-card rounded-[12px] p-6 sm:p-7">
                <div className="border-b border-[#E6E5E0] pb-4">
                  <h2 className="font-sans text-[20px] font-semibold tracking-[-0.015em] text-[#111111]">
                    Privasi Direktori Alumni
                  </h2>
                  <p className="mt-1 text-xs text-[#6B6A66]">
                    Atur informasi apa saja yang dapat dilihat sesama anggota
                    terverifikasi.
                  </p>
                </div>

                <div className="mt-4 divide-y divide-[#E6E5E0]">
                  {(
                    [
                      {
                        key: "isVisibleInDirectory",
                        title: "Tampilkan profil di Direktori Alumni",
                        desc: "Jika dinonaktifkan, profil publik Anda disembunyikan dari pencarian anggota lain.",
                        checked: user.isVisibleInDirectory !== false,
                      },
                      {
                        key: "showEmailInDirectory",
                        title: "Tampilkan alamat email di profil publik",
                        desc: "Hanya anggota yang sudah terverifikasi yang dapat melihat email Anda.",
                        checked: Boolean(user.showEmailInDirectory),
                      },
                      {
                        key: "showPhoneInDirectory",
                        title: "Tampilkan nomor telepon di profil publik",
                        desc: "Aktifkan bila Anda bersedia dihubungi melalui telepon oleh alumni lain.",
                        checked: Boolean(user.showPhoneInDirectory),
                      },
                    ] as const
                  ).map((item) => {
                    const busy = savingPrivacyKey === item.key;
                    return (
                      <div
                        key={item.key}
                        className="flex items-start justify-between gap-4 py-4"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#111111]">
                            {item.title}
                          </p>
                          <p className="mt-0.5 text-xs text-[#6B6A66]">
                            {item.desc}
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={item.checked}
                          aria-label={item.title}
                          disabled={busy}
                          onClick={() =>
                            void handleTogglePrivacy(item.key, !item.checked)
                          }
                          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors disabled:opacity-60 ${
                            item.checked
                              ? "border-[#111111] bg-[#111111]"
                              : "border-[#D4D3CE] bg-[#E6E5E0]"
                          }`}
                        >
                          <span
                            className={`inline-block h-4 w-4 transform rounded-full bg-[#FFFFFF] transition-transform ${
                              item.checked ? "translate-x-6" : "translate-x-1"
                            }`}
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : activeTab === "tampilan" ? (
              <div className="bento-card rounded-[12px] p-6 sm:p-7">
                <div className="border-b border-[#E6E5E0] pb-4">
                  <h2 className="font-sans text-[20px] font-semibold tracking-[-0.015em] text-[#111111]">
                    Tampilan &amp; Tema
                  </h2>
                  <p className="mt-1 text-xs text-[#6B6A66]">
                    Pilih preferensi tampilan terang, gelap, atau mengikuti
                    pengaturan perangkat Anda.
                  </p>
                </div>

                <div className="mt-5 max-w-sm space-y-3">
                  <ThemeToggle variant="segmented" />
                  <p className="font-mono text-[11px] text-[#6B6A66]">
                    Preferensi aktif:{" "}
                    <span className="text-[#111111]">
                      {theme === "system"
                        ? `Sistem (${resolvedTheme === "dark" ? "Gelap" : "Terang"})`
                        : theme === "dark"
                          ? "Gelap"
                          : "Terang"}
                    </span>
                  </p>
                </div>
              </div>
            ) : activeTab === "kiriman" ? (
              <div className="bento-card rounded-[12px] p-6 sm:p-7">
                <div className="flex flex-col justify-between gap-3 border-b border-[#E6E5E0] pb-4 sm:flex-row sm:items-center">
                  <div>
                    <h2 className="font-sans text-[20px] font-semibold tracking-[-0.015em] text-[#111111]">
                      Kiriman Saya
                    </h2>
                    <p className="mt-1 text-xs text-[#6B6A66]">
                      Seluruh utas diskusi, lowongan kerja, dan kegiatan yang
                      pernah Anda kirim.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                    <button
                      type="button"
                      onClick={() => {
                        setMyLoading(true);
                        setMyError(null);
                        setMyReloadTick((n) => n + 1);
                      }}
                      className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F5F5F3]"
                    >
                      <RefreshIcon className="h-3.5 w-3.5" />
                      <span>Muat Ulang</span>
                    </button>
                    <Link
                      href="/kiriman-saya"
                      className="inline-flex h-8 items-center gap-1.5 rounded-[6px] bg-[#111111] px-3 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#333333]"
                    >
                      <span>Kelola Lengkap</span>
                      <ExternalLinkIcon className="h-3 w-3" />
                    </Link>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: "ALL", label: "Semua" },
                      { id: "THREAD", label: "Utas Diskusi" },
                      { id: "JOB", label: "Lowongan" },
                      { id: "EVENT", label: "Kegiatan" },
                    ] as const
                  ).map((filter) => {
                    const active = myTypeFilter === filter.id;
                    return (
                      <button
                        key={filter.id}
                        type="button"
                        onClick={() => setMyTypeFilter(filter.id)}
                        className={`rounded-[6px] border px-3 py-1 text-xs font-medium transition-colors ${
                          active
                            ? "border-[#111111] bg-[#111111] text-[#FFFFFF]"
                            : "border-[#E6E5E0] bg-[#FFFFFF] text-[#5C5C58] hover:text-[#111111]"
                        }`}
                      >
                        {filter.label}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-5 space-y-3">
                  {myLoading ? (
                    [0, 1, 2].map((idx) => (
                      <div
                        key={idx}
                        className="h-24 animate-pulse rounded-[10px] border border-[#E6E5E0] bg-[#FBFBFA]"
                      />
                    ))
                  ) : myError ? (
                    <div className="rounded-[10px] border border-[#E6E5E0] bg-[#FBFBFA] p-6 text-center text-xs text-[#6B6A66]">
                      {myError}
                    </div>
                  ) : myUnifiedItems.length === 0 ? (
                    <div className="rounded-[10px] border border-dashed border-[#E6E5E0] bg-[#FBFBFA] p-10 text-center">
                      <FileTextIcon className="mx-auto h-6 w-6 text-[#6B6A66]" />
                      <p className="mt-2.5 text-sm font-semibold text-[#111111]">
                        Belum ada kiriman pada kategori ini
                      </p>
                      <p className="mt-1 text-xs text-[#6B6A66]">
                        Utas diskusi, lowongan, dan kegiatan yang Anda buat akan
                        tampil di sini.
                      </p>
                    </div>
                  ) : (
                    myUnifiedItems.map((item) => {
                      const modMeta = getModerationStatusMeta(item.status);
                      return (
                        <Link
                          key={item.key}
                          href={item.href}
                          className="block rounded-[10px] border border-[#E6E5E0] bg-[#FBFBFA] p-4 transition-colors hover:border-[#111111]"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6B6A66]">
                            <div className="flex items-center gap-2">
                              <span className="rounded-[4px] border border-[#E6E5E0] bg-[#FFFFFF] px-1.5 py-0.5 font-medium text-[#2F3437]">
                                {item.typeLabel}
                              </span>
                              <span className="truncate">{item.meta}</span>
                            </div>
                            <div className="flex items-center gap-2.5">
                              <AdminStatusDot
                                label={modMeta.label}
                                dotClass={modMeta.dotClass}
                              />
                              <span className="font-mono">
                                {formatRelativeTime(item.createdAt)}
                              </span>
                            </div>
                          </div>
                          <h3 className="mt-2 min-w-0 break-words [overflow-wrap:anywhere] text-sm font-semibold text-[#111111]">
                            {item.title}
                          </h3>
                        </Link>
                      );
                    })
                  )}
                </div>
              </div>
            ) : activeTab === "tersimpan" ? (
              <div className="bento-card rounded-[12px] p-6 sm:p-7">
                <div className="flex flex-col justify-between gap-3 border-b border-[#E6E5E0] pb-4 sm:flex-row sm:items-center">
                  <div>
                    <h2 className="font-sans text-[20px] font-semibold tracking-[-0.015em] text-[#111111]">
                      Postingan Tersimpan
                    </h2>
                    <p className="mt-1 text-xs text-[#6B6A66]">
                      Utas diskusi yang Anda bookmark untuk dibaca kembali.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSavedLoading(true);
                      setSavedError(null);
                      setSavedReloadTick((n) => n + 1);
                    }}
                    className="inline-flex h-8 shrink-0 items-center gap-1.5 self-start rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F5F5F3] sm:self-auto"
                  >
                    <RefreshIcon className="h-3.5 w-3.5" />
                    <span>Muat Ulang</span>
                  </button>
                </div>

                <div className="relative mt-4 max-w-sm">
                  <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B6A66]" />
                  <input
                    type="text"
                    value={savedSearch}
                    onChange={(e) => setSavedSearch(e.target.value)}
                    placeholder="Cari di tersimpan..."
                    className={`${ADMIN_CONTROL_CLASS} w-full pl-9`}
                  />
                </div>

                <div className="mt-5 space-y-3">
                  {savedLoading ? (
                    [0, 1, 2].map((idx) => (
                      <div
                        key={idx}
                        className="h-28 animate-pulse rounded-[10px] border border-[#E6E5E0] bg-[#FBFBFA]"
                      />
                    ))
                  ) : savedError ? (
                    <div className="rounded-[10px] border border-[#E6E5E0] bg-[#FBFBFA] p-6 text-center text-xs text-[#6B6A66]">
                      {savedError}
                    </div>
                  ) : filteredSavedThreads.length === 0 ? (
                    <div className="rounded-[10px] border border-dashed border-[#E6E5E0] bg-[#FBFBFA] p-10 text-center">
                      <BookmarkIcon className="mx-auto h-6 w-6 text-[#6B6A66]" />
                      <p className="mt-2.5 text-sm font-semibold text-[#111111]">
                        {savedThreads.length === 0
                          ? "Belum ada postingan tersimpan"
                          : "Tidak ada hasil yang cocok"}
                      </p>
                      <p className="mx-auto mt-1 max-w-sm text-xs text-[#6B6A66]">
                        {savedThreads.length === 0
                          ? "Klik ikon bookmark pada utas diskusi di Beranda untuk menyimpannya di sini."
                          : "Coba gunakan kata kunci lain."}
                      </p>
                      {savedThreads.length === 0 ? (
                        <Link
                          href="/"
                          className="mt-4 inline-flex h-8 items-center rounded-[6px] bg-[#111111] px-3.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#333333]"
                        >
                          Jelajahi Beranda
                        </Link>
                      ) : null}
                    </div>
                  ) : (
                    filteredSavedThreads.map((thread) => (
                      <article
                        key={thread.id}
                        role="link"
                        tabIndex={0}
                        onClick={() => router.push(`/threads/${thread.id}`)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            router.push(`/threads/${thread.id}`);
                          }
                        }}
                        className="cursor-pointer rounded-[10px] border border-[#E6E5E0] bg-[#FBFBFA] p-4 transition-colors hover:border-[#111111]"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6B6A66]">
                          <span className="font-medium text-[#2F3437]">
                            {thread.category?.name ?? "Diskusi"}
                          </span>
                          <span className="font-mono">
                            {formatRelativeTime(thread.createdAt)}
                          </span>
                        </div>
                        <h3 className="mt-1.5 min-w-0 break-words [overflow-wrap:anywhere] text-sm font-semibold text-[#111111]">
                          <Link
                            href={`/threads/${thread.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="hover:underline hover:underline-offset-4"
                          >
                            {thread.title}
                          </Link>
                        </h3>
                        <p className="mt-1 line-clamp-2 min-w-0 break-words [overflow-wrap:anywhere] text-xs text-[#5C5C58]">
                          {thread.body}
                        </p>
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E6E5E0] pt-2.5 text-xs">
                          <div className="flex items-center gap-3 text-[11px] text-[#6B6A66]">
                            <Link
                              href={`/alumni/${thread.author?.id || thread.authorId}`}
                              onClick={(e) => e.stopPropagation()}
                              className="font-medium text-[#2F3437] hover:underline"
                            >
                              {thread.author?.fullName ?? "Alumni SI"}
                            </Link>
                            <span className="font-mono">
                              {getThreadReplyCount(thread)} balasan &middot;{" "}
                              {getThreadSupportCount(thread)} dukungan
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleRemoveBookmark(thread);
                            }}
                            className="inline-flex h-7 items-center gap-1 rounded-[5px] border border-[#E6E5E0] bg-[#FFFFFF] px-2.5 text-[11px] font-medium text-[#9F2F2D] transition-colors hover:bg-[#FDEBEC]"
                          >
                            <TrashIcon className="h-3 w-3" />
                            <span>Hapus Simpanan</span>
                          </button>
                        </div>
                      </article>
                    ))
                  )}
                </div>
              </div>
            ) : activeTab === "aktivitas" ? (
              <div className="bento-card rounded-[12px] p-6 sm:p-7">
                <div className="border-b border-[#E6E5E0] pb-4">
                  <h2 className="font-sans text-[20px] font-semibold tracking-[-0.015em] text-[#111111]">
                    Aktivitas &amp; Bantuan
                  </h2>
                  <p className="mt-1 text-xs text-[#6B6A66]">
                    Akses cepat riwayat kontribusi, notifikasi, dan saluran
                    masukan.
                  </p>
                </div>

                <div className="mt-4 divide-y divide-[#E6E5E0]">
                  <Link
                    href="/kiriman-saya"
                    className="flex items-center justify-between gap-4 py-4 transition-opacity hover:opacity-80"
                  >
                    <div className="flex items-center gap-3">
                      <FileTextIcon className="h-4 w-4 text-[#6B6A66]" />
                      <div>
                        <p className="text-sm font-medium text-[#111111]">
                          Kiriman Saya
                        </p>
                        <p className="text-xs text-[#6B6A66]">
                          Kelola semua utas diskusi, lowongan, dan kegiatan Anda.
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-xs text-[#6B6A66]">
                      Buka &rarr;
                    </span>
                  </Link>

                  <Link
                    href="/direktori"
                    className="flex items-center justify-between gap-4 py-4 transition-opacity hover:opacity-80"
                  >
                    <div className="flex items-center gap-3">
                      <UsersIcon className="h-4 w-4 text-[#6B6A66]" />
                      <div>
                        <p className="text-sm font-medium text-[#111111]">
                          Direktori Alumni
                        </p>
                        <p className="text-xs text-[#6B6A66]">
                          Cari rekan lintas angkatan dan program studi.
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-xs text-[#6B6A66]">
                      Buka &rarr;
                    </span>
                  </Link>

                  <Link
                    href="/masukan"
                    className="flex items-center justify-between gap-4 py-4 transition-opacity hover:opacity-80"
                  >
                    <div className="flex items-center gap-3">
                      <CommentIcon className="h-4 w-4 text-[#6B6A66]" />
                      <div>
                        <p className="text-sm font-medium text-[#111111]">
                          Masukan &amp; Laporan
                        </p>
                        <p className="text-xs text-[#6B6A66]">
                          Kirim saran atau laporkan kendala kepada administrator.
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-xs text-[#6B6A66]">
                      Buka &rarr;
                    </span>
                  </Link>

                  <div className="flex flex-wrap items-center justify-between gap-4 py-4">
                    <div className="flex items-center gap-3">
                      <BellIcon className="h-4 w-4 text-[#6B6A66]" />
                      <div>
                        <p className="text-sm font-medium text-[#111111]">
                          Notifikasi
                        </p>
                        <p className="text-xs text-[#6B6A66]">
                          Tandai seluruh notifikasi akun sebagai sudah dibaca.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={markingRead}
                      onClick={() => void handleMarkAllNotificationsRead()}
                      className="inline-flex h-8 items-center rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 text-xs font-medium text-[#111111] hover:bg-[#F5F5F3] disabled:opacity-60"
                    >
                      {markingRead ? "Memproses..." : "Tandai Semua Dibaca"}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="bento-card rounded-[12px] p-6 sm:p-7">
                  <h2 className="font-sans text-[20px] font-semibold tracking-[-0.015em] text-[#111111]">
                    Keluar dari Sesi
                  </h2>
                  <p className="mt-1 text-xs text-[#6B6A66]">
                    Akhiri sesi login Anda di perangkat ini dengan aman.
                  </p>
                  <button
                    type="button"
                    disabled={loggingOut}
                    onClick={() => void handleLogout()}
                    className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-4 text-xs font-medium text-[#111111] hover:bg-[#F5F5F3] disabled:opacity-60"
                  >
                    <LogOutIcon className="h-3.5 w-3.5" />
                    <span>
                      {loggingOut ? "Mengeluarkan..." : "Keluar dari Akun"}
                    </span>
                  </button>
                </div>

                <div className="bento-card rounded-[12px] border-l-[3px] border-l-[#DC2626] p-6 sm:p-7">
                  <h2 className="font-sans text-[18px] font-semibold tracking-[-0.015em] text-[#111111]">
                    Ajukan Penghapusan Akun
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#6B6A66]">
                    Penghapusan akun akan ditinjau oleh administrator sebelum
                    diproses secara permanen sesuai kebijakan privasi kampus.
                  </p>

                  {!confirmDeleteOpen ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteOpen(true)}
                      className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-4 text-xs font-medium text-[#9F2F2D] hover:bg-[#FDEBEC]"
                    >
                      <TrashIcon className="h-3.5 w-3.5" />
                      <span>Ajukan Penghapusan Akun</span>
                    </button>
                  ) : (
                    <form
                      onSubmit={(e) => void handleSubmitDeleteRequest(e)}
                      className="mt-4 max-w-lg space-y-3"
                    >
                      <textarea
                        rows={3}
                        value={deleteReason}
                        onChange={(e) => setDeleteReason(e.target.value)}
                        placeholder="Tuliskan alasan pengajuan penghapusan akun (min. 10 karakter)..."
                        className="w-full rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 py-2 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="submit"
                          disabled={sendingDeleteReq}
                          className="inline-flex h-8 items-center rounded-[6px] bg-[#9F2F2D] px-3.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#822422] disabled:opacity-60"
                        >
                          {sendingDeleteReq ? "Mengirim..." : "Kirim Pengajuan"}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteOpen(false);
                            setDeleteReason("");
                          }}
                          className="inline-flex h-8 items-center rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 text-xs font-medium text-[#2F3437] hover:bg-[#F5F5F3]"
                        >
                          Batal
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      </main>

      <PageFooter />
    </div>
  );
}
