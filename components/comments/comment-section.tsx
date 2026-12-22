"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type SVGProps,
} from "react";
import Link from "next/link";
import {
  CheckIcon,
  ChevronDownIcon,
  CloseIcon,
  EditIcon,
  PinIcon,
  RefreshIcon,
  TrashIcon,
} from "@/components/home/forum-icons";
import { useToast } from "@/components/ui/toast-provider";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { getInitials } from "@/lib/auth-session";
import {
  formatRelativeTime,
  getErrorMessage,
  isAdminRole,
} from "@/lib/formatters";
import type { CommentItem, CommentTargetType } from "@/types/forum";

type IconProps = SVGProps<SVGSVGElement>;

function ThumbsUpIcon({
  filled = false,
  ...props
}: IconProps & { filled?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M7 11v9H4a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1h3Zm0 9h10.4a2 2 0 0 0 1.96-1.6l1.15-5.75A1.5 1.5 0 0 0 19.04 11H14V6.2a2.2 2.2 0 0 0-2.2-2.2h-.3l-3.6 6.2L7 11" />
    </svg>
  );
}

function MoreVerticalIcon(props: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      {...props}
    >
      <circle cx="12" cy="5.5" r="1.5" />
      <circle cx="12" cy="12" r="1.5" />
      <circle cx="12" cy="18.5" r="1.5" />
    </svg>
  );
}

function SortBarsIcon(props: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M4 7h16M4 12h11M4 17h6" />
    </svg>
  );
}

export interface CommentSectionProps {
  mode: "thread" | "content";
  targetId: string;
  targetType?: CommentTargetType;
  postAuthorId?: string;
  totalCountHint?: number;
  onCountChange?: (count: number) => void;
}

type SortOrder = "popular" | "latest";

function countAllComments(list: CommentItem[]): number {
  return list.reduce(
    (sum, item) => sum + 1 + (item.replies?.length ?? 0),
    0,
  );
}

function isCommentEdited(comment: CommentItem): boolean {
  if (typeof comment.isEdited === "boolean") return comment.isEdited;
  const created = Date.parse(comment.createdAt);
  const updated = Date.parse(comment.updatedAt);
  return (
    !Number.isNaN(created) &&
    !Number.isNaN(updated) &&
    updated - created > 1500
  );
}

function extractCommentsPayload(
  raw: unknown,
): { items: CommentItem[]; totalCount: number } {
  if (Array.isArray(raw)) {
    const items = raw as CommentItem[];
    return { items, totalCount: countAllComments(items) };
  }
  if (raw && typeof raw === "object") {
    const obj = raw as {
      items?: CommentItem[];
      replies?: CommentItem[];
      comments?: CommentItem[];
      totalCount?: number;
    };
    const items = Array.isArray(obj.items)
      ? obj.items
      : Array.isArray(obj.replies)
        ? obj.replies
        : Array.isArray(obj.comments)
          ? obj.comments
          : [];
    const totalCount =
      typeof obj.totalCount === "number"
        ? obj.totalCount
        : countAllComments(items);
    return { items, totalCount };
  }
  return { items: [], totalCount: 0 };
}

function extractSingleComment(raw: unknown): CommentItem {
  if (raw && typeof raw === "object") {
    const obj = raw as {
      comment?: CommentItem;
      reply?: CommentItem;
    };
    if (obj.comment) return obj.comment;
    if (obj.reply) return obj.reply;
  }
  return raw as CommentItem;
}

