"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ADMIN_CONTROL_CLASS,
  AdminSelect,
  AdminStatusDot,
} from "@/components/admin/admin-ui";
import {
  BriefcaseIcon,
  CalendarIcon,
  CommentIcon,
  FileTextIcon,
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
  formatRelativeTime,
  getErrorMessage,
  getEventAttendeeCount,
  getModerationStatusMeta,
  getThreadReplyCount,
  getThreadSupportCount,
  unwrapItems,
  type EventWithAttendance,
} from "@/lib/formatters";
import type { JobPosting, ModerationStatus, Thread } from "@/types/forum";

type SubmissionType = "THREAD" | "JOB" | "EVENT";
type TypeFilter = "all" | "thread" | "job" | "event";
type StatusFilter = "ALL" | ModerationStatus;

interface UnifiedSubmission {
  id: string;
  key: string;
  type: SubmissionType;
  typeLabel: string;
  title: string;
  excerpt: string;
  metaLabel: string;
  href: string;
  deleteUrl: string;
  moderationStatus: ModerationStatus;
  moderationNote: string | null;
  createdAt: string;
  createdAtMs: number;
  statsLabel: string;
}

const TYPE_FILTER_MAP: Record<Exclude<TypeFilter, "all">, SubmissionType> = {
  thread: "THREAD",
  job: "JOB",
  event: "EVENT",
};

const TYPE_BADGE_STYLE: Record<SubmissionType, string> = {
  THREAD: "border-[#1B2A59]/20 bg-[#1B2A59]/[0.06] text-[#1B2A59]",
  JOB: "border-[#E6E5E0] bg-[#F5F5F3] text-[#2F3437]",
  EVENT: "border-[#E6E5E0] bg-[#F5F5F3] text-[#2F3437]",
};

function parseInitialTypeFilter(raw: string | null): TypeFilter {
  if (raw === "thread" || raw === "job" || raw === "event") {
    return raw;
  }
  return "all";
}

