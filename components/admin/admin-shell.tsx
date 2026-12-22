"use client";

import {
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
  type SVGProps,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ActivityIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  BellIcon,
  ChartBarIcon,
  ChevronDownIcon,
  ClipboardCheckIcon,
  CloseIcon,
  InboxIcon,
  LayoutGridIcon,
  LogOutIcon,
  MegaphoneIcon,
  MenuIcon,
  ShieldCheckIcon,
  SlidersIcon,
  UsersIcon,
} from "@/components/home/forum-icons";
import { AdminUserAvatar } from "@/components/admin/admin-ui";
import { ThemeToggle } from "@/components/ui/theme-provider";
import { useToast } from "@/components/ui/toast-provider";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { getRoleMeta } from "@/lib/formatters";
import type { AdminOverviewData, AdminOverviewPendingCounts } from "@/types/forum";

type IconComponent = ComponentType<SVGProps<SVGSVGElement>>;

interface AdminNavItem {
  id: string;
  label: string;
  href: string;
  icon: IconComponent;
  isAllowed: (hasPermission: (p: string) => boolean) => boolean;
  getBadge?: (counts: AdminOverviewPendingCounts) => number;
}

const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  {
    id: "overview",
    label: "Ringkasan",
    href: "/admin",
    icon: LayoutGridIcon,
    isAllowed: () => true,
  },
  {
    id: "registrations",
    label: "Pendaftaran Alumni",
    href: "/admin/registrations",
    icon: ClipboardCheckIcon,
    isAllowed: (can) => can("registrations.read"),
    getBadge: (counts) => counts.registrations,
  },
  {
    id: "users",
    label: "Data Alumni & User",
    href: "/admin/users",
    icon: UsersIcon,
    isAllowed: (can) => can("users.read"),
  },
  {
    id: "requests",
    label: "Pengajuan & Moderasi",
    href: "/admin/requests",
    icon: SlidersIcon,
    isAllowed: (can) => can("requests.read") || can("content.manage"),
    getBadge: (counts) =>
      counts.changeRequests +
      counts.pendingJobs +
      (counts.pendingThreads ?? 0) +
      (counts.pendingEvents ?? 0),
  },
  {
    id: "feedback",
    label: "Masukan & Laporan",
    href: "/admin/feedback",
    icon: InboxIcon,
    isAllowed: (can) => can("reports.read"),
    getBadge: (counts) => counts.openReports,
  },
  {
    id: "content",
    label: "Konten & Acara",
    href: "/admin/content",
    icon: MegaphoneIcon,
    isAllowed: (can) => can("content.manage") || can("registry.read"),
  },
  {
    id: "admins",
    label: "Admin & RBAC",
    href: "/admin/admins",
    icon: ShieldCheckIcon,
    isAllowed: (can) => can("admins.manage") || can("permissions.manage"),
  },
  {
    id: "reports",
    label: "Laporan & Ekspor",
    href: "/admin/reports",
    icon: ChartBarIcon,
    isAllowed: (can) => can("analytics.read") || can("export.data"),
  },
  {
    id: "audit",
    label: "Audit Log",
    href: "/admin/audit",
    icon: ActivityIcon,
    isAllowed: (can) => can("audit.read"),
  },
];

const EMPTY_COUNTS: AdminOverviewPendingCounts = {
  registrations: 0,
  changeRequests: 0,
  openReports: 0,
  pendingJobs: 0,
  pendingThreads: 0,
  pendingEvents: 0,
};

