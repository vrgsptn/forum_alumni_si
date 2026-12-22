"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ThemeToggle } from "@/components/ui/theme-provider";
import { useToast } from "@/components/ui/toast-provider";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { getInitials } from "@/lib/auth-session";
import { getVerificationMeta, isAdminRole } from "@/lib/formatters";
import type {
  AlumniUser,
  ForumNotification,
  NavSection,
  Notification,
  VerificationStatus,
} from "@/types/forum";
import {
  BellIcon,
  ChevronDownIcon,
  CloseIcon,
  LogOutIcon,
  SearchIcon,
} from "./forum-icons";

interface LegacyUserLike {
  id: string;
  name?: string;
  fullName?: string;
  initials?: string;
  cohort?: number;
  cohortYear?: number;
  nim: string;
  role?: string;
  roleTitle?: string | null;
  company?: string | null;
  avatarUrl?: string | null;
  verificationStatus?: VerificationStatus;
  isVerified?: boolean;
}

export interface TopNavbarProps {
  user?: AlumniUser | LegacyUserLike | null;
  activeNav?: NavSection;
  onSelectNav?: (section: NavSection) => void;
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
  notifications?: Array<Notification | ForumNotification>;
  onMarkAllRead?: () => void;
}

interface NavItem {
  id: NavSection;
  label: string;
  href: string;
}

const BASE_NAV_ITEMS: NavItem[] = [
  { id: "beranda", label: "Beranda", href: "/" },
  { id: "direktori", label: "Direktori", href: "/direktori" },
  { id: "lowongan", label: "Lowongan", href: "/lowongan" },
  { id: "pengumuman", label: "Pengumuman", href: "/pengumuman" },
];

function formatRelativeTime(isoDate: string): string {
  const parsed = Date.parse(isoDate);
  if (Number.isNaN(parsed)) return isoDate;
  const diffSeconds = Math.max(0, Math.floor((Date.now() - parsed) / 1000));
  if (diffSeconds < 60) return "Baru saja";
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes} menit lalu`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} jam lalu`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return "Kemarin";
  if (diffDays < 7) return `${diffDays} hari lalu`;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(parsed));
}

