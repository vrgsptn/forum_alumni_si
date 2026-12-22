"use client";

import Link from "next/link";
import { AdminStatusDot } from "@/components/admin/admin-ui";
import { getInitials } from "@/lib/auth-session";
import {
  formatRelativeTime,
  getAuthorHeadline,
  getModerationStatusMeta,
  getThreadReplyCount,
  getThreadSupportCount,
  getVerificationMeta,
} from "@/lib/formatters";
import type { Category, PaginationMeta, Thread } from "@/types/forum";
import {
  ArrowUpIcon,
  BookmarkIcon,
  CommentIcon,
  PinIcon,
  RefreshIcon,
} from "./forum-icons";
import { ScrollReveal } from "./scroll-reveal";

interface DiscussionFeedProps {
  categories: Category[];
  threads: Thread[];
  meta: PaginationMeta | null;
  isLoading: boolean;
  error: string | null;
  activeCategorySlug: string;
  onSelectCategory: (slug: string) => void;
  sortBy: "latest" | "popular";
  onChangeSort: (sort: "latest" | "popular") => void;
  onToggleSupport: (threadId: string) => void;
  onToggleBookmark: (threadId: string) => void;
  onRetry: () => void;
  onPageChange: (page: number) => void;
  searchQuery: string;
  onResetFilters: () => void;
  showMineToggle?: boolean;
}

