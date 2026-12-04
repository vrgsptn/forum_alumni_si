"use client";

import type {
  AlumniJob,
  AlumniSpotlight,
  UpcomingEvent,
} from "@/types/forum";
import { BriefcaseIcon, CalendarIcon, CheckIcon } from "./forum-icons";
import { ScrollReveal } from "./scroll-reveal";

interface HomeSidebarProps {
  events: UpcomingEvent[];
  jobs: AlumniJob[];
  spotlights: AlumniSpotlight[];
  rsvpEventIds: Set<string>;
  onToggleRsvp: (eventId: string) => void;
  onFilterJobsCategory: () => void;
}

export function HomeSidebar({
  events,
  jobs,
  spotlights,
  rsvpEventIds,
  onToggleRsvp,
  onFilterJobsCategory,
}: HomeSidebarProps) {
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
            <span className="font-mono text-[11px] text-[#787774]">
              {events.length} jadwal
            </span>
          </div>

          <ul className="mt-4 divide-y divide-[#EAEAEA]">
            {events.map((event) => {
              const attending = rsvpEventIds.has(event.id);
              return (
                <li key={event.id} className="py-4 first:pt-1 last:pb-0">
                  <div className="flex gap-3.5">
                    <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-[6px] border border-[#EAEAEA] bg-[#F7F6F3] font-mono">
                      <span className="text-sm font-semibold leading-none text-[#111111]">
                        {event.day}
                      </span>
                      <span className="mt-1 text-[10px] uppercase tracking-[0.06em] text-[#787774]">
                        {event.month}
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
                          {event.attendeeCount + (attending ? 1 : 0)} berminat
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
        </section>
      </ScrollReveal>

      {/* 2. Lowongan Pilihan dari Alumni */}
      <ScrollReveal index={2}>
        <section className="bento-card rounded-[10px] p-6">
          <div className="flex items-center justify-between border-b border-[#EAEAEA] pb-3.5">
            <div className="flex items-center gap-2">
              <BriefcaseIcon className="h-4 w-4 text-[#787774]" />
              <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-[#111111]">
                Lowongan Pilihan Alumni
              </h2>
            </div>
            <button
              type="button"
              onClick={onFilterJobsCategory}
              className="font-mono text-[11px] text-[#787774] underline decoration-[#EAEAEA] underline-offset-4 hover:text-[#111111] hover:decoration-[#111111]"
            >
              Lihat utas
            </button>
          </div>

          <ul className="mt-4 divide-y divide-[#EAEAEA]">
            {jobs.map((job) => (
              <li key={job.id} className="py-3.5 first:pt-1 last:pb-0">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-medium text-[#111111]">
                      {job.role}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#2F3437]">
                      {job.company} &middot; {job.location}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#E1F3FE] px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.05em] text-[#1F6C9F]">
                    {job.workMode}
                  </span>
                </div>
                <p className="mt-2 font-mono text-[11px] text-[#787774]">
                  Dirujuk oleh {job.referredBy} (SI &apos;
                  {String(job.referrerCohort).slice(-2)})
                </p>
              </li>
            ))}
          </ul>
        </section>
      </ScrollReveal>

      {/* 3. Sorotan Alumni Angkatan */}
      <ScrollReveal index={3}>
        <section className="bento-card rounded-[10px] p-6">
          <div className="flex items-center justify-between border-b border-[#EAEAEA] pb-3.5">
            <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-[#111111]">
              Sorotan Alumni Angkatan
            </h2>
            <span className="font-mono text-[11px] text-[#787774]">
              2012–2020
            </span>
          </div>

          <ul className="mt-4 space-y-4">
            {spotlights.map((person) => (
              <li
                key={person.id}
                className="rounded-[8px] border border-[#EAEAEA] bg-[#F9F9F8] p-3.5"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] font-mono text-xs font-semibold ${person.accentBg} ${person.accentText}`}
                  >
                    {person.initials}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-xs font-semibold text-[#111111]">
                        {person.name}
                      </p>
                      <span className="font-mono text-[10px] text-[#787774]">
                        &apos;{String(person.cohort).slice(-2)}
                      </span>
                    </div>
                    <p className="truncate text-[11px] text-[#787774]">
                      {person.role}, {person.company}
                    </p>
                  </div>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-[#2F3437]">
                  {person.highlight}
                </p>
              </li>
            ))}
          </ul>
        </section>
      </ScrollReveal>
    </aside>
  );
}
