"use client";

import { Suspense, useCallback, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import {
  CalendarIcon,
  CheckIcon,
  CloseIcon,
  MapPinIcon,
  MegaphoneIcon,
  PinIcon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
  TrashIcon,
} from "@/components/home/forum-icons";
import { PageFooter } from "@/components/home/page-footer";
import { TopNavbar } from "@/components/home/top-navbar";
import { useToast } from "@/components/ui/toast-provider";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import {
  formatDateId,
  formatDateTimeId,
  formatShortDateParts,
  getAnnouncementCategoryStyle,
  getErrorMessage,
  getEventAttendeeCount,
  isEventAttending,
  unwrapItems,
  type EventWithAttendance,
} from "@/lib/formatters";
import type {
  Announcement,
  AnnouncementCategory,
  EventFormat,
} from "@/types/forum";

const ANNOUNCEMENT_CATEGORIES: Array<"Semua" | AnnouncementCategory> = [
  "Semua",
  "Akademik",
  "Beasiswa",
  "Karir",
  "Kemahasiswaan",
  "Umum",
];

function PengumumanContent() {
  const searchParams = useSearchParams();
  const initialTab =
    searchParams.get("tab") === "kegiatan" ? "kegiatan" : "pengumuman";
  const { user, canAccessCommunity, hasPermission } = useAuth();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState<"pengumuman" | "kegiatan">(
    initialTab,
  );

  // Announcements state
  const [annSearch, setAnnSearch] = useState("");
  const [debouncedAnnSearch, setDebouncedAnnSearch] = useState("");
  const [annCategory, setAnnCategory] = useState<"Semua" | AnnouncementCategory>(
    "Semua",
  );
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [annLoading, setAnnLoading] = useState(true);
  const [annError, setAnnError] = useState<string | null>(null);

  // Events state
  const [events, setEvents] = useState<EventWithAttendance[]>([]);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [eventsError, setEventsError] = useState<string | null>(null);

  // Create Announcement Modal (Admin)
  const [annModalOpen, setAnnModalOpen] = useState(false);
  const [annTitle, setAnnTitle] = useState("");
  const [annFormCategory, setAnnFormCategory] =
    useState<AnnouncementCategory>("Akademik");
  const [annBody, setAnnBody] = useState("");
  const [annPinned, setAnnPinned] = useState(false);
  const [annFormError, setAnnFormError] = useState<string | null>(null);
  const [annSubmitting, setAnnSubmitting] = useState(false);

  // Create Event Modal (Admin or Verified)
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [evtTitle, setEvtTitle] = useState("");
  const [evtFormat, setEvtFormat] = useState<EventFormat>("Hibrida");
  const [evtLocation, setEvtLocation] = useState("");
  const [evtDate, setEvtDate] = useState("");
  const [evtDescription, setEvtDescription] = useState("");
  const [evtFormError, setEvtFormError] = useState<string | null>(null);
  const [evtSubmitting, setEvtSubmitting] = useState(false);

  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [annReloadTick, setAnnReloadTick] = useState(0);
  const [eventsReloadTick, setEventsReloadTick] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedAnnSearch(annSearch.trim());
    }, 280);
    return () => clearTimeout(timer);
  }, [annSearch]);

  useEffect(() => {
    if (!canAccessCommunity) return;
    let cancelled = false;
    const params = new URLSearchParams();
    if (annCategory !== "Semua") params.set("category", annCategory);
    if (debouncedAnnSearch) params.set("search", debouncedAnnSearch);
    const query = params.toString();

    apiFetch<Announcement[] | { items?: Announcement[] }>(
      query ? `/api/announcements?${query}` : "/api/announcements",
    )
      .then((res) => {
        if (cancelled) return;
        setAnnouncements(unwrapItems<Announcement>(res, ["announcements"]));
        setAnnError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setAnnError(getErrorMessage(err, "Gagal memuat berita dan pengumuman."));
      })
      .finally(() => {
        if (!cancelled) {
          setAnnLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [canAccessCommunity, annCategory, debouncedAnnSearch, annReloadTick]);

  useEffect(() => {
    if (!canAccessCommunity) return;
    let cancelled = false;

    apiFetch<EventWithAttendance[] | { items?: EventWithAttendance[] }>(
      "/api/events",
    )
      .then((res) => {
        if (cancelled) return;
        setEvents(unwrapItems<EventWithAttendance>(res, ["events"]));
        setEventsError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setEventsError(getErrorMessage(err, "Gagal memuat jadwal kegiatan."));
      })
      .finally(() => {
        if (!cancelled) {
          setEventsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [canAccessCommunity, eventsReloadTick]);

  const reloadAnnouncements = useCallback(() => {
    setAnnLoading(true);
    setAnnError(null);
    setAnnReloadTick((n) => n + 1);
  }, []);

  const reloadEvents = useCallback(() => {
    setEventsLoading(true);
    setEventsError(null);
    setEventsReloadTick((n) => n + 1);
  }, []);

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
          `Minat hadir Anda pada "${target.title}" telah dicatat.`,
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

  async function handleCreateAnnouncement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (annTitle.trim().length < 5) {
      setAnnFormError("Judul pengumuman minimal 5 karakter.");
      return;
    }
    if (annBody.trim().length < 15) {
      setAnnFormError("Isi pengumuman minimal 15 karakter.");
      return;
    }

    setAnnSubmitting(true);
    setAnnFormError(null);
    try {
      const res = await apiFetch<Announcement | { announcement: Announcement }>(
        "/api/announcements",
        {
          method: "POST",
          body: JSON.stringify({
            title: annTitle.trim(),
            category: annFormCategory,
            body: annBody.trim(),
            isPinned: annPinned,
          }),
        },
      );
      const created =
        res && typeof res === "object" && "announcement" in res
          ? res.announcement
          : (res as Announcement);

      setAnnouncements((prev) => [created, ...prev]);
      toast.success(
        "Pengumuman diterbitkan",
        "Pengumuman baru telah dipublikasikan.",
      );
      setAnnTitle("");
      setAnnBody("");
      setAnnPinned(false);
      setAnnModalOpen(false);
    } catch (err) {
      const message = getErrorMessage(err, "Gagal menerbitkan pengumuman.");
      setAnnFormError(message);
      toast.error("Gagal menerbitkan pengumuman", message);
    } finally {
      setAnnSubmitting(false);
    }
  }

  async function handleDeleteAnnouncement(id: string) {
    setDeletingId(id);
    try {
      await apiFetch(`/api/announcements/${id}`, { method: "DELETE" });
      setAnnouncements((prev) => prev.filter((item) => item.id !== id));
      toast.success("Pengumuman dihapus", "Pengumuman berhasil dihapus.");
    } catch (err) {
      const message = getErrorMessage(err, "Gagal menghapus pengumuman.");
      setAnnError(message);
      toast.error("Gagal menghapus pengumuman", message);
    } finally {
      setDeletingId(null);
    }
  }

  async function handleCreateEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (evtTitle.trim().length < 5) {
      setEvtFormError("Nama kegiatan minimal 5 karakter.");
      return;
    }
    if (!evtDate) {
      setEvtFormError("Tanggal dan waktu pelaksanaan wajib diisi.");
      return;
    }
    if (evtLocation.trim().length < 3) {
      setEvtFormError("Lokasi atau tautan rapat wajib diisi.");
      return;
    }
    if (evtDescription.trim().length < 15) {
      setEvtFormError("Deskripsi kegiatan minimal 15 karakter.");
      return;
    }

    setEvtSubmitting(true);
    setEvtFormError(null);
    try {
      const res = await apiFetch<
        EventWithAttendance | { event: EventWithAttendance }
      >("/api/events", {
        method: "POST",
        body: JSON.stringify({
          title: evtTitle.trim(),
          format: evtFormat,
          location: evtLocation.trim(),
          eventDate: new Date(evtDate).toISOString(),
          description: evtDescription.trim(),
        }),
      });
      const created =
        res && typeof res === "object" && "event" in res
          ? res.event
          : (res as EventWithAttendance);

      setEvents((prev) => [created, ...prev]);
      toast.success(
        "Agenda kegiatan dibuat",
        "Kegiatan baru telah ditambahkan ke jadwal alumni.",
      );
      setEvtTitle("");
      setEvtLocation("");
      setEvtDate("");
      setEvtDescription("");
      setEventModalOpen(false);
    } catch (err) {
      const message = getErrorMessage(err, "Gagal menambahkan agenda kegiatan.");
      setEvtFormError(message);
      toast.error("Gagal membuat agenda", message);
    } finally {
      setEvtSubmitting(false);
    }
  }

  async function handleDeleteEvent(id: string) {
    setDeletingId(id);
    try {
      await apiFetch(`/api/events/${id}`, { method: "DELETE" });
      setEvents((prev) => prev.filter((item) => item.id !== id));
      toast.success("Agenda kegiatan dihapus", "Agenda acara telah dihapus.");
    } catch (err) {
      const message = getErrorMessage(err, "Gagal menghapus kegiatan.");
      setEventsError(message);
      toast.error("Gagal menghapus kegiatan", message);
    } finally {
      setDeletingId(null);
    }
  }

  const canManageContent = hasPermission("content.manage");
  const canCreateEvent = Boolean(
    user &&
      (canManageContent ||
        (hasPermission("events.create") &&
          (user.isVerified || user.verificationStatus === "APPROVED"))),
  );

  return (
    <div className="min-h-screen bg-[#FBFBFA] text-[#111111]">
      <TopNavbar activeNav="pengumuman" />

      <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
        <section className="flex flex-col justify-between gap-6 border-b border-[#EAEAEA] pb-8 md:flex-row md:items-end">
          <div>
            <span className="rounded-full bg-[#FBF3DB] px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.05em] text-[#956400]">
              Informasi &amp; Agenda Prodi
            </span>
            <h1 className="mt-3 font-serif text-[32px] font-normal leading-[1.12] tracking-[-0.03em] text-[#111111] sm:text-[40px]">
              Pengumuman &amp; Kegiatan Alumni
            </h1>
            <p className="mt-2.5 max-w-2xl text-sm leading-[1.65] text-[#787774]">
              Arsip kabar resmi Program Studi Sistem Informasi Universitas
              Widyatama, informasi beasiswa, serta agenda temu angkatan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {canManageContent && activeTab === "pengumuman" ? (
              <button
                type="button"
                onClick={() => setAnnModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-[6px] bg-[#111111] px-4 py-2.5 text-sm font-medium text-[#FFFFFF] transition-all hover:bg-[#333333] active:scale-[0.98]"
              >
                <PlusIcon className="h-4 w-4" />
                <span>Terbitkan Pengumuman</span>
              </button>
            ) : null}

            {canCreateEvent && activeTab === "kegiatan" ? (
              <button
                type="button"
                onClick={() => setEventModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-[6px] bg-[#111111] px-4 py-2.5 text-sm font-medium text-[#FFFFFF] transition-all hover:bg-[#333333] active:scale-[0.98]"
              >
                <PlusIcon className="h-4 w-4" />
                <span>Buat Agenda Kegiatan</span>
              </button>
            ) : null}
          </div>
        </section>

        {/* Primary Section Tabs */}
        <div
          role="tablist"
          aria-label="Bagian pengumuman dan kegiatan"
          className="mt-7 inline-flex rounded-[8px] border border-[#EAEAEA] bg-[#F7F6F3] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "pengumuman"}
            onClick={() => setActiveTab("pengumuman")}
            className={`inline-flex items-center gap-2 rounded-[6px] px-4 py-2 text-xs font-medium transition-colors ${
              activeTab === "pengumuman"
                ? "bg-[#FFFFFF] text-[#111111]"
                : "text-[#787774] hover:text-[#111111]"
            }`}
          >
            <MegaphoneIcon className="h-3.5 w-3.5" />
            <span>Berita &amp; Pengumuman</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "kegiatan"}
            onClick={() => setActiveTab("kegiatan")}
            className={`inline-flex items-center gap-2 rounded-[6px] px-4 py-2 text-xs font-medium transition-colors ${
              activeTab === "kegiatan"
                ? "bg-[#FFFFFF] text-[#111111]"
                : "text-[#787774] hover:text-[#111111]"
            }`}
          >
            <CalendarIcon className="h-3.5 w-3.5" />
            <span>Kegiatan &amp; Acara Alumni</span>
          </button>
        </div>

        {/* Tab 1: Berita & Pengumuman */}
        {activeTab === "pengumuman" ? (
          <section className="mt-7 space-y-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                {ANNOUNCEMENT_CATEGORIES.map((cat) => {
                  const selected = annCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setAnnCategory(cat)}
                      className={`rounded-full border px-3 py-1 text-[11px] font-medium uppercase tracking-[0.04em] transition-colors ${
                        selected
                          ? "border-[#111111] bg-[#111111] text-[#FFFFFF]"
                          : "border-[#EAEAEA] bg-[#FFFFFF] text-[#787774] hover:border-[#CFCFCF] hover:text-[#111111]"
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full sm:w-72">
                <label htmlFor="ann-search" className="sr-only">
                  Cari pengumuman
                </label>
                <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#787774]" />
                <input
                  id="ann-search"
                  type="text"
                  value={annSearch}
                  onChange={(e) => setAnnSearch(e.target.value)}
                  placeholder="Cari judul atau isi pengumuman..."
                  className="w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] py-2 pl-9 pr-3 text-xs text-[#111111] placeholder:text-[#787774]/80 focus:border-[#111111] focus:outline-none"
                />
              </div>
            </div>

            {annLoading ? (
              <div className="space-y-4">
                {[0, 1, 2].map((idx) => (
                  <div
                    key={idx}
                    className="h-40 animate-pulse rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF]"
                  />
                ))}
              </div>
            ) : annError ? (
              <div className="bento-card rounded-[10px] p-10 text-center">
                <p className="font-serif text-xl text-[#111111]">
                  Gagal memuat pengumuman
                </p>
                <p className="mt-2 text-sm text-[#787774]">{annError}</p>
                <button
                  type="button"
                  onClick={reloadAnnouncements}
                  className="mt-5 inline-flex items-center gap-1.5 rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-[#111111] hover:bg-[#F7F6F3]"
                >
                  <RefreshIcon className="h-3.5 w-3.5" />
                  <span>Coba Lagi</span>
                </button>
              </div>
            ) : announcements.length === 0 ? (
              <div className="bento-card rounded-[10px] p-12 text-center">
                <MegaphoneIcon className="mx-auto h-7 w-7 text-[#787774]" />
                <p className="mt-3 font-serif text-xl text-[#111111]">
                  Belum ada pengumuman
                </p>
                <p className="mt-1.5 text-sm text-[#787774]">
                  Informasi akademik, beasiswa, dan berita alumni terbaru akan
                  ditampilkan di halaman ini.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {announcements.map((item) => {
                  const catStyle = getAnnouncementCategoryStyle(item.category);
                  return (
                    <article
                      key={item.id}
                      className="bento-card rounded-[10px] p-6 sm:p-8"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.05em] ${catStyle.bg} ${catStyle.text}`}
                          >
                            {item.category}
                          </span>
                          {item.isPinned ? (
                            <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.05em] text-[#787774]">
                              <PinIcon className="h-3 w-3" />
                              <span>Disematkan</span>
                            </span>
                          ) : null}
                        </div>

                        <div className="flex items-center gap-3">
                          <time
                            dateTime={item.publishedAt || item.createdAt}
                            className="font-mono text-[11px] text-[#787774]"
                          >
                            {formatDateId(item.publishedAt || item.createdAt)}
                          </time>
                          {canManageContent ? (
                            <button
                              type="button"
                              disabled={deletingId === item.id}
                              onClick={() => void handleDeleteAnnouncement(item.id)}
                              aria-label={`Hapus pengumuman ${item.title}`}
                              className="rounded-[5px] border border-transparent p-1 text-[#787774] transition-colors hover:border-[#EAEAEA] hover:bg-[#FDEBEC] hover:text-[#9F2F2D]"
                            >
                              <TrashIcon className="h-3.5 w-3.5" />
                            </button>
                          ) : null}
                        </div>
                      </div>

                      <h2 className="mt-3.5 font-serif text-[24px] font-normal leading-[1.2] tracking-[-0.02em] text-[#111111]">
                        {item.title}
                      </h2>
                      <p className="mt-3 whitespace-pre-line text-sm leading-[1.7] text-[#2F3437]">
                        {item.body}
                      </p>

                      {item.author ? (
                        <p className="mt-5 border-t border-[#EAEAEA] pt-3.5 font-mono text-[11px] text-[#787774]">
                          Diterbitkan oleh {item.author.fullName}
                        </p>
                      ) : null}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        ) : (
          /* Tab 2: Kegiatan & Acara Alumni */
          <section className="mt-7">
            {eventsLoading ? (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {[0, 1, 2].map((idx) => (
                  <div
                    key={idx}
                    className="h-56 animate-pulse rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF]"
                  />
                ))}
              </div>
            ) : eventsError ? (
              <div className="bento-card rounded-[10px] p-10 text-center">
                <p className="font-serif text-xl text-[#111111]">
                  Gagal memuat agenda kegiatan
                </p>
                <p className="mt-2 text-sm text-[#787774]">{eventsError}</p>
                <button
                  type="button"
                  onClick={reloadEvents}
                  className="mt-5 inline-flex items-center gap-1.5 rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-[#111111] hover:bg-[#F7F6F3]"
                >
                  <RefreshIcon className="h-3.5 w-3.5" />
                  <span>Coba Lagi</span>
                </button>
              </div>
            ) : events.length === 0 ? (
              <div className="bento-card rounded-[10px] p-12 text-center">
                <CalendarIcon className="mx-auto h-7 w-7 text-[#787774]" />
                <p className="mt-3 font-serif text-xl text-[#111111]">
                  Belum ada kegiatan terjadwal
                </p>
                <p className="mt-1.5 text-sm text-[#787774]">
                  Agenda temu alumni, seminar, dan klinik karir akan muncul di
                  sini.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {events.map((evt) => {
                  const attending = isEventAttending(evt);
                  const dateParts = formatShortDateParts(evt.eventDate);
                  const attendeeCount = getEventAttendeeCount(evt);
                  const canDeleteEvent = Boolean(
                    user && (user.id === evt.creatorId || canManageContent),
                  );

                  return (
                    <article
                      key={evt.id}
                      className="bento-card flex flex-col justify-between rounded-[10px] p-6 sm:p-7"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex items-start gap-4">
                            <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-[8px] border border-[#EAEAEA] bg-[#F7F6F3] font-mono">
                              <span className="text-base font-semibold leading-none text-[#111111]">
                                {dateParts.day}
                              </span>
                              <span className="mt-1 text-[10px] uppercase tracking-[0.06em] text-[#787774]">
                                {dateParts.month}
                              </span>
                            </div>
                            <div>
                              <span className="inline-block rounded-full bg-[#FBF3DB] px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.05em] text-[#956400]">
                                {evt.format}
                              </span>
                              <h2 className="mt-2 font-serif text-[22px] font-normal leading-[1.2] tracking-[-0.02em] text-[#111111]">
                                {evt.title}
                              </h2>
                            </div>
                          </div>

                          {canDeleteEvent ? (
                            <button
                              type="button"
                              disabled={deletingId === evt.id}
                              onClick={() => void handleDeleteEvent(evt.id)}
                              aria-label={`Hapus kegiatan ${evt.title}`}
                              className="rounded-[5px] border border-transparent p-1 text-[#787774] transition-colors hover:border-[#EAEAEA] hover:bg-[#FDEBEC] hover:text-[#9F2F2D]"
                            >
                              <TrashIcon className="h-3.5 w-3.5" />
                            </button>
                          ) : null}
                        </div>

                        <div className="mt-4 space-y-1.5 text-xs text-[#787774]">
                          <p className="font-mono text-[11px] text-[#2F3437]">
                            {formatDateTimeId(evt.eventDate)}
                          </p>
                          <p className="inline-flex items-center gap-1.5">
                            <MapPinIcon className="h-3.5 w-3.5 shrink-0" />
                            <span>{evt.location}</span>
                          </p>
                        </div>

                        <p className="mt-3.5 whitespace-pre-line text-sm leading-[1.65] text-[#2F3437]">
                          {evt.description}
                        </p>
                      </div>

                      <div className="mt-6 flex items-center justify-between border-t border-[#EAEAEA] pt-4">
                        <span className="font-mono text-xs text-[#787774]">
                          {attendeeCount} peserta berminat
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleToggleRsvp(evt.id)}
                          aria-pressed={attending}
                          className={`inline-flex items-center gap-1.5 rounded-[6px] border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                            attending
                              ? "border-[#346538]/25 bg-[#EDF3EC] text-[#346538]"
                              : "border-[#111111] bg-[#111111] text-[#FFFFFF] hover:bg-[#333333]"
                          }`}
                        >
                          {attending ? (
                            <>
                              <CheckIcon className="h-3.5 w-3.5" />
                              <span>Tercatat Hadir</span>
                            </>
                          ) : (
                            <span>Minat Hadir</span>
                          )}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </main>

      <PageFooter />

      {/* Modal: Terbitkan Pengumuman (Admin) */}
      {annModalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ann-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/25 p-4 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget && !annSubmitting) {
              setAnnModalOpen(false);
            }
          }}
        >
          <div className="w-full max-w-xl rounded-[12px] border border-[#EAEAEA] bg-[#FFFFFF] p-6 shadow-[0_2px_8px_rgba(0,0,0,0.04)] sm:p-8">
            <div className="flex items-start justify-between border-b border-[#EAEAEA] pb-4">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#787774]">
                  Admin Redaksi
                </p>
                <h2
                  id="ann-modal-title"
                  className="mt-1 font-serif text-2xl font-normal text-[#111111]"
                >
                  Terbitkan Pengumuman
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setAnnModalOpen(false)}
                aria-label="Tutup modal pengumuman"
                className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#EAEAEA] text-[#787774] hover:bg-[#F7F6F3]"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => void handleCreateAnnouncement(e)}
              className="mt-5 space-y-4"
            >
              {annFormError ? (
                <div
                  role="alert"
                  className="rounded-[8px] border border-[#9F2F2D]/15 bg-[#FDEBEC] px-3.5 py-2.5 text-xs text-[#9F2F2D]"
                >
                  {annFormError}
                </div>
              ) : null}

              <div>
                <label
                  htmlFor="ann-title"
                  className="block text-xs font-medium text-[#111111]"
                >
                  Judul Pengumuman
                </label>
                <input
                  id="ann-title"
                  type="text"
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="ann-cat"
                  className="block text-xs font-medium text-[#111111]"
                >
                  Kategori
                </label>
                <select
                  id="ann-cat"
                  value={annFormCategory}
                  onChange={(e) =>
                    setAnnFormCategory(e.target.value as AnnouncementCategory)
                  }
                  className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
                >
                  <option value="Akademik">Akademik</option>
                  <option value="Beasiswa">Beasiswa</option>
                  <option value="Karir">Karir</option>
                  <option value="Kemahasiswaan">Kemahasiswaan</option>
                  <option value="Umum">Umum</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="ann-body"
                  className="block text-xs font-medium text-[#111111]"
                >
                  Isi Pengumuman
                </label>
                <textarea
                  id="ann-body"
                  rows={5}
                  value={annBody}
                  onChange={(e) => setAnnBody(e.target.value)}
                  className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm leading-relaxed text-[#111111] focus:border-[#111111] focus:outline-none"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-[#2F3437]">
                <input
                  type="checkbox"
                  checked={annPinned}
                  onChange={(e) => setAnnPinned(e.target.checked)}
                  className="h-4 w-4 rounded border-[#EAEAEA] accent-[#111111]"
                />
                <span>Sematkan di bagian atas pengumuman</span>
              </label>

              <div className="flex items-center justify-end gap-2.5 border-t border-[#EAEAEA] pt-4">
                <button
                  type="button"
                  onClick={() => setAnnModalOpen(false)}
                  className="rounded-[6px] border border-[#EAEAEA] px-4 py-2 text-xs font-medium text-[#2F3437] hover:bg-[#F7F6F3]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={annSubmitting}
                  className="rounded-[6px] bg-[#111111] px-4 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#333333] disabled:opacity-60"
                >
                  {annSubmitting ? "Menerbitkan..." : "Terbitkan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Modal: Buat Agenda Kegiatan */}
      {eventModalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="evt-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/25 p-4 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget && !evtSubmitting) {
              setEventModalOpen(false);
            }
          }}
        >
          <div className="w-full max-w-xl rounded-[12px] border border-[#EAEAEA] bg-[#FFFFFF] p-6 shadow-[0_2px_8px_rgba(0,0,0,0.04)] sm:p-8">
            <div className="flex items-start justify-between border-b border-[#EAEAEA] pb-4">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#787774]">
                  Agenda Komunitas
                </p>
                <h2
                  id="evt-modal-title"
                  className="mt-1 font-serif text-2xl font-normal text-[#111111]"
                >
                  Buat Agenda Kegiatan
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEventModalOpen(false)}
                aria-label="Tutup modal kegiatan"
                className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#EAEAEA] text-[#787774] hover:bg-[#F7F6F3]"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => void handleCreateEvent(e)}
              className="mt-5 space-y-4"
            >
              {evtFormError ? (
                <div
                  role="alert"
                  className="rounded-[8px] border border-[#9F2F2D]/15 bg-[#FDEBEC] px-3.5 py-2.5 text-xs text-[#9F2F2D]"
                >
                  {evtFormError}
                </div>
              ) : null}

              <div>
                <label
                  htmlFor="evt-title"
                  className="block text-xs font-medium text-[#111111]"
                >
                  Nama Kegiatan
                </label>
                <input
                  id="evt-title"
                  type="text"
                  value={evtTitle}
                  onChange={(e) => setEvtTitle(e.target.value)}
                  className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="evt-format"
                    className="block text-xs font-medium text-[#111111]"
                  >
                    Format
                  </label>
                  <select
                    id="evt-format"
                    value={evtFormat}
                    onChange={(e) => setEvtFormat(e.target.value as EventFormat)}
                    className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
                  >
                    <option value="Luring">Luring</option>
                    <option value="Daring">Daring</option>
                    <option value="Hibrida">Hibrida</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="evt-date"
                    className="block text-xs font-medium text-[#111111]"
                  >
                    Tanggal &amp; Waktu
                  </label>
                  <input
                    id="evt-date"
                    type="datetime-local"
                    value={evtDate}
                    onChange={(e) => setEvtDate(e.target.value)}
                    className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="evt-location"
                  className="block text-xs font-medium text-[#111111]"
                >
                  Lokasi / Tautan
                </label>
                <input
                  id="evt-location"
                  type="text"
                  value={evtLocation}
                  onChange={(e) => setEvtLocation(e.target.value)}
                  placeholder="Contoh: Auditorium Gedung B, Universitas Widyatama"
                  className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="evt-desc"
                  className="block text-xs font-medium text-[#111111]"
                >
                  Deskripsi Kegiatan
                </label>
                <textarea
                  id="evt-desc"
                  rows={4}
                  value={evtDescription}
                  onChange={(e) => setEvtDescription(e.target.value)}
                  className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm leading-relaxed text-[#111111] focus:border-[#111111] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-[#EAEAEA] pt-4">
                <button
                  type="button"
                  onClick={() => setEventModalOpen(false)}
                  className="rounded-[6px] border border-[#EAEAEA] px-4 py-2 text-xs font-medium text-[#2F3437] hover:bg-[#F7F6F3]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={evtSubmitting}
                  className="rounded-[6px] bg-[#111111] px-4 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#333333] disabled:opacity-60"
                >
                  {evtSubmitting ? "Menyimpan..." : "Simpan Agenda"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function PengumumanPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FBFBFA] px-5 py-14 sm:px-8">
          <div className="mx-auto max-w-6xl space-y-6">
            <div className="h-40 animate-pulse rounded-[12px] border border-[#EAEAEA] bg-[#FFFFFF]" />
            <div className="h-64 animate-pulse rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF]" />
          </div>
        </div>
      }
    >
      <PengumumanContent />
    </Suspense>
  );
}