function isRouteActive(pathname: string | null, item: NavItem): boolean {
  if (!pathname) return item.id === "beranda";
  if (item.href === "/") {
    return pathname === "/" || pathname.startsWith("/threads");
  }
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function TopNavbar({
  user: propUser,
  activeNav,
  onSelectNav,
  searchQuery: propSearchQuery,
  onSearchChange,
  notifications: propNotifications,
  onMarkAllRead,
}: TopNavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const toast = useToast();
  const {
    user: authUser,
    isAdmin: authIsAdmin,
    isVerifiedMember: authIsVerifiedMember,
    canAccessCommunity: authCanAccessCommunity,
    hasPermission,
    logout,
  } = useAuth();

  const resolvedUser = authUser ?? propUser ?? null;
  const isAdmin = authUser
    ? hasPermission("admin.access") && authIsAdmin
    : isAdminRole(resolvedUser?.role);
  const canAccessCommunity = authUser
    ? authCanAccessCommunity
    : Boolean(
        isAdmin ||
          (resolvedUser?.verificationStatus === "APPROVED" &&
            resolvedUser?.isVerified === true),
      );
  const isRestrictedMember = Boolean(resolvedUser) && !canAccessCommunity;
  void authIsVerifiedMember;

  const navItems = useMemo<NavItem[]>(() => {
    if (isAdmin) {
      return [...BASE_NAV_ITEMS, { id: "admin", label: "Admin", href: "/admin" }];
    }
    return BASE_NAV_ITEMS;
  }, [isAdmin]);

  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState("");
  const [apiNotifications, setApiNotifications] = useState<Notification[]>([]);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const isControlledSearch = typeof onSearchChange === "function";
  const currentSearch = isControlledSearch
    ? (propSearchQuery ?? "")
    : localSearch;

  useEffect(() => {
    if (propNotifications !== undefined || !authUser) {
      return;
    }

    let cancelled = false;
    apiFetch<
      | Notification[]
      | { notifications?: Notification[]; items?: Notification[] }
    >("/api/notifications")
      .then((res) => {
        if (cancelled) return;
        const list = Array.isArray(res)
          ? res
          : Array.isArray(res.notifications)
            ? res.notifications
            : Array.isArray(res.items)
              ? res.items
              : [];
        setApiNotifications(list);
      })
      .catch(() => {
        if (!cancelled) setApiNotifications([]);
      });

    return () => {
      cancelled = true;
    };
  }, [authUser, propNotifications]);

  const normalizedNotifications = useMemo(() => {
    if (propNotifications !== undefined) {
      return propNotifications.map((item) => {
        if ("isRead" in item) {
          return {
            id: item.id,
            title: item.title,
            detail: item.detail,
            linkUrl: item.linkUrl ?? null,
            unread: !item.isRead,
            timeLabel: formatRelativeTime(item.createdAt),
          };
        }
        return {
          id: item.id,
          title: item.title,
          detail: item.detail,
          linkUrl: null,
          unread: item.unread,
          timeLabel: item.timeLabel,
        };
      });
    }

    return apiNotifications.map((item) => ({
      id: item.id,
      title: item.title,
      detail: item.detail,
      linkUrl: item.linkUrl ?? null,
      unread: !item.isRead,
      timeLabel: formatRelativeTime(item.createdAt),
    }));
  }, [propNotifications, apiNotifications]);

  const unreadCount = normalizedNotifications.filter(
    (item) => item.unread,
  ).length;

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const isTyping =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable;

      if (event.key === "/" && !isTyping && canAccessCommunity) {
        event.preventDefault();
        searchInputRef.current?.focus();
      } else if (event.key === "Escape") {
        setNotifOpen(false);
        setProfileOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [canAccessCommunity]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  async function handleMarkAllRead() {
    if (onMarkAllRead) {
      onMarkAllRead();
      toast.success("Notifikasi ditandai terbaca");
      return;
    }

    const previous = apiNotifications;
    setApiNotifications((prev) =>
      prev.map((item) => ({ ...item, isRead: true })),
    );
    try {
      await apiFetch("/api/notifications/read-all", { method: "PATCH" });
      toast.success("Notifikasi ditandai terbaca");
    } catch {
      setApiNotifications(previous);
      toast.error(
        "Gagal memperbarui notifikasi",
        "Silakan coba beberapa saat lagi.",
      );
    }
  }

  async function handleLogout() {
    setIsLoggingOut(true);
    setProfileOpen(false);
    await logout();
    toast.info("Anda telah keluar", "Sesi akun berhasil diakhiri.");
    router.replace("/login");
    router.refresh();
  }

  function handleSearchInput(value: string) {
    if (onSearchChange) {
      onSearchChange(value);
    } else {
      setLocalSearch(value);
    }
  }

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isControlledSearch) return;
    const trimmed = localSearch.trim();
    router.push(trimmed ? `/?search=${encodeURIComponent(trimmed)}` : "/");
  }

  const displayName =
    (resolvedUser && "fullName" in resolvedUser ? resolvedUser.fullName : undefined) ||
    (resolvedUser && "name" in resolvedUser ? resolvedUser.name : undefined) ||
    "Anggota SI";
  const displayInitials =
    (resolvedUser && "initials" in resolvedUser && resolvedUser.initials) ||
    getInitials(displayName);
  const displayCohort =
    (resolvedUser && "cohortYear" in resolvedUser
      ? resolvedUser.cohortYear
      : undefined) ||
    (resolvedUser && "cohort" in resolvedUser ? resolvedUser.cohort : undefined);
  const displayRoleTitle =
    (resolvedUser && "roleTitle" in resolvedUser
      ? resolvedUser.roleTitle
      : undefined) ||
    (isAdmin
      ? "Administrator Forum"
      : resolvedUser && "academicStatus" in resolvedUser && resolvedUser.academicStatus === "STUDENT"
        ? "Mahasiswa Sistem Informasi"
        : "Alumni Sistem Informasi");
  const displayCompany =
    resolvedUser && "company" in resolvedUser ? resolvedUser.company : null;
  const verificationMeta = getVerificationMeta(
    resolvedUser?.verificationStatus,
    resolvedUser?.isVerified,
  );

  return (
    <header className="sticky top-0 z-30 border-b border-[#E6E5E0] bg-[#FFFFFF]/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
        {/* Left: Brand & Nav Links */}
        <div className="flex items-center gap-7">
          <Link
            href={canAccessCommunity ? "/" : "/profil"}
            onClick={() => {
              if (canAccessCommunity) {
                onSelectNav?.("beranda");
              }
            }}
            className="inline-flex items-center gap-2.5 text-left text-[#111111] transition-opacity hover:opacity-80"
          >
            <Image
              src="/images/logo-widyatama.png"
              alt="Logo Universitas Widyatama"
              width={32}
              height={32}
              className="h-8 w-8 shrink-0 object-contain"
              priority
            />
            <span className="flex flex-col leading-none">
              <span className="text-[13px] font-semibold tracking-tight text-[#111111]">
                Forum Alumni SI
              </span>
              <span className="mt-0.5 text-[11px] text-[#6B6A66]">
                Universitas Widyatama
              </span>
            </span>
          </Link>

          {canAccessCommunity ? (
            <nav aria-label="Navigasi utama" className="hidden items-center gap-1 md:flex">
              {navItems.map((item) => {
                const isActive = activeNav
                  ? activeNav === item.id || isRouteActive(pathname, item)
                  : isRouteActive(pathname, item);
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={() => onSelectNav?.(item.id)}
                    className={`rounded-[6px] px-3 py-1.5 text-[13px] transition-colors ${
                      isActive
                        ? "bg-[#F5F5F3] font-medium text-[#111111]"
                        : "text-[#5C5C58] hover:bg-[#F5F5F3]/70 hover:text-[#111111]"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          ) : (
            <div className="hidden items-center gap-2.5 md:flex">
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-[6px] border border-[#E6E5E0] bg-[#F5F5F3] px-2.5 py-1 text-xs font-medium text-[#2F3437]">
                <span
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${verificationMeta.dotClass}`}
                />
                <span>{verificationMeta.label}</span>
              </span>
              <Link
                href="/profil"
                className="rounded-[6px] bg-[#F5F5F3] px-3 py-1.5 text-[13px] font-medium text-[#111111] transition-colors hover:bg-[#E6E5E0]/70"
              >
                Profil &amp; Verifikasi
              </Link>
            </div>
          )}
        </div>

        {/* Right: Search, Notifications, Profile */}
        <div className="flex items-center gap-2.5">
          {/* Compact Search Input with "/" keystroke badge */}
          {canAccessCommunity ? (
            <form onSubmit={handleSearchSubmit} className="relative hidden sm:block">
              <label htmlFor="navbar-search" className="sr-only">
                Cari utas atau alumni
              </label>
              <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B6A66]" />
              <input
                ref={searchInputRef}
                id="navbar-search"
                name="search"
                type="text"
                value={currentSearch}
                onChange={(e) => handleSearchInput(e.target.value)}
                placeholder="Cari utas atau alumni..."
                className="h-8 w-48 rounded-[6px] border border-[#E6E5E0] bg-[#F5F5F3]/75 pl-8 pr-8 text-xs text-[#111111] placeholder:text-[#6B6A66]/80 transition-all focus:w-64 focus:border-[#111111] focus:bg-[#FFFFFF] focus:outline-none"
              />
              {currentSearch ? (
                <button
                  type="button"
                  onClick={() => handleSearchInput("")}
                  aria-label="Hapus pencarian"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#6B6A66] hover:text-[#111111]"
                >
                  <CloseIcon className="h-3.5 w-3.5" />
                </button>
              ) : (
                <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded-[4px] border border-[#E6E5E0] bg-[#FFFFFF] px-1.5 py-0.5 font-mono text-[10px] leading-none text-[#6B6A66]">
                  /
                </kbd>
              )}
            </form>
          ) : null}

          {/* Theme Toggle */}
          <ThemeToggle />

          {/* Notifications Popover */}
          <div ref={notifRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setNotifOpen((prev) => !prev);
                setProfileOpen(false);
              }}
              aria-label="Notifikasi"
              aria-expanded={notifOpen}
              className="relative flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] text-[#2F3437] transition-colors hover:bg-[#F5F5F3]"
            >
              <BellIcon className="h-4 w-4" />
              {unreadCount > 0 ? (
                <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#DC2626]" />
              ) : null}
            </button>

            {notifOpen ? (
              <div className="absolute right-0 mt-2 w-80 rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF] p-4 shadow-[0_4px_16px_rgba(17,17,17,0.06)]">
                <div className="flex items-center justify-between border-b border-[#E6E5E0] pb-2.5">
                  <span className="text-xs font-semibold text-[#111111]">
                    Notifikasi
                  </span>
                  {unreadCount > 0 ? (
                    <button
                      type="button"
                      onClick={() => void handleMarkAllRead()}
                      className="font-mono text-[11px] text-[#787774] hover:text-[#111111]"
                    >
                      Tandai dibaca
                    </button>
                  ) : (
                    <span className="font-mono text-[11px] text-[#787774]">
                      Semua terbaca
                    </span>
                  )}
                </div>

                {normalizedNotifications.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#787774]">
                    Belum ada notifikasi baru.
                  </p>
                ) : (
                  <ul className="no-scrollbar max-h-80 divide-y divide-[#EAEAEA] overflow-y-auto">
                    {normalizedNotifications.map((notif) => (
                      <li key={notif.id} className="py-3 first:pt-2.5 last:pb-0.5">
                        {notif.linkUrl ? (
                          <Link
                            href={canAccessCommunity ? notif.linkUrl : "/profil"}
                            onClick={() => setNotifOpen(false)}
                            className="block rounded-[4px] transition-opacity hover:opacity-80"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-xs font-medium text-[#111111]">
                                {notif.title}
                              </p>
                              {notif.unread ? (
                                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#1F6C9F]" />
                              ) : null}
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-[#787774]">
                              {notif.detail}
                            </p>
                            <p className="mt-1.5 font-mono text-[10px] text-[#787774]">
                              {notif.timeLabel}
                            </p>
                          </Link>
                        ) : (
                          <>
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-xs font-medium text-[#111111]">
                                {notif.title}
                              </p>
                              {notif.unread ? (
                                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#1F6C9F]" />
                              ) : null}
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-[#787774]">
                              {notif.detail}
                            </p>
                            <p className="mt-1.5 font-mono text-[10px] text-[#787774]">
                              {notif.timeLabel}
                            </p>
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}
          </div>

          {/* Alumni Profile Dropdown */}
          <div ref={profileRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setProfileOpen((prev) => !prev);
                setNotifOpen(false);
              }}
              aria-expanded={profileOpen}
              className="flex items-center gap-2 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] py-1 pl-1.5 pr-2.5 text-left transition-colors hover:bg-[#F5F5F3]"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-[4px] bg-[#1B2A59] font-mono text-[10px] font-medium text-[#FFFFFF]">
                {resolvedUser &&
                "avatarUrl" in resolvedUser &&
                resolvedUser.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={resolvedUser.avatarUrl}
                    alt={displayName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  displayInitials
                )}
              </span>
              <span className="hidden text-xs font-medium text-[#111111] lg:inline">
                {displayName}
              </span>
              <ChevronDownIcon className="h-3.5 w-3.5 text-[#6B6A66]" />
            </button>

            {profileOpen ? (
              <div className="absolute right-0 mt-2 w-60 rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF] p-3 shadow-[0_4px_16px_rgba(17,17,17,0.06)]">
                <div className="border-b border-[#E6E5E0] pb-2.5">
                  <p className="truncate text-[13px] font-semibold text-[#111111]">
                    {displayName}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-[#6B6A66]">
                    {displayCompany
                      ? `${displayRoleTitle}, ${displayCompany}`
                      : displayRoleTitle}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {displayCohort ? (
                      <span className="rounded-[5px] border border-[#E6E5E0] bg-[#F5F5F3] px-1.5 py-0.5 text-[10px] font-medium text-[#2F3437]">
                        SI {displayCohort}
                      </span>
                    ) : null}
                    {resolvedUser?.nim ? (
                      <span className="font-mono text-[10px] text-[#6B6A66]">
                        NIM {resolvedUser.nim}
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="mt-2 space-y-0.5">
                  <Link
                    href="/profil"
                    onClick={() => setProfileOpen(false)}
                    className="flex w-full items-center justify-between gap-2 rounded-[6px] px-2 py-1.5 text-xs text-[#2F3437] transition-colors hover:bg-[#F5F5F3] hover:text-[#111111]"
                  >
                    <span className="truncate">Profil &amp; Verifikasi</span>
                    <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[10px] font-medium text-[#2F3437]">
                      <span
                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${verificationMeta.dotClass}`}
                      />
                      <span>{verificationMeta.label}</span>
                    </span>
                  </Link>

                  {!isRestrictedMember ? (
                    <Link
                      href="/kiriman-saya"
                      onClick={() => setProfileOpen(false)}
                      className="flex w-full items-center justify-between gap-2 rounded-[6px] px-2 py-1.5 text-xs text-[#2F3437] transition-colors hover:bg-[#F5F5F3] hover:text-[#111111]"
                    >
                      <span className="truncate">Kiriman Saya</span>
                      <span className="shrink-0 font-mono text-[10px] text-[#6B6A66]">
                        Semua
                      </span>
                    </Link>
                  ) : null}

                  {!isRestrictedMember ? (
                    <Link
                      href="/settings?tab=tersimpan"
                      onClick={() => setProfileOpen(false)}
                      className="flex w-full items-center justify-between gap-2 rounded-[6px] px-2 py-1.5 text-xs text-[#2F3437] transition-colors hover:bg-[#F5F5F3] hover:text-[#111111]"
                    >
                      <span className="truncate">Tersimpan</span>
                      <span className="shrink-0 font-mono text-[10px] text-[#6B6A66]">
                        Arsip
                      </span>
                    </Link>
                  ) : null}

                  <Link
                    href="/settings"
                    onClick={() => setProfileOpen(false)}
                    className="flex w-full items-center justify-between gap-2 rounded-[6px] px-2 py-1.5 text-xs text-[#2F3437] transition-colors hover:bg-[#F5F5F3] hover:text-[#111111]"
                  >
                    <span className="truncate">Pengaturan</span>
                    <span className="shrink-0 font-mono text-[10px] text-[#6B6A66]">
                      Akun
                    </span>
                  </Link>

                  {!isRestrictedMember ? (
                    <Link
                      href="/masukan"
                      onClick={() => setProfileOpen(false)}
                      className="flex w-full items-center justify-between gap-2 rounded-[6px] px-2 py-1.5 text-xs text-[#2F3437] transition-colors hover:bg-[#F5F5F3] hover:text-[#111111]"
                    >
                      <span className="truncate">Masukan &amp; Laporan</span>
                      <span className="shrink-0 font-mono text-[10px] text-[#6B6A66]">
                        Bantuan
                      </span>
                    </Link>
                  ) : null}

                  {isAdmin ? (
                    <Link
                      href="/admin"
                      onClick={() => setProfileOpen(false)}
                      className="flex w-full items-center justify-between gap-2 rounded-[6px] px-2 py-1.5 text-xs text-[#2F3437] transition-colors hover:bg-[#F5F5F3] hover:text-[#111111]"
                    >
                      <span className="truncate">Console Admin</span>
                      <span className="shrink-0 rounded-[5px] border border-[#1B2A59]/20 bg-[#1B2A59]/[0.06] px-1.5 py-0.5 text-[10px] font-medium text-[#1B2A59]">
                        Admin
                      </span>
                    </Link>
                  ) : null}

                  <div className="my-1.5 border-y border-[#E6E5E0] py-2">
                    <p className="mb-1.5 px-1 text-[10px] font-medium text-[#6B6A66]">
                      Tema Tampilan
                    </p>
                    <ThemeToggle variant="segmented" />
                  </div>

                  <button
                    type="button"
                    disabled={isLoggingOut}
                    onClick={() => void handleLogout()}
                    className="flex w-full items-center gap-2 rounded-[6px] px-2 py-1.5 text-xs font-medium text-[#9F2F2D] transition-colors hover:bg-[#FDEBEC] disabled:opacity-60"
                  >
                    <LogOutIcon className="h-3.5 w-3.5" />
                    <span>{isLoggingOut ? "Mengeluarkan..." : "Keluar"}</span>
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Mobile Navigation Strip */}
      {canAccessCommunity ? (
        <div className="flex items-center gap-1 overflow-x-auto border-t border-[#E6E5E0] px-5 py-2 md:hidden">
          {navItems.map((item) => {
            const isActive = activeNav
              ? activeNav === item.id || isRouteActive(pathname, item)
              : isRouteActive(pathname, item);
            return (
              <Link
                key={item.id}
                href={item.href}
                onClick={() => onSelectNav?.(item.id)}
                className={`shrink-0 rounded-[6px] px-2.5 py-1 text-xs transition-colors ${
                  isActive
                    ? "bg-[#F5F5F3] font-medium text-[#111111]"
                    : "text-[#5C5C58]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2 border-t border-[#E6E5E0] px-5 py-2 md:hidden">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-[6px] border border-[#E6E5E0] bg-[#F5F5F3] px-2.5 py-1 text-xs font-medium text-[#2F3437]">
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${verificationMeta.dotClass}`}
            />
            <span>{verificationMeta.label}</span>
          </span>
          <Link
            href="/profil"
            className="rounded-[6px] bg-[#F5F5F3] px-2.5 py-1 text-xs font-medium text-[#111111]"
          >
            Profil &amp; Verifikasi
          </Link>
        </div>
      )}
    </header>
  );
}
