"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AdminStatusDot } from "@/components/admin/admin-ui";
import { CommentSection } from "@/components/comments/comment-section";
import {
  ArrowLeftIcon,
  ArrowUpIcon,
  BookmarkIcon,
  EditIcon,
  PinIcon,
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
  getAuthorHeadline,
  getErrorMessage,
  getModerationStatusMeta,
  getThreadReplyCount,
  getThreadSupportCount,
} from "@/lib/formatters";
import type { Thread } from "@/types/forum";

export function ThreadDetailClient() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const threadId = params?.id;
  const { user, canAccessCommunity, hasPermission } = useAuth();
  const toast = useToast();

  const [thread, setThread] = useState<Thread | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editBody, setEditBody] = useState("");
  const [editError, setEditError] = useState<string | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [isDeletingThread, setIsDeletingThread] = useState(false);
  const [confirmDeleteThread, setConfirmDeleteThread] = useState(false);

  const [isPinningThread, setIsPinningThread] = useState(false);

  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    if (!threadId || !canAccessCommunity) return;
    let cancelled = false;

    apiFetch<Thread | { thread: Thread }>(`/api/threads/${threadId}`)
      .then((response) => {
        if (cancelled) return;
        const resolvedThread =
          response && typeof response === "object" && "thread" in response
            ? response.thread
            : (response as Thread);

        setThread(resolvedThread);
        setEditTitle(resolvedThread.title);
        setEditBody(resolvedThread.body);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          getErrorMessage(err, "Utas diskusi tidak ditemukan atau gagal dimuat."),
        );
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [threadId, canAccessCommunity, reloadTick]);

  const reloadThread = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadTick((n) => n + 1);
  }, []);

  const canManageContent = hasPermission("content.manage");
  const canModifyThread = Boolean(
    user && thread && (user.id === thread.authorId || canManageContent),
  );

  async function handleToggleSupport() {
    if (!thread) return;
    const wasSupported = Boolean(thread.isSupported);
    const prevCount = getThreadSupportCount(thread);

    setThread({
      ...thread,
      isSupported: !wasSupported,
      supportCount: Math.max(0, prevCount + (wasSupported ? -1 : 1)),
    });

    try {
      const res = await apiFetch<{
        isSupported?: boolean;
        supported?: boolean;
        supportCount?: number;
      }>(`/api/threads/${thread.id}/support`, { method: "POST" });

      if (res && typeof res === "object") {
        setThread((prev) =>
          prev
            ? {
                ...prev,
                isSupported: res.isSupported ?? res.supported ?? !wasSupported,
                supportCount:
                  typeof res.supportCount === "number"
                    ? res.supportCount
                    : prev.supportCount,
              }
            : null,
        );
      }
    } catch (err) {
      setThread((prev) =>
        prev
          ? { ...prev, isSupported: wasSupported, supportCount: prevCount }
          : null,
      );
      toast.error(
        "Gagal memperbarui dukungan",
        getErrorMessage(err, "Tidak dapat memproses dukungan utas."),
      );
    }
  }

  async function handleToggleBookmark() {
    if (!thread) return;
    const wasBookmarked = Boolean(thread.isBookmarked);
    setThread({ ...thread, isBookmarked: !wasBookmarked });

    try {
      const res = await apiFetch<{ isBookmarked?: boolean; bookmarked?: boolean }>(
        `/api/threads/${thread.id}/bookmark`,
        { method: "POST" },
      );

      const nextBookmarked =
        res && typeof res === "object"
          ? (res.isBookmarked ?? res.bookmarked ?? !wasBookmarked)
          : !wasBookmarked;

      setThread((prev) =>
        prev ? { ...prev, isBookmarked: nextBookmarked } : null,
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
      setThread((prev) =>
        prev ? { ...prev, isBookmarked: wasBookmarked } : null,
      );
      toast.error(
        "Gagal memperbarui simpanan",
        getErrorMessage(err, "Tidak dapat menyimpan status bookmark utas."),
      );
    }
  }

  async function handleSaveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!thread) return;

    if (editTitle.trim().length < 10) {
      setEditError("Judul utas minimal 10 karakter.");
      return;
    }
    if (editBody.trim().length < 20) {
      setEditError("Isi utas minimal 20 karakter.");
      return;
    }

    setIsSavingEdit(true);
    setEditError(null);
    try {
      const res = await apiFetch<Thread | { thread: Thread }>(
        `/api/threads/${thread.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            title: editTitle.trim(),
            body: editBody.trim(),
          }),
        },
      );
      const updated =
        res && typeof res === "object" && "thread" in res
          ? res.thread
          : (res as Thread);

      setThread((prev) =>
        prev
          ? {
              ...prev,
              title: updated.title ?? editTitle.trim(),
              body: updated.body ?? editBody.trim(),
              updatedAt: updated.updatedAt ?? new Date().toISOString(),
            }
          : null,
      );
      setIsEditing(false);
      toast.success(
        "Utas diperbarui",
        "Perubahan pada utas diskusi telah disimpan.",
      );
    } catch (err) {
      const message = getErrorMessage(err, "Gagal memperbarui utas.");
      setEditError(message);
      toast.error("Gagal memperbarui utas", message);
    } finally {
      setIsSavingEdit(false);
    }
  }

  async function handleTogglePin() {
    if (!thread || !canManageContent) return;
    const nextPinned = !thread.isPinned;
    setIsPinningThread(true);
    setEditError(null);
    try {
      const res = await apiFetch<Thread | { thread: Thread }>(
        `/api/threads/${thread.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ isPinned: nextPinned }),
        },
      );
      const updated =
        res && typeof res === "object" && "thread" in res
          ? res.thread
          : (res as Thread);

      const resolvedPinned =
        typeof updated?.isPinned === "boolean" ? updated.isPinned : nextPinned;

      setThread((prev) =>
        prev
          ? {
              ...prev,
              isPinned: resolvedPinned,
            }
          : null,
      );

      if (resolvedPinned) {
        toast.success(
          "Utas disematkan",
          "Utas ini ditampilkan di bagian atas daftar diskusi.",
        );
      } else {
        toast.info("Sematan dilepas", "Utas dilepas dari daftar sematan.");
      }
    } catch (err) {
      const message = getErrorMessage(err, "Gagal mengubah status sematan utas.");
      setEditError(message);
      toast.error("Gagal mengubah sematan", message);
    } finally {
      setIsPinningThread(false);
    }
  }

  async function handleDeleteThread() {
    if (!thread) return;
    setIsDeletingThread(true);
    try {
      await apiFetch(`/api/threads/${thread.id}`, { method: "DELETE" });
      toast.success("Utas dihapus", "Utas diskusi berhasil dihapus.");
      router.replace("/");
    } catch (err) {
      const message = getErrorMessage(err, "Gagal menghapus utas.");
      setEditError(message);
      toast.error("Gagal menghapus utas", message);
      setIsDeletingThread(false);
      setConfirmDeleteThread(false);
    }
  }

  const moderationMeta =
    thread?.moderationStatus && thread.moderationStatus !== "APPROVED"
      ? getModerationStatusMeta(thread.moderationStatus)
      : null;
  const moderationAccent =
    thread?.moderationStatus === "REJECTED"
      ? "border-l-[#DC2626]"
      : thread?.moderationStatus === "ARCHIVED"
        ? "border-l-[#9CA3AF]"
        : "border-l-[#D97706]";

  return (
    <div className="min-h-screen bg-[#FBFBFA] text-[#111111]">
      <TopNavbar activeNav="beranda" />

      <main className="mx-auto max-w-4xl px-5 py-10 sm:px-8 sm:py-14">
        <div className="mb-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-medium text-[#787774] transition-colors hover:text-[#111111]"
          >
            <ArrowLeftIcon className="h-3.5 w-3.5" />
            <span>Kembali ke Beranda</span>
          </Link>
        </div>

        {isLoading ? (
          <div className="space-y-6">
            <div className="animate-pulse rounded-[12px] border border-[#E6E5E0] bg-[#FFFFFF] p-8">
              <div className="h-5 w-28 rounded-[5px] bg-[#F5F5F3]" />
              <div className="mt-4 h-9 w-3/4 rounded bg-[#F5F5F3]" />
              <div className="mt-6 space-y-2.5">
                <div className="h-4 w-full rounded bg-[#F5F5F3]" />
                <div className="h-4 w-full rounded bg-[#F5F5F3]" />
                <div className="h-4 w-2/3 rounded bg-[#F5F5F3]" />
              </div>
            </div>
            <div className="h-40 animate-pulse rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF]" />
          </div>
        ) : error || !thread ? (
          <div className="bento-card rounded-[12px] p-10 text-center">
            <h1 className="font-sans text-[20px] font-semibold tracking-[-0.015em] text-[#111111]">
              Utas tidak tersedia
            </h1>
            <p className="mt-2 text-sm text-[#6B6A66]">
              {error || "Utas yang Anda cari mungkin telah dihapus."}
            </p>
            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={reloadThread}
                className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F5F5F3]"
              >
                <RefreshIcon className="h-3.5 w-3.5" />
                <span>Muat Ulang</span>
              </button>
              <Link
                href="/"
                className="rounded-[6px] bg-[#111111] px-4 py-2 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#333333]"
              >
                Ke Beranda
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-8">
            {moderationMeta ? (
              <section
                aria-label="Status moderasi utas"
                className={`rounded-[10px] border border-[#E6E5E0] border-l-[3px] ${moderationAccent} bg-[#FFFFFF] p-5`}
              >
                <div className="flex flex-wrap items-center gap-2.5">
                  <AdminStatusDot
                    label={moderationMeta.label}
                    dotClass={moderationMeta.dotClass}
                  />
                  <span className="text-xs text-[#6B6A66]">
                    {thread.moderationStatus === "PENDING"
                      ? "Utas diskusi ini sedang menunggu persetujuan administrator sebelum tayang di beranda."
                      : thread.moderationStatus === "REJECTED"
                        ? "Utas diskusi ini ditolak oleh administrator dan tidak ditayangkan ke publik."
                        : "Utas diskusi ini diarsipkan."}
                  </span>
                </div>
                {thread.moderationNote ? (
                  <p className="mt-2.5 break-words [overflow-wrap:anywhere] rounded-[6px] border border-[#E6E5E0] bg-[#FBFBFA] px-3 py-2 text-xs text-[#2F3437]">
                    <span className="font-semibold text-[#111111]">
                      Catatan Moderator:{" "}
                    </span>
                    {thread.moderationNote}
                  </p>
                ) : null}
              </section>
            ) : null}

            {/* Thread Article */}
            <article className="bento-card rounded-[12px] p-6 sm:p-9">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {thread.category ? (
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-[#5C5C58]">
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{
                          backgroundColor:
                            thread.category.pastelText || "#6B6A66",
                        }}
                      />
                      <span>{thread.category.name}</span>
                    </span>
                  ) : null}
                  {thread.isPinned ? (
                    <span className="inline-flex items-center gap-1 whitespace-nowrap font-mono text-[11px] text-[#6B6A66]">
                      <PinIcon className="h-3 w-3" />
                      <span>Disematkan</span>
                    </span>
                  ) : null}
                </div>
                <time
                  dateTime={thread.createdAt}
                  className="font-mono text-[11px] text-[#6B6A66]"
                >
                  {formatDateTimeId(thread.createdAt)}
                </time>
              </div>

              {isEditing ? (
                <form
                  onSubmit={(e) => void handleSaveEdit(e)}
                  className="mt-5 space-y-4"
                >
                  {editError ? (
                    <div
                      role="alert"
                      className="rounded-[8px] border border-[#9F2F2D]/15 bg-[#FDEBEC] px-3.5 py-2.5 text-xs text-[#9F2F2D]"
                    >
                      {editError}
                    </div>
                  ) : null}
                  <div>
                    <label
                      htmlFor="edit-thread-title"
                      className="block text-xs font-medium text-[#111111]"
                    >
                      Judul Utas
                    </label>
                    <input
                      id="edit-thread-title"
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="edit-thread-body"
                      className="block text-xs font-medium text-[#111111]"
                    >
                      Isi Diskusi
                    </label>
                    <textarea
                      id="edit-thread-body"
                      rows={6}
                      value={editBody}
                      onChange={(e) => setEditBody(e.target.value)}
                      className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3.5 py-2.5 text-sm leading-relaxed text-[#111111] focus:border-[#111111] focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={isSavingEdit}
                      onClick={() => {
                        setIsEditing(false);
                        setEditTitle(thread.title);
                        setEditBody(thread.body);
                        setEditError(null);
                      }}
                      className="rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3.5 py-2 text-xs font-medium text-[#2F3437] hover:bg-[#F7F6F3]"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={isSavingEdit}
                      className="rounded-[6px] bg-[#111111] px-4 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#333333] disabled:opacity-60"
                    >
                      {isSavingEdit ? "Menyimpan..." : "Simpan Perubahan"}
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <h1 className="mt-4 min-w-0 break-words [overflow-wrap:anywhere] font-sans text-[24px] font-semibold leading-[1.22] tracking-[-0.025em] text-[#111111] sm:text-[30px]">
                    {thread.title}
                  </h1>
                  <div className="mt-5 whitespace-pre-line break-words [overflow-wrap:anywhere] text-[15px] leading-[1.7] text-[#2F3437]">
                    {thread.body}
                  </div>
                </>
              )}

              {editError && !isEditing ? (
                <div
                  role="alert"
                  className="mt-4 rounded-[8px] border border-[#9F2F2D]/15 bg-[#FDEBEC] px-3.5 py-2.5 text-xs text-[#9F2F2D]"
                >
                  {editError}
                </div>
              ) : null}

              {/* Author + Engagement Bar */}
              <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-[#E6E5E0] pt-5">
                {(() => {
                  const authorId = (thread.author?.id || thread.authorId || "").trim();
                  const authorName = thread.author?.fullName || "Anggota SI";
                  const inner = (
                    <>
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[6px] border border-[#E6E5E0] bg-[#F5F5F3] font-mono text-xs font-medium text-[#111111] transition-colors ${
                          authorId ? "group-hover:border-[#CFCFCF]" : ""
                        }`}
                      >
                        {thread.author?.avatarUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={thread.author.avatarUrl}
                            alt={authorName}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          getInitials(thread.author?.fullName)
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`break-words text-xs font-semibold text-[#111111] ${
                              authorId
                                ? "underline-offset-2 group-hover:underline"
                                : ""
                            }`}
                          >
                            {authorName}
                          </span>
                          {thread.author?.cohortYear ? (
                            <span className="font-mono text-[11px] text-[#6B6A66]">
                              SI &apos;{String(thread.author.cohortYear).slice(-2)}
                            </span>
                          ) : null}
                          {thread.author?.verificationStatus === "APPROVED" ||
                          thread.author?.isVerified ? (
                            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-[5px] border border-[#E6E5E0] bg-[#F5F5F3] px-1.5 py-0.5 text-[10px] font-medium text-[#2F3437]">
                              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#16A34A]" />
                              <span>Terverifikasi</span>
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 break-words text-xs text-[#6B6A66]">
                          {getAuthorHeadline(thread.author)}
                        </p>
                      </div>
                    </>
                  );
                  return authorId ? (
                    <Link
                      href={`/alumni/${authorId}`}
                      title={`Lihat profil ${authorName}`}
                      className="group flex min-w-0 items-center gap-3 rounded-[6px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A59]/30"
                    >
                      {inner}
                    </Link>
                  ) : (
                    <div className="flex min-w-0 items-center gap-3">{inner}</div>
                  );
                })()}

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleToggleSupport()}
                    aria-pressed={Boolean(thread.isSupported)}
                    className={`inline-flex items-center gap-1.5 rounded-[6px] border px-3 py-1.5 font-mono text-xs transition-all active:scale-[0.98] ${
                      thread.isSupported
                        ? "border-[#111111] bg-[#111111] text-[#FFFFFF]"
                        : "border-[#EAEAEA] bg-[#FFFFFF] text-[#2F3437] hover:bg-[#F7F6F3]"
                    }`}
                  >
                    <ArrowUpIcon className="h-3.5 w-3.5" />
                    <span>{getThreadSupportCount(thread)} Dukungan</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleToggleBookmark()}
                    aria-pressed={Boolean(thread.isBookmarked)}
                    className={`inline-flex items-center gap-1.5 rounded-[6px] border px-3 py-1.5 text-xs transition-colors ${
                      thread.isBookmarked
                        ? "border-[#111111] bg-[#F7F6F3] font-medium text-[#111111]"
                        : "border-[#EAEAEA] bg-[#FFFFFF] text-[#787774] hover:bg-[#F7F6F3] hover:text-[#111111]"
                    }`}
                  >
                    <BookmarkIcon
                      className="h-3.5 w-3.5"
                      fill={thread.isBookmarked ? "currentColor" : "none"}
                    />
                    <span>{thread.isBookmarked ? "Tersimpan" : "Simpan"}</span>
                  </button>

                  <Link
                    href={`/masukan?targetType=THREAD&targetId=${encodeURIComponent(thread.id)}&subject=${encodeURIComponent(`Laporan utas: ${thread.title.slice(0, 80)}`)}`}
                    className="inline-flex items-center rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-1.5 text-xs text-[#787774] transition-colors hover:bg-[#F7F6F3] hover:text-[#111111]"
                  >
                    Laporkan
                  </Link>

                  {canManageContent && !isEditing ? (
                    <button
                      type="button"
                      disabled={isPinningThread}
                      onClick={() => void handleTogglePin()}
                      className={`inline-flex items-center gap-1.5 rounded-[6px] border px-3 py-1.5 text-xs transition-colors disabled:opacity-60 ${
                        thread.isPinned
                          ? "border-[#956400]/30 bg-[#FBF3DB] font-medium text-[#956400]"
                          : "border-[#EAEAEA] bg-[#FFFFFF] text-[#2F3437] hover:bg-[#F7F6F3]"
                      }`}
                    >
                      <PinIcon className="h-3.5 w-3.5" />
                      <span>{thread.isPinned ? "Lepas Sematan" : "Sematkan"}</span>
                    </button>
                  ) : null}

                  {canModifyThread && !isEditing ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setIsEditing(true)}
                        className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-1.5 text-xs text-[#2F3437] transition-colors hover:bg-[#F7F6F3]"
                      >
                        <EditIcon className="h-3.5 w-3.5" />
                        <span>Sunting</span>
                      </button>

                      {confirmDeleteThread ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isDeletingThread}
                            onClick={() => void handleDeleteThread()}
                            className="rounded-[6px] bg-[#9F2F2D] px-3 py-1.5 text-xs font-medium text-[#FFFFFF] hover:opacity-90 disabled:opacity-60"
                          >
                            {isDeletingThread ? "Menghapus..." : "Ya, Hapus"}
                          </button>
                          <button
                            type="button"
                            disabled={isDeletingThread}
                            onClick={() => setConfirmDeleteThread(false)}
                            className="rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-2.5 py-1.5 text-xs text-[#787774] hover:text-[#111111]"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteThread(true)}
                          className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-1.5 text-xs text-[#9F2F2D] transition-colors hover:bg-[#FDEBEC]"
                        >
                          <TrashIcon className="h-3.5 w-3.5" />
                          <span>Hapus</span>
                        </button>
                      )}
                    </>
                  ) : null}
                </div>
              </div>
            </article>

            {/* YouTube-style Comments & Nested Replies */}
            <CommentSection
              mode="thread"
              targetId={thread.id}
              postAuthorId={thread.authorId}
              totalCountHint={getThreadReplyCount(thread)}
              onCountChange={(count) =>
                setThread((prev) =>
                  prev && prev.replyCount !== count
                    ? { ...prev, replyCount: count }
                    : prev,
                )
              }
            />
          </div>
        )}
      </main>

      <PageFooter />
    </div>
  );
}
