"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeftIcon,
  EditIcon,
  RefreshIcon,
  UsersIcon,
} from "@/components/home/forum-icons";
import { PageFooter } from "@/components/home/page-footer";
import { TopNavbar } from "@/components/home/top-navbar";
import { CertificatesSection } from "@/components/profile/certificates-section";
import { ExperiencesSection } from "@/components/profile/experiences-section";
import { ProfileHeaderCard } from "@/components/profile/profile-header-card";
import { PublicActivityTabs } from "@/components/profile/public-activity-tabs";
import { SkillsSection } from "@/components/profile/skills-section";
import { SocialLinksSection } from "@/components/profile/social-links-section";
import { ApiError, apiFetch } from "@/lib/api";
import { getAcademicStatusLabel, getErrorMessage } from "@/lib/formatters";
import type { PublicUserProfile } from "@/types/forum";

export function PublicProfileClient() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const userId = typeof params?.id === "string" ? params.id : "";

  const [profile, setProfile] = useState<PublicUserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notFoundOrHidden, setNotFoundOrHidden] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    apiFetch<{ user?: PublicUserProfile } | PublicUserProfile>(
      `/api/users/${encodeURIComponent(userId)}`,
    )
      .then((res) => {
        if (cancelled) return;
        const resolved =
          res && typeof res === "object" && "user" in res && res.user
            ? res.user
            : (res as PublicUserProfile);
        if (!resolved || !resolved.id) {
          setNotFoundOrHidden(true);
          setProfile(null);
          return;
        }
        setProfile(resolved);
        setNotFoundOrHidden(false);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && (err.status === 404 || err.status === 403)) {
          setNotFoundOrHidden(true);
          setError(null);
        } else {
          setError(getErrorMessage(err, "Gagal memuat profil alumni."));
        }
        setProfile(null);
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [userId, reloadTick]);

  const handleRetry = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setNotFoundOrHidden(false);
    setReloadTick((n) => n + 1);
  }, []);

  const handleBack = useCallback(() => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
      return;
    }
    router.push(profile?.isSelf ? "/profil" : "/direktori");
  }, [router, profile?.isSelf]);

  return (
    <div className="min-h-screen bg-[#FBFBFA] text-[#111111]">
      <TopNavbar activeNav="direktori" />

      <main className="mx-auto max-w-5xl px-5 py-8 sm:px-8 sm:py-10">
        {/* Back link */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B6A66] transition-colors hover:text-[#111111]"
          >
            <ArrowLeftIcon className="h-3.5 w-3.5" />
            <span>Kembali</span>
          </button>
        </div>

        {isLoading ? (
          <div className="space-y-6">
            <div className="h-72 animate-pulse rounded-[12px] border border-[#E6E5E0] bg-[#FFFFFF]" />
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-8">
                <div className="h-32 animate-pulse rounded-[12px] border border-[#E6E5E0] bg-[#FFFFFF]" />
                <div className="h-52 animate-pulse rounded-[12px] border border-[#E6E5E0] bg-[#FFFFFF]" />
              </div>
              <div className="space-y-6 lg:col-span-4">
                <div className="h-44 animate-pulse rounded-[12px] border border-[#E6E5E0] bg-[#FFFFFF]" />
                <div className="h-48 animate-pulse rounded-[12px] border border-[#E6E5E0] bg-[#FFFFFF]" />
              </div>
            </div>
          </div>
        ) : notFoundOrHidden ? (
          <div className="bento-card rounded-[12px] p-12 text-center">
            <UsersIcon className="mx-auto h-8 w-8 text-[#6B6A66]" />
            <h1 className="mt-3 font-sans text-[20px] font-semibold tracking-[-0.015em] text-[#111111]">
              Profil tidak ditemukan atau disembunyikan oleh pemilik akun
            </h1>
            <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-[#6B6A66]">
              Profil ini mungkin sudah tidak tersedia, belum terverifikasi, atau
              pemilik akun mematikan visibilitas di direktori alumni.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-[#111111] px-4 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#333333]"
              >
                <ArrowLeftIcon className="h-3.5 w-3.5" />
                <span>Kembali</span>
              </button>
              <Link
                href="/direktori"
                className="inline-flex h-9 items-center rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-4 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F5F5F3]"
              >
                Ke Direktori
              </Link>
            </div>
          </div>
        ) : error || !profile ? (
          <div className="bento-card rounded-[12px] p-12 text-center">
            <h1 className="font-sans text-[19px] font-semibold tracking-[-0.015em] text-[#111111]">
              Gagal memuat profil alumni
            </h1>
            <p className="mt-2 text-xs text-[#6B6A66]">
              {error ?? "Terjadi kesalahan saat mengambil data profil."}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={handleRetry}
                className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-4 text-xs font-medium text-[#111111] hover:bg-[#F5F5F3]"
              >
                <RefreshIcon className="h-3.5 w-3.5" />
                <span>Coba Lagi</span>
              </button>
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex h-9 items-center rounded-[6px] px-3 text-xs font-medium text-[#6B6A66] hover:text-[#111111]"
              >
                Kembali
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Preview notice for self */}
            {profile.isSelf ? (
              <div
                role="status"
                className="flex flex-col justify-between gap-3 rounded-[10px] border border-[#E6E5E0] border-l-[3px] border-l-[#1B2A59] bg-[#FFFFFF] px-5 py-3.5 sm:flex-row sm:items-center"
              >
                <p className="text-xs text-[#2F3437]">
                  <span className="font-semibold text-[#111111]">
                    Anda sedang melihat pratinjau profil publik Anda.
                  </span>{" "}
                  {profile.isVisibleInDirectory === false
                    ? "Saat ini profil Anda disembunyikan dari pencarian direktori."
                    : "Informasi yang tampil di sini mengikuti pengaturan privasi Anda."}
                </p>
                <Link
                  href="/profil"
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 self-start rounded-[6px] border border-[#E6E5E0] bg-[#FBFBFA] px-3 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F5F5F3] sm:self-auto"
                >
                  <EditIcon className="h-3.5 w-3.5" />
                  <span>Edit Profil Saya</span>
                </Link>
              </div>
            ) : null}

            {/* Top Hero Card */}
            <ProfileHeaderCard
              profile={profile}
              onMediaChange={(media) =>
                setProfile((prev) => (prev ? { ...prev, ...media } : prev))
              }
            />

            {/* Two-column editorial grid */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
              {/* Main column */}
              <div className="min-w-0 space-y-6 lg:col-span-8">
                {profile.bio ? (
                  <section
                    aria-label="Tentang"
                    className="bento-card rounded-[12px] p-6"
                  >
                    <h2 className="border-b border-[#E6E5E0] pb-4 font-sans text-[17px] font-semibold tracking-[-0.015em] text-[#111111]">
                      Tentang
                    </h2>
                    <p className="mt-4 min-w-0 whitespace-pre-line break-words [overflow-wrap:anywhere] text-sm leading-[1.7] text-[#2F3437]">
                      {profile.bio}
                    </p>
                  </section>
                ) : null}

                <ExperiencesSection
                  mode="view"
                  experiences={profile.experiences ?? []}
                />

                <CertificatesSection
                  mode="view"
                  certificates={profile.certificates ?? []}
                />

                <SkillsSection mode="view" skills={profile.skills ?? []} />

                <PublicActivityTabs
                  stats={
                    profile.stats ?? {
                      threadCount: profile.recentThreads?.length ?? 0,
                      jobCount: profile.recentJobs?.length ?? 0,
                      eventCount: profile.recentEvents?.length ?? 0,
                    }
                  }
                  threads={profile.recentThreads ?? []}
                  jobs={profile.recentJobs ?? []}
                  events={profile.recentEvents ?? []}
                />
              </div>

              {/* Right sidebar */}
              <aside className="min-w-0 space-y-6 lg:col-span-4">
                <SocialLinksSection
                  mode="view"
                  links={profile.socialLinks ?? []}
                  fallbackLinkedinUrl={profile.linkedinUrl}
                />

                <section
                  aria-label="Informasi akademik dan kontak"
                  className="bento-card rounded-[12px] p-6"
                >
                  <h2 className="border-b border-[#E6E5E0] pb-4 font-sans text-[17px] font-semibold tracking-[-0.015em] text-[#111111]">
                    Informasi Akademik &amp; Kontak
                  </h2>

                  <dl className="mt-4 space-y-3 text-xs">
                    <div>
                      <dt className="font-mono text-[10px] uppercase tracking-wider text-[#6B6A66]">
                        Universitas
                      </dt>
                      <dd className="mt-0.5 min-w-0 break-words font-medium text-[#111111]">
                        {profile.university}
                      </dd>
                    </div>

                    <div>
                      <dt className="font-mono text-[10px] uppercase tracking-wider text-[#6B6A66]">
                        Fakultas
                      </dt>
                      <dd className="mt-0.5 min-w-0 break-words font-medium text-[#111111]">
                        {profile.faculty}
                      </dd>
                    </div>

                    <div>
                      <dt className="font-mono text-[10px] uppercase tracking-wider text-[#6B6A66]">
                        Program Studi
                      </dt>
                      <dd className="mt-0.5 min-w-0 break-words font-medium text-[#111111]">
                        {profile.studyProgram}
                      </dd>
                    </div>

                    {profile.concentration ? (
                      <div>
                        <dt className="font-mono text-[10px] uppercase tracking-wider text-[#6B6A66]">
                          Konsentrasi
                        </dt>
                        <dd className="mt-0.5 min-w-0 break-words font-medium text-[#111111]">
                          {profile.concentration}
                        </dd>
                      </div>
                    ) : null}

                    <div className="grid grid-cols-2 gap-3 border-t border-[#E6E5E0] pt-3">
                      <div>
                        <dt className="font-mono text-[10px] uppercase tracking-wider text-[#6B6A66]">
                          Angkatan
                        </dt>
                        <dd className="mt-0.5 font-mono font-medium text-[#111111]">
                          {profile.cohortYear}
                        </dd>
                      </div>

                      {profile.graduationYear ? (
                        <div>
                          <dt className="font-mono text-[10px] uppercase tracking-wider text-[#6B6A66]">
                            Tahun Lulus
                          </dt>
                          <dd className="mt-0.5 font-mono font-medium text-[#111111]">
                            {profile.graduationYear}
                          </dd>
                        </div>
                      ) : null}
                    </div>

                    <div>
                      <dt className="font-mono text-[10px] uppercase tracking-wider text-[#6B6A66]">
                        Status Akademik
                      </dt>
                      <dd className="mt-0.5 font-medium text-[#111111]">
                        {getAcademicStatusLabel(profile.academicStatus)}
                      </dd>
                    </div>

                    {profile.email || profile.phone ? (
                      <div className="space-y-3 border-t border-[#E6E5E0] pt-3">
                        {profile.email ? (
                          <div>
                            <dt className="font-mono text-[10px] uppercase tracking-wider text-[#6B6A66]">
                              Email
                            </dt>
                            <dd className="mt-0.5 min-w-0 break-all font-mono text-[11px] text-[#111111]">
                              <a
                                href={`mailto:${profile.email}`}
                                className="hover:underline hover:underline-offset-4"
                              >
                                {profile.email}
                              </a>
                            </dd>
                          </div>
                        ) : null}
                        {profile.phone ? (
                          <div>
                            <dt className="font-mono text-[10px] uppercase tracking-wider text-[#6B6A66]">
                              Telepon
                            </dt>
                            <dd className="mt-0.5 min-w-0 break-all font-mono text-[11px] text-[#111111]">
                              <a
                                href={`tel:${profile.phone}`}
                                className="hover:underline hover:underline-offset-4"
                              >
                                {profile.phone}
                              </a>
                            </dd>
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </dl>
                </section>
              </aside>
            </div>
          </div>
        )}
      </main>

      <PageFooter />
    </div>
  );
}
