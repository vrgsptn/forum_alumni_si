"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BriefcaseIcon,
  CalendarIcon,
  CommentIcon,
  MapPinIcon,
} from "@/components/home/forum-icons";
import {
  formatDateId,
  formatRelativeTime,
  getThreadReplyCount,
  getThreadSupportCount,
} from "@/lib/formatters";
import type { Event, JobPosting, PublicUserStats, Thread } from "@/types/forum";

type ActivityTab = "threads" | "jobs" | "events";

interface PublicActivityTabsProps {
  stats: PublicUserStats;
  threads: Thread[];
  jobs: JobPosting[];
  events: Event[];
}

export function PublicActivityTabs({
  stats,
  threads,
  jobs,
  events,
}: PublicActivityTabsProps) {
  const [activeTab, setActiveTab] = useState<ActivityTab>("threads");

  const tabs: Array<{ id: ActivityTab; label: string; count: number }> = [
    { id: "threads", label: "Diskusi", count: stats.threadCount ?? threads.length },
    { id: "jobs", label: "Lowongan", count: stats.jobCount ?? jobs.length },
    { id: "events", label: "Kegiatan", count: stats.eventCount ?? events.length },
  ];

  return (
    <section
      aria-label="Aktivitas publik"
      className="bento-card rounded-[12px] p-6"
    >
      <h2 className="font-sans text-[17px] font-semibold tracking-[-0.015em] text-[#111111]">
        Aktivitas Publik
      </h2>

      {/* Underline Tab Bar */}
      <div
        role="tablist"
        aria-label="Filter aktivitas publik"
        className="mt-4 flex items-center gap-5 border-b border-[#E6E5E0]"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`-mb-px inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 pb-2.5 text-xs font-medium transition-colors ${
                isActive
                  ? "border-[#111111] text-[#111111]"
                  : "border-transparent text-[#6B6A66] hover:text-[#111111]"
              }`}
            >
              <span>{tab.label}</span>
              <span className="font-mono text-[11px] tabular-nums text-[#6B6A66]">
                ({tab.count})
              </span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="mt-4">
        {activeTab === "threads" ? (
          threads.length === 0 ? (
            <div className="rounded-[8px] border border-dashed border-[#E6E5E0] bg-[#F9F9F8] px-5 py-7 text-center">
              <CommentIcon className="mx-auto h-5 w-5 text-[#6B6A66]" />
              <p className="mt-2 text-xs text-[#6B6A66]">
                Belum ada diskusi publik yang dibuat.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#E6E5E0]">
              {threads.map((thread) => (
                <li key={thread.id} className="py-3.5 first:pt-1 last:pb-1">
                  <Link
                    href={`/threads/${thread.id}`}
                    className="group block min-w-0"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      {thread.category?.name ? (
                        <span className="rounded-[5px] border border-[#E6E5E0] bg-[#F5F5F3] px-2 py-0.5 text-[10px] font-medium text-[#2F3437]">
                          {thread.category.name}
                        </span>
                      ) : null}
                      <span className="font-mono text-[10px] text-[#6B6A66]">
                        {formatRelativeTime(thread.createdAt)}
                      </span>
                    </div>
                    <h3 className="mt-1.5 min-w-0 break-words [overflow-wrap:anywhere] text-sm font-semibold text-[#111111] group-hover:underline group-hover:underline-offset-4">
                      {thread.title}
                    </h3>
                    <p className="mt-1 line-clamp-2 min-w-0 break-words [overflow-wrap:anywhere] text-xs leading-relaxed text-[#6B6A66]">
                      {thread.body}
                    </p>
                    <div className="mt-2 flex items-center gap-4 font-mono text-[11px] text-[#6B6A66]">
                      <span>{getThreadSupportCount(thread)} dukungan</span>
                      <span>{getThreadReplyCount(thread)} balasan</span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )
        ) : null}

        {activeTab === "jobs" ? (
          jobs.length === 0 ? (
            <div className="rounded-[8px] border border-dashed border-[#E6E5E0] bg-[#F9F9F8] px-5 py-7 text-center">
              <BriefcaseIcon className="mx-auto h-5 w-5 text-[#6B6A66]" />
              <p className="mt-2 text-xs text-[#6B6A66]">
                Belum ada lowongan aktif yang dibagikan.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#E6E5E0]">
              {jobs.map((job) => (
                <li key={job.id} className="py-3.5 first:pt-1 last:pb-1">
                  <Link
                    href={`/lowongan/${job.id}`}
                    className="group block min-w-0"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-[5px] border border-[#E6E5E0] bg-[#F5F5F3] px-2 py-0.5 text-[10px] font-medium text-[#2F3437]">
                        {job.workMode}
                      </span>
                      <span className="font-mono text-[10px] text-[#6B6A66]">
                        {formatRelativeTime(job.createdAt)}
                      </span>
                    </div>
                    <h3 className="mt-1.5 min-w-0 break-words [overflow-wrap:anywhere] text-sm font-semibold text-[#111111] group-hover:underline group-hover:underline-offset-4">
                      {job.roleTitle}
                    </h3>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[#6B6A66]">
                      <span className="font-medium text-[#2F3437]">
                        {job.company}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPinIcon className="h-3 w-3 shrink-0" />
                        <span>{job.location}</span>
                      </span>
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )
        ) : null}

        {activeTab === "events" ? (
          events.length === 0 ? (
            <div className="rounded-[8px] border border-dashed border-[#E6E5E0] bg-[#F9F9F8] px-5 py-7 text-center">
              <CalendarIcon className="mx-auto h-5 w-5 text-[#6B6A66]" />
              <p className="mt-2 text-xs text-[#6B6A66]">
                Belum ada kegiatan publik yang dibuat.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#E6E5E0]">
              {events.map((event) => (
                <li key={event.id} className="py-3.5 first:pt-1 last:pb-1">
                  <Link
                    href={`/kegiatan/${event.id}`}
                    className="group block min-w-0"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-[5px] border border-[#E6E5E0] bg-[#F5F5F3] px-2 py-0.5 text-[10px] font-medium text-[#2F3437]">
                        {event.format}
                      </span>
                      <span className="font-mono text-[10px] text-[#6B6A66]">
                        {formatDateId(event.eventDate)}
                      </span>
                    </div>
                    <h3 className="mt-1.5 min-w-0 break-words [overflow-wrap:anywhere] text-sm font-semibold text-[#111111] group-hover:underline group-hover:underline-offset-4">
                      {event.title}
                    </h3>
                    <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-[#6B6A66]">
                      <MapPinIcon className="h-3 w-3 shrink-0" />
                      <span>{event.location}</span>
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )
        ) : null}
      </div>
    </section>
  );
}
