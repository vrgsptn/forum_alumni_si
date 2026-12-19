"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeftIcon,
  ArrowUpIcon,
  BookmarkIcon,
  CommentIcon,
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
  formatRelativeTime,
  getAuthorHeadline,
  getErrorMessage,
  getThreadReplyCount,
  getThreadSupportCount,
  getVerificationMeta,
} from "@/lib/formatters";
import type { Thread, ThreadReply } from "@/types/forum";

export function ThreadDetailClient() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const threadId = params?.id;
  const { user, canAccessCommunity, hasPermission } = useAuth();
  const toast = useToast();

  const [thread, setThread] = useState<Thread | null>(null);
  const [replies, setReplies] = useState<ThreadReply[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editBody, setEditBody] = useState("");
  const [editError, setEditError] = useState<string | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [isDeletingThread, setIsDeletingThread] = useState(false);
  const [confirmDeleteThread, setConfirmDeleteThread] = useState(false);

  const [replyContent, setReplyContent] = useState("");
  const [replyError, setReplyError] = useState<string | null>(null);
  const [isSubmittingReply, setIsSubmittingReply] = useState(false);
  const [deletingReplyId, setDeletingReplyId] = useState<string | null>(null);

  const [isPinningThread, setIsPinningThread] = useState(false);

  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    if (!threadId || !canAccessCommunity) return;
    let cancelled = false;

    apiFetch<Thread | { thread: Thread; replies?: ThreadReply[] }>(
      `/api/threads/${threadId}`,
    )
      .then((response) => {
        if (cancelled) return;
        const resolvedThread =
          response && typeof response === "object" && "thread" in response
            ? response.thread
            : (response as Thread);

        const resolvedReplies =
          response &&
          typeof response === "object" &&
          "replies" in response &&
          Array.isArray(response.replies)
            ? response.replies
            : Array.isArray(resolvedThread.replies)
              ? resolvedThread.replies
              : [];

        setThread(resolvedThread);
        setReplies(resolvedReplies);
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
  const canCreateReply =
    hasPermission("threads.create") || canManageContent;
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

  async function handleSubmitReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!thread) return;
    if (replyContent.trim().length < 2) {
      setReplyError("Balasan tidak boleh kosong.");
      return;
    }

    setIsSubmittingReply(true);
    setReplyError(null);
    try {
      const res = await apiFetch<ThreadReply | { reply: ThreadReply }>(
        `/api/threads/${thread.id}/replies`,
        {
          method: "POST",
          body: JSON.stringify({ content: replyContent.trim() }),
        },
      );
      const createdReply =
        res && typeof res === "object" && "reply" in res
          ? res.reply
          : (res as ThreadReply);

      setReplies((prev) => [...prev, createdReply]);
      setThread((prev) =>
        prev
          ? { ...prev, replyCount: getThreadReplyCount(prev) + 1 }
          : null,
      );
      setReplyContent("");
      toast.success("Balasan terkirim", "Tanggapan Anda telah ditambahkan.");
    } catch (err) {
      const message = getErrorMessage(err, "Gagal mengirim balasan.");
      setReplyError(message);
      toast.error("Gagal mengirim balasan", message);
    } finally {
      setIsSubmittingReply(false);
    }
  }

  async function handleDeleteReply(replyId: string) {
    if (!thread) return;
    setDeletingReplyId(replyId);
    try {
      await apiFetch(`/api/threads/${thread.id}/replies/${replyId}`, {
        method: "DELETE",
      });
      setReplies((prev) => prev.filter((item) => item.id !== replyId));
      setThread((prev) =>
        prev
          ? { ...prev, replyCount: Math.max(0, getThreadReplyCount(prev) - 1) }
          : null,
      );
      toast.success("Balasan dihapus", "Tanggapan telah dihapus dari utas.");
    } catch (err) {
      const message = getErrorMessage(err, "Gagal menghapus balasan.");
      setReplyError(message);
      toast.error("Gagal menghapus balasan", message);
    } finally {
      setDeletingReplyId(null);
    }
  }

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
            <div className="animate-pulse rounded-[12px] border border-[#EAEAEA] bg-[#FFFFFF] p-8">
              <div className="h-5 w-28 rounded-full bg-[#F7F6F3]" />
              <div className="mt-4 h-9 w-3/4 rounded bg-[#F7F6F3]" />
              <div className="mt-6 space-y-2.5">
                <div className="h-4 w-full rounded bg-[#F7F6F3]" />
                <div className="h-4 w-full rounded bg-[#F7F6F3]" />
                <div className="h-4 w-2/3 rounded bg-[#F7F6F3]" />
              </div>
            </div>
            <div className="h-40 animate-pulse rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF]" />
          </div>
        ) : error || !thread ? (
          <div className="bento-card rounded-[12px] p-10 text-center">
            <h1 className="font-serif text-2xl font-normal text-[#111111]">
              Utas tidak tersedia
            </h1>
            <p className="mt-2 text-sm text-[#787774]">
              {error || "Utas yang Anda cari mungkin telah dihapus."}
            </p>
            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={reloadThread}
                className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F7F6F3]"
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
            {/* Thread Article */}
            <article className="bento-card rounded-[12px] p-6 sm:p-9">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {thread.category ? (
                    <span
                      style={{
                        backgroundColor: thread.category.pastelBg || "#F7F6F3",
                        color: thread.category.pastelText || "#2F3437",
                      }}
                      className="rounded-full px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.05em]"
                    >
                      {thread.category.name}
                    </span>
                  ) : null}
                  {thread.isPinned ? (
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.05em] text-[#787774]">
                      <PinIcon className="h-3 w-3" />
                      <span>Disematkan</span>
                    </span>
                  ) : null}
                </div>
                <time
                  dateTime={thread.createdAt}
                  className="font-mono text-[11px] text-[#787774]"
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
                  <h1 className="mt-4 font-serif text-[28px] font-normal leading-[1.15] tracking-[-0.025em] text-[#111111] sm:text-[34px]">
                    {thread.title}
                  </h1>
                  <div className="mt-5 whitespace-pre-line text-[15px] leading-[1.7] text-[#2F3437]">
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
              <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-[#EAEAEA] pt-5">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] border border-[#EAEAEA] bg-[#F7F6F3] font-mono text-xs font-medium text-[#111111]">
                    {getInitials(thread.author?.fullName)}
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-[#111111]">
                        {thread.author?.fullName || "Anggota SI"}
                      </span>
                      {thread.author?.cohortYear ? (
                        <span className="font-mono text-[11px] text-[#787774]">
                          SI &apos;{String(thread.author.cohortYear).slice(-2)}
                        </span>
                      ) : null}
                      {thread.author?.verificationStatus === "APPROVED" ||
                      thread.author?.isVerified ? (
                        <span className="rounded-full bg-[#EDF3EC] px-2 py-0.5 text-[9px] font-medium uppercase tracking-[0.04em] text-[#346538]">
                          Terverifikasi
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 text-xs text-[#787774]">
                      {getAuthorHeadline(thread.author)}
                    </p>
                  </div>
                </div>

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

            {/* Reply Composer */}
            <section
              aria-label="Tulis balasan"
              className="bento-card rounded-[10px] p-6"
            >
              <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-[#111111]">
                Tambahkan Tanggapan
              </h2>
              {!canCreateReply ? (
                <p className="mt-3 rounded-[8px] border border-[#EAEAEA] bg-[#F9F9F8] px-4 py-3 text-xs text-[#787774]">
                  Akses menulis balasan diskusi sedang dibatasi pada akun Anda.
                </p>
              ) : (
                <form
                  onSubmit={(e) => void handleSubmitReply(e)}
                  className="mt-3.5 space-y-3"
                >
                  {replyError ? (
                    <div
                      role="alert"
                      className="rounded-[8px] border border-[#9F2F2D]/15 bg-[#FDEBEC] px-3.5 py-2.5 text-xs text-[#9F2F2D]"
                    >
                      {replyError}
                    </div>
                  ) : null}
                  <label htmlFor="reply-content" className="sr-only">
                    Tulis balasan Anda
                  </label>
                  <textarea
                    id="reply-content"
                    rows={3}
                    value={replyContent}
                    onChange={(e) => {
                      setReplyContent(e.target.value);
                      if (replyError) setReplyError(null);
                    }}
                    placeholder="Bagikan pengalaman, saran arsitektur, atau pertanyaan lanjutan..."
                    className="w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3.5 py-2.5 text-sm leading-relaxed text-[#111111] placeholder:text-[#787774]/70 focus:border-[#111111] focus:outline-none"
                  />
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] text-[#787774]">
                      {user
                        ? `Membalas sebagai ${user.fullName}`
                        : "Masuk untuk mengirim balasan"}
                    </span>
                    <button
                      type="submit"
                      disabled={isSubmittingReply}
                      className="rounded-[6px] bg-[#111111] px-4 py-2 text-xs font-medium text-[#FFFFFF] transition-all hover:bg-[#333333] active:scale-[0.98] disabled:opacity-60"
                    >
                      {isSubmittingReply ? "Mengirim..." : "Kirim Balasan"}
                    </button>
                  </div>
                </form>
              )}
            </section>

            {/* Replies List */}
            <section aria-label="Daftar balasan" className="space-y-4">
              <div className="flex items-center gap-2 border-b border-[#EAEAEA] pb-3">
                <CommentIcon className="h-4 w-4 text-[#787774]" />
                <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-[#111111]">
                  Balasan ({replies.length})
                </h2>
              </div>

              {replies.length === 0 ? (
                <div className="rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF] p-8 text-center text-xs text-[#787774]">
                  Belum ada balasan pada utas ini. Jadilah yang pertama memberi
                  tanggapan.
                </div>
              ) : (
                <div className="space-y-3">
                  {replies.map((reply) => {
                    const canDeleteReply = Boolean(
                      user &&
                        (user.id === reply.authorId || canManageContent),
                    );
                    const verifiedBadge =
                      reply.author?.verificationStatus === "APPROVED" ||
                      reply.author?.isVerified
                        ? getVerificationMeta("APPROVED", true)
                        : null;

                    return (
                      <article
                        key={reply.id}
                        className="rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF] p-5 sm:p-6"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[5px] border border-[#EAEAEA] bg-[#F7F6F3] font-mono text-[10px] font-medium text-[#111111]">
                              {getInitials(reply.author?.fullName)}
                            </span>
                            <div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs font-semibold text-[#111111]">
                                  {reply.author?.fullName || "Anggota SI"}
                                </span>
                                {reply.author?.cohortYear ? (
                                  <span className="font-mono text-[10px] text-[#787774]">
                                    SI &apos;
                                    {String(reply.author.cohortYear).slice(-2)}
                                  </span>
                                ) : null}
                                {verifiedBadge ? (
                                  <span
                                    className={`rounded-full px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-[0.04em] ${verifiedBadge.badgeClass}`}
                                  >
                                    Terverifikasi
                                  </span>
                                ) : null}
                              </div>
                              <p className="text-[11px] text-[#787774]">
                                {getAuthorHeadline(reply.author)}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <time
                              dateTime={reply.createdAt}
                              className="font-mono text-[10px] text-[#787774]"
                            >
                              {formatRelativeTime(reply.createdAt)}
                            </time>
                            <Link
                              href={`/masukan?targetType=REPLY&targetId=${encodeURIComponent(reply.id)}&subject=${encodeURIComponent(`Laporan komentar pada: ${thread.title.slice(0, 60)}`)}`}
                              className="font-mono text-[10px] text-[#787774] underline decoration-[#EAEAEA] underline-offset-4 hover:text-[#111111]"
                            >
                              Laporkan
                            </Link>
                            {canDeleteReply ? (
                              <button
                                type="button"
                                disabled={deletingReplyId === reply.id}
                                onClick={() => void handleDeleteReply(reply.id)}
                                aria-label="Hapus balasan"
                                className="rounded-[5px] border border-transparent p-1 text-[#787774] transition-colors hover:border-[#EAEAEA] hover:bg-[#FDEBEC] hover:text-[#9F2F2D] disabled:opacity-50"
                              >
                                <TrashIcon className="h-3.5 w-3.5" />
                              </button>
                            ) : null}
                          </div>
                        </div>

                        <p className="mt-3.5 whitespace-pre-line text-sm leading-[1.65] text-[#2F3437]">
                          {reply.content}
                        </p>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      <PageFooter />
    </div>
  );
}
