"use client";

import Link from "next/link";
import { getInitials } from "@/lib/auth-session";
import {
  formatShortDateParts,
  getAcademicStatusLabel,
  getAuthorHeadline,
  getEventAttendeeCount,
  isEventAttending,
  type EventWithAttendance,
} from "@/lib/formatters";
import type { AlumniUser, JobPosting } from "@/types/forum";
import {
  BriefcaseIcon,
  CalendarIcon,
  CheckIcon,
  RefreshIcon,
  UsersIcon,
} from "./forum-icons";
import { ScrollReveal } from "./scroll-reveal";

interface HomeSidebarProps {
  events: EventWithAttendance[];
  jobs: JobPosting[];
  directoryHighlights: AlumniUser[];
  isLoading: boolean;
  error: string | null;
  onToggleRsvp: (eventId: string) => void;
  onRetry: () => void;
}

const HIGHLIGHT_BADGE_COLORS = [
  { bg: "bg-[#1B2A59]/[0.07] border border-[#1B2A59]/15", text: "text-[#1B2A59]" },
  { bg: "bg-[#F5F5F3] border border-[#E6E5E0]", text: "text-[#111111]" },
  { bg: "bg-[#F5F5F3] border border-[#E6E5E0]", text: "text-[#5C5C58]" },
];

function SidebarSkeleton() {
  return (
    <aside aria-label="Memuat informasi komunitas" className="space-y-6">
      {[0, 1, 2].map((idx) => (
        <div
          key={idx}
          className="animate-pulse rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF] p-6"
        >
          <div className="flex items-center justify-between border-b border-[#E6E5E0] pb-3.5">
            <div className="h-3.5 w-32 rounded bg-[#F5F5F3]" />
            <div className="h-3.5 w-14 rounded bg-[#F5F5F3]" />
          </div>
          <div className="mt-4 space-y-4">
            <div className="h-14 rounded-[6px] bg-[#F5F5F3]" />
            <div className="h-14 rounded-[6px] bg-[#F5F5F3]" />
          </div>
        </div>
      ))}
    </aside>
  );
}

