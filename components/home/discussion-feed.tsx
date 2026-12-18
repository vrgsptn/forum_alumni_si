"use client";

import Link from "next/link";
import { getInitials } from "@/lib/auth-session";
import {
  formatRelativeTime,
  getAuthorHeadline,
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
}

function ThreadSkeletonList() {
  return (
    <div className="space-y-4" aria-label="Memuat daftar utas diskusi">
      {[0, 1, 2].map((idx) => (
        <div
          key={idx}
          className="animate-pulse rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF] p-6 sm:p-7"
        >
          <div className="flex items-center justify-between">
            <div className="h-5 w-28 rounded-full bg-[#F7F6F3]" />
            <div className="h-3.5 w-20 rounded bg-[#F7F6F3]" />
          </div>
          <div className="mt-4 h-6 w-3/4 rounded bg-[#F7F6F3]" />
          <div className="mt-3 space-y-2">
            <div className="h-4 w-full rounded bg-[#F7F6F3]" />
            <div className="h-4 w-5/6 rounded bg-[#F7F6F3]" />
          </div>
          <div className="mt-5 flex items-center justify-between border-t border-[#EAEAEA] pt-4">
            <div className="flex items-center gap-2.5">
              <div className="h-7 w-7 rounded-[5px] bg-[#F7F6F3]" />
              <div className="space-y-1.5">
                <div className="h-3 w-28 rounded bg-[#F7F6F3]" />
                <div className="h-2.5 w-36 rounded bg-[#F7F6F3]" />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-8 w-14 rounded-[6px] bg-[#F7F6F3]" />
              <div className="h-8 w-12 rounded-[6px] bg-[#F7F6F3]" />
              <div className="h-8 w-8 rounded-[6px] bg-[#F7F6F3]" />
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
}: DiscussionFeedProps) {
  return (
    <section aria-label="Daftar utas diskusi" className="space-y-6">
      {/* Category Filter Bar + Sort */}
      <div className="flex flex-col gap-3 border-b border-[#EAEAEA] pb-5 md:flex-row md:items-center md:justify-between">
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
            className={`whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.04em] transition-colors ${
              activeCategorySlug === "all"
                ? "border-[#111111] bg-[#111111] text-[#FFFFFF]"
                : "border-[#EAEAEA] bg-[#FFFFFF] text-[#787774] hover:border-[#CFCFCF] hover:text-[#111111]"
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
                style={{
                  backgroundColor: cat.pastelBg || "#F7F6F3",
                  color: cat.pastelText || "#2F3437",
                  borderColor: isSelected
                    ? cat.pastelText || "#111111"
                    : "transparent",
                }}
                className="whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.04em] transition-opacity hover:opacity-90"
              >
                {cat.name}
              </button>
            );
          })}
        </div>

        {/* Sort Switcher */}
        <div className="flex shrink-0 items-center gap-1 self-start rounded-[6px] border border-[#EAEAEA] bg-[#F7F6F3] p-0.5 md:self-auto">
          <button
            type="button"
            onClick={() => onChangeSort("latest")}
            className={`whitespace-nowrap rounded-[4px] px-2.5 py-1 text-xs font-medium transition-colors ${
              sortBy === "latest"
                ? "bg-[#FFFFFF] text-[#111111]"
                : "text-[#787774] hover:text-[#111111]"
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
                : "text-[#787774] hover:text-[#111111]"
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
          <p className="font-serif text-xl text-[#111111]">
            Gagal memuat utas diskusi
          </p>
          <p className="mt-2 text-sm text-[#787774]">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-5 inline-flex items-center gap-1.5 rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F7F6F3]"
          >
            <RefreshIcon className="h-3.5 w-3.5" />
            <span>Muat Ulang</span>
          </button>
        </div>
      ) : threads.length === 0 ? (
        <div className="bento-card rounded-[10px] p-10 text-center">
          <p className="font-serif text-xl text-[#111111]">
            Belum ada utas yang sesuai
          </p>
          <p className="mt-2 text-sm text-[#787774]">
            {searchQuery
              ? `Tidak ditemukan diskusi dengan kata kunci "${searchQuery}".`
              : "Belum ada utas pada kategori yang dipilih."}
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-5 rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F7F6F3]"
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
            const authorInitials = getInitials(thread.author?.fullName);
            const authorHeadline = getAuthorHeadline(thread.author);
            const authorVerified =
              thread.author?.verificationStatus === "APPROVED" ||
              Boolean(thread.author?.isVerified);
            const verificationBadge = authorVerified
              ? getVerificationMeta("APPROVED", true)
              : null;

            return (
              <ScrollReveal key={thread.id} index={idx}>
                <article className="bento-card rounded-[10px] p-6 sm:p-7">
                  {/* Top Meta Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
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
                      {formatRelativeTime(thread.createdAt)}
                    </time>
                  </div>

                  {/* Editorial Title & Excerpt */}
                  <h3 className="mt-3.5 font-serif text-[22px] font-normal leading-[1.2] tracking-[-0.02em] text-[#111111]">
                    <Link
                      href={`/threads/${thread.id}`}
                      className="transition-colors hover:text-[#2F3437] hover:underline hover:decoration-[#CFCFCF] hover:underline-offset-4"
                    >
                      {thread.title}
                    </Link>
                  </h3>
                  <p className="mt-2.5 line-clamp-3 text-sm leading-[1.65] text-[#2F3437]">
                    {thread.body}
                  </p>

                  {/* Footer: Author + Engagement Actions */}
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[#EAEAEA] pt-4">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[5px] border border-[#EAEAEA] bg-[#F7F6F3] font-mono text-[11px] font-medium text-[#111111]">
                        {authorInitials}
                      </span>
                      <div className="leading-tight">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-semibold text-[#111111]">
                            {thread.author?.fullName || "Anggota SI"}
                          </span>
                          {thread.author?.cohortYear ? (
                            <span className="font-mono text-[11px] text-[#787774]">
                              SI &apos;{String(thread.author.cohortYear).slice(-2)}
                            </span>
                          ) : null}
                          {verificationBadge ? (
                            <span
                              className={`rounded-full px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-[0.04em] ${verificationBadge.badgeClass}`}
                            >
                              Terverifikasi
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#787774]">
                          {authorHeadline}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleSupport(thread.id)}
                        aria-pressed={isSupported}
                        className={`inline-flex items-center gap-1.5 rounded-[6px] border px-2.5 py-1.5 font-mono text-xs transition-all active:scale-[0.98] ${
                          isSupported
                            ? "border-[#111111] bg-[#111111] text-[#FFFFFF]"
                            : "border-[#EAEAEA] bg-[#FFFFFF] text-[#2F3437] hover:bg-[#F7F6F3]"
                        }`}
                      >
                        <ArrowUpIcon className="h-3.5 w-3.5" />
                        <span>{supportCount}</span>
                      </button>

                      <Link
                        href={`/threads/${thread.id}`}
                        className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#EAEAEA] bg-[#F9F9F8] px-2.5 py-1.5 font-mono text-xs text-[#787774] transition-colors hover:border-[#CFCFCF] hover:text-[#111111]"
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
                            ? "border-[#111111] bg-[#F7F6F3] text-[#111111]"
                            : "border-[#EAEAEA] bg-[#FFFFFF] text-[#787774] hover:bg-[#F7F6F3] hover:text-[#111111]"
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
            <div className="flex items-center justify-between border-t border-[#EAEAEA] pt-5">
              <span className="font-mono text-xs text-[#787774]">
                Halaman {meta.page} dari {meta.totalPages} ({meta.total} utas)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={meta.page <= 1}
                  onClick={() => onPageChange(meta.page - 1)}
                  className="rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F7F6F3] disabled:opacity-40"
                >
                  Sebelumnya
                </button>
                <button
                  type="button"
                  disabled={meta.page >= meta.totalPages}
                  onClick={() => onPageChange(meta.page + 1)}
                  className="rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F7F6F3] disabled:opacity-40"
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