function isNavItemActive(pathname: string, href: string): boolean {
  if (href === "/admin") {
    return pathname === "/admin";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function AdminShellInner({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/admin";
  const toast = useToast();
  const {
    user,
    isLoading: authLoading,
    canAccessCommunity,
    hasPermission,
    logout,
  } = useAuth();
  const canAccessAdmin = hasPermission("admin.access");
  const canReadAnalytics = hasPermission("analytics.read");

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [pendingOpen, setPendingOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [pendingCounts, setPendingCounts] =
    useState<AdminOverviewPendingCounts>(EMPTY_COUNTS);

  const pendingRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const isLoginRoute = pathname === "/admin/login";

  useEffect(() => {
    if (isLoginRoute || !canAccessAdmin || !canReadAnalytics) return;
    let cancelled = false;

    apiFetch<AdminOverviewData>("/api/admin/overview")
      .then((data) => {
        if (cancelled || !data?.pendingCounts) return;
        setPendingCounts({
          registrations: data.pendingCounts.registrations ?? 0,
          changeRequests: data.pendingCounts.changeRequests ?? 0,
          openReports: data.pendingCounts.openReports ?? 0,
          pendingJobs: data.pendingCounts.pendingJobs ?? 0,
          pendingThreads: data.pendingCounts.pendingThreads ?? 0,
          pendingEvents: data.pendingCounts.pendingEvents ?? 0,
        });
      })
      .catch(() => {
        // Keep zero defaults if overview endpoint is unavailable
      });

    return () => {
      cancelled = true;
    };
  }, [isLoginRoute, canAccessAdmin, canReadAnalytics, pathname]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (pendingRef.current && !pendingRef.current.contains(target)) {
        setPendingOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setPendingOpen(false);
        setProfileOpen(false);
        setMobileMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const visibleNavItems = useMemo(
    () => ADMIN_NAV_ITEMS.filter((item) => item.isAllowed(hasPermission)),
    [hasPermission],
  );

  const activeNavItem = useMemo(
    () =>
      visibleNavItems.find((item) => isNavItemActive(pathname, item.href)) ??
      visibleNavItems[0],
    [visibleNavItems, pathname],
  );

  if (isLoginRoute) {
    return <>{children}</>;
  }

  if (authLoading && !user) {
    return (
      <div className="flex min-h-screen bg-[#FBFBFA]">
        <div className="hidden w-64 shrink-0 border-r border-[#262624] bg-[#141413] lg:block" />
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="h-14 border-b border-[#E6E5E0] bg-[#FFFFFF]" />
          <main className="flex-1 px-5 py-8 sm:px-8">{children}</main>
        </div>
      </div>
    );
  }

  if (!authLoading && (!user || !canAccessAdmin)) {
    const backHref = user && !canAccessCommunity ? "/profil" : "/";
    const backLabel =
      user && !canAccessCommunity
        ? "Kembali ke Profil Saya"
        : "Kembali ke Website Alumni";

    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FBFBFA] px-5 py-16 text-[#111111]">
        <div className="w-full max-w-lg rounded-[12px] border border-[#E6E5E0] bg-[#FFFFFF] p-8 text-center sm:p-10">
          <span className="inline-block rounded-[6px] border border-[#9F2F2D]/20 bg-[#FDEBEC] px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-[#9F2F2D]">
            403 &middot; Akses Terbatas
          </span>
          <h1 className="mt-4 font-sans text-2xl font-semibold tracking-[-0.02em] text-[#111111]">
            Console Khusus Administrator
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[#6B6A66]">
            {user
              ? "Akun yang sedang aktif tidak memiliki hak akses administrator untuk membuka console tata kelola."
              : "Sesi administrator tidak ditemukan atau telah berakhir. Silakan masuk melalui portal administrator."}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/admin/login"
              className="inline-flex items-center gap-2 rounded-[6px] bg-[#111111] px-4 py-2.5 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#2A2A28]"
            >
              <span>Masuk ke Console Admin</span>
              <ArrowRightIcon className="h-3.5 w-3.5" />
            </Link>
            <Link
              href={backHref}
              className="inline-flex items-center gap-2 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-4 py-2.5 text-xs font-medium text-[#2F3437] transition-colors hover:bg-[#F5F5F3] hover:text-[#111111]"
            >
              <ArrowLeftIcon className="h-3.5 w-3.5" />
              <span>{backLabel}</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const roleMeta = getRoleMeta(user?.role);
  const canReadRegistrations = hasPermission("registrations.read");
  const canModerateOrRequests =
    hasPermission("requests.read") || hasPermission("content.manage");
  const canReadReports = hasPermission("reports.read");
  const hasAnyPendingQueue =
    canReadRegistrations || canModerateOrRequests || canReadReports;
  const totalModerationPending =
    pendingCounts.changeRequests +
    pendingCounts.pendingJobs +
    (pendingCounts.pendingThreads ?? 0) +
    (pendingCounts.pendingEvents ?? 0);
  const totalPendingActions =
    (canReadRegistrations ? pendingCounts.registrations : 0) +
    (canModerateOrRequests ? totalModerationPending : 0) +
    (canReadReports ? pendingCounts.openReports : 0);

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#141413] text-[#FBFBFA]">
      <div>
        {/* Brand Header */}
        <div className="flex h-14 items-center justify-between border-b border-[#262624] px-4">
          <Link
            href="/admin"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-2.5 text-left"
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
              <span className="text-[13px] font-semibold tracking-tight text-[#FBFBFA]">
                Console Admin
              </span>
              <span className="mt-1 text-[11px] text-[#8E8D88]">
                Prodi SI Widyatama
              </span>
            </span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Tutup navigasi"
            className="rounded-[6px] p-1 text-[#8E8D88] hover:bg-white/[0.06] hover:text-[#FBFBFA] lg:hidden"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav aria-label="Navigasi console admin" className="space-y-1 px-3 py-4">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = isNavItemActive(pathname, item.href);
            const badgeCount = item.getBadge ? item.getBadge(pendingCounts) : 0;

            return (
              <Link
                key={item.id}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`relative flex items-center justify-between gap-2.5 rounded-[7px] px-2.5 py-2 text-[13px] transition-colors ${
                  active
                    ? "bg-[#222220] font-medium text-[#FFFFFF] ring-1 ring-white/[0.08]"
                    : "text-[#A1A09A] hover:bg-white/[0.05] hover:text-[#FBFBFA]"
                }`}
              >
                {active ? (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-1.5 left-0 top-1.5 w-[2px] rounded-r-full bg-[#FBFBFA]"
                  />
                ) : null}
                <span className="flex min-w-0 items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? "text-[#FFFFFF]" : ""
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {badgeCount > 0 ? (
                  <span className="shrink-0 rounded-[5px] border border-[#F59E0B]/25 bg-[#F59E0B]/15 px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums text-[#FCD34D]">
                    {badgeCount}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Sidebar Footer */}
      <div className="border-t border-[#262624]">
        <Link
          href="/"
          onClick={() => setMobileMenuOpen(false)}
          className="flex items-center justify-between px-4 py-3.5 text-xs font-medium text-[#A1A09A] transition-colors hover:bg-white/[0.04] hover:text-[#FFFFFF]"
        >
          <span>Website Alumni</span>
          <ArrowRightIcon className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#FBFBFA] text-[#111111]">
      {/* Desktop Fixed/Sticky Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-[#262624] bg-[#141413] lg:sticky lg:top-0 lg:block lg:h-screen lg:overflow-y-auto">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-over Drawer */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#111111]/40 backdrop-blur-[1px] dark:bg-black/60"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-64 border-r border-[#262624] bg-[#141413]">
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Topbar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-[#E6E5E0] bg-[#FFFFFF] px-5 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu console admin"
              className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] text-[#2F3437] hover:bg-[#F5F5F3] lg:hidden"
            >
              <MenuIcon className="h-4 w-4" />
            </button>

            <div className="flex min-w-0 items-center gap-2 text-xs">
              <span className="hidden text-[#6B6A66] sm:inline">Admin</span>
              <span className="hidden text-[#D4D3CE] sm:inline">/</span>
              <h1 className="truncate font-medium text-[#111111]">
                {activeNavItem?.label ?? "Ringkasan"}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Theme Toggle */}
            <ThemeToggle />

            {/* Pending Actions Quick Dropdown */}
            {hasAnyPendingQueue ? (
              <div ref={pendingRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setPendingOpen((prev) => !prev);
                    setProfileOpen(false);
                  }}
                  aria-label="Antrean tindakan admin"
                  aria-expanded={pendingOpen}
                  className="relative inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-2.5 text-xs text-[#2F3437] transition-colors hover:bg-[#F5F5F3]"
                >
                  <BellIcon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Antrean</span>
                  {totalPendingActions > 0 ? (
                    <span className="rounded-[5px] bg-[#FEF3C7] px-1.5 py-0.5 font-mono text-[10px] font-medium leading-none tabular-nums text-[#92400E]">
                      {totalPendingActions}
                    </span>
                  ) : null}
                </button>

                {pendingOpen ? (
                  <div className="absolute right-0 mt-2 w-72 rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF] p-4 shadow-[0_4px_16px_rgba(17,17,17,0.06)]">
                    <div className="border-b border-[#E6E5E0] pb-2.5">
                      <p className="text-xs font-semibold text-[#111111]">
                        Tindakan Menunggu Tinjauan
                      </p>
                    </div>
                    <div className="mt-2.5 space-y-1.5">
                      {canReadRegistrations ? (
                        <Link
                          href="/admin/registrations"
                          onClick={() => setPendingOpen(false)}
                          className="flex items-center justify-between rounded-[6px] px-2.5 py-2 text-xs text-[#2F3437] hover:bg-[#F5F5F3] hover:text-[#111111]"
                        >
                          <span>Pendaftaran Alumni</span>
                          <span className="rounded-[5px] bg-[#FEF3C7] px-2 py-0.5 font-mono text-[10px] tabular-nums text-[#92400E]">
                            {pendingCounts.registrations}
                          </span>
                        </Link>
                      ) : null}
                      {canModerateOrRequests ? (
                        <Link
                          href="/admin/requests"
                          onClick={() => setPendingOpen(false)}
                          className="flex items-center justify-between rounded-[6px] px-2.5 py-2 text-xs text-[#2F3437] hover:bg-[#F5F5F3] hover:text-[#111111]"
                        >
                          <span>Pengajuan &amp; Moderasi</span>
                          <span className="rounded-[5px] bg-[#F5F5F3] px-2 py-0.5 font-mono text-[10px] tabular-nums text-[#111111]">
                            {totalModerationPending}
                          </span>
                        </Link>
                      ) : null}
                      {canReadReports ? (
                        <Link
                          href="/admin/feedback"
                          onClick={() => setPendingOpen(false)}
                          className="flex items-center justify-between rounded-[6px] px-2.5 py-2 text-xs text-[#2F3437] hover:bg-[#F5F5F3] hover:text-[#111111]"
                        >
                          <span>Masukan &amp; Laporan</span>
                          <span className="rounded-[5px] bg-[#FDEBEC] px-2 py-0.5 font-mono text-[10px] tabular-nums text-[#9F2F2D]">
                            {pendingCounts.openReports}
                          </span>
                        </Link>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* Admin Profile Dropdown */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((prev) => !prev);
                  setPendingOpen(false);
                }}
                aria-expanded={profileOpen}
                className="flex items-center gap-2 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] py-1 pl-1.5 pr-2.5 text-left transition-colors hover:bg-[#F5F5F3]"
              >
                <AdminUserAvatar
                  fullName={user?.fullName}
                  avatarUrl={user?.avatarUrl}
                  size="xs"
                  variant="obsidian"
                />
                <span className="hidden text-xs font-medium text-[#111111] sm:inline">
                  {user?.fullName ?? "Administrator"}
                </span>
                <ChevronDownIcon className="h-3.5 w-3.5 text-[#6B6A66]" />
              </button>

              {profileOpen ? (
                <div className="absolute right-0 mt-2 w-64 rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF] p-4 shadow-[0_4px_16px_rgba(17,17,17,0.06)]">
                  <div className="border-b border-[#E6E5E0] pb-3">
                    <p className="text-sm font-semibold text-[#111111]">
                      {user?.fullName}
                    </p>
                    <p className="mt-0.5 truncate font-mono text-[11px] text-[#6B6A66]">
                      {user?.email}
                    </p>
                    <div className="mt-2">
                      <span
                        className={`inline-block rounded-[5px] px-2 py-0.5 text-[10px] font-medium tracking-[0.02em] ${roleMeta.badgeClass}`}
                      >
                        {roleMeta.label}
                      </span>
                    </div>
                  </div>

                  <div className="mt-2.5 space-y-1">
                    <Link
                      href="/"
                      onClick={() => setProfileOpen(false)}
                      className="flex w-full items-center justify-between rounded-[6px] px-2.5 py-2 text-xs text-[#2F3437] transition-colors hover:bg-[#F5F5F3] hover:text-[#111111]"
                    >
                      <span>Website Alumni</span>
                      <ArrowRightIcon className="h-3.5 w-3.5 text-[#6B6A66]" />
                    </Link>

                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        toast.info(
                          "Keluar dari Console Admin",
                          "Sesi administrator berhasil diakhiri.",
                        );
                        void logout("/admin/login");
                      }}
                      className="flex w-full items-center gap-2 rounded-[6px] px-2.5 py-2 text-xs font-medium text-[#9F2F2D] transition-colors hover:bg-[#FDEBEC]"
                    >
                      <LogOutIcon className="h-3.5 w-3.5" />
                      <span>Keluar</span>
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        {/* Workspace Content */}
        <main className="flex-1 px-5 py-8 sm:px-8">{children}</main>
      </div>
    </div>
  );
}

export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={<div className="min-h-screen bg-[#FBFBFA]">{children}</div>}
    >
      <AdminShellInner>{children}</AdminShellInner>
    </Suspense>
  );
}
