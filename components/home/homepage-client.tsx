"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import {
  ALUMNI_SPOTLIGHTS,
  CURRENT_ALUMNI,
  FEATURED_JOBS,
  INITIAL_NOTIFICATIONS,
  INITIAL_THREADS,
  UPCOMING_EVENTS,
} from "@/data/forum-mock";
import type {
  CategoryFilter,
  DiscussionCategory,
  DiscussionThread,
  ForumNotification,
  NavSection,
} from "@/types/forum";
import { ComposerModal } from "./composer-modal";
import { DiscussionFeed } from "./discussion-feed";
import { PlusIcon } from "./forum-icons";
import { HomeSidebar } from "./home-sidebar";
import { TopNavbar } from "./top-navbar";

export function HomepageClient() {
  const [activeNav, setActiveNav] = useState<NavSection>("beranda");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] =
    useState<CategoryFilter>("Semua");
  const [sortBy, setSortBy] = useState<"terbaru" | "terpopuler">("terbaru");

  const [threads, setThreads] = useState<DiscussionThread[]>(INITIAL_THREADS);
  const [supportedIds, setSupportedIds] = useState<Set<string>>(
    () => new Set(["thr-01"]),
  );
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [rsvpEventIds, setRsvpEventIds] = useState<Set<string>>(
    () => new Set(["evt-01"]),
  );
  const [notifications, setNotifications] = useState<ForumNotification[]>(
    INITIAL_NOTIFICATIONS,
  );
  const [composerOpen, setComposerOpen] = useState(false);

  function handleSelectNav(section: NavSection) {
    setActiveNav(section);
    if (section === "lowongan") {
      setActiveCategory("Karir & Loker");
    } else if (section === "beranda" || section === "diskusi") {
      setActiveCategory("Semua");
    }
  }

  function handleToggleSupport(threadId: string) {
    const alreadySupported = supportedIds.has(threadId);
    setSupportedIds((prev) => {
      const next = new Set(prev);
      if (alreadySupported) {
        next.delete(threadId);
      } else {
        next.add(threadId);
      }
      return next;
    });
    setThreads((prev) =>
      prev.map((item) =>
        item.id === threadId
          ? {
              ...item,
              supportCount: item.supportCount + (alreadySupported ? -1 : 1),
            }
          : item,
      ),
    );
  }

  function handleToggleBookmark(threadId: string) {
    setBookmarkedIds((prev) => {
      const next = new Set(prev);
      if (next.has(threadId)) {
        next.delete(threadId);
      } else {
        next.add(threadId);
      }
      return next;
    });
  }

  function handleToggleRsvp(eventId: string) {
    setRsvpEventIds((prev) => {
      const next = new Set(prev);
      if (next.has(eventId)) {
        next.delete(eventId);
      } else {
        next.add(eventId);
      }
      return next;
    });
  }

  function handleMarkAllRead() {
    setNotifications((prev) =>
      prev.map((item) => ({ ...item, unread: false })),
    );
  }

  function handlePublishThread(payload: {
    title: string;
    category: DiscussionCategory;
    excerpt: string;
  }) {
    const newThread: DiscussionThread = {
      id: `thr-${Date.now()}`,
      title: payload.title,
      excerpt: payload.excerpt,
      category: payload.category,
      authorName: CURRENT_ALUMNI.name,
      authorInitials: CURRENT_ALUMNI.initials,
      authorCohort: CURRENT_ALUMNI.cohort,
      authorRole: `${CURRENT_ALUMNI.role}, ${CURRENT_ALUMNI.company}`,
      replyCount: 0,
      supportCount: 1,
      createdAtLabel: "Baru saja",
      createdAtOrder: Date.now(),
    };

    setThreads((prev) => [newThread, ...prev]);
    setSupportedIds((prev) => new Set(prev).add(newThread.id));
    setActiveCategory("Semua");
    setSortBy("terbaru");
  }

  const filteredThreads = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    const filtered = threads.filter((thread) => {
      const matchesCategory =
        activeCategory === "Semua" || thread.category === activeCategory;
      if (!matchesCategory) return false;

      if (!normalizedQuery) return true;
      return (
        thread.title.toLowerCase().includes(normalizedQuery) ||
        thread.excerpt.toLowerCase().includes(normalizedQuery) ||
        thread.authorName.toLowerCase().includes(normalizedQuery) ||
        thread.category.toLowerCase().includes(normalizedQuery)
      );
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "terpopuler") {
        return b.supportCount - a.supportCount;
      }
      if (a.isPinned && !b.isPinned) return -1;
      if (!a.isPinned && b.isPinned) return 1;
      return b.createdAtOrder - a.createdAtOrder;
    });
  }, [threads, activeCategory, searchQuery, sortBy]);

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
        user={CURRENT_ALUMNI}
        activeNav={activeNav}
        onSelectNav={handleSelectNav}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        notifications={notifications}
        onMarkAllRead={handleMarkAllRead}
      />

      <main className="relative mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
        {/* Zone A: Editorial Welcome Header + Campus Banner */}
        <section className="editorial-dot-bg overflow-hidden rounded-[12px] border border-[#EAEAEA] bg-[#FFFFFF] p-6 sm:p-8 lg:p-9">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded-full bg-[#EDF3EC] px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.05em] text-[#346538]">
                  SI Angkatan {CURRENT_ALUMNI.cohort}
                </span>
                <span className="font-mono text-[11px] text-[#787774]">
                  Universitas Widyatama &middot; {threads.length} utas aktif
                </span>
              </div>

              <h1 className="font-serif text-[34px] font-normal leading-[1.1] tracking-[-0.03em] text-[#111111] sm:text-[42px]">
                Selamat datang kembali, {CURRENT_ALUMNI.name.split(" ")[0]}.
              </h1>

              <p className="max-w-xl text-sm leading-[1.65] text-[#787774] sm:text-[15px]">
                Ikuti perkembangan diskusi lintas angkatan, catatan arsitektur
                sistem, serta peluang rujukan karir yang dibagikan langsung oleh
                rekan alumni Sistem Informasi Universitas Widyatama.
              </p>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setComposerOpen(true)}
                  className="inline-flex items-center gap-2 rounded-[6px] bg-[#111111] px-4 py-2.5 text-sm font-medium text-[#FFFFFF] transition-all duration-150 hover:bg-[#333333] active:scale-[0.98]"
                >
                  <PlusIcon className="h-4 w-4" />
                  <span>Buat Utas Diskusi</span>
                </button>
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

        {/* Zones B & C: 2-Column Editorial Bento Grid */}
        <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          {/* Zone B: Category Filter + Discussion Feed */}
          <div className="lg:col-span-8">
            <DiscussionFeed
              threads={filteredThreads}
              activeCategory={activeCategory}
              onSelectCategory={setActiveCategory}
              sortBy={sortBy}
              onChangeSort={setSortBy}
              supportedIds={supportedIds}
              bookmarkedIds={bookmarkedIds}
              onToggleSupport={handleToggleSupport}
              onToggleBookmark={handleToggleBookmark}
              searchQuery={searchQuery}
              onResetFilters={() => {
                setActiveCategory("Semua");
                setSearchQuery("");
              }}
            />
          </div>

          {/* Zone C: Right Sidebar */}
          <div className="lg:col-span-4">
            <HomeSidebar
              events={UPCOMING_EVENTS}
              jobs={FEATURED_JOBS}
              spotlights={ALUMNI_SPOTLIGHTS}
              rsvpEventIds={rsvpEventIds}
              onToggleRsvp={handleToggleRsvp}
              onFilterJobsCategory={() => {
                setActiveNav("lowongan");
                setActiveCategory("Karir & Loker");
              }}
            />
          </div>
        </div>
      </main>

      {/* Minimalist Footer */}
      <footer className="mt-16 border-t border-[#EAEAEA] bg-[#FFFFFF]">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-2 px-5 py-6 text-xs text-[#787774] sm:flex-row sm:items-center sm:px-8">
          <span>
            Forum Alumni Program Studi Sistem Informasi &mdash; Universitas
            Widyatama
          </span>
          <span className="font-mono text-[11px]">
            Arsip Komunitas &middot; 2008–2026
          </span>
        </div>
      </footer>

      <ComposerModal
        isOpen={composerOpen}
        onClose={() => setComposerOpen(false)}
        onPublish={handlePublishThread}
      />
    </div>
  );
}
