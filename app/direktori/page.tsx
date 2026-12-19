"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ExternalLinkIcon,
  MapPinIcon,
  RefreshIcon,
  SearchIcon,
  UsersIcon,
} from "@/components/home/forum-icons";
import { PageFooter } from "@/components/home/page-footer";
import { TopNavbar } from "@/components/home/top-navbar";
import { apiFetchEnvelope } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { getInitials } from "@/lib/auth-session";
import {
  getAcademicStatusLabel,
  getAuthorHeadline,
  getErrorMessage,
  getVerificationMeta,
} from "@/lib/formatters";
import type { AcademicStatus, AlumniUser, PaginationMeta } from "@/types/forum";

interface DirectoryFacets {
  cohorts: number[];
  graduationYears?: number[];
  studyPrograms: string[];
  concentrations: string[];
}

interface DirectoryPayload {
  items: AlumniUser[];
  facets?: DirectoryFacets;
}

export default function DirektoriPage() {
  const { canAccessCommunity } = useAuth();
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [cohort, setCohort] = useState("");
  const [graduationYear, setGraduationYear] = useState("");
  const [studyProgram, setStudyProgram] = useState("");
  const [concentration, setConcentration] = useState("");
  const [academicStatus, setAcademicStatus] = useState<"" | AcademicStatus>("");
  const [page, setPage] = useState(1);

  const [users, setUsers] = useState<AlumniUser[]>([]);
  const [facets, setFacets] = useState<DirectoryFacets>({
    cohorts: [],
    graduationYears: [],
    studyPrograms: [],
    concentrations: [],
  });
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 280);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!canAccessCommunity) return;
    let cancelled = false;
    const params = new URLSearchParams();
    if (debouncedSearch) params.set("search", debouncedSearch);
    if (cohort) params.set("cohort", cohort);
    if (graduationYear) params.set("graduationYear", graduationYear);
    if (studyProgram) params.set("studyProgram", studyProgram);
    if (concentration) params.set("concentration", concentration);
    if (academicStatus) params.set("academicStatus", academicStatus);
    params.set("page", String(page));
    params.set("limit", "12");

    apiFetchEnvelope<DirectoryPayload>(
      `/api/users/directory?${params.toString()}`,
    )
      .then((envelope) => {
        if (cancelled) return;
        setUsers(envelope.data?.items ?? []);
        if (envelope.data?.facets) {
          setFacets(envelope.data.facets);
        }
        setMeta(envelope.meta ?? null);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(getErrorMessage(err, "Gagal memuat direktori alumni."));
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    canAccessCommunity,
    debouncedSearch,
    cohort,
    graduationYear,
    studyProgram,
    concentration,
    academicStatus,
    page,
    reloadTick,
  ]);

  const reloadDirectory = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadTick((n) => n + 1);
  }, []);

  const hasActiveFilters = Boolean(
    debouncedSearch ||
      cohort ||
      graduationYear ||
      studyProgram ||
      concentration ||
      academicStatus,
  );

  function resetFilters() {
    setSearchInput("");
    setDebouncedSearch("");
    setCohort("");
    setGraduationYear("");
    setStudyProgram("");
    setConcentration("");
    setAcademicStatus("");
    setPage(1);
  }

  return (
    <div className="min-h-screen bg-[#FBFBFA] text-[#111111]">
      <TopNavbar activeNav="direktori" />

      <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
        {/* Editorial Header */}
        <section className="border-b border-[#EAEAEA] pb-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#EDF3EC] px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.05em] text-[#346538]">
              Direktori Anggota
            </span>
            <span className="font-mono text-[11px] text-[#787774]">
              {meta ? `${meta.total} anggota terdaftar` : "Lintas Angkatan"}
            </span>
          </div>
          <h1 className="mt-3 font-serif text-[32px] font-normal leading-[1.12] tracking-[-0.03em] text-[#111111] sm:text-[40px]">
            Direktori Alumni &amp; Mahasiswa SI
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm leading-[1.65] text-[#787774]">
            Temukan alumni dan mahasiswa aktif Program Studi Sistem Informasi
            Universitas Widyatama berdasarkan angkatan, konsentrasi, serta
            bidang keahlian.
          </p>
        </section>

        {/* Search & Filter Controls */}
        <section
          aria-label="Filter direktori"
          className="mt-7 rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF] p-5"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative lg:col-span-2">
              <label htmlFor="dir-search" className="sr-only">
                Cari nama, NIM, jabatan, perusahaan, atau kota
              </label>
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#787774]" />
              <input
                id="dir-search"
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Cari nama, NIM, peran, perusahaan, kota..."
                className="w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] py-2 pl-9 pr-3 text-xs text-[#111111] placeholder:text-[#787774]/80 focus:border-[#111111] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="dir-cohort" className="sr-only">
                Filter Angkatan
              </label>
              <select
                id="dir-cohort"
                value={cohort}
                onChange={(e) => {
                  setCohort(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
              >
                <option value="">Semua Angkatan</option>
                {facets.cohorts.map((year) => (
                  <option key={year} value={String(year)}>
                    Angkatan {year}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="dir-concentration" className="sr-only">
                Filter Konsentrasi
              </label>
              <select
                id="dir-concentration"
                value={concentration}
                onChange={(e) => {
                  setConcentration(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
              >
                <option value="">Semua Konsentrasi</option>
                {facets.concentrations.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="dir-status" className="sr-only">
                Filter Status Akademik
              </label>
              <select
                id="dir-status"
                value={academicStatus}
                onChange={(e) => {
                  setAcademicStatus(e.target.value as "" | AcademicStatus);
                  setPage(1);
                }}
                className="w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
              >
                <option value="">Semua Status</option>
                <option value="ALUMNI">Alumni</option>
                <option value="STUDENT">Mahasiswa</option>
              </select>
            </div>
          </div>

          {(facets.studyPrograms.length > 1 ||
            (facets.graduationYears && facets.graduationYears.length > 0) ||
            hasActiveFilters) ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#EAEAEA] pt-3">
              <div className="flex flex-wrap items-center gap-3">
                {facets.graduationYears && facets.graduationYears.length > 0 ? (
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="dir-grad-year"
                      className="text-[11px] font-medium text-[#787774]"
                    >
                      Tahun Lulus:
                    </label>
                    <select
                      id="dir-grad-year"
                      value={graduationYear}
                      onChange={(e) => {
                        setGraduationYear(e.target.value);
                        setPage(1);
                      }}
                      className="rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-2.5 py-1 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
                    >
                      <option value="">Semua</option>
                      {facets.graduationYears.map((yr) => (
                        <option key={yr} value={String(yr)}>
                          {yr}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}

                {facets.studyPrograms.length > 1 ? (
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="dir-prodi"
                      className="text-[11px] font-medium text-[#787774]"
                    >
                      Program Studi:
                    </label>
                    <select
                      id="dir-prodi"
                      value={studyProgram}
                      onChange={(e) => {
                        setStudyProgram(e.target.value);
                        setPage(1);
                      }}
                      className="rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-2.5 py-1 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
                    >
                      <option value="">Semua Prodi</option>
                      {facets.studyPrograms.map((prodi) => (
                        <option key={prodi} value={prodi}>
                          {prodi}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <span className="font-mono text-[11px] text-[#787774]">
                    Menampilkan anggota aktif terkonfirmasi email
                  </span>
                )}
              </div>

              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="font-mono text-[11px] text-[#111111] underline decoration-[#CFCFCF] underline-offset-4 hover:decoration-[#111111]"
                >
                  Reset Filter
                </button>
              ) : null}
            </div>
          ) : null}
        </section>

        {/* Directory Grid */}
        <section aria-label="Daftar anggota" className="mt-8">
          {isLoading ? (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2, 3, 4, 5].map((idx) => (
                <div
                  key={idx}
                  className="h-56 animate-pulse rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF] p-6"
                />
              ))}
            </div>
          ) : error ? (
            <div className="bento-card rounded-[10px] p-10 text-center">
              <p className="font-serif text-xl text-[#111111]">
                Gagal memuat direktori
              </p>
              <p className="mt-2 text-sm text-[#787774]">{error}</p>
              <button
                type="button"
                onClick={reloadDirectory}
                className="mt-5 inline-flex items-center gap-1.5 rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-[#111111] hover:bg-[#F7F6F3]"
              >
                <RefreshIcon className="h-3.5 w-3.5" />
                <span>Coba Lagi</span>
              </button>
            </div>
          ) : users.length === 0 ? (
            <div className="bento-card rounded-[10px] p-12 text-center">
              <UsersIcon className="mx-auto h-7 w-7 text-[#787774]" />
              <p className="mt-3 font-serif text-xl text-[#111111]">
                Tidak ada anggota yang cocok
              </p>
              <p className="mt-1.5 text-sm text-[#787774]">
                Ubah kata kunci pencarian atau setel ulang filter direktori.
              </p>
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-5 rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-[#111111] hover:bg-[#F7F6F3]"
                >
                  Tampilkan Semua Anggota
                </button>
              ) : null}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                {users.map((person) => {
                  const verification = getVerificationMeta(
                    person.verificationStatus,
                    person.isVerified,
                  );
                  const isStudent = person.academicStatus === "STUDENT";

                  return (
                    <article
                      key={person.id}
                      className="bento-card flex flex-col justify-between rounded-[10px] p-6"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[6px] border border-[#EAEAEA] bg-[#F7F6F3] font-mono text-xs font-semibold text-[#111111]">
                              {getInitials(person.fullName)}
                            </span>
                            <div className="min-w-0">
                              <h2 className="truncate text-sm font-semibold text-[#111111]">
                                {person.fullName}
                              </h2>
                              <p className="mt-0.5 font-mono text-[11px] text-[#787774]">
                                SI &apos;{String(person.cohortYear).slice(-2)} &middot;{" "}
                                {person.nim}
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.05em] ${
                              isStudent
                                ? "bg-[#E1F3FE] text-[#1F6C9F]"
                                : "bg-[#F7F6F3] text-[#2F3437]"
                            }`}
                          >
                            {getAcademicStatusLabel(person.academicStatus)}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.05em] ${verification.badgeClass}`}
                          >
                            {verification.label}
                          </span>
                        </div>

                        <p className="mt-3.5 text-xs font-medium text-[#111111]">
                          {getAuthorHeadline(person)}
                        </p>
                        <p className="mt-1 text-xs text-[#787774]">
                          {person.studyProgram}
                          {person.graduationYear
                            ? ` · Lulus ${person.graduationYear}`
                            : ""}
                          {person.concentration ? ` · ${person.concentration}` : ""}
                        </p>

                        {person.bio ? (
                          <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-[#2F3437]">
                            {person.bio}
                          </p>
                        ) : null}

                        {(person.email || person.phone) ? (
                          <div className="mt-3 space-y-1 rounded-[6px] border border-[#EAEAEA] bg-[#F9F9F8] px-3 py-2 font-mono text-[11px] text-[#2F3437]">
                            {person.email ? (
                              <p className="truncate">{person.email}</p>
                            ) : null}
                            {person.phone ? (
                              <p className="truncate">{person.phone}</p>
                            ) : null}
                          </div>
                        ) : null}
                      </div>

                      <div className="mt-5 flex items-center justify-between border-t border-[#EAEAEA] pt-3.5 text-[11px] text-[#787774]">
                        <span className="inline-flex items-center gap-1 truncate">
                          <MapPinIcon className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">
                            {person.city || "Indonesia"}
                          </span>
                        </span>
                        {person.linkedinUrl ? (
                          <a
                            href={person.linkedinUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] text-[#111111] underline decoration-[#EAEAEA] underline-offset-4 hover:decoration-[#111111]"
                          >
                            <span>LinkedIn</span>
                            <ExternalLinkIcon className="h-3 w-3" />
                          </a>
                        ) : null}
                      </div>
                    </article>
                  );
                })}
              </div>

              {meta && meta.totalPages > 1 ? (
                <div className="mt-8 flex items-center justify-between border-t border-[#EAEAEA] pt-5">
                  <span className="font-mono text-xs text-[#787774]">
                    Halaman {meta.page} dari {meta.totalPages} ({meta.total} anggota)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={meta.page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F7F6F3] disabled:opacity-40"
                    >
                      Sebelumnya
                    </button>
                    <button
                      type="button"
                      disabled={meta.page >= meta.totalPages}
                      onClick={() => setPage((p) => p + 1)}
                      className="rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F7F6F3] disabled:opacity-40"
                    >
                      Berikutnya
                    </button>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </section>
      </main>

      <PageFooter />
    </div>
  );
}