export function HomeSidebar({
  events,
  jobs,
  directoryHighlights,
  isLoading,
  error,
  onToggleRsvp,
  onRetry,
}: HomeSidebarProps) {
  if (isLoading) {
    return <SidebarSkeleton />;
  }

  if (error) {
    return (
      <aside aria-label="Informasi komunitas" className="space-y-6">
        <div className="bento-card rounded-[10px] p-6 text-center">
          <p className="text-xs font-medium text-[#111111]">
            Ringkasan samping gagal dimuat
          </p>
          <p className="mt-1.5 text-xs text-[#6B6A66]">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-4 inline-flex items-center gap-1.5 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F5F5F3]"
          >
            <RefreshIcon className="h-3.5 w-3.5" />
            <span>Coba Lagi</span>
          </button>
        </div>
      </aside>
    );
  }

  return (
    <aside aria-label="Informasi komunitas" className="space-y-6">
      {/* 1. Agenda Terdekat */}
      <ScrollReveal index={1}>
        <section className="bento-card rounded-[10px] p-6">
          <div className="flex items-center justify-between border-b border-[#E6E5E0] pb-3.5">
            <div className="flex items-center gap-2">
              <CalendarIcon className="h-4 w-4 text-[#6B6A66]" />
              <h2 className="text-[13px] font-semibold text-[#111111]">
                Agenda terdekat
              </h2>
            </div>
            <Link
              href="/pengumuman?tab=kegiatan"
              className="text-xs font-medium text-[#6B6A66] underline decoration-[#E6E5E0] underline-offset-4 hover:text-[#111111] hover:decoration-[#111111]"
            >
              Semua jadwal
            </Link>
          </div>

          {events.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#6B6A66]">
              Belum ada agenda terdekat yang terjadwal.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-[#E6E5E0]">
              {events.slice(0, 3).map((event) => {
                const attending = isEventAttending(event);
                const dateParts = formatShortDateParts(event.eventDate);
                const attendeeCount = getEventAttendeeCount(event);
                return (
                  <li key={event.id} className="py-4 first:pt-1 last:pb-0">
                    <div className="flex gap-3.5">
                      <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-[6px] border border-[#E6E5E0] bg-[#F5F5F3] font-mono tabular-nums">
                        <span className="text-sm font-semibold leading-none text-[#111111]">
                          {dateParts.day}
                        </span>
                        <span className="mt-1 text-[10px] uppercase tracking-[0.06em] text-[#6B6A66]">
                          {dateParts.month}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <span className="inline-block whitespace-nowrap rounded-[4px] bg-[#F5F5F3] px-2 py-0.5 text-[11px] font-medium text-[#5C5C58]">
                          {event.format}
                        </span>
                        <h3 className="mt-1.5 min-w-0 break-words [overflow-wrap:anywhere] text-sm font-medium leading-snug text-[#111111]">
                          <Link
                            href={`/kegiatan/${event.id}`}
                            className="transition-colors hover:text-[#1B2A59]"
                          >
                            {event.title}
                          </Link>
                        </h3>
                        <p className="mt-1 min-w-0 break-words [overflow-wrap:anywhere] text-xs text-[#6B6A66]">
                          {event.location}
                        </p>

                        <div className="mt-3 flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] tabular-nums text-[#6B6A66]">
                            {attendeeCount} berminat
                          </span>
                          <button
                            type="button"
                            onClick={() => onToggleRsvp(event.id)}
                            aria-pressed={attending}
                            className={`inline-flex items-center gap-1 rounded-[5px] border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                              attending
                                ? "border-[#346538]/25 bg-[#EDF3EC] text-[#346538]"
                                : "border-[#E6E5E0] bg-[#FFFFFF] text-[#111111] hover:bg-[#F5F5F3]"
                            }`}
                          >
                            {attending ? (
                              <>
                                <CheckIcon className="h-3 w-3" />
                                <span>Tercatat</span>
                              </>
                            ) : (
                              <span>Minat Hadir</span>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </ScrollReveal>

      {/* 2. Lowongan Pilihan */}
      <ScrollReveal index={2}>
        <section className="bento-card rounded-[10px] p-6">
          <div className="flex items-center justify-between border-b border-[#E6E5E0] pb-3.5">
            <div className="flex items-center gap-2">
              <BriefcaseIcon className="h-4 w-4 text-[#6B6A66]" />
              <h2 className="text-[13px] font-semibold text-[#111111]">
                Lowongan pilihan
              </h2>
            </div>
            <Link
              href="/lowongan"
              className="text-xs font-medium text-[#6B6A66] underline decoration-[#E6E5E0] underline-offset-4 hover:text-[#111111] hover:decoration-[#111111]"
            >
              Semua lowongan
            </Link>
          </div>

          {jobs.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#6B6A66]">
              Belum ada rujukan lowongan yang dibagikan.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-[#E6E5E0]">
              {jobs.slice(0, 3).map((job) => (
                <li key={job.id} className="py-3.5 first:pt-1 last:pb-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h3 className="min-w-0 break-words [overflow-wrap:anywhere] text-sm font-medium text-[#111111]">
                        <Link
                          href={`/lowongan/${job.id}`}
                          className="transition-colors hover:text-[#1B2A59]"
                        >
                          {job.roleTitle}
                        </Link>
                      </h3>
                      <p className="mt-0.5 min-w-0 break-words [overflow-wrap:anywhere] text-xs text-[#2F3437]">
                        {job.company} &middot; {job.location}
                      </p>
                    </div>
                    <span className="shrink-0 whitespace-nowrap rounded-[4px] bg-[#F5F5F3] px-2 py-0.5 text-[11px] font-medium text-[#5C5C58]">
                      {job.workMode}
                    </span>
                  </div>
                  {job.referrer ? (
                    <p className="mt-2 break-words font-mono text-[11px] text-[#6B6A66]">
                      Dirujuk oleh{" "}
                      {(job.referrer.id || job.referrerId)?.trim() ? (
                        <Link
                          href={`/alumni/${(job.referrer.id || job.referrerId).trim()}`}
                          title={`Lihat profil ${job.referrer.fullName}`}
                          className="text-[#2F3437] underline-offset-2 transition-colors hover:text-[#111111] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A59]/30"
                        >
                          {job.referrer.fullName}
                        </Link>
                      ) : (
                        job.referrer.fullName
                      )}{" "}
                      (SI &apos;
                      {String(job.referrer.cohortYear).slice(-2)})
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      </ScrollReveal>

      {/* 3. Sorotan Alumni */}
      <ScrollReveal index={3}>
        <section className="bento-card rounded-[10px] p-6">
          <div className="flex items-center justify-between border-b border-[#E6E5E0] pb-3.5">
            <div className="flex items-center gap-2">
              <UsersIcon className="h-4 w-4 text-[#6B6A66]" />
              <h2 className="text-[13px] font-semibold text-[#111111]">
                Sorotan alumni
              </h2>
            </div>
            <Link
              href="/direktori"
              className="text-xs font-medium text-[#6B6A66] underline decoration-[#E6E5E0] underline-offset-4 hover:text-[#111111] hover:decoration-[#111111]"
            >
              Direktori
            </Link>
          </div>

          {directoryHighlights.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#6B6A66]">
              Belum ada data anggota yang ditampilkan.
            </p>
          ) : (
            <ul className="mt-4 space-y-3.5">
              {directoryHighlights.slice(0, 3).map((person, index) => {
                const badge =
                  HIGHLIGHT_BADGE_COLORS[index % HIGHLIGHT_BADGE_COLORS.length];
                const personId = (person.id || "").trim();
                return (
                  <li
                    key={person.id}
                    className={`rounded-[8px] border border-[#E6E5E0] bg-[#FBFBFA] p-3.5 transition-colors ${
                      personId ? "hover:border-[#D4D3CE]" : ""
                    }`}
                  >
                    {personId ? (
                      <Link
                        href={`/alumni/${personId}`}
                        title={`Lihat profil ${person.fullName}`}
                        className="group flex items-center gap-3 rounded-[6px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A59]/30"
                      >
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[6px] font-mono text-xs font-semibold transition-opacity group-hover:opacity-85 ${badge.bg} ${badge.text}`}
                        >
                          {person.avatarUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={person.avatarUrl}
                              alt={person.fullName}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            getInitials(person.fullName)
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate text-xs font-semibold text-[#111111] underline-offset-2 group-hover:underline">
                              {person.fullName}
                            </p>
                            <span className="font-mono text-[10px] text-[#6B6A66]">
                              &apos;{String(person.cohortYear).slice(-2)}
                            </span>
                          </div>
                          <p className="truncate text-[11px] text-[#6B6A66]">
                            {getAuthorHeadline(person)}
                          </p>
                        </div>
                      </Link>
                    ) : (
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[6px] font-mono text-xs font-semibold ${badge.bg} ${badge.text}`}
                        >
                          {person.avatarUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={person.avatarUrl}
                              alt={person.fullName}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            getInitials(person.fullName)
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate text-xs font-semibold text-[#111111]">
                              {person.fullName}
                            </p>
                            <span className="font-mono text-[10px] text-[#6B6A66]">
                              &apos;{String(person.cohortYear).slice(-2)}
                            </span>
                          </div>
                          <p className="truncate text-[11px] text-[#6B6A66]">
                            {getAuthorHeadline(person)}
                          </p>
                        </div>
                      </div>
                    )}
                    <p className="mt-2.5 line-clamp-2 min-w-0 break-words [overflow-wrap:anywhere] text-xs leading-relaxed text-[#2F3437]">
                      {person.bio ||
                        `${getAcademicStatusLabel(person.academicStatus)} ${person.studyProgram}${person.concentration ? ` — ${person.concentration}` : ""}`}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </ScrollReveal>
    </aside>
  );
}
