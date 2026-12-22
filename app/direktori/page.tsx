"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ADMIN_CONTROL_CLASS,
  AdminSelect,
  AdminStatusDot,
} from "@/components/admin/admin-ui";
import {
  ArrowRightIcon,
  MapPinIcon,
  RefreshIcon,
  SearchIcon,
  UsersIcon,
} from "@/components/home/forum-icons";
import { PageFooter } from "@/components/home/page-footer";
import { TopNavbar } from "@/components/home/top-navbar";
import { SocialPlatformIcon } from "@/components/profile/social-links-section";
import { apiFetchEnvelope } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { getInitials } from "@/lib/auth-session";
import {
  getAcademicStatusLabel,
  getAuthorHeadline,
  getErrorMessage,
  getVerificationMeta,
} from "@/lib/formatters";
import { getSocialPlatformMeta } from "@/lib/profile";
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

      <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-12">
        {/* Header */}
        <section className="flex flex-col justify-between gap-3 border-b border-[#E6E5E0] pb-7 sm:flex-row sm:items-end">
          <div>
            <h1 className="font-sans text-[26px] font-semibold leading-[1.2] tracking-[-0.025em] text-[#111111] sm:text-[32px]">
              Direktori Alumni &amp; Mahasiswa SI
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-[1.65] text-[#6B6A66]">
              Temukan alumni dan mahasiswa aktif Program Studi Sistem Informasi
              Universitas Widyatama berdasarkan angkatan, konsentrasi, serta
              bidang keahlian.
            </p>
          </div>
          <span className="shrink-0 font-mono text-xs tabular-nums text-[#6B6A66]">
            {meta ? `${meta.total} anggota terdaftar` : "Lintas Angkatan"}
          </span>
        </section>

        {/* Search & Filter Controls */}
        <section
          aria-label="Filter direktori"
          className="mt-7 rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF] p-5"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative lg:col-span-2">
              <label htmlFor="dir-search" className="sr-only">
                Cari nama, NIM, jabatan, perusahaan, atau kota
              </label>
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B6A66]" />
              <input
                id="dir-search"
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Cari nama, NIM, peran, perusahaan, kota..."
                className={`${ADMIN_CONTROL_CLASS} w-full pl-9 placeholder:text-[#6B6A66]/80`}
              />
            </div>

            <div>
              <label htmlFor="dir-cohort" className="sr-only">
                Filter Angkatan
              </label>
              <AdminSelect
                id="dir-cohort"
                value={cohort}
                onChange={(e) => {
                  setCohort(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Semua Angkatan</option>
                {facets.cohorts.map((year) => (
                  <option key={year} value={String(year)}>
                    Angkatan {year}
                  </option>
                ))}
              </AdminSelect>
            </div>

            <div>
              <label htmlFor="dir-concentration" className="sr-only">
                Filter Konsentrasi
              </label>
              <AdminSelect
                id="dir-concentration"
                value={concentration}
                onChange={(e) => {
                  setConcentration(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Semua Konsentrasi</option>
                {facets.concentrations.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </AdminSelect>
            </div>

            <div>
              <label htmlFor="dir-status" className="sr-only">
                Filter Status Akademik
              </label>
              <AdminSelect
                id="dir-status"
                value={academicStatus}
                onChange={(e) => {
                  setAcademicStatus(e.target.value as "" | AcademicStatus);
                  setPage(1);
                }}
              >
                <option value="">Semua Status</option>
                <option value="ALUMNI">Alumni</option>
                <option value="STUDENT">Mahasiswa</option>
              </AdminSelect>
            </div>
          </div>

          {(facets.studyPrograms.length > 1 ||
            (facets.graduationYears && facets.graduationYears.length > 0) ||
            hasActiveFilters) ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#E6E5E0] pt-3">
              <div className="flex flex-wrap items-center gap-3">
                {facets.graduationYears && facets.graduationYears.length > 0 ? (
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="dir-grad-year"
                      className="text-xs font-medium text-[#6B6A66]"
                    >
                      Tahun Lulus:
                    </label>
                    <AdminSelect
                      id="dir-grad-year"
                      value={graduationYear}
                      onChange={(e) => {
                        setGraduationYear(e.target.value);
                        setPage(1);
                      }}
                      className="min-w-[110px]"
                    >
                      <option value="">Semua</option>
                      {facets.graduationYears.map((yr) => (
                        <option key={yr} value={String(yr)}>
                          {yr}
                        </option>
                      ))}
                    </AdminSelect>
                  </div>
                ) : null}

                {facets.studyPrograms.length > 1 ? (
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="dir-prodi"
                      className="text-xs font-medium text-[#6B6A66]"
                    >
                      Program Studi:
                    </label>
                    <AdminSelect
                      id="dir-prodi"
                      value={studyProgram}
                      onChange={(e) => {
                        setStudyProgram(e.target.value);
                        setPage(1);
                      }}
                      className="min-w-[160px]"
                    >
                      <option value="">Semua Prodi</option>
                      {facets.studyPrograms.map((prodi) => (
                        <option key={prodi} value={prodi}>
                          {prodi}
                        </option>
                      ))}
                    </AdminSelect>
                  </div>
                ) : (
                  <span className="font-mono text-[11px] text-[#6B6A66]">
                    Menampilkan anggota aktif terkonfirmasi email
                  </span>
                )}
              </div>

              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-xs font-medium text-[#111111] underline decoration-[#D4D3CE] underline-offset-4 hover:decoration-[#111111]"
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
                  className="h-56 animate-pulse rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF] p-6"
                />
              ))}
            </div>
          ) : error ? (
            <div className="bento-card rounded-[10px] p-10 text-center">
              <p className="font-sans text-[18px] font-semibold tracking-[-0.015em] text-[#111111]">
                Gagal memuat direktori
              </p>
              <p className="mt-2 text-sm text-[#6B6A66]">{error}</p>
              <button
                type="button"
                onClick={reloadDirectory}
                className="mt-5 inline-flex items-center gap-1.5 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-[#111111] hover:bg-[#F5F5F3]"
              >
                <RefreshIcon className="h-3.5 w-3.5" />
                <span>Coba Lagi</span>
              </button>
            </div>
          ) : users.length === 0 ? (
            <div className="bento-card rounded-[10px] p-12 text-center">
              <UsersIcon className="mx-auto h-7 w-7 text-[#6B6A66]" />
              <p className="mt-3 font-sans text-[18px] font-semibold tracking-[-0.015em] text-[#111111]">
                Tidak ada anggota yang cocok
              </p>
              <p className="mt-1.5 text-sm text-[#6B6A66]">
                Ubah kata kunci pencarian atau setel ulang filter direktori.
              </p>
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-5 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-[#111111] hover:bg-[#F5F5F3]"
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
                  const headline =
                    person.headline?.trim() || getAuthorHeadline(person);
                  const rawSocialLinks = person.socialLinks ?? [];
                  const hasLinkedinInSocial = rawSocialLinks.some(
                    (l) => l.platform === "LINKEDIN",
                  );
                  const displaySocialChips = (
                    person.linkedinUrl && !hasLinkedinInSocial
                      ? [
                          {
                            id: "__linkedin__",
                            platform: "LINKEDIN" as const,
                            label: "LinkedIn",
                            url: person.linkedinUrl,
                            displayOrder: -1,
                          },
                          ...rawSocialLinks,
                        ]
                      : rawSocialLinks
                  ).slice(0, 3);

                  const portfolioParts: string[] = [];
                  if (person._count?.experiences && person._count.experiences > 0) {
                    portfolioParts.push(`${person._count.experiences} pengalaman`);
                  }
                  if (
                    person._count?.certificates &&
                    person._count.certificates > 0
                  ) {
                    portfolioParts.push(
                      `${person._count.certificates} sertifikat`,
                    );
                  }
                  if (person._count?.skills && person._count.skills > 0) {
                    portfolioParts.push(`${person._count.skills} keahlian`);
                  }

                  return (
                    <article
                      key={person.id}
                      className="bento-card flex flex-col justify-between rounded-[10px] p-6 transition-colors hover:border-[#CFCFCF]"
                    >
                      <div className="min-w-0">
                        <div className="flex items-start justify-between gap-3">
                          <Link
                            href={`/alumni/${person.id}`}
                            className="group flex min-w-0 flex-1 items-center gap-3"
                          >
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[6px] border border-[#E6E5E0] bg-[#F5F5F3] font-mono text-xs font-semibold text-[#111111] transition-colors group-hover:border-[#111111]">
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
                            <div className="min-w-0">
                              <h2 className="min-w-0 break-words [overflow-wrap:anywhere] text-sm font-semibold text-[#111111] group-hover:underline group-hover:underline-offset-4">
                                {person.fullName}
                              </h2>
                              <p className="mt-0.5 break-words font-mono text-[11px] text-[#6B6A66]">
                                SI &apos;{String(person.cohortYear).slice(-2)}{" "}
                                &middot; {person.nim}
                              </p>
                            </div>
                          </Link>
                        </div>

                        <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
                          <span className="whitespace-nowrap rounded-[5px] border border-[#E6E5E0] bg-[#F5F5F3] px-2 py-0.5 text-[11px] font-medium text-[#2F3437]">
                            {getAcademicStatusLabel(person.academicStatus)}
                          </span>
                          <AdminStatusDot
                            label={verification.label}
                            dotClass={verification.dotClass}
                          />
                        </div>

                        <p className="mt-3.5 min-w-0 break-words [overflow-wrap:anywhere] text-xs font-medium text-[#111111]">
                          {headline}
                        </p>
                        <p className="mt-1 min-w-0 break-words [overflow-wrap:anywhere] text-xs text-[#6B6A66]">
                          {person.studyProgram}
                          {person.graduationYear
                            ? ` · Lulus ${person.graduationYear}`
                            : ""}
                          {person.concentration ? ` · ${person.concentration}` : ""}
                        </p>

                        {portfolioParts.length > 0 ? (
                          <p className="mt-2 font-mono text-[10px] text-[#6B6A66]">
                            {portfolioParts.join(" · ")}
                          </p>
                        ) : null}

                        {person.bio ? (
                          <p className="mt-3 line-clamp-3 min-w-0 break-words [overflow-wrap:anywhere] text-xs leading-relaxed text-[#2F3437]">
                            {person.bio}
                          </p>
                        ) : null}

                        {person.email || person.phone ? (
                          <div className="mt-3 space-y-1 rounded-[6px] border border-[#E6E5E0] bg-[#FBFBFA] px-3 py-2 font-mono text-[11px] text-[#2F3437]">
                            {person.email ? (
                              <p className="break-all">{person.email}</p>
                            ) : null}
                            {person.phone ? (
                              <p className="break-all">{person.phone}</p>
                            ) : null}
                          </div>
                        ) : null}

                        {displaySocialChips.length > 0 ? (
                          <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                            {displaySocialChips.map((link) => {
                              const linkMeta = getSocialPlatformMeta(
                                link.platform,
                              );
                              return (
                                <a
                                  key={link.id}
                                  href={link.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title={link.label || linkMeta.label}
                                  aria-label={`${person.fullName} - ${link.label || linkMeta.label}`}
                                  className="inline-flex h-7 items-center gap-1 rounded-[5px] border border-[#E6E5E0] bg-[#FBFBFA] px-2 text-[10px] font-medium text-[#2F3437] transition-colors hover:border-[#111111] hover:text-[#111111]"
                                >
                                  <SocialPlatformIcon
                                    platform={link.platform}
                                    className="h-3.5 w-3.5 shrink-0"
                                  />
                                  <span className="max-w-[78px] truncate">
                                    {linkMeta.shortLabel}
                                  </span>
                                </a>
                              );
                            })}
                          </div>
                        ) : null}
                      </div>

                      <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#E6E5E0] pt-3.5 text-[11px] text-[#6B6A66]">
                        <span className="inline-flex min-w-0 items-center gap-1 truncate">
                          <MapPinIcon className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">
                            {person.city || "Indonesia"}
                          </span>
                        </span>
                        <Link
                          href={`/alumni/${person.id}`}
                          className="inline-flex shrink-0 items-center gap-1 font-medium text-[#111111] transition-colors hover:underline hover:underline-offset-4"
                        >
                          <span>Lihat Profil</span>
                          <ArrowRightIcon className="h-3 w-3" />
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>

              {meta && meta.totalPages > 1 ? (
                <div className="mt-8 flex items-center justify-between border-t border-[#E6E5E0] pt-5">
                  <span className="font-mono text-xs tabular-nums text-[#6B6A66]">
                    Halaman {meta.page} dari {meta.totalPages} ({meta.total} anggota)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={meta.page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F5F5F3] disabled:opacity-40"
                    >
                      Sebelumnya
                    </button>
                    <button
                      type="button"
                      disabled={meta.page >= meta.totalPages}
                      onClick={() => setPage((p) => p + 1)}
                      className="rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F5F5F3] disabled:opacity-40"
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
