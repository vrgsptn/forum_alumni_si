"use client";

import { CATEGORY_FILTERS, CATEGORY_STYLES } from "@/data/forum-mock";
import type { CategoryFilter, DiscussionThread } from "@/types/forum";
import {
  ArrowUpIcon,
  BookmarkIcon,
  CommentIcon,
  PinIcon,
} from "./forum-icons";
import { ScrollReveal } from "./scroll-reveal";

interface DiscussionFeedProps {
  threads: DiscussionThread[];
  activeCategory: CategoryFilter;
  onSelectCategory: (category: CategoryFilter) => void;
  sortBy: "terbaru" | "terpopuler";
  onChangeSort: (sort: "terbaru" | "terpopuler") => void;
  supportedIds: Set<string>;
  bookmarkedIds: Set<string>;
  onToggleSupport: (threadId: string) => void;
  onToggleBookmark: (threadId: string) => void;
  searchQuery: string;
  onResetFilters: () => void;
}

export function DiscussionFeed({
  threads,
  activeCategory,
  onSelectCategory,
  sortBy,
  onChangeSort,
  supportedIds,
  bookmarkedIds,
  onToggleSupport,
  onToggleBookmark,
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
          {CATEGORY_FILTERS.map((cat) => {
            const isSelected = activeCategory === cat;
            if (cat === "Semua") {
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => onSelectCategory(cat)}
                  className={`whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.04em] transition-colors ${
                    isSelected
                      ? "border-[#111111] bg-[#111111] text-[#FFFFFF]"
                      : "border-[#EAEAEA] bg-[#FFFFFF] text-[#787774] hover:border-[#CFCFCF] hover:text-[#111111]"
                  }`}
                >
                  {cat}
                </button>
              );
            }

            const style = CATEGORY_STYLES[cat];
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => onSelectCategory(cat)}
                className={`whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.04em] transition-colors ${
                  isSelected
                    ? `${style.bg} ${style.text} ${style.activeBorder}`
                    : `${style.bg}/55 ${style.text} border-transparent hover:${style.bg}`
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Sort Switcher — fixed font-weight so toggling never shifts layout width */}
        <div className="flex shrink-0 items-center gap-1 self-start rounded-[6px] border border-[#EAEAEA] bg-[#F7F6F3] p-0.5 md:self-auto">
          <button
            type="button"
            onClick={() => onChangeSort("terbaru")}
            className={`whitespace-nowrap rounded-[4px] px-2.5 py-1 text-xs font-medium transition-colors ${
              sortBy === "terbaru"
                ? "bg-[#FFFFFF] text-[#111111]"
                : "text-[#787774] hover:text-[#111111]"
            }`}
          >
            Terbaru
          </button>
          <button
            type="button"
            onClick={() => onChangeSort("terpopuler")}
            className={`whitespace-nowrap rounded-[4px] px-2.5 py-1 text-xs font-medium transition-colors ${
              sortBy === "terpopuler"
                ? "bg-[#FFFFFF] text-[#111111]"
                : "text-[#787774] hover:text-[#111111]"
            }`}
          >
            Terpopuler
          </button>
        </div>
      </div>

      {/* Thread List */}
      {threads.length === 0 ? (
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
            const badge = CATEGORY_STYLES[thread.category];
            const isSupported = supportedIds.has(thread.id);
            const isBookmarked = bookmarkedIds.has(thread.id);

            return (
              <ScrollReveal key={thread.id} index={idx}>
                <article className="bento-card rounded-[10px] p-6 sm:p-7">
                  {/* Top Meta Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.05em] ${badge.bg} ${badge.text}`}
                      >
                        {thread.category}
                      </span>
                      {thread.isPinned ? (
                        <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.05em] text-[#787774]">
                          <PinIcon className="h-3 w-3" />
                          <span>Disematkan</span>
                        </span>
                      ) : null}
                    </div>
                    <time className="font-mono text-[11px] text-[#787774]">
                      {thread.createdAtLabel}
                    </time>
                  </div>

                  {/* Editorial Title & Excerpt */}
                  <h3 className="mt-3.5 font-serif text-[22px] font-normal leading-[1.2] tracking-[-0.02em] text-[#111111]">
                    {thread.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-[1.65] text-[#2F3437]">
                    {thread.excerpt}
                  </p>

                  {/* Footer: Author + Engagement Actions */}
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[#EAEAEA] pt-4">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[5px] border border-[#EAEAEA] bg-[#F7F6F3] font-mono text-[11px] font-medium text-[#111111]">
                        {thread.authorInitials}
                      </span>
                      <div className="leading-tight">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold text-[#111111]">
                            {thread.authorName}
                          </span>
                          <span className="font-mono text-[11px] text-[#787774]">
                            SI &apos;{String(thread.authorCohort).slice(-2)}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#787774]">
                          {thread.authorRole}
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
                        <span>{thread.supportCount}</span>
                      </button>

                      <span className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#EAEAEA] bg-[#F9F9F8] px-2.5 py-1.5 font-mono text-xs text-[#787774]">
                        <CommentIcon className="h-3.5 w-3.5" />
                        <span>{thread.replyCount}</span>
                      </span>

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
        </div>
      )}
    </section>
  );
}