function summarizeText(raw: string, maxLen = 190): string {
  const clean = raw.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen).trimEnd()}...`;
}

export function MySubmissionsClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { canAccessCommunity } = useAuth();
  const toast = useToast();

  const typeFilter = parseInitialTypeFilter(searchParams.get("type"));
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [searchInput, setSearchInput] = useState("");

  const [threads, setThreads] = useState<Thread[]>([]);
  const [jobs, setJobs] = useState<JobPosting[]>([]);
  const [events, setEvents] = useState<EventWithAttendance[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [partialErrors, setPartialErrors] = useState<string[]>([]);
  const [reloadTick, setReloadTick] = useState(0);

  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);

  useEffect(() => {
    if (!canAccessCommunity) return;
    let cancelled = false;

    const loadAll = async () => {
      const errors: string[] = [];
      const [threadRes, jobRes, eventRes] = await Promise.all([
        apiFetch<Thread[] | { items?: Thread[]; threads?: Thread[] }>(
          "/api/threads?mine=true&limit=50",
        ).catch((err) => {
          errors.push(getErrorMessage(err, "Utas diskusi gagal dimuat."));
          return null;
        }),
        apiFetch<JobPosting[] | { items?: JobPosting[]; jobs?: JobPosting[] }>(
          "/api/jobs?mine=true&limit=50",
        ).catch((err) => {
          errors.push(getErrorMessage(err, "Lowongan kerja gagal dimuat."));
          return null;
        }),
        apiFetch<
          | EventWithAttendance[]
          | { items?: EventWithAttendance[]; events?: EventWithAttendance[] }
        >("/api/events?mine=true").catch((err) => {
          errors.push(getErrorMessage(err, "Kegiatan gagal dimuat."));
          return null;
        }),
      ]);

      if (cancelled) return;
      if (threadRes) setThreads(unwrapItems<Thread>(threadRes, ["threads"]));
      if (jobRes) setJobs(unwrapItems<JobPosting>(jobRes, ["jobs"]));
      if (eventRes) {
        setEvents(unwrapItems<EventWithAttendance>(eventRes, ["events"]));
      }
      setPartialErrors(errors);
      setIsLoading(false);
    };

    void loadAll();
    return () => {
      cancelled = true;
    };
  }, [canAccessCommunity, reloadTick]);

  const handleReload = useCallback(() => {
    setIsLoading(true);
    setPartialErrors([]);
    setReloadTick((n) => n + 1);
  }, []);

  const handleSelectType = useCallback(
    (next: TypeFilter) => {
      setConfirmDeleteKey(null);
      const nextUrl =
        next === "all" ? "/kiriman-saya" : `/kiriman-saya?type=${next}`;
      router.replace(nextUrl, { scroll: false });
    },
    [router],
  );

  const allItems = useMemo<UnifiedSubmission[]>(() => {
    const threadItems: UnifiedSubmission[] = threads.map((item) => {
      const replyCount = getThreadReplyCount(item);
      const supportCount = getThreadSupportCount(item);
      const createdAtMs = Date.parse(item.createdAt) || 0;
      return {
        id: item.id,
        key: `THREAD:${item.id}`,
        type: "THREAD",
        typeLabel: "Utas Diskusi",
        title: item.title,
        excerpt: summarizeText(item.body),
        metaLabel: item.category?.name ?? "Diskusi Umum",
        href: `/threads/${item.id}`,
        deleteUrl: `/api/threads/${item.id}`,
        moderationStatus: item.moderationStatus ?? "APPROVED",
        moderationNote: item.moderationNote ?? null,
        createdAt: item.createdAt,
        createdAtMs,
        statsLabel: `${replyCount} balasan · ${supportCount} dukungan`,
      };
    });

    const jobItems: UnifiedSubmission[] = jobs.map((item) => {
      const commentCount = item.commentCount ?? 0;
      const createdAtMs = Date.parse(item.createdAt) || 0;
      return {
        id: item.id,
        key: `JOB:${item.id}`,
        type: "JOB",
        typeLabel: "Lowongan Kerja",
        title: item.roleTitle,
        excerpt: summarizeText(item.description),
        metaLabel: `${item.company} · ${item.workMode} · ${item.location}`,
        href: `/lowongan/${item.id}`,
        deleteUrl: `/api/jobs/${item.id}`,
        moderationStatus: item.moderationStatus ?? "APPROVED",
        moderationNote: item.moderationNote ?? null,
        createdAt: item.createdAt,
        createdAtMs,
        statsLabel: `${commentCount} komentar`,
      };
    });

    const eventItems: UnifiedSubmission[] = events.map((item) => {
      const attendeeCount = getEventAttendeeCount(item);
      const commentCount = item.commentCount ?? 0;
      const createdAtMs = Date.parse(item.createdAt) || 0;
      return {
        id: item.id,
        key: `EVENT:${item.id}`,
        type: "EVENT",
        typeLabel: "Kegiatan",
        title: item.title,
        excerpt: summarizeText(item.description),
        metaLabel: `${item.format} · ${formatDateId(item.eventDate)} · ${item.location}`,
        href: `/kegiatan/${item.id}`,
        deleteUrl: `/api/events/${item.id}`,
        moderationStatus: item.moderationStatus ?? "APPROVED",
        moderationNote: item.moderationNote ?? null,
        createdAt: item.createdAt,
        createdAtMs,
        statsLabel: `${attendeeCount} peserta · ${commentCount} komentar`,
      };
    });

    return [...threadItems, ...jobItems, ...eventItems].sort(
      (a, b) => b.createdAtMs - a.createdAtMs,
    );
  }, [threads, jobs, events]);

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    let threadCount = 0;
    let jobCount = 0;
    let eventCount = 0;

    for (const item of allItems) {
      if (item.moderationStatus === "PENDING") pending += 1;
      else if (item.moderationStatus === "APPROVED") approved += 1;
      else if (item.moderationStatus === "REJECTED") rejected += 1;

      if (item.type === "THREAD") threadCount += 1;
      else if (item.type === "JOB") jobCount += 1;
      else if (item.type === "EVENT") eventCount += 1;
    }

    return {
      total: allItems.length,
      pending,
      approved,
      rejected,
      threadCount,
      jobCount,
      eventCount,
    };
  }, [allItems]);

  const filteredItems = useMemo(() => {
    const keyword = searchInput.trim().toLowerCase();
    return allItems.filter((item) => {
      if (
        typeFilter !== "all" &&
        item.type !== TYPE_FILTER_MAP[typeFilter]
      ) {
        return false;
      }
      if (statusFilter !== "ALL" && item.moderationStatus !== statusFilter) {
        return false;
      }
      if (keyword) {
        const haystack =
          `${item.title} ${item.excerpt} ${item.metaLabel} ${item.typeLabel}`.toLowerCase();
        if (!haystack.includes(keyword)) {
          return false;
        }
      }
      return true;
    });
  }, [allItems, typeFilter, statusFilter, searchInput]);

  async function handleDeleteItem(item: UnifiedSubmission) {
    setDeletingKey(item.key);
    try {
      await apiFetch(item.deleteUrl, { method: "DELETE" });
      if (item.type === "THREAD") {
        setThreads((prev) => prev.filter((row) => row.id !== item.id));
      } else if (item.type === "JOB") {
        setJobs((prev) => prev.filter((row) => row.id !== item.id));
      } else {
        setEvents((prev) => prev.filter((row) => row.id !== item.id));
      }
      setConfirmDeleteKey(null);
      toast.success(
        `${item.typeLabel} dihapus`,
        `"${item.title}" berhasil dihapus dari kiriman Anda.`,
      );
    } catch (err) {
      toast.error(
        `Gagal menghapus ${item.typeLabel.toLowerCase()}`,
        getErrorMessage(err, "Silakan coba beberapa saat lagi."),
      );
    } finally {
      setDeletingKey(null);
    }
  }

  return (
    <div className="min-h-screen bg-[#FBFBFA] text-[#111111]">
      <TopNavbar />

      <main className="mx-auto max-w-5xl px-5 py-8 sm:px-8 sm:py-10">
        {/* Header */}
        <header className="flex flex-col justify-between gap-4 border-b border-[#E6E5E0] pb-6 sm:flex-row sm:items-end">
          <div className="min-w-0">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#6B6A66]">
              Riwayat Kontribusi
            </p>
            <h1 className="mt-1.5 font-sans text-[28px] font-semibold leading-[1.15] tracking-[-0.025em] text-[#111111] sm:text-[32px]">
              Kiriman Saya
            </h1>
            <p className="mt-2 max-w-xl text-sm text-[#6B6A66]">
              Pantau seluruh utas diskusi, lowongan kerja, dan kegiatan yang
              pernah Anda kirim beserta status moderasinya dalam satu halaman.
            </p>
          </div>

          <button
            type="button"
            onClick={handleReload}
            disabled={isLoading}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 self-start rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3.5 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F5F5F3] disabled:opacity-60 sm:self-auto"
          >
            <RefreshIcon className="h-3.5 w-3.5" />
            <span>Muat Ulang</span>
          </button>
        </header>

        {/* Summary Metrics */}
        <section
          aria-label="Ringkasan kiriman"
          className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4"
        >
          {[
            { label: "Total Kiriman", value: counts.total, tone: "text-[#111111]" },
            { label: "Menunggu", value: counts.pending, tone: "text-[#956400]" },
            { label: "Disetujui", value: counts.approved, tone: "text-[#346538]" },
            { label: "Ditolak", value: counts.rejected, tone: "text-[#9F2F2D]" },
          ].map((stat) => (
            <div
              key={stat.label}
              className="bento-card rounded-[10px] px-4 py-3.5"
            >
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#6B6A66]">
                {stat.label}
              </p>
              <p
                className={`mt-1 font-mono text-2xl font-semibold leading-none ${stat.tone}`}
              >
                {isLoading ? "–" : stat.value}
              </p>
            </div>
          ))}
        </section>

        {/* Filter Bar */}
        <section
          aria-label="Filter kiriman"
          className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "all", label: "Semua", count: counts.total },
                { id: "thread", label: "Utas Diskusi", count: counts.threadCount },
                { id: "job", label: "Lowongan", count: counts.jobCount },
                { id: "event", label: "Kegiatan", count: counts.eventCount },
              ] as const
            ).map((tab) => {
              const active = typeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleSelectType(tab.id)}
                  className={`inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-[6px] border px-3 text-xs font-medium transition-colors ${
                    active
                      ? "border-[#111111] bg-[#111111] text-[#FFFFFF]"
                      : "border-[#E6E5E0] bg-[#FFFFFF] text-[#5C5C58] hover:border-[#D4D3CE] hover:text-[#111111]"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`font-mono text-[10px] ${
                      active ? "text-[#FFFFFF]/80" : "text-[#6B6A66]"
                    }`}
                  >
                    {isLoading ? "·" : tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="w-full sm:w-44">
              <AdminSelect
                aria-label="Filter status moderasi"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                className="w-full"
              >
                <option value="ALL">Semua Status</option>
                <option value="PENDING">Menunggu</option>
                <option value="APPROVED">Disetujui</option>
                <option value="REJECTED">Ditolak</option>
                <option value="ARCHIVED">Diarsipkan</option>
              </AdminSelect>
            </div>

            <div className="relative w-full sm:w-60">
              <label htmlFor="my-submissions-search" className="sr-only">
                Cari kiriman
              </label>
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B6A66]" />
              <input
                id="my-submissions-search"
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Cari judul atau kategori..."
                className={`${ADMIN_CONTROL_CLASS} w-full pl-9 placeholder:text-[#6B6A66]/80`}
              />
            </div>
          </div>
        </section>

        {/* Partial error notice */}
        {partialErrors.length > 0 ? (
          <div
            role="alert"
            className="mt-5 rounded-[8px] border border-[#E6E5E0] border-l-[3px] border-l-[#D97706] bg-[#FFFFFF] px-4 py-3 text-xs text-[#2F3437]"
          >
            <span className="font-semibold text-[#111111]">
              Sebagian data gagal dimuat:
            </span>{" "}
            {partialErrors.join(" ")}
          </div>
        ) : null}

        {/* Submissions List */}
        <section aria-label="Daftar kiriman" className="mt-6 space-y-3">
          {isLoading ? (
            [0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-36 animate-pulse rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF]"
              />
            ))
          ) : filteredItems.length === 0 ? (
            <div className="bento-card rounded-[12px] p-12 text-center">
              <FileTextIcon className="mx-auto h-7 w-7 text-[#6B6A66]" />
              <h2 className="mt-3 font-sans text-[17px] font-semibold tracking-[-0.015em] text-[#111111]">
                {allItems.length === 0
                  ? "Belum ada kiriman"
                  : "Tidak ada kiriman yang cocok"}
              </h2>
              <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#6B6A66]">
                {allItems.length === 0
                  ? "Utas diskusi, lowongan kerja, dan kegiatan yang Anda kirim akan muncul di halaman ini."
                  : "Coba ubah filter jenis, status moderasi, atau kata kunci pencarian Anda."}
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                {allItems.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      handleSelectType("all");
                      setStatusFilter("ALL");
                      setSearchInput("");
                    }}
                    className="inline-flex h-9 items-center rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3.5 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F5F5F3]"
                  >
                    Reset Filter
                  </button>
                ) : (
                  <>
                    <Link
                      href="/"
                      className="inline-flex h-9 items-center rounded-[6px] bg-[#111111] px-3.5 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#333333]"
                    >
                      Buat Utas di Beranda
                    </Link>
                    <Link
                      href="/lowongan"
                      className="inline-flex h-9 items-center rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3.5 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F5F5F3]"
                    >
                      Bagikan Lowongan
                    </Link>
                  </>
                )}
              </div>
            </div>
          ) : (
            filteredItems.map((item) => {
              const modMeta = getModerationStatusMeta(item.moderationStatus);
              const isConfirming = confirmDeleteKey === item.key;
              const isDeleting = deletingKey === item.key;
              const TypeIcon =
                item.type === "THREAD"
                  ? CommentIcon
                  : item.type === "JOB"
                    ? BriefcaseIcon
                    : CalendarIcon;

              return (
                <article
                  key={item.key}
                  className="bento-card rounded-[10px] p-5 transition-colors hover:border-[#D4D3CE]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-[5px] border px-2 py-0.5 text-[11px] font-medium ${TYPE_BADGE_STYLE[item.type]}`}
                      >
                        <TypeIcon className="h-3 w-3 shrink-0" />
                        <span>{item.typeLabel}</span>
                      </span>
                      <span className="min-w-0 truncate text-xs text-[#6B6A66]">
                        {item.metaLabel}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-3">
                      <AdminStatusDot
                        label={modMeta.label}
                        dotClass={modMeta.dotClass}
                      />
                      <span className="font-mono text-[11px] text-[#6B6A66]">
                        {formatRelativeTime(item.createdAt)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 min-w-0">
                    <h2 className="min-w-0 break-words [overflow-wrap:anywhere] font-sans text-[16px] font-semibold leading-[1.35] tracking-[-0.015em] text-[#111111]">
                      <Link
                        href={item.href}
                        className="hover:underline hover:underline-offset-4"
                      >
                        {item.title}
                      </Link>
                    </h2>
                    <p className="mt-1.5 line-clamp-2 min-w-0 break-words [overflow-wrap:anywhere] text-xs leading-relaxed text-[#5C5C58]">
                      {item.excerpt}
                    </p>
                  </div>

                  {item.moderationStatus === "REJECTED" &&
                  item.moderationNote ? (
                    <div className="mt-3 min-w-0 break-words [overflow-wrap:anywhere] rounded-[6px] border border-[#E6E5E0] border-l-[3px] border-l-[#DC2626] bg-[#FBFBFA] px-3 py-2 text-xs text-[#2F3437]">
                      <span className="font-semibold text-[#111111]">
                        Catatan moderasi:{" "}
                      </span>
                      <span>{item.moderationNote}</span>
                    </div>
                  ) : null}

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E6E5E0] pt-3">
                    <span className="font-mono text-[11px] text-[#6B6A66]">
                      {item.statsLabel}
                    </span>

                    <div className="flex items-center gap-2">
                      <Link
                        href={item.href}
                        className="inline-flex h-8 items-center rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F5F5F3]"
                      >
                        Lihat Detail
                      </Link>

                      {isConfirming ? (
                        <div className="inline-flex items-center gap-1.5">
                          <span className="text-[11px] text-[#6B6A66]">
                            Hapus?
                          </span>
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => void handleDeleteItem(item)}
                            className="inline-flex h-8 items-center rounded-[6px] bg-[#9F2F2D] px-2.5 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#822422] disabled:opacity-60"
                          >
                            {isDeleting ? "Menghapus..." : "Ya"}
                          </button>
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => setConfirmDeleteKey(null)}
                            className="inline-flex h-8 items-center rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-2.5 text-xs font-medium text-[#2F3437] transition-colors hover:bg-[#F5F5F3]"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteKey(item.key)}
                          aria-label={`Hapus ${item.title}`}
                          className="inline-flex h-8 items-center gap-1 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-2.5 text-xs font-medium text-[#9F2F2D] transition-colors hover:bg-[#FDEBEC]"
                        >
                          <TrashIcon className="h-3.5 w-3.5" />
                          <span>Hapus</span>
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </section>
      </main>

      <PageFooter />
    </div>
  );
}
