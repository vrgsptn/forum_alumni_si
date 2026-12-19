"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useToast } from "@/components/ui/toast-provider";
import { apiFetch, apiFetchEnvelope } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import {
  formatDateId,
  getAnnouncementCategoryStyle,
  getErrorMessage,
  getEventAttendeeCount,
  getThreadSupportCount,
  getVerificationMeta,
  isEventAttending,
  unwrapItems,
  type EventWithAttendance,
} from "@/lib/formatters";
import type {
  AlumniUser,
  Announcement,
  Category,
  JobPosting,
  PaginationMeta,
  Thread,
} from "@/types/forum";
import { ComposerModal } from "./composer-modal";
import { DiscussionFeed } from "./discussion-feed";
import { MegaphoneIcon, PinIcon, PlusIcon } from "./forum-icons";
import { HomeSidebar } from "./home-sidebar";
import { PageFooter } from "./page-footer";
import { TopNavbar } from "./top-navbar";

export function HomepageClient() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("search") ?? "";
  const { user, isLoading: authLoading, canAccessCommunity, hasPermission } =
    useAuth();
  const toast = useToast();

  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [debouncedSearch, setDebouncedSearch] = useState(initialQuery);
  const [activeCategorySlug, setActiveCategorySlug] = useState("all");
  const [sortBy, setSortBy] = useState<"latest" | "popular">("latest");
  const [page, setPage] = useState(1);

  const [categories, setCategories] = useState<Category[]>([]);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [threadsMeta, setThreadsMeta] = useState<PaginationMeta | null>(null);
  const [threadsLoading, setThreadsLoading] = useState(true);
  const [threadsError, setThreadsError] = useState<string | null>(null);

  const [events, setEvents] = useState<EventWithAttendance[]>([]);
  const [jobs, setJobs] = useState<JobPosting[]>([]);
  const [directoryHighlights, setDirectoryHighlights] = useState<AlumniUser[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [sidebarLoading, setSidebarLoading] = useState(true);
  const [sidebarError, setSidebarError] = useState<string | null>(null);

  const [composerOpen, setComposerOpen] = useState(false);

  const [sidebarReloadTick, setSidebarReloadTick] = useState(0);
  const [threadsReloadTick, setThreadsReloadTick] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
      setPage(1);
    }, 280);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    if (!canAccessCommunity) return;
    let cancelled = false;

    Promise.all([
      apiFetch<Category[] | { items?: Category[] }>("/api/categories"),
      apiFetch<EventWithAttendance[] | { items?: EventWithAttendance[] }>(
        "/api/events",
      ),
      apiFetch<JobPosting[] | { items?: JobPosting[] }>("/api/jobs?limit=3"),
      apiFetch<{ items?: AlumniUser[] } | AlumniUser[]>(
        "/api/users/directory?limit=3",
      ),
      apiFetch<Announcement[] | { items?: Announcement[] }>(
        "/api/announcements?limit=2",
      ).catch(() => [] as Announcement[]),
    ])
      .then(([catRes, eventRes, jobRes, dirRes, annRes]) => {
        if (cancelled) return;
        setCategories(unwrapItems<Category>(catRes, ["categories"]));
        setEvents(unwrapItems<EventWithAttendance>(eventRes, ["events"]));
        setJobs(unwrapItems<JobPosting>(jobRes, ["jobs"]));
        setDirectoryHighlights(unwrapItems<AlumniUser>(dirRes, ["users"]));
        setAnnouncements(unwrapItems<Announcement>(annRes, ["announcements"]));
        setSidebarError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setSidebarError(
          getErrorMessage(err, "Gagal memuat agenda, lowongan, dan sorotan alumni."),
        );
      })
      .finally(() => {
        if (!cancelled) {
          setSidebarLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [canAccessCommunity, sidebarReloadTick]);

  useEffect(() => {
    if (!canAccessCommunity) return;
    let cancelled = false;
    const params = new URLSearchParams();
    if (activeCategorySlug !== "all") {
      params.set("category", activeCategorySlug);
    }
    if (debouncedSearch) {
      params.set("search", debouncedSearch);
    }
    params.set("sort", sortBy);
    params.set("page", String(page));
    params.set("limit", "20");

    apiFetchEnvelope<
      Thread[] | { items?: Thread[]; threads?: Thread[]; meta?: PaginationMeta }
    >(`/api/threads?${params.toString()}`)
      .then((envelope) => {
        if (cancelled) return;
        const items = unwrapItems<Thread>(envelope.data, ["threads"]);
        const nestedMeta =
          envelope.data &&
          typeof envelope.data === "object" &&
          !Array.isArray(envelope.data) &&
          "meta" in envelope.data
            ? envelope.data.meta
            : undefined;

        setThreads(items);
        setThreadsMeta(envelope.meta ?? nestedMeta ?? null);
        setThreadsError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setThreadsError(
          getErrorMessage(err, "Gagal memuat daftar utas diskusi dari server."),
        );
      })
      .finally(() => {
        if (!cancelled) {
          setThreadsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    canAccessCommunity,
    activeCategorySlug,
    debouncedSearch,
    sortBy,
    page,
    threadsReloadTick,
  ]);

  const reloadSidebar = useCallback(() => {
    setSidebarLoading(true);
    setSidebarError(null);
    setSidebarReloadTick((n) => n + 1);
  }, []);

  const reloadThreads = useCallback(() => {
    setThreadsLoading(true);
    setThreadsError(null);
    setThreadsReloadTick((n) => n + 1);
  }, []);

  async function handleToggleSupport(threadId: string) {
    const target = threads.find((item) => item.id === threadId);
    if (!target) return;

    const wasSupported = Boolean(target.isSupported);
    const prevCount = getThreadSupportCount(target);

    setThreads((prev) =>
      prev.map((item) =>
        item.id === threadId
          ? {
              ...item,
              isSupported: !wasSupported,
              supportCount: Math.max(0, prevCount + (wasSupported ? -1 : 1)),
            }
          : item,
      ),
    );

    try {
      const res = await apiFetch<{
        isSupported?: boolean;
        supported?: boolean;
        supportCount?: number;
      }>(`/api/threads/${threadId}/support`, { method: "POST" });

      if (res && typeof res === "object") {
        setThreads((prev) =>
          prev.map((item) =>
            item.id === threadId
              ? {
                  ...item,
                  isSupported: res.isSupported ?? res.supported ?? !wasSupported,
                  supportCount:
                    typeof res.supportCount === "number"
                      ? res.supportCount
                      : item.supportCount,
                }
              : item,
          ),
        );
      }
    } catch (err) {
      setThreads((prev) =>
        prev.map((item) =>
          item.id === threadId
            ? { ...item, isSupported: wasSupported, supportCount: prevCount }
            : item,
        ),
      );
      toast.error(
        "Gagal memperbarui dukungan",
        getErrorMessage(err, "Tidak dapat memproses dukungan utas."),
      );
    }
  }

  async function handleToggleBookmark(threadId: string) {
    const target = threads.find((item) => item.id === threadId);
    if (!target) return;

    const wasBookmarked = Boolean(target.isBookmarked);
    setThreads((prev) =>
      prev.map((item) =>
        item.id === threadId ? { ...item, isBookmarked: !wasBookmarked } : item,
      ),
    );

    try {
      const res = await apiFetch<{ isBookmarked?: boolean; bookmarked?: boolean }>(
        `/api/threads/${threadId}/bookmark`,
        { method: "POST" },
      );

      const nextBookmarked =
        res && typeof res === "object"
          ? (res.isBookmarked ?? res.bookmarked ?? !wasBookmarked)
          : !wasBookmarked;

      setThreads((prev) =>
        prev.map((item) =>
          item.id === threadId ? { ...item, isBookmarked: nextBookmarked } : item,
        ),
      );

      if (nextBookmarked) {
        toast.success(
          "Utas disimpan",
          "Utas ditambahkan ke daftar simpanan Anda.",
        );
      } else {
        toast.info(
          "Utas dihapus dari simpanan",
          "Utas tidak lagi berada di daftar simpanan.",
        );
      }
    } catch (err) {
      setThreads((prev) =>
        prev.map((item) =>
          item.id === threadId ? { ...item, isBookmarked: wasBookmarked } : item,
        ),
      );
      toast.error(
        "Gagal memperbarui simpanan",
        getErrorMessage(err, "Tidak dapat menyimpan status bookmark utas."),
      );
    }
  }

  async function handleToggleRsvp(eventId: string) {
    const target = events.find((item) => item.id === eventId);
    if (!target) return;

    const wasAttending = isEventAttending(target);
    const prevCount = getEventAttendeeCount(target);

    setEvents((prev) =>
      prev.map((item) =>
        item.id === eventId
          ? {
              ...item,
              isAttending: !wasAttending,
              isRsvped: !wasAttending,
              attendeeCount: Math.max(0, prevCount + (wasAttending ? -1 : 1)),
            }
          : item,
      ),
    );

    try {
      const res = await apiFetch<{
        attending?: boolean;
        isAttending?: boolean;
        isRsvped?: boolean;
        attendeeCount?: number;
      }>(`/api/events/${eventId}/rsvp`, { method: "POST" });

      const nextAttending =
        res && typeof res === "object"
          ? (res.attending ?? res.isAttending ?? res.isRsvped ?? !wasAttending)
          : !wasAttending;

      if (res && typeof res === "object") {
        setEvents((prev) =>
          prev.map((item) =>
            item.id === eventId
              ? {
                  ...item,
                  isAttending: nextAttending,
                  isRsvped: nextAttending,
                  attendeeCount:
                    typeof res.attendeeCount === "number"
                      ? res.attendeeCount
                      : item.attendeeCount,
                }
              : item,
          ),
        );
      }

      if (nextAttending) {
        toast.success(
          "RSVP tercatat",
          `Minat hadir Anda untuk "${target.title}" telah dicatat.`,
        );
      } else {
        toast.info(
          "RSVP dibatalkan",
          `Catatan kehadiran Anda pada "${target.title}" dibatalkan.`,
        );
      }
    } catch (err) {
      setEvents((prev) =>
        prev.map((item) =>
          item.id === eventId
            ? {
                ...item,
                isAttending: wasAttending,
                isRsvped: wasAttending,
                attendeeCount: prevCount,
              }
            : item,
        ),
      );
      toast.error(
        "Gagal memperbarui RSVP",
        getErrorMessage(err, "Tidak dapat memperbarui status kehadiran acara."),
      );
    }
  }

  function handleThreadCreated(created: Thread) {
    setThreads((prev) => [created, ...prev]);
    setThreadsMeta((prev) =>
      prev ? { ...prev, total: prev.total + 1 } : prev,
    );
    setActiveCategorySlug("all");
    setSortBy("latest");
    setPage(1);
  }

  const firstName = user?.fullName?.split(" ")[0] || "Rekan";
  const verificationMeta = user
    ? getVerificationMeta(user.verificationStatus, user.isVerified)
    : null;
  const totalThreadCount = threadsMeta?.total ?? threads.length;
  const canCreateThread =
    hasPermission("threads.create") || hasPermission("content.manage");

  return (
    <div className="relative min-h-screen bg-[#FBFBFA] text-[#111111]">
      {/* Fixed ambient warm radial light spot (low opacity) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div
          className="absolute right-0 top-12 h-[480px] w-[480px] rounded-full opacity-[0.03]"
          style={{
            background:
              "radial-gradient(circle, #956400 0%, rgba(149, 100, 0, 0) 70%)",
          }}
        />
      </div>

      <TopNavbar
        activeNav="beranda"
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
      />

      <main className="relative mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
        {/* Zone A: Editorial Welcome Header + Campus Banner */}
        <section className="editorial-dot-bg overflow-hidden rounded-[12px] border border-[#EAEAEA] bg-[#FFFFFF] p-6 sm:p-8 lg:p-9">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <div className="flex flex-wrap items-center gap-2.5">
                {user?.cohortYear ? (
                  <span className="rounded-full bg-[#EDF3EC] px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.05em] text-[#346538]">
                    SI Angkatan {user.cohortYear}
                  </span>
                ) : (
                  <span className="rounded-full bg-[#F7F6F3] px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.05em] text-[#787774]">
                    Forum Alumni SI
                  </span>
                )}
                <span className="font-mono text-[11px] text-[#787774]">
                  Universitas Widyatama &middot; {totalThreadCount} utas aktif
                </span>
              </div>

              <h1 className="font-serif text-[34px] font-normal leading-[1.1] tracking-[-0.03em] text-[#111111] sm:text-[42px]">
                {authLoading
                  ? "Selamat datang di Forum Alumni."
                  : `Selamat datang kembali, ${firstName}.`}
              </h1>

              <p className="max-w-xl text-sm leading-[1.65] text-[#787774] sm:text-[15px]">
                Ikuti perkembangan diskusi lintas angkatan, catatan arsitektur
                sistem, serta peluang rujukan karir yang dibagikan langsung oleh
                rekan alumni dan mahasiswa Sistem Informasi Universitas Widyatama.
              </p>

              {user && verificationMeta && user.verificationStatus !== "APPROVED" ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[#EAEAEA] bg-[#F9F9F8] px-4 py-3 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.05em] ${verificationMeta.badgeClass}`}
                    >
                      {verificationMeta.label}
                    </span>
                    <span className="text-[#2F3437]">
                      {user.verificationStatus === "UNDER_REVIEW"
                        ? "Dokumen verifikasi Anda sedang ditinjau oleh tim verifikator."
                        : user.verificationStatus === "NEEDS_REVISION"
                          ? "Admin meminta perbaikan data atau dokumen verifikasi Anda."
                          : user.verificationStatus === "REJECTED"
                            ? "Pengajuan verifikasi ditolak. Periksa catatan peninjau di halaman profil."
                            : "Lengkapi dokumen KTM atau bukti alumni untuk verifikasi akun."}
                    </span>
                  </div>
                  <Link
                    href="/profil"
                    className="font-mono text-[11px] font-medium text-[#111111] underline decoration-[#CFCFCF] underline-offset-4 hover:decoration-[#111111]"
                  >
                    Kelola Verifikasi
                  </Link>
                </div>
              ) : null}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                {canCreateThread ? (
                  <button
                    type="button"
                    onClick={() => setComposerOpen(true)}
                    className="inline-flex items-center gap-2 rounded-[6px] bg-[#111111] px-4 py-2.5 text-sm font-medium text-[#FFFFFF] transition-all duration-150 hover:bg-[#333333] active:scale-[0.98]"
                  >
                    <PlusIcon className="h-4 w-4" />
                    <span>Buat Utas Diskusi</span>
                  </button>
                ) : (
                  <span
                    aria-disabled="true"
                    className="inline-flex items-center gap-2 rounded-[6px] border border-[#EAEAEA] bg-[#F7F6F3] px-4 py-2.5 text-xs font-medium text-[#787774]"
                  >
                    Pembuatan utas baru dibatasi pada akun Anda
                  </span>
                )}
                <Link
                  href="/direktori"
                  className="inline-flex items-center rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-4 py-2.5 text-sm font-medium text-[#111111] transition-colors hover:bg-[#F7F6F3]"
                >
                  Jelajahi Direktori
                </Link>
              </div>
            </div>

            <figure className="lg:col-span-5">
              <div className="overflow-hidden rounded-[10px] border border-[#EAEAEA] bg-[#F7F6F3]">
                <Image
                  src="/images/banner-widyatama.webp"
                  alt="Ilustrasi Gedung Universitas Widyatama — l'Arc d'Academia"
                  width={1024}
                  height={768}
                  priority
                  className="aspect-[4/3] w-full object-cover"
                />
              </div>
              <figcaption className="mt-2 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.06em] text-[#787774]">
                <span>l&apos;Arc d&apos;Academia</span>
                <span>Universitas Widyatama, Bandung</span>
              </figcaption>
            </figure>
          </div>
        </section>

        {/* Pinned / Latest Announcements Strip */}
        {announcements.length > 0 ? (
          <section
            aria-label="Pengumuman terbaru"
            className="mt-6 rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF] px-5 py-4 sm:px-6"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.06em] text-[#111111]">
                <MegaphoneIcon className="h-4 w-4 text-[#787774]" />
                <span>Pengumuman Terbaru</span>
              </div>
              <Link
                href="/pengumuman"
                className="font-mono text-[11px] text-[#787774] underline decoration-[#EAEAEA] underline-offset-4 hover:text-[#111111] hover:decoration-[#111111]"
              >
                Lihat semua pengumuman
              </Link>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
              {announcements.slice(0, 2).map((item) => {
                const catStyle = getAnnouncementCategoryStyle(item.category);
                return (
                  <Link
                    key={item.id}
                    href="/pengumuman"
                    className="flex items-start justify-between gap-3 rounded-[8px] border border-[#EAEAEA] bg-[#F9F9F8] p-3.5 transition-colors hover:bg-[#F7F6F3]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.05em] ${catStyle.bg} ${catStyle.text}`}
                        >
                          {item.category}
                        </span>
                        {item.isPinned ? (
                          <PinIcon className="h-3 w-3 text-[#787774]" />
                        ) : null}
                      </div>
                      <p className="mt-1.5 truncate text-xs font-semibold text-[#111111]">
                        {item.title}
                      </p>
                      <p className="mt-0.5 line-clamp-1 text-xs text-[#787774]">
                        {item.body}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-[#787774]">
                      {formatDateId(item.publishedAt || item.createdAt)}
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>
        ) : null}

        {/* Zones B & C: 2-Column Editorial Bento Grid */}
        <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          {/* Zone B: Category Filter + Discussion Feed */}
          <div className="lg:col-span-8">
            <DiscussionFeed
              categories={categories}
              threads={threads}
              meta={threadsMeta}
              isLoading={threadsLoading}
              error={threadsError}
              activeCategorySlug={activeCategorySlug}
              onSelectCategory={(slug) => {
                setThreadsLoading(true);
                setActiveCategorySlug(slug);
                setPage(1);
              }}
              sortBy={sortBy}
              onChangeSort={(nextSort) => {
                setThreadsLoading(true);
                setSortBy(nextSort);
                setPage(1);
              }}
              onToggleSupport={(threadId) => void handleToggleSupport(threadId)}
              onToggleBookmark={(threadId) => void handleToggleBookmark(threadId)}
              onRetry={reloadThreads}
              onPageChange={(nextPage) => {
                setThreadsLoading(true);
                setPage(nextPage);
              }}
              searchQuery={searchQuery}
              onResetFilters={() => {
                setThreadsLoading(true);
                setActiveCategorySlug("all");
                setSearchQuery("");
                setPage(1);
              }}
            />
          </div>

          {/* Zone C: Right Sidebar */}
          <div className="lg:col-span-4">
            <HomeSidebar
              events={events}
              jobs={jobs}
              directoryHighlights={directoryHighlights}
              isLoading={sidebarLoading}
              error={sidebarError}
              onToggleRsvp={(eventId) => void handleToggleRsvp(eventId)}
              onRetry={reloadSidebar}
            />
          </div>
        </div>
      </main>

      <PageFooter />

      <ComposerModal
        isOpen={composerOpen}
        categories={categories}
        onClose={() => setComposerOpen(false)}
        onCreated={handleThreadCreated}
      />
    </div>
  );
}