export function CommentSection({
  mode,
  targetId,
  targetType,
  postAuthorId,
  totalCountHint,
  onCountChange,
}: CommentSectionProps) {
  const { user, canAccessCommunity, hasPermission } = useAuth();
  const toast = useToast();

  const [sort, setSort] = useState<SortOrder>("popular");
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const sortMenuRef = useRef<HTMLDivElement>(null);

  const [comments, setComments] = useState<CommentItem[]>([]);
  const [totalCount, setTotalCount] = useState<number>(totalCountHint ?? 0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  // Top-level composer
  const [topContent, setTopContent] = useState("");
  const [topFocused, setTopFocused] = useState(false);
  const [submittingTop, setSubmittingTop] = useState(false);

  // Nested reply composer
  const [replyTarget, setReplyTarget] = useState<{
    parentId: string;
    replyToId: string;
    authorName: string;
  } | null>(null);
  const [replyContent, setReplyContent] = useState("");
  const [submittingReply, setSubmittingReply] = useState(false);

  // Expanded parents
  const [expandedParents, setExpandedParents] = useState<Record<string, boolean>>(
    {},
  );

  // Inline edit state
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  // Kebab menu & delete confirm modal
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CommentItem | null>(null);
  const [deletingComment, setDeletingComment] = useState(false);

  const onCountChangeRef = useRef(onCountChange);
  useEffect(() => {
    onCountChangeRef.current = onCountChange;
  }, [onCountChange]);

  const canManageContent = hasPermission("content.manage");
  const canComment = hasPermission("threads.create") || canManageContent;

  const listEndpoint =
    mode === "thread"
      ? `/api/threads/${targetId}/replies?sort=${sort}`
      : `/api/comments?targetType=${encodeURIComponent(
          targetType ?? "JOB",
        )}&targetId=${encodeURIComponent(targetId)}&sort=${sort}`;

  useEffect(() => {
    if (!targetId || !canAccessCommunity) return;
    if (mode === "content" && !targetType) return;
    let cancelled = false;

    apiFetch<unknown>(listEndpoint)
      .then((res) => {
        if (cancelled) return;
        const parsed = extractCommentsPayload(res);
        setComments(parsed.items);
        setTotalCount(parsed.totalCount);
        setError(null);
        onCountChangeRef.current?.(parsed.totalCount);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(getErrorMessage(err, "Gagal memuat komentar."));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [targetId, targetType, mode, listEndpoint, canAccessCommunity, reloadTick]);

  // Close sort & kebab menus on outside click / Escape
  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      const target = event.target as HTMLElement | null;
      if (
        sortMenuOpen &&
        sortMenuRef.current &&
        target &&
        !sortMenuRef.current.contains(target)
      ) {
        setSortMenuOpen(false);
      }
      if (openMenuId && target && !target.closest("[data-comment-menu]")) {
        setOpenMenuId(null);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setSortMenuOpen(false);
        setOpenMenuId(null);
        if (!deletingComment) {
          setDeleteTarget(null);
        }
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [sortMenuOpen, openMenuId, deletingComment]);

  const reloadComments = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadTick((n) => n + 1);
  }, []);

  function updateTotal(nextTotal: number) {
    setTotalCount(nextTotal);
    onCountChangeRef.current?.(nextTotal);
  }

  async function handleCreateTopComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canComment || submittingTop) return;
    const trimmed = topContent.trim();
    if (trimmed.length < 1) return;

    setSubmittingTop(true);
    try {
      const res = await apiFetch<unknown>(
        mode === "thread" ? `/api/threads/${targetId}/replies` : "/api/comments",
        {
          method: "POST",
          body: JSON.stringify(
            mode === "thread"
              ? { content: trimmed }
              : { targetType, targetId, content: trimmed },
          ),
        },
      );
      const created = extractSingleComment(res);
      const normalized: CommentItem = {
        ...created,
        parentId: created.parentId ?? null,
        isPinned: Boolean(created.isPinned),
        likeCount: created.likeCount ?? 0,
        isLiked: Boolean(created.isLiked),
        replyCount: created.replyCount ?? 0,
        replies: created.replies ?? [],
      };

      setComments((prev) => {
        if (sort === "latest") {
          const pinned = prev.filter((c) => c.isPinned);
          const unpinned = prev.filter((c) => !c.isPinned);
          return [...pinned, normalized, ...unpinned];
        }
        return [...prev, normalized];
      });
      updateTotal(totalCount + 1);
      setTopContent("");
      setTopFocused(false);
      toast.success("Komentar ditambahkan", "Tanggapan Anda telah dipublikasikan.");
    } catch (err) {
      toast.error(
        "Gagal mengirim komentar",
        getErrorMessage(err, "Komentar tidak dapat dipublikasikan."),
      );
    } finally {
      setSubmittingTop(false);
    }
  }

  async function handleCreateNestedReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canComment || !replyTarget || submittingReply) return;
    const trimmed = replyContent.trim();
    if (trimmed.length < 1) return;

    setSubmittingReply(true);
    try {
      const res = await apiFetch<unknown>(
        mode === "thread" ? `/api/threads/${targetId}/replies` : "/api/comments",
        {
          method: "POST",
          body: JSON.stringify(
            mode === "thread"
              ? { content: trimmed, parentId: replyTarget.parentId }
              : {
                  targetType,
                  targetId,
                  content: trimmed,
                  parentId: replyTarget.parentId,
                },
          ),
        },
      );
      const created = extractSingleComment(res);
      const normalized: CommentItem = {
        ...created,
        parentId: created.parentId ?? replyTarget.parentId,
        isPinned: false,
        likeCount: created.likeCount ?? 0,
        isLiked: Boolean(created.isLiked),
        replyCount: 0,
      };

      setComments((prev) =>
        prev.map((parent) =>
          parent.id === replyTarget.parentId
            ? {
                ...parent,
                replyCount: (parent.replyCount ?? parent.replies?.length ?? 0) + 1,
                replies: [...(parent.replies ?? []), normalized],
              }
            : parent,
        ),
      );
      setExpandedParents((prev) => ({
        ...prev,
        [replyTarget.parentId]: true,
      }));
      updateTotal(totalCount + 1);
      setReplyTarget(null);
      setReplyContent("");
      toast.success("Balasan ditambahkan", "Balasan Anda telah dikirim.");
    } catch (err) {
      toast.error(
        "Gagal mengirim balasan",
        getErrorMessage(err, "Balasan komentar tidak dapat dikirim."),
      );
    } finally {
      setSubmittingReply(false);
    }
  }

  async function handleToggleLike(comment: CommentItem) {
    const wasLiked = Boolean(comment.isLiked);
    const prevLikes = comment.likeCount ?? 0;
    const optimisticLiked = !wasLiked;
    const optimisticCount = Math.max(0, prevLikes + (wasLiked ? -1 : 1));

    const applyLikeUpdate = (liked: boolean, likeCount: number) => {
      setComments((prev) =>
        prev.map((item) => {
          if (item.id === comment.id) {
            return { ...item, isLiked: liked, likeCount };
          }
          if (item.replies?.some((r) => r.id === comment.id)) {
            return {
              ...item,
              replies: item.replies.map((r) =>
                r.id === comment.id ? { ...r, isLiked: liked, likeCount } : r,
              ),
            };
          }
          return item;
        }),
      );
    };

    applyLikeUpdate(optimisticLiked, optimisticCount);

    try {
      const endpoint =
        mode === "thread"
          ? `/api/threads/${targetId}/replies/${comment.id}/like`
          : `/api/comments/${comment.id}/like`;
      const res = await apiFetch<{
        liked?: boolean;
        isLiked?: boolean;
        likeCount?: number;
      }>(endpoint, { method: "POST" });

      const resolvedLiked =
        res && typeof res === "object"
          ? (res.liked ?? res.isLiked ?? optimisticLiked)
          : optimisticLiked;
      const resolvedCount =
        res && typeof res === "object" && typeof res.likeCount === "number"
          ? res.likeCount
          : optimisticCount;

      applyLikeUpdate(resolvedLiked, resolvedCount);
    } catch (err) {
      applyLikeUpdate(wasLiked, prevLikes);
      toast.error(
        "Gagal menyukai komentar",
        getErrorMessage(err, "Status suka tidak dapat diperbarui."),
      );
    }
  }

  async function handleSaveEdit(
    event: FormEvent<HTMLFormElement>,
    comment: CommentItem,
  ) {
    event.preventDefault();
    const trimmed = editDraft.trim();
    if (!trimmed || savingEdit) return;

    setSavingEdit(true);
    try {
      const endpoint =
        mode === "thread"
          ? `/api/threads/${targetId}/replies/${comment.id}`
          : `/api/comments/${comment.id}`;
      const res = await apiFetch<unknown>(endpoint, {
        method: "PATCH",
        body: JSON.stringify({ content: trimmed }),
      });
      const updated = extractSingleComment(res);

      setComments((prev) =>
        prev.map((item) => {
          if (item.id === comment.id) {
            return {
              ...item,
              content: updated.content ?? trimmed,
              updatedAt: updated.updatedAt ?? new Date().toISOString(),
              isEdited: true,
            };
          }
          if (item.replies?.some((r) => r.id === comment.id)) {
            return {
              ...item,
              replies: item.replies.map((r) =>
                r.id === comment.id
                  ? {
                      ...r,
                      content: updated.content ?? trimmed,
                      updatedAt: updated.updatedAt ?? new Date().toISOString(),
                      isEdited: true,
                    }
                  : r,
              ),
            };
          }
          return item;
        }),
      );
      setEditingCommentId(null);
      setEditDraft("");
      toast.success("Komentar diperbarui");
    } catch (err) {
      toast.error(
        "Gagal memperbarui komentar",
        getErrorMessage(err, "Perubahan komentar tidak dapat disimpan."),
      );
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleTogglePin(comment: CommentItem) {
    if (!canManageContent || comment.parentId) return;
    const nextPinned = !comment.isPinned;
    setOpenMenuId(null);

    try {
      const endpoint =
        mode === "thread"
          ? `/api/threads/${targetId}/replies/${comment.id}`
          : `/api/comments/${comment.id}`;
      const res = await apiFetch<unknown>(endpoint, {
        method: "PATCH",
        body: JSON.stringify({ isPinned: nextPinned }),
      });
      const updated = extractSingleComment(res);
      const resolvedPinned =
        typeof updated?.isPinned === "boolean" ? updated.isPinned : nextPinned;

      setComments((prev) => {
        const mapped = prev.map((item) =>
          item.id === comment.id
            ? { ...item, isPinned: resolvedPinned }
            : item,
        );
        return [...mapped].sort((a, b) => Number(b.isPinned) - Number(a.isPinned));
      });

      if (resolvedPinned) {
        toast.success("Komentar disematkan");
      } else {
        toast.info("Sematan komentar dilepas");
      }
    } catch (err) {
      toast.error(
        "Gagal mengubah sematan",
        getErrorMessage(err, "Status sematan komentar tidak dapat diubah."),
      );
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget || deletingComment) return;
    setDeletingComment(true);

    try {
      const endpoint =
        mode === "thread"
          ? `/api/threads/${targetId}/replies/${deleteTarget.id}`
          : `/api/comments/${deleteTarget.id}`;
      await apiFetch(endpoint, { method: "DELETE" });

      let removedCount = 1;
      setComments((prev) => {
        if (!deleteTarget.parentId) {
          const targetTop = prev.find((c) => c.id === deleteTarget.id);
          removedCount = 1 + (targetTop?.replies?.length ?? 0);
          return prev.filter((c) => c.id !== deleteTarget.id);
        }
        return prev.map((parent) =>
          parent.id === deleteTarget.parentId
            ? {
                ...parent,
                replyCount: Math.max(
                  0,
                  (parent.replyCount ?? parent.replies?.length ?? 1) - 1,
                ),
                replies: (parent.replies ?? []).filter(
                  (r) => r.id !== deleteTarget.id,
                ),
              }
            : parent,
        );
      });

      updateTotal(Math.max(0, totalCount - removedCount));
      setDeleteTarget(null);
      toast.success("Komentar dihapus");
    } catch (err) {
      toast.error(
        "Gagal menghapus komentar",
        getErrorMessage(err, "Komentar tidak dapat dihapus."),
      );
    } finally {
      setDeletingComment(false);
    }
  }

  function renderCommentRow(comment: CommentItem, depth: 0 | 1) {
    const isOwner = Boolean(user && user.id === comment.authorId);
    const showKebab = isOwner || canManageContent;
    const isEditing = editingCommentId === comment.id;
    const edited = isCommentEdited(comment);
    const authorRole = (comment.author as { role?: string } | undefined)?.role;
    const isAdminAuthor = isAdminRole(authorRole);
    const isPostAuthor = Boolean(postAuthorId && comment.authorId === postAuthorId);
    const parentId = comment.parentId ?? comment.id;
    const isReplyingHere = replyTarget?.replyToId === comment.id;
    const childReplies = depth === 0 ? (comment.replies ?? []) : [];
    const childCount = childReplies.length;
    const isExpanded = Boolean(expandedParents[comment.id]);
    const authorId = (comment.author?.id || comment.authorId || "").trim();
    const authorName = comment.author?.fullName || "Anggota SI";

    return (
      <div key={comment.id} className="min-w-0">
        {depth === 0 && comment.isPinned ? (
          <div className="mb-1.5 flex items-center gap-1.5 pl-12 text-[11px] font-medium text-[#6B6A66]">
            <PinIcon className="h-3 w-3 shrink-0" />
            <span>Disematkan oleh admin</span>
          </div>
        ) : null}

        <div className="flex items-start gap-3">
          {authorId ? (
            <Link
              href={`/alumni/${authorId}`}
              title={`Lihat profil ${authorName}`}
              aria-label={`Lihat profil ${authorName}`}
              onClick={(e) => e.stopPropagation()}
              className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#E6E5E0] bg-[#F5F5F3] font-mono font-semibold text-[#111111] transition-colors hover:border-[#CFCFCF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A59]/30 ${
                depth === 0 ? "h-9 w-9 text-xs" : "h-7 w-7 text-[10px]"
              }`}
            >
              {comment.author?.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={comment.author.avatarUrl}
                  alt={authorName}
                  className="h-full w-full object-cover"
                />
              ) : (
                getInitials(comment.author?.fullName)
              )}
            </Link>
          ) : (
            <span
              className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#E6E5E0] bg-[#F5F5F3] font-mono font-semibold text-[#111111] ${
                depth === 0 ? "h-9 w-9 text-xs" : "h-7 w-7 text-[10px]"
              }`}
            >
              {comment.author?.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={comment.author.avatarUrl}
                  alt={authorName}
                  className="h-full w-full object-cover"
                />
              ) : (
                getInitials(comment.author?.fullName)
              )}
            </span>
          )}

          <div className="min-w-0 flex-1">
            {/* Author Meta Line */}
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                {authorId ? (
                  <Link
                    href={`/alumni/${authorId}`}
                    title={`Lihat profil ${authorName}`}
                    onClick={(e) => e.stopPropagation()}
                    className="min-w-0 break-words text-[13px] font-semibold text-[#111111] underline-offset-2 transition-colors hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A59]/30"
                  >
                    {authorName}
                  </Link>
                ) : (
                  <span className="min-w-0 break-words text-[13px] font-semibold text-[#111111]">
                    {authorName}
                  </span>
                )}

                {isPostAuthor ? (
                  <span className="whitespace-nowrap rounded-full bg-[#1B2A59] px-2 py-0.5 text-[10px] font-medium text-[#FFFFFF]">
                    Penulis
                  </span>
                ) : null}

                {isAdminAuthor ? (
                  <span className="whitespace-nowrap rounded-full border border-[#1B2A59]/20 bg-[#1B2A59]/[0.06] px-2 py-0.5 text-[10px] font-medium text-[#1B2A59]">
                    Admin
                  </span>
                ) : null}

                {comment.author?.cohortYear ? (
                  <span className="whitespace-nowrap font-mono text-[11px] text-[#6B6A66]">
                    SI &apos;{String(comment.author.cohortYear).slice(-2)}
                  </span>
                ) : null}

                <time
                  dateTime={comment.createdAt}
                  className="whitespace-nowrap text-[11px] text-[#6B6A66]"
                >
                  {formatRelativeTime(comment.createdAt)}
                </time>

                {edited ? (
                  <span className="whitespace-nowrap text-[11px] text-[#6B6A66]">
                    (diedit)
                  </span>
                ) : null}
              </div>

              {showKebab && !isEditing ? (
                <div className="relative shrink-0" data-comment-menu>
                  <button
                    type="button"
                    aria-label="Opsi komentar"
                    aria-expanded={openMenuId === comment.id}
                    onClick={() =>
                      setOpenMenuId((cur) =>
                        cur === comment.id ? null : comment.id,
                      )
                    }
                    className="flex h-7 w-7 items-center justify-center rounded-full text-[#6B6A66] transition-colors hover:bg-[#F5F5F3] hover:text-[#111111]"
                  >
                    <MoreVerticalIcon className="h-4 w-4" />
                  </button>

                  {openMenuId === comment.id ? (
                    <div
                      role="menu"
                      className="absolute right-0 top-full z-20 mt-1 w-44 rounded-[8px] border border-[#E6E5E0] bg-[#FFFFFF] py-1 shadow-[0_6px_20px_rgba(0,0,0,0.08)]"
                    >
                      {isOwner ? (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setOpenMenuId(null);
                            setEditingCommentId(comment.id);
                            setEditDraft(comment.content);
                          }}
                          className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-[#2F3437] transition-colors hover:bg-[#F5F5F3] hover:text-[#111111]"
                        >
                          <EditIcon className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                      ) : null}

                      {canManageContent && depth === 0 ? (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => void handleTogglePin(comment)}
                          className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-[#2F3437] transition-colors hover:bg-[#F5F5F3] hover:text-[#111111]"
                        >
                          <PinIcon className="h-3.5 w-3.5" />
                          <span>
                            {comment.isPinned ? "Lepas Sematan" : "Sematkan"}
                          </span>
                        </button>
                      ) : null}

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setOpenMenuId(null);
                          setDeleteTarget(comment);
                        }}
                        className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-[#9F2F2D] transition-colors hover:bg-[#FDEBEC]"
                      >
                        <TrashIcon className="h-3.5 w-3.5" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>

            {/* Body or Inline Edit */}
            {isEditing ? (
              <form
                onSubmit={(e) => void handleSaveEdit(e, comment)}
                className="mt-2 space-y-2.5"
              >
                <textarea
                  rows={2}
                  value={editDraft}
                  onChange={(e) => setEditDraft(e.target.value)}
                  className="w-full resize-y border-b border-[#111111] bg-transparent py-1.5 text-[14px] leading-[1.55] text-[#111111] focus:outline-none"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={savingEdit}
                    onClick={() => {
                      setEditingCommentId(null);
                      setEditDraft("");
                    }}
                    className="rounded-full px-3 py-1.5 text-xs font-medium text-[#5C5C58] transition-colors hover:bg-[#F5F5F3] hover:text-[#111111]"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={savingEdit || !editDraft.trim()}
                    className="rounded-full bg-[#111111] px-3.5 py-1.5 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#333333] disabled:opacity-40"
                  >
                    {savingEdit ? "Menyimpan..." : "Simpan"}
                  </button>
                </div>
              </form>
            ) : (
              <p className="mt-1 whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-[14px] leading-[1.55] text-[#2F3437]">
                {comment.content}
              </p>
            )}

            {/* Action Bar */}
            {!isEditing ? (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleToggleLike(comment)}
                  aria-pressed={Boolean(comment.isLiked)}
                  aria-label={
                    comment.isLiked ? "Batal suka komentar" : "Sukai komentar"
                  }
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs tabular-nums transition-colors ${
                    comment.isLiked
                      ? "bg-[#1B2A59]/[0.08] font-medium text-[#1B2A59]"
                      : "text-[#5C5C58] hover:bg-[#F5F5F3] hover:text-[#111111]"
                  }`}
                >
                  <ThumbsUpIcon
                    filled={Boolean(comment.isLiked)}
                    className="h-3.5 w-3.5"
                  />
                  <span>{comment.likeCount ?? 0}</span>
                </button>

                {canComment ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (isReplyingHere) {
                        setReplyTarget(null);
                        setReplyContent("");
                      } else {
                        const authorName =
                          comment.author?.fullName || "Anggota SI";
                        setReplyTarget({
                          parentId,
                          replyToId: comment.id,
                          authorName,
                        });
                        setReplyContent(depth === 1 ? `@${authorName} ` : "");
                      }
                    }}
                    className="rounded-full px-2.5 py-1 text-xs font-medium text-[#5C5C58] transition-colors hover:bg-[#F5F5F3] hover:text-[#111111]"
                  >
                    Balas
                  </button>
                ) : null}
              </div>
            ) : null}

            {/* Inline Nested Reply Composer */}
            {isReplyingHere ? (
              <form
                onSubmit={(e) => void handleCreateNestedReply(e)}
                className="mt-3 flex items-start gap-2.5"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#1B2A59] font-mono text-[10px] font-semibold text-[#FFFFFF]">
                  {user?.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={user.avatarUrl}
                      alt={user.fullName || "Profil Anda"}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    getInitials(user?.fullName)
                  )}
                </span>
                <div className="min-w-0 flex-1 space-y-2">
                  <textarea
                    rows={2}
                    autoFocus
                    value={replyContent}
                    onChange={(e) => setReplyContent(e.target.value)}
                    placeholder={`Balas ${replyTarget.authorName}...`}
                    className="w-full resize-none border-b border-[#D6D5D0] bg-transparent py-1 text-[13px] leading-[1.5] text-[#111111] placeholder:text-[#6B6A66] focus:border-[#111111] focus:outline-none"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={submittingReply}
                      onClick={() => {
                        setReplyTarget(null);
                        setReplyContent("");
                      }}
                      className="rounded-full px-3 py-1 text-xs font-medium text-[#5C5C58] transition-colors hover:bg-[#F5F5F3] hover:text-[#111111]"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={submittingReply || !replyContent.trim()}
                      className="rounded-full bg-[#111111] px-3.5 py-1 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#333333] disabled:opacity-40"
                    >
                      {submittingReply ? "Mengirim..." : "Balas"}
                    </button>
                  </div>
                </div>
              </form>
            ) : null}

            {/* Collapsible Nested Replies */}
            {depth === 0 && childCount > 0 ? (
              <div className="mt-2">
                <button
                  type="button"
                  onClick={() =>
                    setExpandedParents((prev) => ({
                      ...prev,
                      [comment.id]: !prev[comment.id],
                    }))
                  }
                  className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-[#1B2A59] transition-colors hover:bg-[#1B2A59]/[0.06]"
                >
                  <ChevronDownIcon
                    className={`h-3.5 w-3.5 transition-transform ${
                      isExpanded ? "rotate-180" : ""
                    }`}
                  />
                  <span className="tabular-nums">
                    {isExpanded
                      ? "Sembunyikan balasan"
                      : `${childCount} balasan`}
                  </span>
                </button>

                {isExpanded ? (
                  <div className="mt-3 space-y-4 border-l border-[#E6E5E0] pl-4">
                    {childReplies.map((child) => renderCommentRow(child, 1))}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  return (
    <section
      aria-label="Komentar"
      className="bento-card rounded-[12px] p-6 sm:p-8"
    >
      {/* Header + Sort Control */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E5E0] pb-4">
        <h2 className="font-sans text-[16px] font-semibold tabular-nums tracking-[-0.015em] text-[#111111]">
          {totalCount} Komentar
        </h2>

        <div className="relative" ref={sortMenuRef}>
          <button
            type="button"
            onClick={() => setSortMenuOpen((open) => !open)}
            aria-expanded={sortMenuOpen}
            className="inline-flex h-8 items-center gap-2 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 text-xs font-medium text-[#2F3437] transition-colors hover:bg-[#F5F5F3] hover:text-[#111111]"
          >
            <SortBarsIcon className="h-3.5 w-3.5 text-[#6B6A66]" />
            <span>{sort === "popular" ? "Teratas" : "Terbaru"}</span>
            <ChevronDownIcon className="h-3 w-3 text-[#6B6A66]" />
          </button>

          {sortMenuOpen ? (
            <div
              role="menu"
              className="absolute right-0 top-full z-20 mt-1.5 w-40 rounded-[8px] border border-[#E6E5E0] bg-[#FFFFFF] py-1 shadow-[0_6px_20px_rgba(0,0,0,0.08)]"
            >
              {(
                [
                  { value: "popular", label: "Komentar teratas" },
                  { value: "latest", label: "Terbaru dulu" },
                ] as const
              ).map((opt) => {
                const active = sort === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      if (sort !== opt.value) {
                        setIsLoading(true);
                        setSort(opt.value);
                      }
                      setSortMenuOpen(false);
                    }}
                    className={`flex w-full items-center justify-between px-3 py-2 text-left text-xs transition-colors hover:bg-[#F5F5F3] ${
                      active
                        ? "font-semibold text-[#111111]"
                        : "text-[#5C5C58]"
                    }`}
                  >
                    <span>{opt.label}</span>
                    {active ? <CheckIcon className="h-3.5 w-3.5" /> : null}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
      </div>

      {/* Top Composer */}
      <div className="mt-5">
        {!canComment ? (
          <p className="rounded-[8px] border border-[#E6E5E0] bg-[#F5F5F3] px-4 py-3 text-xs text-[#6B6A66]">
            Hak akses menulis komentar sedang dibatasi pada akun Anda.
          </p>
        ) : (
          <form
            onSubmit={(e) => void handleCreateTopComment(e)}
            className="flex items-start gap-3"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#1B2A59] font-mono text-xs font-semibold text-[#FFFFFF]">
              {user?.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={user.avatarUrl}
                  alt={user.fullName || "Profil Anda"}
                  className="h-full w-full object-cover"
                />
              ) : (
                getInitials(user?.fullName)
              )}
            </span>
            <div className="min-w-0 flex-1 space-y-2.5">
              <label htmlFor={`comment-input-${targetId}`} className="sr-only">
                Tulis komentar
              </label>
              <textarea
                id={`comment-input-${targetId}`}
                rows={topFocused || topContent.length > 0 ? 2 : 1}
                value={topContent}
                onFocus={() => setTopFocused(true)}
                onChange={(e) => setTopContent(e.target.value)}
                placeholder="Tulis komentar..."
                className="w-full resize-none border-b border-[#D6D5D0] bg-transparent py-1.5 text-[14px] leading-[1.55] text-[#111111] placeholder:text-[#6B6A66] focus:border-[#111111] focus:outline-none"
              />
              {topFocused || topContent.length > 0 ? (
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={submittingTop}
                    onClick={() => {
                      setTopContent("");
                      setTopFocused(false);
                    }}
                    className="rounded-full px-3.5 py-1.5 text-xs font-medium text-[#5C5C58] transition-colors hover:bg-[#F5F5F3] hover:text-[#111111]"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={submittingTop || !topContent.trim()}
                    className="rounded-full bg-[#111111] px-4 py-1.5 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#333333] disabled:opacity-40"
                  >
                    {submittingTop ? "Mengirim..." : "Komentar"}
                  </button>
                </div>
              ) : null}
            </div>
          </form>
        )}
      </div>

      {/* Comments Feed */}
      <div className="mt-7">
        {isLoading ? (
          <div className="space-y-5" aria-label="Memuat komentar">
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="flex animate-pulse items-start gap-3">
                <div className="h-9 w-9 shrink-0 rounded-full bg-[#F5F5F3]" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-36 rounded bg-[#F5F5F3]" />
                  <div className="h-4 w-5/6 rounded bg-[#F5F5F3]" />
                  <div className="h-3 w-20 rounded bg-[#F5F5F3]" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="rounded-[8px] border border-[#E6E5E0] bg-[#FBFBFA] p-6 text-center">
            <p className="text-xs font-medium text-[#111111]">
              Gagal memuat komentar
            </p>
            <p className="mt-1 text-xs text-[#6B6A66]">{error}</p>
            <button
              type="button"
              onClick={reloadComments}
              className="mt-3 inline-flex items-center gap-1.5 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#111111] hover:bg-[#F5F5F3]"
            >
              <RefreshIcon className="h-3.5 w-3.5" />
              <span>Coba Lagi</span>
            </button>
          </div>
        ) : comments.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#6B6A66]">
            Belum ada komentar. Jadilah yang pertama berkomentar.
          </p>
        ) : (
          <div className="space-y-6">
            {comments.map((comment) => renderCommentRow(comment, 0))}
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteTarget ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-comment-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/30 p-4 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deletingComment) {
              setDeleteTarget(null);
            }
          }}
        >
          <div className="w-full max-w-sm rounded-[12px] border border-[#E6E5E0] bg-[#FFFFFF] p-6 shadow-[0_8px_24px_rgba(0,0,0,0.12)]">
            <div className="flex items-start justify-between gap-3">
              <h3
                id="delete-comment-title"
                className="font-sans text-[16px] font-semibold text-[#111111]"
              >
                Hapus komentar?
              </h3>
              <button
                type="button"
                disabled={deletingComment}
                onClick={() => setDeleteTarget(null)}
                aria-label="Tutup dialog hapus komentar"
                className="flex h-7 w-7 items-center justify-center rounded-[6px] text-[#6B6A66] hover:bg-[#F5F5F3] hover:text-[#111111]"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#6B6A66]">
              Komentar beserta balasan di bawahnya akan dihapus permanen.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={deletingComment}
                onClick={() => setDeleteTarget(null)}
                className="rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3.5 py-2 text-xs font-medium text-[#2F3437] hover:bg-[#F5F5F3]"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deletingComment}
                onClick={() => void handleConfirmDelete()}
                className="rounded-[6px] bg-[#9F2F2D] px-3.5 py-2 text-xs font-medium text-[#FFFFFF] hover:opacity-90 disabled:opacity-50"
              >
                {deletingComment ? "Menghapus..." : "Hapus"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
