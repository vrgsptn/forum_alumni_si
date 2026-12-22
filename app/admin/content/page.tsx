"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ADMIN_CONTROL_CLASS,
  AdminEmptyState,
  AdminErrorState,
  AdminIconButton,
  AdminModal,
  AdminPageHeader,
  AdminPagination,
  AdminPermissionDenied,
  AdminSelect,
  AdminStatusDot,
  AdminTableSkeleton,
  AdminTooltip,
} from "@/components/admin/admin-ui";
import {
  CalendarIcon,
  EditIcon,
  ExternalLinkIcon,
  PinIcon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
  TrashIcon,
  UsersIcon,
} from "@/components/home/forum-icons";
import { apiFetch, apiFetchEnvelope } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/components/ui/toast-provider";
import {
  formatDateId,
  formatDateTimeId,
  getAcademicStatusLabel,
  getAnnouncementCategoryStyle,
  getErrorMessage,
  getEventAttendeeCount,
  getVerificationMeta,
  unwrapItems,
} from "@/lib/formatters";
import type {
  AcademicRegistryEntry,
  AcademicStatus,
  Announcement,
  AnnouncementCategory,
  Event,
  EventFormat,
  PaginationMeta,
  VerificationStatus,
} from "@/types/forum";

type ContentTab = "announcements" | "events" | "registry";

interface EventParticipantItem {
  rsvpId: string;
  status: string;
  registeredAt: string;
  user: {
    id: string;
    nim: string;
    fullName: string;
    email: string;
    cohortYear: number;
    graduationYear?: number | null;
    studyProgram: string;
    academicStatus: AcademicStatus;
    verificationStatus: VerificationStatus;
  };
}

interface EventParticipantsResponse {
  event: Event;
  participants: EventParticipantItem[];
}

function toDatetimeLocalInput(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const offset = d.getTimezoneOffset();
  const local = new Date(d.getTime() - offset * 60000);
  return local.toISOString().slice(0, 16);
}