function ThreadSkeletonList() {
  return (
    <div className="space-y-4" aria-label="Memuat daftar utas diskusi">
      {[0, 1, 2].map((idx) => (
        <div
          key={idx}
          className="animate-pulse rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF] p-6 sm:p-7"
        >
          <div className="flex items-center justify-between">
            <div className="h-5 w-28 rounded-[5px] bg-[#F5F5F3]" />
            <div className="h-3.5 w-20 rounded bg-[#F5F5F3]" />
          </div>
          <div className="mt-4 h-6 w-3/4 rounded bg-[#F5F5F3]" />
          <div className="mt-3 space-y-2">
            <div className="h-4 w-full rounded bg-[#F5F5F3]" />
            <div className="h-4 w-5/6 rounded bg-[#F5F5F3]" />
          </div>
          <div className="mt-5 flex items-center justify-between border-t border-[#E6E5E0] pt-4">
            <div className="flex items-center gap-2.5">
              <div className="h-7 w-7 rounded-[5px] bg-[#F5F5F3]" />
              <div className="space-y-1.5">
                <div className="h-3 w-28 rounded bg-[#F5F5F3]" />
                <div className="h-2.5 w-36 rounded bg-[#F5F5F3]" />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-8 w-14 rounded-[6px] bg-[#F5F5F3]" />
              <div className="h-8 w-12 rounded-[6px] bg-[#F5F5F3]" />
              <div className="h-8 w-8 rounded-[6px] bg-[#F5F5F3]" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function DiscussionFeed({
  categories,
  threads,
  meta,
  isLoading,
  error,
  activeCategorySlug,
  onSelectCategory,
  sortBy,
  onChangeSort,
  onToggleSupport,
  onToggleBookmark,
  onRetry,
  onPageChange,
  searchQuery,
  onResetFilters,
  showMineToggle = false,
}: DiscussionFeedProps) {
  return (
    <section aria-label="Daftar utas diskusi" className="space-y-6">
      {/* Category Filter Bar + Sort */}
      <div className="flex flex-col gap-3 border-b border-[#E6E5E0] pb-5 md:flex-row md:items-center md:justify-between">
        <div
          role="tablist"
          aria-label="Filter kategori diskusi"
          className="flex min-w-0 flex-wrap items-center gap-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeCategorySlug === "all"}
            onClick={() => onSelectCategory("all")}
            className={`inline-flex items-center whitespace-nowrap rounded-[6px] border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              activeCategorySlug === "all"
                ? "border-[#111111] bg-[#111111] text-[#FFFFFF]"
                : "border-[#E6E5E0] bg-[#FFFFFF] text-[#5C5C58] hover:border-[#D4D3CE] hover:text-[#111111]"
            }`}
          >
            Semua
          </button>

          {categories.map((cat) => {
            const isSelected = activeCategorySlug === cat.slug;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => onSelectCategory(cat.slug)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-[6px] border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  isSelected
                    ? "border-[#111111] bg-[#111111] text-[#FFFFFF]"
                    : "border-[#E6E5E0] bg-[#FFFFFF] text-[#5C5C58] hover:border-[#D4D3CE] hover:text-[#111111]"
                }`}
              >
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{
                    backgroundColor: isSelected
                      ? "#FFFFFF"
                      : cat.pastelText || "#6B6A66",
                  }}
                />
                <span>{cat.name}</span>
              </button>
            );
          })}

          {showMineToggle ? (
            <Link
              href="/kiriman-saya?type=thread"
              className="inline-flex items-center whitespace-nowrap rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-medium text-[#5C5C58] transition-colors hover:border-[#D4D3CE] hover:text-[#111111]"
            >
              Kiriman Saya
            </Link>
          ) : null}
        </div>

        {/* Sort Switcher */}
        <div className="flex shrink-0 items-center gap-1 self-start rounded-[6px] border border-[#E6E5E0] bg-[#F5F5F3] p-0.5 md:self-auto">
          <button
            type="button"
            onClick={() => onChangeSort("latest")}
            className={`whitespace-nowrap rounded-[4px] px-2.5 py-1 text-xs font-medium transition-colors ${
              sortBy === "latest"
                ? "bg-[#FFFFFF] text-[#111111]"
                : "text-[#6B6A66] hover:text-[#111111]"
            }`}
          >
            Terbaru
          </button>
          <button
            type="button"
            onClick={() => onChangeSort("popular")}
            className={`whitespace-nowrap rounded-[4px] px-2.5 py-1 text-xs font-medium transition-colors ${
              sortBy === "popular"
                ? "bg-[#FFFFFF] text-[#111111]"
                : "text-[#6B6A66] hover:text-[#111111]"
            }`}
          >
            Terpopuler
          </button>
        </div>
      </div>

      {/* States: Loading / Error / Empty / List */}
      {isLoading ? (
        <ThreadSkeletonList />
      ) : error ? (
        <div className="bento-card rounded-[10px] p-10 text-center">
          <p className="font-sans text-[18px] font-semibold tracking-[-0.015em] text-[#111111]">
            Gagal memuat utas diskusi
          </p>
          <p className="mt-2 text-sm text-[#6B6A66]">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-5 inline-flex items-center gap-1.5 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F5F5F3]"
          >
            <RefreshIcon className="h-3.5 w-3.5" />
            <span>Muat Ulang</span>
          </button>
        </div>
      ) : threads.length === 0 ? (
        <div className="bento-card rounded-[10px] p-10 text-center">
          <p className="font-sans text-[18px] font-semibold tracking-[-0.015em] text-[#111111]">
            Belum ada utas yang sesuai
          </p>
          <p className="mt-2 text-sm text-[#6B6A66]">
            {searchQuery
              ? `Tidak ditemukan diskusi dengan kata kunci "${searchQuery}".`
              : "Belum ada utas pada kategori yang dipilih."}
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-5 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F5F5F3]"
          >
            Tampilkan semua utas
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {threads.map((thread, idx) => {
            const isSupported = Boolean(thread.isSupported);
            const isBookmarked = Boolean(thread.isBookmarked);
            const supportCount = getThreadSupportCount(thread);
            const replyCount = getThreadReplyCount(thread);
            const authorId = (thread.author?.id || thread.authorId || "").trim();
            const authorName = thread.author?.fullName || "Anggota SI";
            const authorInitials = getInitials(thread.author?.fullName);
            const authorHeadline = getAuthorHeadline(thread.author);
            const authorVerified =
              thread.author?.verificationStatus === "APPROVED" ||
              Boolean(thread.author?.isVerified);
            const verificationBadge = authorVerified
              ? getVerificationMeta("APPROVED", true)
              : null;
            const moderationMeta =
              thread.moderationStatus && thread.moderationStatus !== "APPROVED"
                ? getModerationStatusMeta(thread.moderationStatus)
                : null;

            return (
              <ScrollReveal key={thread.id} index={idx}>
                <article className="bento-card rounded-[10px] p-6 sm:p-7">
                  {/* Top Meta Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-3">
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
                      {moderationMeta ? (
                        <AdminStatusDot
                          label={moderationMeta.label}
                          dotClass={moderationMeta.dotClass}
                        />
                      ) : null}
                    </div>
                    <time
                      dateTime={thread.createdAt}
                      className="font-mono text-[11px] text-[#6B6A66]"
                    >
                      {formatRelativeTime(thread.createdAt)}
                    </time>
                  </div>

                  {/* Editorial Title & Excerpt */}
                  <Link href={`/threads/${thread.id}`} className="group block">
                    <h3 className="mt-3 min-w-0 break-words [overflow-wrap:anywhere] font-sans text-[18px] font-semibold leading-[1.3] tracking-[-0.02em] text-[#111111] transition-colors group-hover:text-[#1B2A59] sm:text-[20px]">
                      {thread.title}
                    </h3>
                    <p className="mt-2 line-clamp-3 min-w-0 break-words [overflow-wrap:anywhere] text-sm leading-[1.65] text-[#2F3437]">
                      {thread.body}
                    </p>
                  </Link>

                  {/* Footer: Author + Engagement Actions */}
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[#E6E5E0] pt-4">
                    {authorId ? (
                      <Link
                        href={`/alumni/${authorId}`}
                        title={`Lihat profil ${authorName}`}
                        className="group flex min-w-0 items-center gap-2.5 rounded-[6px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A59]/30"
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-[5px] border border-[#E6E5E0] bg-[#F5F5F3] font-mono text-[11px] font-medium text-[#111111] transition-colors group-hover:border-[#CFCFCF]">
                          {thread.author?.avatarUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={thread.author.avatarUrl}
                              alt={authorName}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            authorInitials
                          )}
                        </span>
                        <div className="min-w-0 leading-tight">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="break-words text-xs font-semibold text-[#111111] underline-offset-2 group-hover:underline">
                              {authorName}
                            </span>
                            {thread.author?.cohortYear ? (
                              <span className="font-mono text-[11px] text-[#6B6A66]">
                                SI &apos;{String(thread.author.cohortYear).slice(-2)}
                              </span>
                            ) : null}
                            {verificationBadge ? (
                              <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-[5px] border border-[#E6E5E0] bg-[#F5F5F3] px-1.5 py-0.5 text-[10px] font-medium text-[#2F3437]">
                                <span
                                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${verificationBadge.dotClass}`}
                                />
                                <span>Terverifikasi</span>
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-0.5 break-words text-[11px] text-[#6B6A66]">
                            {authorHeadline}
                          </p>
                        </div>
                      </Link>
                    ) : (
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-[5px] border border-[#E6E5E0] bg-[#F5F5F3] font-mono text-[11px] font-medium text-[#111111]">
                          {thread.author?.avatarUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={thread.author.avatarUrl}
                              alt={authorName}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            authorInitials
                          )}
                        </span>
                        <div className="min-w-0 leading-tight">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="break-words text-xs font-semibold text-[#111111]">
                              {authorName}
                            </span>
                            {thread.author?.cohortYear ? (
                              <span className="font-mono text-[11px] text-[#6B6A66]">
                                SI &apos;{String(thread.author.cohortYear).slice(-2)}
                              </span>
                            ) : null}
                            {verificationBadge ? (
                              <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-[5px] border border-[#E6E5E0] bg-[#F5F5F3] px-1.5 py-0.5 text-[10px] font-medium text-[#2F3437]">
                                <span
                                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${verificationBadge.dotClass}`}
                                />
                                <span>Terverifikasi</span>
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-0.5 break-words text-[11px] text-[#6B6A66]">
                            {authorHeadline}
                          </p>
                        </div>
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleSupport(thread.id)}
                        aria-pressed={isSupported}
                        className={`inline-flex items-center gap-1.5 rounded-[6px] border px-2.5 py-1.5 font-mono text-xs tabular-nums transition-colors ${
                          isSupported
                            ? "border-[#111111] bg-[#111111] text-[#FFFFFF]"
                            : "border-[#E6E5E0] bg-[#FFFFFF] text-[#2F3437] hover:bg-[#F5F5F3]"
                        }`}
                      >
                        <ArrowUpIcon className="h-3.5 w-3.5" />
                        <span>{supportCount}</span>
                      </button>

                      <Link
                        href={`/threads/${thread.id}`}
                        className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#E6E5E0] bg-[#FBFBFA] px-2.5 py-1.5 font-mono text-xs tabular-nums text-[#5C5C58] transition-colors hover:border-[#D4D3CE] hover:text-[#111111]"
                      >
                        <CommentIcon className="h-3.5 w-3.5" />
                        <span>{replyCount}</span>
                      </Link>

                      <button
                        type="button"
                        onClick={() => onToggleBookmark(thread.id)}
                        aria-label={
                          isBookmarked ? "Hapus dari simpanan" : "Simpan utas"
                        }
                        aria-pressed={isBookmarked}
                        className={`flex h-8 w-8 items-center justify-center rounded-[6px] border transition-colors ${
                          isBookmarked
                            ? "border-[#111111] bg-[#F5F5F3] text-[#111111]"
                            : "border-[#E6E5E0] bg-[#FFFFFF] text-[#6B6A66] hover:bg-[#F5F5F3] hover:text-[#111111]"
                        }`}
                      >
                        <BookmarkIcon
                          className="h-3.5 w-3.5"
                          fill={isBookmarked ? "currentColor" : "none"}
                        />
                      </button>
                    </div>
                  </div>
                </article>
              </ScrollReveal>
            );
          })}

          {meta && meta.totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-[#E6E5E0] pt-5">
              <span className="font-mono text-xs tabular-nums text-[#6B6A66]">
                Halaman {meta.page} dari {meta.totalPages} ({meta.total} utas)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={meta.page <= 1}
                  onClick={() => onPageChange(meta.page - 1)}
                  className="rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F5F5F3] disabled:opacity-40"
                >
                  Sebelumnya
                </button>
                <button
                  type="button"
                  disabled={meta.page >= meta.totalPages}
                  onClick={() => onPageChange(meta.page + 1)}
                  className="rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F5F5F3] disabled:opacity-40"
                >
                  Berikutnya
                </button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
