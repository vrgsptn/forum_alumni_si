"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AdminStatusDot } from "@/components/admin/admin-ui";
import { CommentSection } from "@/components/comments/comment-section";
import {
  ArrowLeftIcon,
  CheckIcon,
  MapPinIcon,
  RefreshIcon,
  TrashIcon,
} from "@/components/home/forum-icons";
import { PageFooter } from "@/components/home/page-footer";
import { TopNavbar } from "@/components/home/top-navbar";
import { useToast } from "@/components/ui/toast-provider";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { getInitials } from "@/lib/auth-session";
import {
  formatDateTimeId,
  formatShortDateParts,
  getAuthorHeadline,
  getErrorMessage,
  getEventAttendeeCount,
  getModerationStatusMeta,
  isEventAttending,
  type EventWithAttendance,
} from "@/lib/formatters";

function KegiatanDetailContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const eventId = params?.id;
  const { user, canAccessCommunity, hasPermission } = useAuth();
  const toast = useToast();

  const [event, setEvent] = useState<EventWithAttendance | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!eventId || !canAccessCommunity) return;
    let cancelled = false;

    apiFetch<EventWithAttendance | { event: EventWithAttendance }>(
      `/api/events/${eventId}`,
    )
      .then((res) => {
        if (cancelled) return;
        const resolved =
          res && typeof res === "object" && "event" in res
            ? res.event
            : (res as EventWithAttendance);
        setEvent(resolved);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          getErrorMessage(err, "Kegiatan tidak ditemukan atau gagal dimuat."),
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [eventId, canAccessCommunity, reloadTick]);

  const reloadEvent = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadTick((n) => n + 1);
  }, []);

  const canManageContent = hasPermission("content.manage");
  const canDelete = Boolean(
    user && event && (user.id === event.creatorId || canManageContent),
  );

  async function handleToggleRsvp() {
    if (!event) return;
    const wasAttending = isEventAttending(event);
    const prevCount = getEventAttendeeCount(event);

    setEvent({
      ...event,
      isAttending: !wasAttending,
      isRsvped: !wasAttending,
      attendeeCount: Math.max(0, prevCount + (wasAttending ? -1 : 1)),
    });

    try {
      const res = await apiFetch<{
        attending?: boolean;
        isAttending?: boolean;
        isRsvped?: boolean;
        attendeeCount?: number;
      }>(`/api/events/${event.id}/rsvp`, { method: "POST" });

      const nextAttending =
        res && typeof res === "object"
          ? (res.attending ?? res.isAttending ?? res.isRsvped ?? !wasAttending)
          : !wasAttending;

      setEvent((prev) =>
        prev
          ? {
              ...prev,
              isAttending: nextAttending,
              isRsvped: nextAttending,
              attendeeCount:
                res && typeof res === "object" && typeof res.attendeeCount === "number"
                  ? res.attendeeCount
                  : prev.attendeeCount,
            }
          : null,
      );

      if (nextAttending) {
        toast.success(
          "RSVP tercatat",
          `Minat hadir Anda untuk "${event.title}" telah dicatat.`,
        );
      } else {
        toast.info(
          "RSVP dibatalkan",
          `Catatan kehadiran Anda pada "${event.title}" dibatalkan.`,
        );
      }
    } catch (err) {
      setEvent((prev) =>
        prev
          ? {
              ...prev,
              isAttending: wasAttending,
              isRsvped: wasAttending,
              attendeeCount: prevCount,
            }
          : null,
      );
      toast.error(
        "Gagal memperbarui RSVP",
        getErrorMessage(err, "Tidak dapat memperbarui status kehadiran acara."),
      );
    }
  }

  async function handleDelete() {
    if (!event || isDeleting) return;
    setIsDeleting(true);
    try {
      await apiFetch(`/api/events/${event.id}`, { method: "DELETE" });
      toast.success("Agenda kegiatan dihapus", "Agenda acara telah dihapus.");
      router.replace("/pengumuman?tab=kegiatan");
    } catch (err) {
      toast.error(
        "Gagal menghapus kegiatan",
        getErrorMessage(err, "Tidak dapat menghapus agenda kegiatan."),
      );
      setIsDeleting(false);
      setConfirmDelete(false);
    }
  }

  const moderationMeta =
    event?.moderationStatus && event.moderationStatus !== "APPROVED"
      ? getModerationStatusMeta(event.moderationStatus)
      : null;
  const moderationAccent =
    event?.moderationStatus === "REJECTED"
      ? "border-l-[#DC2626]"
      : event?.moderationStatus === "ARCHIVED"
        ? "border-l-[#9CA3AF]"
        : "border-l-[#D97706]";

  const dateParts = event ? formatShortDateParts(event.eventDate) : null;
  const attending = event ? isEventAttending(event) : false;
  const attendeeCount = event ? getEventAttendeeCount(event) : 0;

  return (
    <div className="min-h-screen bg-[#FBFBFA] text-[#111111]">
      <TopNavbar activeNav="pengumuman" />

      <main className="mx-auto max-w-4xl px-5 py-10 sm:px-8 sm:py-14">
        <div className="mb-6">
          <Link
            href="/pengumuman?tab=kegiatan"
            className="inline-flex items-center gap-2 text-xs font-medium text-[#6B6A66] transition-colors hover:text-[#111111]"
          >
            <ArrowLeftIcon className="h-3.5 w-3.5" />
            <span>Kembali ke Kegiatan</span>
          </Link>
        </div>

        {isLoading ? (
          <div className="space-y-6">
            <div className="animate-pulse rounded-[12px] border border-[#E6E5E0] bg-[#FFFFFF] p-8">
              <div className="h-5 w-24 rounded-[5px] bg-[#F5F5F3]" />
              <div className="mt-4 h-8 w-3/4 rounded bg-[#F5F5F3]" />
              <div className="mt-5 space-y-2.5">
                <div className="h-4 w-full rounded bg-[#F5F5F3]" />
                <div className="h-4 w-5/6 rounded bg-[#F5F5F3]" />
              </div>
            </div>
            <div className="h-40 animate-pulse rounded-[12px] border border-[#E6E5E0] bg-[#FFFFFF]" />
          </div>
        ) : error || !event ? (
          <div className="bento-card rounded-[12px] p-10 text-center">
            <h1 className="font-sans text-[20px] font-semibold tracking-[-0.015em] text-[#111111]">
              Kegiatan tidak tersedia
            </h1>
            <p className="mt-2 text-sm text-[#6B6A66]">
              {error || "Agenda kegiatan yang Anda cari mungkin telah dihapus."}
            </p>
            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={reloadEvent}
                className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F5F5F3]"
              >
                <RefreshIcon className="h-3.5 w-3.5" />
                <span>Muat Ulang</span>
              </button>
              <Link
                href="/pengumuman?tab=kegiatan"
                className="rounded-[6px] bg-[#111111] px-4 py-2 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#333333]"
              >
                Ke Kegiatan
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-8">
            {moderationMeta ? (
              <section
                aria-label="Status moderasi kegiatan"
                className={`rounded-[10px] border border-[#E6E5E0] border-l-[3px] ${moderationAccent} bg-[#FFFFFF] p-5`}
              >
                <div className="flex flex-wrap items-center gap-2.5">
                  <AdminStatusDot
                    label={moderationMeta.label}
                    dotClass={moderationMeta.dotClass}
                  />
                  <span className="text-xs text-[#6B6A66]">
                    {event.moderationStatus === "PENDING"
                      ? "Agenda kegiatan ini sedang menunggu persetujuan administrator sebelum tayang untuk seluruh anggota."
                      : event.moderationStatus === "REJECTED"
                        ? "Agenda kegiatan ini ditolak oleh administrator dan tidak ditayangkan ke publik."
                        : "Agenda kegiatan ini diarsipkan."}
                  </span>
                </div>
                {event.moderationNote ? (
                  <p className="mt-2.5 break-words [overflow-wrap:anywhere] rounded-[6px] border border-[#E6E5E0] bg-[#FBFBFA] px-3 py-2 text-xs text-[#2F3437]">
                    <span className="font-semibold text-[#111111]">
                      Catatan Moderator:{" "}
                    </span>
                    {event.moderationNote}
                  </p>
                ) : null}
              </section>
            ) : null}

            <article className="bento-card rounded-[12px] p-6 sm:p-9">
              <div className="flex items-start gap-4">
                {dateParts ? (
                  <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-[8px] border border-[#E6E5E0] bg-[#F5F5F3] font-mono tabular-nums">
                    <span className="text-lg font-semibold leading-none text-[#111111]">
                      {dateParts.day}
                    </span>
                    <span className="mt-1 text-[10px] uppercase tracking-[0.06em] text-[#6B6A66]">
                      {dateParts.month}
                    </span>
                  </div>
                ) : null}

                <div className="min-w-0 flex-1">
                  <span className="inline-block whitespace-nowrap rounded-[4px] bg-[#F5F5F3] px-2.5 py-0.5 text-[11px] font-medium text-[#5C5C58]">
                    {event.format}
                  </span>
                  <h1 className="mt-2.5 min-w-0 break-words [overflow-wrap:anywhere] font-sans text-[24px] font-semibold leading-[1.22] tracking-[-0.025em] text-[#111111] sm:text-[30px]">
                    {event.title}
                  </h1>
                </div>
              </div>

              <div className="mt-5 space-y-1.5 rounded-[8px] border border-[#E6E5E0] bg-[#FBFBFA] p-4 text-xs text-[#2F3437]">
                <p className="font-mono text-xs text-[#111111]">
                  {formatDateTimeId(event.eventDate)}
                </p>
                <p className="flex items-start gap-1.5 text-[#6B6A66]">
                  <MapPinIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                    {event.location}
                  </span>
                </p>
              </div>

              <div className="mt-6 whitespace-pre-line break-words [overflow-wrap:anywhere] text-[15px] leading-[1.7] text-[#2F3437]">
                {event.description}
              </div>

              <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-[#E6E5E0] pt-5">
                {(() => {
                  const creatorId = (event.creator?.id || event.creatorId || "").trim();
                  const creatorName = event.creator?.fullName || "Penyelenggara Acara";
                  const inner = (
                    <>
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[6px] border border-[#E6E5E0] bg-[#F5F5F3] font-mono text-xs font-medium text-[#111111] transition-colors ${
                          creatorId ? "group-hover:border-[#CFCFCF]" : ""
                        }`}
                      >
                        {event.creator?.avatarUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={event.creator.avatarUrl}
                            alt={creatorName}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          getInitials(event.creator?.fullName)
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`break-words text-xs font-semibold text-[#111111] ${
                              creatorId
                                ? "underline-offset-2 group-hover:underline"
                                : ""
                            }`}
                          >
                            {creatorName}
                          </span>
                          {event.creator?.cohortYear ? (
                            <span className="font-mono text-[11px] text-[#6B6A66]">
                              SI &apos;{String(event.creator.cohortYear).slice(-2)}
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 break-words text-xs text-[#6B6A66]">
                          {getAuthorHeadline(event.creator)}
                        </p>
                      </div>
                    </>
                  );
                  return creatorId ? (
                    <Link
                      href={`/alumni/${creatorId}`}
                      title={`Lihat profil ${creatorName}`}
                      className="group flex min-w-0 items-center gap-3 rounded-[6px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A59]/30"
                    >
                      {inner}
                    </Link>
                  ) : (
                    <div className="flex min-w-0 items-center gap-3">{inner}</div>
                  );
                })()}

                <div className="flex flex-wrap items-center gap-2">
                  <span className="mr-1 font-mono text-xs tabular-nums text-[#6B6A66]">
                    {attendeeCount} peserta berminat
                  </span>

                  <button
                    type="button"
                    onClick={() => void handleToggleRsvp()}
                    aria-pressed={attending}
                    className={`inline-flex items-center gap-1.5 rounded-[6px] border px-3.5 py-2 text-xs font-medium transition-colors ${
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

                  <Link
                    href={`/masukan?targetType=GENERAL_FEEDBACK&targetId=${encodeURIComponent(event.id)}&subject=${encodeURIComponent(`Laporan kegiatan: ${event.title.slice(0, 80)}`)}`}
                    className="inline-flex items-center rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 py-2 text-xs text-[#6B6A66] transition-colors hover:bg-[#F5F5F3] hover:text-[#111111]"
                  >
                    Laporkan
                  </Link>

                  {canDelete ? (
                    confirmDelete ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => void handleDelete()}
                          className="rounded-[6px] bg-[#9F2F2D] px-3 py-2 text-xs font-medium text-[#FFFFFF] hover:opacity-90 disabled:opacity-60"
                        >
                          {isDeleting ? "Menghapus..." : "Ya, Hapus"}
                        </button>
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => setConfirmDelete(false)}
                          className="rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-2.5 py-2 text-xs text-[#6B6A66] hover:text-[#111111]"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(true)}
                        className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 py-2 text-xs text-[#9F2F2D] transition-colors hover:bg-[#FDEBEC]"
                      >
                        <TrashIcon className="h-3.5 w-3.5" />
                        <span>Hapus</span>
                      </button>
                    )
                  ) : null}
                </div>
              </div>
            </article>

            <CommentSection
              mode="content"
              targetType="EVENT"
              targetId={event.id}
              postAuthorId={event.creatorId}
              totalCountHint={event.commentCount}
            />
          </div>
        )}
      </main>

      <PageFooter />
    </div>
  );
}

export default function KegiatanDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FBFBFA] px-5 py-14 sm:px-8">
          <div className="mx-auto max-w-4xl space-y-6">
            <div className="h-64 animate-pulse rounded-[12px] border border-[#E6E5E0] bg-[#FFFFFF]" />
            <div className="h-40 animate-pulse rounded-[12px] border border-[#E6E5E0] bg-[#FFFFFF]" />
          </div>
        </div>
      }
    >
      <KegiatanDetailContent />
    </Suspense>
  );
}
