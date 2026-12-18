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
  { bg: "bg-[#E1F3FE]", text: "text-[#1F6C9F]" },
  { bg: "bg-[#EDF3EC]", text: "text-[#346538]" },
  { bg: "bg-[#FBF3DB]", text: "text-[#956400]" },
];

function SidebarSkeleton() {
  return (
    <aside aria-label="Memuat informasi komunitas" className="space-y-6">
      {[0, 1, 2].map((idx) => (
        <div
          key={idx}
          className="animate-pulse rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF] p-6"
        >
          <div className="flex items-center justify-between border-b border-[#EAEAEA] pb-3.5">
            <div className="h-3.5 w-32 rounded bg-[#F7F6F3]" />
            <div className="h-3.5 w-14 rounded bg-[#F7F6F3]" />
          </div>
          <div className="mt-4 space-y-4">
            <div className="h-14 rounded-[6px] bg-[#F7F6F3]" />
            <div className="h-14 rounded-[6px] bg-[#F7F6F3]" />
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
          <p className="mt-1.5 text-xs text-[#787774]">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-4 inline-flex items-center gap-1.5 rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F7F6F3]"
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
          <div className="flex items-center justify-between border-b border-[#EAEAEA] pb-3.5">
            <div className="flex items-center gap-2">
              <CalendarIcon className="h-4 w-4 text-[#787774]" />
              <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-[#111111]">
                Agenda Terdekat
              </h2>
            </div>
            <Link
              href="/pengumuman?tab=kegiatan"
              className="font-mono text-[11px] text-[#787774] underline decoration-[#EAEAEA] underline-offset-4 hover:text-[#111111] hover:decoration-[#111111]"
            >
              Semua jadwal
            </Link>
          </div>

          {events.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#787774]">
              Belum ada agenda terdekat yang terjadwal.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-[#EAEAEA]">
              {events.slice(0, 3).map((event) => {
                const attending = isEventAttending(event);
                const dateParts = formatShortDateParts(event.eventDate);
                const attendeeCount = getEventAttendeeCount(event);
                return (
                  <li key={event.id} className="py-4 first:pt-1 last:pb-0">
                    <div className="flex gap-3.5">
                      <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-[6px] border border-[#EAEAEA] bg-[#F7F6F3] font-mono">
                        <span className="text-sm font-semibold leading-none text-[#111111]">
                          {dateParts.day}
                        </span>
                        <span className="mt-1 text-[10px] uppercase tracking-[0.06em] text-[#787774]">
                          {dateParts.month}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <span className="inline-block rounded-full bg-[#FBF3DB] px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.05em] text-[#956400]">
                          {event.format}
                        </span>
                        <h3 className="mt-1.5 text-sm font-medium leading-snug text-[#111111]">
                          {event.title}
                        </h3>
                        <p className="mt-1 text-xs text-[#787774]">
                          {event.location}
                        </p>

                        <div className="mt-3 flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] text-[#787774]">
                            {attendeeCount} berminat
                          </span>
                          <button
                            type="button"
                            onClick={() => onToggleRsvp(event.id)}
                            aria-pressed={attending}
                            className={`inline-flex items-center gap-1 rounded-[5px] border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                              attending
                                ? "border-[#346538]/25 bg-[#EDF3EC] text-[#346538]"
                                : "border-[#EAEAEA] bg-[#FFFFFF] text-[#111111] hover:bg-[#F7F6F3]"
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

      {/* 2. Lowongan Pilihan Alumni */}
      <ScrollReveal index={2}>
        <section className="bento-card rounded-[10px] p-6">
          <div className="flex items-center justify-between border-b border-[#EAEAEA] pb-3.5">
            <div className="flex items-center gap-2">
              <BriefcaseIcon className="h-4 w-4 text-[#787774]" />
              <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-[#111111]">
                Lowongan Pilihan Alumni
              </h2>
            </div>
            <Link
              href="/lowongan"
              className="font-mono text-[11px] text-[#787774] underline decoration-[#EAEAEA] underline-offset-4 hover:text-[#111111] hover:decoration-[#111111]"
            >
              Semua lowongan
            </Link>
          </div>

          {jobs.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#787774]">
              Belum ada rujukan lowongan yang dibagikan.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-[#EAEAEA]">
              {jobs.slice(0, 3).map((job) => (
                <li key={job.id} className="py-3.5 first:pt-1 last:pb-0">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-medium text-[#111111]">
                        {job.roleTitle}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#2F3437]">
                        {job.company} &middot; {job.location}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-[#E1F3FE] px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.05em] text-[#1F6C9F]">
                      {job.workMode}
                    </span>
                  </div>
                  {job.referrer ? (
                    <p className="mt-2 font-mono text-[11px] text-[#787774]">
                      Dirujuk oleh {job.referrer.fullName} (SI &apos;
                      {String(job.referrer.cohortYear).slice(-2)})
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      </ScrollReveal>

      {/* 3. Sorotan Alumni & Mahasiswa */}
      <ScrollReveal index={3}>
        <section className="bento-card rounded-[10px] p-6">
          <div className="flex items-center justify-between border-b border-[#EAEAEA] pb-3.5">
            <div className="flex items-center gap-2">
              <UsersIcon className="h-4 w-4 text-[#787774]" />
              <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-[#111111]">
                Sorotan Alumni &amp; Mahasiswa
              </h2>
            </div>
            <Link
              href="/direktori"
              className="font-mono text-[11px] text-[#787774] underline decoration-[#EAEAEA] underline-offset-4 hover:text-[#111111] hover:decoration-[#111111]"
            >
              Direktori
            </Link>
          </div>

          {directoryHighlights.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#787774]">
              Belum ada data anggota yang ditampilkan.
            </p>
          ) : (
            <ul className="mt-4 space-y-3.5">
              {directoryHighlights.slice(0, 3).map((person, index) => {
                const badge =
                  HIGHLIGHT_BADGE_COLORS[index % HIGHLIGHT_BADGE_COLORS.length];
                return (
                  <li
                    key={person.id}
                    className="rounded-[8px] border border-[#EAEAEA] bg-[#F9F9F8] p-3.5"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] font-mono text-xs font-semibold ${badge.bg} ${badge.text}`}
                      >
                        {getInitials(person.fullName)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <p className="truncate text-xs font-semibold text-[#111111]">
                            {person.fullName}
                          </p>
                          <span className="font-mono text-[10px] text-[#787774]">
                            &apos;{String(person.cohortYear).slice(-2)}
                          </span>
                        </div>
                        <p className="truncate text-[11px] text-[#787774]">
                          {getAuthorHeadline(person)}
                        </p>
                      </div>
                    </div>
                    <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-[#2F3437]">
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