export default function AdminContentPage() {
  const { hasPermission, isLoading: authLoading } = useAuth();
  const toast = useToast();
  const canManageContent = hasPermission("content.manage");
  const canReadRegistry = hasPermission("registry.read");
  const canWriteRegistry = hasPermission("registry.write");
  const canReadAnalytics = hasPermission("analytics.read");

  const [activeTabState, setActiveTabState] =
    useState<ContentTab>("announcements");
  const activeTab: ContentTab =
    (activeTabState === "announcements" || activeTabState === "events") &&
    !canManageContent &&
    canReadRegistry
      ? "registry"
      : activeTabState === "registry" && !canReadRegistry && canManageContent
        ? "announcements"
        : activeTabState;

  // 1. Announcements state
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [annLoading, setAnnLoading] = useState(true);
  const [annError, setAnnError] = useState<string | null>(null);
  const [annReloadTick, setAnnReloadTick] = useState(0);

  const [annModalOpen, setAnnModalOpen] = useState(false);
  const [editingAnn, setEditingAnn] = useState<Announcement | null>(null);
  const [annForm, setAnnForm] = useState({
    title: "",
    category: "Umum" as AnnouncementCategory,
    body: "",
    isPinned: false,
  });
  const [annFormError, setAnnFormError] = useState<string | null>(null);
  const [savingAnn, setSavingAnn] = useState(false);
  const [deletingAnnId, setDeletingAnnId] = useState<string | null>(null);

  // 2. Events state
  const [events, setEvents] = useState<Event[]>([]);
  const [evLoading, setEvLoading] = useState(true);
  const [evError, setEvError] = useState<string | null>(null);
  const [evReloadTick, setEvReloadTick] = useState(0);

  const [evModalOpen, setEvModalOpen] = useState(false);
  const [editingEv, setEditingEv] = useState<Event | null>(null);
  const [evForm, setEvForm] = useState({
    title: "",
    description: "",
    format: "Luring" as EventFormat,
    location: "",
    eventDate: "",
  });
  const [evFormError, setEvFormError] = useState<string | null>(null);
  const [savingEv, setSavingEv] = useState(false);
  const [deletingEvId, setDeletingEvId] = useState<string | null>(null);

  // Event Participants Modal
  const [participantsEvent, setParticipantsEvent] = useState<Event | null>(
    null,
  );
  const [participantsData, setParticipantsData] =
    useState<EventParticipantsResponse | null>(null);
  const [participantsLoading, setParticipantsLoading] = useState(false);
  const [participantsError, setParticipantsError] = useState<string | null>(
    null,
  );

  // 3. Academic Registry state
  const [regSearchInput, setRegSearchInput] = useState("");
  const [debouncedRegSearch, setDebouncedRegSearch] = useState("");
  const [regPage, setRegPage] = useState(1);
  const [regEntries, setRegEntries] = useState<AcademicRegistryEntry[]>([]);
  const [regMeta, setRegMeta] = useState<PaginationMeta | null>(null);
  const [regLoading, setRegLoading] = useState(true);
  const [regError, setRegError] = useState<string | null>(null);
  const [regReloadTick, setRegReloadTick] = useState(0);

  const [regModalOpen, setRegModalOpen] = useState(false);
  const [regForm, setRegForm] = useState({
    nim: "",
    fullName: "",
    university: "Universitas Widyatama",
    studyProgram: "Sistem Informasi",
    cohortYear: "2024",
    graduationYear: "",
    academicStatus: "ALUMNI" as AcademicStatus,
  });
  const [regFormError, setRegFormError] = useState<string | null>(null);
  const [savingReg, setSavingReg] = useState(false);
  const [deletingRegId, setDeletingRegId] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedRegSearch(regSearchInput.trim());
      setRegPage(1);
    }, 280);
    return () => clearTimeout(timer);
  }, [regSearchInput]);

  useEffect(() => {
    if (authLoading || !canManageContent) {
      return;
    }

    let cancelled = false;
    apiFetchEnvelope<{ items: Announcement[] } | Announcement[]>(
      "/api/announcements?page=1&limit=50",
    )
      .then((env) => {
        if (cancelled) return;
        setAnnouncements(unwrapItems<Announcement>(env.data));
        setAnnError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setAnnError(getErrorMessage(err, "Gagal memuat daftar pengumuman."));
      })
      .finally(() => {
        if (!cancelled) setAnnLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, canManageContent, annReloadTick]);

  useEffect(() => {
    if (authLoading || !canManageContent) {
      return;
    }

    let cancelled = false;
    apiFetch<Event[] | { items: Event[] }>("/api/events")
      .then((data) => {
        if (cancelled) return;
        setEvents(unwrapItems<Event>(data));
        setEvError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setEvError(getErrorMessage(err, "Gagal memuat daftar kegiatan."));
      })
      .finally(() => {
        if (!cancelled) setEvLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, canManageContent, evReloadTick]);

  useEffect(() => {
    if (authLoading || !canReadRegistry) {
      return;
    }

    let cancelled = false;
    const params = new URLSearchParams();
    if (debouncedRegSearch) params.set("search", debouncedRegSearch);
    params.set("page", String(regPage));
    params.set("limit", "50");

    apiFetchEnvelope<{
      items: AcademicRegistryEntry[];
      meta?: PaginationMeta;
    }>(`/api/admin/registry?${params.toString()}`)
      .then((env) => {
        if (cancelled) return;
        setRegEntries(env.data?.items ?? []);
        setRegMeta(env.meta ?? env.data?.meta ?? null);
        setRegError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setRegError(
          getErrorMessage(err, "Gagal memuat data induk akademik."),
        );
      })
      .finally(() => {
        if (!cancelled) setRegLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    authLoading,
    canReadRegistry,
    debouncedRegSearch,
    regPage,
    regReloadTick,
  ]);

  const reloadCurrentTab = useCallback(() => {
    if (activeTab === "announcements") {
      setAnnLoading(true);
      setAnnReloadTick((n) => n + 1);
    } else if (activeTab === "events") {
      setEvLoading(true);
      setEvReloadTick((n) => n + 1);
    } else {
      setRegLoading(true);
      setRegReloadTick((n) => n + 1);
    }
  }, [activeTab]);

  // Announcement CRUD handlers
  function openNewAnnouncement() {
    setEditingAnn(null);
    setAnnForm({ title: "", category: "Umum", body: "", isPinned: false });
    setAnnFormError(null);
    setAnnModalOpen(true);
  }

  function openEditAnnouncement(item: Announcement) {
    setEditingAnn(item);
    setAnnForm({
      title: item.title,
      category: item.category,
      body: item.body,
      isPinned: item.isPinned,
    });
    setAnnFormError(null);
    setAnnModalOpen(true);
  }

  async function handleSaveAnnouncement(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (annForm.title.trim().length < 5) {
      setAnnFormError("Judul pengumuman minimal 5 karakter.");
      return;
    }
    if (annForm.body.trim().length < 10) {
      setAnnFormError("Isi pengumuman minimal 10 karakter.");
      return;
    }

    setSavingAnn(true);
    setAnnFormError(null);
    try {
      if (editingAnn) {
        const updated = await apiFetch<Announcement>(
          `/api/announcements/${editingAnn.id}`,
          {
            method: "PATCH",
            body: JSON.stringify({
              title: annForm.title.trim(),
              category: annForm.category,
              body: annForm.body.trim(),
              isPinned: annForm.isPinned,
            }),
          },
        );
        setAnnouncements((prev) =>
          prev.map((a) => (a.id === updated.id ? updated : a)),
        );
        toast.success("Pengumuman diperbarui", updated.title);
      } else {
        const created = await apiFetch<Announcement>("/api/announcements", {
          method: "POST",
          body: JSON.stringify({
            title: annForm.title.trim(),
            category: annForm.category,
            body: annForm.body.trim(),
            isPinned: annForm.isPinned,
          }),
        });
        setAnnouncements((prev) => [created, ...prev]);
        toast.success("Pengumuman diterbitkan", created.title);
      }
      setAnnModalOpen(false);
    } catch (err) {
      const msg = getErrorMessage(err, "Gagal menyimpan pengumuman.");
      setAnnFormError(msg);
      toast.error("Gagal menyimpan pengumuman", msg);
    } finally {
      setSavingAnn(false);
    }
  }

  async function handleDeleteAnnouncement(id: string) {
    setDeletingAnnId(id);
    try {
      await apiFetch(`/api/announcements/${id}`, { method: "DELETE" });
      setAnnouncements((prev) => prev.filter((a) => a.id !== id));
      toast.success("Pengumuman dihapus");
    } catch (err) {
      const msg = getErrorMessage(err, "Gagal menghapus pengumuman.");
      setAnnError(msg);
      toast.error("Gagal menghapus pengumuman", msg);
    } finally {
      setDeletingAnnId(null);
    }
  }

  // Event CRUD handlers
  function openNewEvent() {
    setEditingEv(null);
    setEvForm({
      title: "",
      description: "",
      format: "Luring",
      location: "",
      eventDate: "",
    });
    setEvFormError(null);
    setEvModalOpen(true);
  }

  function openEditEvent(item: Event) {
    setEditingEv(item);
    setEvForm({
      title: item.title,
      description: item.description,
      format: (item.format as EventFormat) || "Luring",
      location: item.location,
      eventDate: toDatetimeLocalInput(item.eventDate),
    });
    setEvFormError(null);
    setEvModalOpen(true);
  }

  async function handleSaveEvent(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (evForm.title.trim().length < 3) {
      setEvFormError("Judul kegiatan minimal 3 karakter.");
      return;
    }
    if (evForm.description.trim().length < 10) {
      setEvFormError("Deskripsi kegiatan minimal 10 karakter.");
      return;
    }
    if (!evForm.eventDate) {
      setEvFormError("Tanggal dan waktu pelaksanaan wajib diisi.");
      return;
    }

    setSavingEv(true);
    setEvFormError(null);
    try {
      const isoDate = new Date(evForm.eventDate).toISOString();
      if (editingEv) {
        const updated = await apiFetch<Event>(`/api/events/${editingEv.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            title: evForm.title.trim(),
            description: evForm.description.trim(),
            format: evForm.format,
            location: evForm.location.trim(),
            eventDate: isoDate,
          }),
        });
        setEvents((prev) =>
          prev.map((ev) => (ev.id === updated.id ? updated : ev)),
        );
        toast.success("Kegiatan diperbarui", updated.title);
      } else {
        const created = await apiFetch<Event>("/api/events", {
          method: "POST",
          body: JSON.stringify({
            title: evForm.title.trim(),
            description: evForm.description.trim(),
            format: evForm.format,
            location: evForm.location.trim(),
            eventDate: isoDate,
          }),
        });
        setEvents((prev) => [created, ...prev]);
        toast.success("Kegiatan dipublikasikan", created.title);
      }
      setEvModalOpen(false);
    } catch (err) {
      const msg = getErrorMessage(err, "Gagal menyimpan kegiatan.");
      setEvFormError(msg);
      toast.error("Gagal menyimpan kegiatan", msg);
    } finally {
      setSavingEv(false);
    }
  }

  async function handleDeleteEvent(id: string) {
    setDeletingEvId(id);
    try {
      await apiFetch(`/api/events/${id}`, { method: "DELETE" });
      setEvents((prev) => prev.filter((ev) => ev.id !== id));
      toast.success("Kegiatan dihapus");
    } catch (err) {
      const msg = getErrorMessage(err, "Gagal menghapus kegiatan.");
      setEvError(msg);
      toast.error("Gagal menghapus kegiatan", msg);
    } finally {
      setDeletingEvId(null);
    }
  }

  async function openEventParticipants(ev: Event) {
    setParticipantsEvent(ev);
    setParticipantsData(null);
    setParticipantsLoading(true);
    setParticipantsError(null);
    try {
      const data = await apiFetch<EventParticipantsResponse>(
        `/api/admin/events/${ev.id}/participants`,
      );
      setParticipantsData(data);
    } catch (err) {
      setParticipantsError(
        getErrorMessage(err, "Gagal memuat daftar peserta RSVP."),
      );
    } finally {
      setParticipantsLoading(false);
    }
  }

  // Registry CRUD handlers
  async function handleCreateRegistry(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!/^\d{8,14}$/.test(regForm.nim.trim())) {
      setRegFormError("NIM harus terdiri dari 8 sampai 14 digit angka.");
      return;
    }
    if (regForm.fullName.trim().length < 2) {
      setRegFormError("Nama lengkap minimal 2 karakter.");
      return;
    }

    setSavingReg(true);
    setRegFormError(null);
    try {
      const created = await apiFetch<AcademicRegistryEntry>(
        "/api/admin/registry",
        {
          method: "POST",
          body: JSON.stringify({
            nim: regForm.nim.trim(),
            fullName: regForm.fullName.trim(),
            university: regForm.university.trim() || "Universitas Widyatama",
            studyProgram: regForm.studyProgram.trim() || "Sistem Informasi",
            cohortYear: Number(regForm.cohortYear),
            graduationYear: regForm.graduationYear.trim()
              ? Number(regForm.graduationYear)
              : null,
            academicStatus: regForm.academicStatus,
          }),
        },
      );
      setRegEntries((prev) => [created, ...prev]);
      setRegModalOpen(false);
      toast.success(
        "Data induk ditambahkan",
        `${created.fullName} (NIM ${created.nim})`,
      );
      setRegForm((p) => ({
        ...p,
        nim: "",
        fullName: "",
        graduationYear: "",
      }));
    } catch (err) {
      const msg = getErrorMessage(err, "Gagal menambahkan data induk akademik.");
      setRegFormError(msg);
      toast.error("Gagal menambahkan data induk", msg);
    } finally {
      setSavingReg(false);
    }
  }

  async function handleDeleteRegistry(id: string) {
    setDeletingRegId(id);
    try {
      await apiFetch(`/api/admin/registry/${id}`, { method: "DELETE" });
      setRegEntries((prev) => prev.filter((item) => item.id !== id));
      toast.success("Data induk dihapus");
    } catch (err) {
      const msg = getErrorMessage(err, "Gagal menghapus data induk.");
      setRegError(msg);
      toast.error("Gagal menghapus data induk", msg);
    } finally {
      setDeletingRegId(null);
    }
  }

  if (!authLoading && !canManageContent && !canReadRegistry) {
    return (
      <AdminPermissionDenied message="Anda memerlukan izin content.manage atau registry.read untuk mengakses halaman konten dan data induk." />
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <AdminPageHeader
        title="Konten, Kegiatan & Data Induk"
        description="Terbitkan pengumuman resmi program studi, kelola agenda kegiatan beserta daftar peserta RSVP, serta pelihara data induk NIM untuk verifikasi otomatis."
        actions={
          <AdminIconButton
            size="md"
            icon={<RefreshIcon className="h-4 w-4" />}
            label="Segarkan konten"
            onClick={reloadCurrentTab}
          />
        }
      />

      {/* Sub-tabs */}
      <div
        role="tablist"
        aria-label="Submenu konten dan data induk"
        className="inline-flex min-h-9 max-w-full flex-wrap items-center gap-0.5 rounded-[7px] border border-[#E6E5E0] bg-[#F5F5F3] p-0.5"
      >
        {canManageContent ? (
          <>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "announcements"}
              onClick={() => setActiveTabState("announcements")}
              className={`inline-flex h-8 items-center whitespace-nowrap rounded-[5px] px-3.5 text-xs font-medium transition-colors ${
                activeTab === "announcements"
                  ? "bg-[#FFFFFF] text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                  : "text-[#6B6A66] hover:text-[#111111]"
              }`}
            >
              Pengumuman
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "events"}
              onClick={() => setActiveTabState("events")}
              className={`inline-flex h-8 items-center whitespace-nowrap rounded-[5px] px-3.5 text-xs font-medium transition-colors ${
                activeTab === "events"
                  ? "bg-[#FFFFFF] text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                  : "text-[#6B6A66] hover:text-[#111111]"
              }`}
            >
              Kegiatan &amp; Acara
            </button>
          </>
        ) : null}

        {canReadRegistry ? (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "registry"}
            onClick={() => setActiveTabState("registry")}
            className={`inline-flex h-8 items-center whitespace-nowrap rounded-[5px] px-3.5 text-xs font-medium transition-colors ${
              activeTab === "registry"
                ? "bg-[#FFFFFF] text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                : "text-[#6B6A66] hover:text-[#111111]"
            }`}
          >
            Data Induk Akademik
          </button>
        ) : null}
      </div>

      {/* TAB 1: PENGUMUMAN */}
      {activeTab === "announcements" && canManageContent ? (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3 rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF] p-4">
            <p className="text-xs text-[#787774]">
              Total <span className="font-mono font-medium text-[#111111]">{announcements.length}</span> pengumuman terdaftar
            </p>
            <button
              type="button"
              onClick={openNewAnnouncement}
              className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-[6px] bg-[#111111] px-3.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#333333]"
            >
              <PlusIcon className="h-3.5 w-3.5" />
              <span>Buat Pengumuman</span>
            </button>
          </div>

          {annLoading ? (
            <AdminTableSkeleton rows={5} />
          ) : annError ? (
            <AdminErrorState message={annError} onRetry={reloadCurrentTab} />
          ) : announcements.length === 0 ? (
            <AdminEmptyState
              title="Belum ada pengumuman"
              description="Buat pengumuman resmi untuk disampaikan kepada seluruh alumni."
            />
          ) : (
            <div className="overflow-hidden rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF]">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E6E5E0] bg-[#F5F5F3] font-sans text-[11px] font-semibold text-[#5C5C58]">
                      <th className="px-4 py-3 font-semibold">Judul</th>
                      <th className="px-4 py-3 font-semibold">Kategori</th>
                      <th className="px-4 py-3 font-semibold">Terbit</th>
                      <th className="px-4 py-3 text-right font-semibold">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEFED]">
                    {announcements.map((item) => {
                      const catStyle = getAnnouncementCategoryStyle(
                        item.category,
                      );
                      return (
                        <tr
                          key={item.id}
                          className="transition-colors hover:bg-[#F9F9F8]"
                        >
                          <td className="max-w-md px-4 py-3">
                            <div className="flex min-w-0 items-center gap-2">
                              {item.isPinned ? (
                                <PinIcon className="h-3.5 w-3.5 shrink-0 text-[#956400]" />
                              ) : null}
                              <Link
                                href={`/pengumuman/${item.id}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex min-w-0 max-w-full items-center gap-1.5 font-medium text-[#111111] hover:underline"
                              >
                                <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                                  {item.title}
                                </span>
                                <ExternalLinkIcon className="h-3 w-3 shrink-0 text-[#6B6A66]" />
                              </Link>
                            </div>
                            <p className="mt-0.5 line-clamp-1 min-w-0 break-words [overflow-wrap:anywhere] text-[#787774]">
                              {item.body}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex items-center whitespace-nowrap rounded-[5px] px-2 py-0.5 text-[11px] font-medium ${catStyle.bg} ${catStyle.text}`}
                            >
                              {item.category}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono text-[11px] text-[#787774]">
                            {formatDateId(item.publishedAt)}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1.5">
                              <AdminIconButton
                                icon={<EditIcon className="h-3.5 w-3.5" />}
                                label="Edit Pengumuman"
                                onClick={() => openEditAnnouncement(item)}
                              />
                              <AdminIconButton
                                tone="danger"
                                icon={<TrashIcon className="h-3.5 w-3.5" />}
                                label="Hapus Pengumuman"
                                disabled={deletingAnnId === item.id}
                                onClick={() =>
                                  void handleDeleteAnnouncement(item.id)
                                }
                              />
                            </div>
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

      {/* TAB 2: KEGIATAN & ACARA */}
      {activeTab === "events" && canManageContent ? (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3 rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF] p-4">
            <p className="text-xs text-[#787774]">
              Total <span className="font-mono font-medium text-[#111111]">{events.length}</span> agenda kegiatan
            </p>
            <button
              type="button"
              onClick={openNewEvent}
              className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-[6px] bg-[#111111] px-3.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#333333]"
            >
              <PlusIcon className="h-3.5 w-3.5" />
              <span>Tambah Kegiatan</span>
            </button>
          </div>

          {evLoading ? (
            <AdminTableSkeleton rows={5} />
          ) : evError ? (
            <AdminErrorState message={evError} onRetry={reloadCurrentTab} />
          ) : events.length === 0 ? (
            <AdminEmptyState
              title="Belum ada kegiatan terjadwal"
              description="Publikasikan acara reuni, seminar, atau webinar program studi."
            />
          ) : (
            <div className="overflow-hidden rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF]">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E6E5E0] bg-[#F5F5F3] font-sans text-[11px] font-semibold text-[#5C5C58]">
                      <th className="px-4 py-3 font-semibold">Kegiatan</th>
                      <th className="px-4 py-3 font-semibold">Format &amp; Lokasi</th>
                      <th className="px-4 py-3 font-semibold">Jadwal</th>
                      <th className="px-4 py-3 font-semibold">Peserta RSVP</th>
                      <th className="px-4 py-3 text-right font-semibold">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEFED]">
                    {events.map((ev) => {
                      const count = getEventAttendeeCount(ev);
                      return (
                        <tr
                          key={ev.id}
                          className="transition-colors hover:bg-[#F9F9F8]"
                        >
                          <td className="max-w-md px-4 py-3">
                            <Link
                              href={`/kegiatan/${ev.id}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex min-w-0 max-w-full items-center gap-1.5 font-medium text-[#111111] hover:underline"
                            >
                              <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                                {ev.title}
                              </span>
                              <ExternalLinkIcon className="h-3 w-3 shrink-0 text-[#6B6A66]" />
                            </Link>
                            <p className="mt-0.5 line-clamp-1 min-w-0 break-words [overflow-wrap:anywhere] text-[#787774]">
                              {ev.description}
                            </p>
                          </td>
                          <td className="max-w-[220px] px-4 py-3">
                            <span className="inline-flex items-center whitespace-nowrap rounded-[5px] border border-[#E6E5E0] bg-[#F5F5F3] px-2 py-0.5 text-[11px] font-medium text-[#2F3437]">
                              {ev.format}
                            </span>
                            <p className="mt-1 min-w-0 break-words [overflow-wrap:anywhere] text-[#2F3437]">
                              {ev.location}
                            </p>
                          </td>
                          <td className="px-4 py-3 font-mono text-[11px] text-[#787774]">
                            {formatDateTimeId(ev.eventDate)}
                          </td>
                          <td className="px-4 py-3">
                            {canManageContent || canReadAnalytics ? (
                              <AdminTooltip label="Lihat Daftar Peserta RSVP">
                                <button
                                  type="button"
                                  onClick={() => void openEventParticipants(ev)}
                                  className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-[6px] border border-[#EAEAEA] bg-[#FBFBFA] px-2.5 font-mono text-[11px] font-medium text-[#111111] hover:bg-[#F7F6F3]"
                                >
                                  <UsersIcon className="h-3.5 w-3.5" />
                                  <span>{count} Peserta</span>
                                </button>
                              </AdminTooltip>
                            ) : (
                              <span className="font-mono text-[11px] text-[#787774]">
                                {count}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1.5">
                              <AdminIconButton
                                icon={<EditIcon className="h-3.5 w-3.5" />}
                                label="Edit Kegiatan"
                                onClick={() => openEditEvent(ev)}
                              />
                              <AdminIconButton
                                tone="danger"
                                icon={<TrashIcon className="h-3.5 w-3.5" />}
                                label="Hapus Kegiatan"
                                disabled={deletingEvId === ev.id}
                                onClick={() => void handleDeleteEvent(ev.id)}
                              />
                            </div>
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

      {/* TAB 3: DATA INDUK AKADEMIK */}
      {activeTab === "registry" && canReadRegistry ? (
        <section className="space-y-4">
          <div className="flex flex-col justify-between gap-2.5 rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF] p-4 sm:flex-row sm:items-center">
            <div className="relative w-full sm:w-80">
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#787774]" />
              <input
                type="text"
                value={regSearchInput}
                onChange={(e) => setRegSearchInput(e.target.value)}
                placeholder="Cari NIM, nama, atau prodi..."
                className={`${ADMIN_CONTROL_CLASS} w-full pl-9`}
              />
            </div>

            {canWriteRegistry ? (
              <AdminTooltip label="Tambah Data Induk NIM Akademik">
                <button
                  type="button"
                  onClick={() => {
                    setRegFormError(null);
                    setRegModalOpen(true);
                  }}
                  className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-[6px] bg-[#111111] px-3.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#333333]"
                >
                  <PlusIcon className="h-3.5 w-3.5" />
                  <span>Tambah NIM</span>
                </button>
              </AdminTooltip>
            ) : null}
          </div>

          {regLoading ? (
            <AdminTableSkeleton rows={6} />
          ) : regError ? (
            <AdminErrorState message={regError} onRetry={reloadCurrentTab} />
          ) : regEntries.length === 0 ? (
            <AdminEmptyState
              title="Data induk akademik kosong"
              description="Tambahkan entri NIM alumni agar pendaftaran dapat terverifikasi otomatis."
            />
          ) : (
            <div className="overflow-hidden rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF]">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E6E5E0] bg-[#F5F5F3] font-sans text-[11px] font-semibold text-[#5C5C58]">
                      <th className="px-4 py-3 font-semibold">NIM</th>
                      <th className="px-4 py-3 font-semibold">Nama Lengkap</th>
                      <th className="px-4 py-3 font-semibold">Program Studi</th>
                      <th className="px-4 py-3 font-semibold">Angkatan / Lulus</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      {canWriteRegistry ? (
                        <th className="px-4 py-3 text-right font-semibold">Aksi</th>
                      ) : null}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEFED]">
                    {regEntries.map((entry) => (
                      <tr
                        key={entry.id}
                        className="transition-colors hover:bg-[#F9F9F8]"
                      >
                        <td className="px-4 py-3 font-mono text-[11px] font-semibold text-[#111111]">
                          {entry.nim}
                        </td>
                        <td className="max-w-[200px] px-4 py-3 text-[#111111]">
                          <span className="block min-w-0 break-words [overflow-wrap:anywhere]">
                            {entry.fullName}
                          </span>
                        </td>
                        <td className="max-w-[240px] px-4 py-3 text-[#787774]">
                          <span className="block min-w-0 break-words [overflow-wrap:anywhere]">
                            {entry.studyProgram} &middot; {entry.university}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-[#2F3437]">
                          {entry.cohortYear}
                          {entry.graduationYear
                            ? ` / Lulus ${entry.graduationYear}`
                            : ""}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center whitespace-nowrap rounded-[5px] border px-2 py-0.5 text-[11px] font-medium ${
                              entry.academicStatus === "STUDENT"
                                ? "border-[#1B2A59]/20 bg-[#1B2A59]/[0.06] text-[#1B2A59]"
                                : "border-[#E6E5E0] bg-[#F5F5F3] text-[#2F3437]"
                            }`}
                          >
                            {getAcademicStatusLabel(entry.academicStatus)}
                          </span>
                        </td>
                        {canWriteRegistry ? (
                          <td className="px-4 py-3 text-right">
                            <AdminIconButton
                              tone="danger"
                              icon={<TrashIcon className="h-3.5 w-3.5" />}
                              label="Hapus Data Induk NIM"
                              disabled={deletingRegId === entry.id}
                              onClick={() =>
                                void handleDeleteRegistry(entry.id)
                              }
                            />
                          </td>
                        ) : null}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <AdminPagination
                meta={regMeta}
                onPageChange={(next) => {
                  setRegLoading(true);
                  setRegPage(next);
                }}
                itemLabel="entri"
              />
            </div>
          )}
        </section>
      ) : null}

      {/* Announcement Modal */}
      <AdminModal
        open={annModalOpen}
        title={editingAnn ? "Edit Pengumuman" : "Buat Pengumuman Baru"}
        maxWidthClass="max-w-xl"
        onClose={() => {
          if (!savingAnn) setAnnModalOpen(false);
        }}
      >
        <form
          onSubmit={(e) => void handleSaveAnnouncement(e)}
          className="space-y-3.5 text-xs"
        >
          {annFormError ? (
            <div className="rounded-[6px] border border-[#9F2F2D]/20 bg-[#FDEBEC] px-3 py-2 text-[#9F2F2D]">
              {annFormError}
            </div>
          ) : null}

          <div>
            <label className="block font-medium text-[#111111]">Judul</label>
            <input
              type="text"
              required
              value={annForm.title}
              onChange={(e) =>
                setAnnForm((p) => ({ ...p, title: e.target.value }))
              }
              className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 focus:border-[#111111] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block font-medium text-[#111111]">
                Kategori
              </label>
              <AdminSelect
                className="mt-1"
                value={annForm.category}
                onChange={(e) =>
                  setAnnForm((p) => ({
                    ...p,
                    category: e.target.value as AnnouncementCategory,
                  }))
                }
              >
                <option value="Umum">Umum</option>
                <option value="Akademik">Akademik</option>
                <option value="Beasiswa">Beasiswa</option>
                <option value="Karir">Karir</option>
                <option value="Kemahasiswaan">Kemahasiswaan</option>
              </AdminSelect>
            </div>
            <label className="mt-6 flex items-center gap-2 text-[#111111]">
              <input
                type="checkbox"
                checked={annForm.isPinned}
                onChange={(e) =>
                  setAnnForm((p) => ({ ...p, isPinned: e.target.checked }))
                }
              />
              <span>Sematkan di bagian atas (Pinned)</span>
            </label>
          </div>

          <div>
            <label className="block font-medium text-[#111111]">
              Isi Pengumuman
            </label>
            <textarea
              rows={5}
              required
              value={annForm.body}
              onChange={(e) =>
                setAnnForm((p) => ({ ...p, body: e.target.value }))
              }
              className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 focus:border-[#111111] focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-[#EAEAEA] pt-4">
            <button
              type="button"
              onClick={() => setAnnModalOpen(false)}
              className="rounded-[6px] border border-[#EAEAEA] px-4 py-2 font-medium text-[#2F3437] hover:bg-[#F7F6F3]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingAnn}
              className="rounded-[6px] bg-[#111111] px-4 py-2 font-medium text-[#FFFFFF] hover:bg-[#333333] disabled:opacity-50"
            >
              {savingAnn ? "Menyimpan..." : "Simpan Pengumuman"}
            </button>
          </div>
        </form>
      </AdminModal>

      {/* Event Modal */}
      <AdminModal
        open={evModalOpen}
        title={editingEv ? "Edit Kegiatan" : "Tambah Kegiatan Baru"}
        maxWidthClass="max-w-xl"
        onClose={() => {
          if (!savingEv) setEvModalOpen(false);
        }}
      >
        <form
          onSubmit={(e) => void handleSaveEvent(e)}
          className="space-y-3.5 text-xs"
        >
          {evFormError ? (
            <div className="rounded-[6px] border border-[#9F2F2D]/20 bg-[#FDEBEC] px-3 py-2 text-[#9F2F2D]">
              {evFormError}
            </div>
          ) : null}

          <div>
            <label className="block font-medium text-[#111111]">
              Judul Kegiatan
            </label>
            <input
              type="text"
              required
              value={evForm.title}
              onChange={(e) =>
                setEvForm((p) => ({ ...p, title: e.target.value }))
              }
              className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 focus:border-[#111111] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block font-medium text-[#111111]">Format</label>
              <AdminSelect
                className="mt-1"
                value={evForm.format}
                onChange={(e) =>
                  setEvForm((p) => ({
                    ...p,
                    format: e.target.value as EventFormat,
                  }))
                }
              >
                <option value="Luring">Luring</option>
                <option value="Daring">Daring</option>
                <option value="Hibrida">Hibrida</option>
              </AdminSelect>
            </div>
            <div>
              <label className="block font-medium text-[#111111]">
                Tanggal &amp; Waktu
              </label>
              <input
                type="datetime-local"
                required
                value={evForm.eventDate}
                onChange={(e) =>
                  setEvForm((p) => ({ ...p, eventDate: e.target.value }))
                }
                className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 font-mono text-[11px] focus:border-[#111111] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium text-[#111111]">
              Lokasi / Tautan Rapat
            </label>
            <input
              type="text"
              required
              value={evForm.location}
              onChange={(e) =>
                setEvForm((p) => ({ ...p, location: e.target.value }))
              }
              placeholder="Auditorium Universitas Widyatama / Zoom Meeting"
              className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 focus:border-[#111111] focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-medium text-[#111111]">
              Deskripsi Kegiatan
            </label>
            <textarea
              rows={4}
              required
              value={evForm.description}
              onChange={(e) =>
                setEvForm((p) => ({ ...p, description: e.target.value }))
              }
              className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 focus:border-[#111111] focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-[#EAEAEA] pt-4">
            <button
              type="button"
              onClick={() => setEvModalOpen(false)}
              className="rounded-[6px] border border-[#EAEAEA] px-4 py-2 font-medium text-[#2F3437] hover:bg-[#F7F6F3]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingEv}
              className="rounded-[6px] bg-[#111111] px-4 py-2 font-medium text-[#FFFFFF] hover:bg-[#333333] disabled:opacity-50"
            >
              {savingEv ? "Menyimpan..." : "Simpan Kegiatan"}
            </button>
          </div>
        </form>
      </AdminModal>

      {/* Event Participants Modal */}
      <AdminModal
        open={Boolean(participantsEvent)}
        title="Daftar Peserta RSVP"
        subtitle={
          participantsEvent
            ? `${participantsEvent.title} · ${formatDateTimeId(participantsEvent.eventDate)}`
            : undefined
        }
        maxWidthClass="max-w-2xl"
        onClose={() => setParticipantsEvent(null)}
      >
        {participantsLoading ? (
          <div className="space-y-2.5">
            <div className="h-10 animate-pulse rounded-[6px] bg-[#F7F6F3]" />
            <div className="h-10 animate-pulse rounded-[6px] bg-[#F7F6F3]" />
          </div>
        ) : participantsError ? (
          <AdminErrorState message={participantsError} />
        ) : !participantsData || participantsData.participants.length === 0 ? (
          <AdminEmptyState
            title="Belum ada peserta terdaftar"
            description="Peserta yang menekan RSVP pada acara ini akan muncul di sini."
          />
        ) : (
          <div className="space-y-3">
            <div className="flex items-center gap-2 font-mono text-[11px] text-[#787774]">
              <CalendarIcon className="h-3.5 w-3.5" />
              <span>
                Total {participantsData.participants.length} peserta terkonfirmasi
              </span>
            </div>
            <div className="overflow-hidden rounded-[8px] border border-[#E6E5E0]">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E6E5E0] bg-[#F5F5F3] font-sans text-[11px] font-semibold text-[#5C5C58]">
                    <th className="px-3 py-2 font-semibold">Peserta</th>
                    <th className="px-3 py-2 font-semibold">Prodi / Angkatan</th>
                    <th className="px-3 py-2 font-semibold">Verifikasi</th>
                    <th className="px-3 py-2 font-semibold">Waktu RSVP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEFED]">
                  {participantsData.participants.map((p) => {
                    const vMeta = getVerificationMeta(p.user.verificationStatus);
                    return (
                      <tr key={p.rsvpId}>
                        <td className="max-w-[200px] px-3 py-2">
                          <p className="min-w-0 break-words [overflow-wrap:anywhere] font-medium text-[#111111]">
                            {p.user.fullName}
                          </p>
                          <p className="min-w-0 break-all font-mono text-[10px] text-[#787774]">
                            {p.user.nim} &middot; {p.user.email}
                          </p>
                        </td>
                        <td className="max-w-[180px] px-3 py-2 text-[#2F3437]">
                          <span className="block min-w-0 break-words [overflow-wrap:anywhere]">
                            {p.user.studyProgram} ({p.user.cohortYear})
                          </span>
                        </td>
                        <td className="px-3 py-2">
                          <AdminStatusDot
                            label={vMeta.label}
                            dotClass={vMeta.dotClass}
                          />
                        </td>
                        <td className="px-3 py-2 font-mono text-[10px] text-[#787774]">
                          {formatDateTimeId(p.registeredAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </AdminModal>

      {/* Registry Modal */}
      <AdminModal
        open={regModalOpen}
        title="Tambah Data Induk Akademik"
        onClose={() => {
          if (!savingReg) setRegModalOpen(false);
        }}
      >
        <form
          onSubmit={(e) => void handleCreateRegistry(e)}
          className="space-y-3.5 text-xs"
        >
          {regFormError ? (
            <div className="rounded-[6px] border border-[#9F2F2D]/20 bg-[#FDEBEC] px-3 py-2 text-[#9F2F2D]">
              {regFormError}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block font-medium text-[#111111]">NIM</label>
              <input
                type="text"
                required
                value={regForm.nim}
                onChange={(e) =>
                  setRegForm((p) => ({ ...p, nim: e.target.value }))
                }
                placeholder="2406999001"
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
                value={regForm.fullName}
                onChange={(e) =>
                  setRegForm((p) => ({ ...p, fullName: e.target.value }))
                }
                className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 focus:border-[#111111] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block font-medium text-[#111111]">
                Universitas
              </label>
              <input
                type="text"
                value={regForm.university}
                onChange={(e) =>
                  setRegForm((p) => ({ ...p, university: e.target.value }))
                }
                className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 focus:border-[#111111] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-[#111111]">
                Program Studi
              </label>
              <input
                type="text"
                value={regForm.studyProgram}
                onChange={(e) =>
                  setRegForm((p) => ({ ...p, studyProgram: e.target.value }))
                }
                className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 focus:border-[#111111] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block font-medium text-[#111111]">
                Angkatan
              </label>
              <input
                type="number"
                required
                value={regForm.cohortYear}
                onChange={(e) =>
                  setRegForm((p) => ({ ...p, cohortYear: e.target.value }))
                }
                className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 focus:border-[#111111] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-[#111111]">
                Tahun Lulus
              </label>
              <input
                type="number"
                value={regForm.graduationYear}
                onChange={(e) =>
                  setRegForm((p) => ({ ...p, graduationYear: e.target.value }))
                }
                placeholder="Opsional"
                className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 focus:border-[#111111] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-[#111111]">
                Status Akademik
              </label>
              <AdminSelect
                className="mt-1"
                value={regForm.academicStatus}
                onChange={(e) =>
                  setRegForm((p) => ({
                    ...p,
                    academicStatus: e.target.value as AcademicStatus,
                  }))
                }
              >
                <option value="ALUMNI">Alumni</option>
                <option value="STUDENT">Mahasiswa</option>
              </AdminSelect>
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-[#EAEAEA] pt-4">
            <button
              type="button"
              onClick={() => setRegModalOpen(false)}
              className="rounded-[6px] border border-[#EAEAEA] px-4 py-2 font-medium text-[#2F3437] hover:bg-[#F7F6F3]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingReg}
              className="rounded-[6px] bg-[#111111] px-4 py-2 font-medium text-[#FFFFFF] hover:bg-[#333333] disabled:opacity-50"
            >
              {savingReg ? "Menyimpan..." : "Simpan ke Induk"}
            </button>
          </div>
        </form>
      </AdminModal>
    </div>
  );
}
