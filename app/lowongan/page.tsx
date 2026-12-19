"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ADMIN_CONTROL_CLASS,
  AdminSelect,
  AdminStatusDot,
} from "@/components/admin/admin-ui";
import {
  BriefcaseIcon,
  CloseIcon,
  CommentIcon,
  ExternalLinkIcon,
  MapPinIcon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
  TrashIcon,
} from "@/components/home/forum-icons";
import { PageFooter } from "@/components/home/page-footer";
import { TopNavbar } from "@/components/home/top-navbar";
import { useToast } from "@/components/ui/toast-provider";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import {
  formatRelativeTime,
  getErrorMessage,
  getModerationStatusMeta,
  unwrapItems,
} from "@/lib/formatters";
import type { JobPosting } from "@/types/forum";

const WORK_MODES = ["Semua", "Hibrida", "Penuh Waktu", "Remote", "Magang"] as const;

export default function LowonganPage() {
  const { user, canAccessCommunity, hasPermission } = useAuth();
  const toast = useToast();
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [workMode, setWorkMode] = useState<string>("Semua");
  const [onlyMine, setOnlyMine] = useState(false);

  const [jobs, setJobs] = useState<JobPosting[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [roleTitle, setRoleTitle] = useState("");
  const [company, setCompany] = useState("");
  const [formWorkMode, setFormWorkMode] = useState("Hibrida");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [applicationUrl, setApplicationUrl] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 280);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!canAccessCommunity) return;
    let cancelled = false;
    const params = new URLSearchParams();
    if (debouncedSearch) params.set("search", debouncedSearch);
    if (workMode && workMode !== "Semua") params.set("workMode", workMode);
    if (onlyMine) params.set("mine", "true");
    const query = params.toString();

    apiFetch<JobPosting[] | { items?: JobPosting[] }>(
      query ? `/api/jobs?${query}` : "/api/jobs",
    )
      .then((res) => {
        if (cancelled) return;
        setJobs(unwrapItems<JobPosting>(res, ["jobs"]));
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(getErrorMessage(err, "Gagal memuat daftar lowongan."));
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [canAccessCommunity, debouncedSearch, workMode, onlyMine, reloadTick]);

  const reloadJobs = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadTick((n) => n + 1);
  }, []);

  async function handleCreateJob(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (roleTitle.trim().length < 3) {
      setFormError("Nama posisi wajib diisi (minimal 3 karakter).");
      return;
    }
    if (company.trim().length < 2) {
      setFormError("Nama perusahaan wajib diisi.");
      return;
    }
    if (location.trim().length < 2) {
      setFormError("Lokasi kerja wajib diisi.");
      return;
    }
    if (description.trim().length < 20) {
      setFormError("Deskripsi pekerjaan minimal 20 karakter.");
      return;
    }

    setIsSubmitting(true);
    setFormError(null);
    try {
      const res = await apiFetch<JobPosting | { job: JobPosting }>("/api/jobs", {
        method: "POST",
        body: JSON.stringify({
          roleTitle: roleTitle.trim(),
          company: company.trim(),
          workMode: formWorkMode,
          location: location.trim(),
          description: description.trim(),
          applicationUrl: applicationUrl.trim() || undefined,
        }),
      });
      const created =
        res && typeof res === "object" && "job" in res
          ? res.job
          : (res as JobPosting);

      setJobs((prev) => [created, ...prev]);
      if (created?.moderationStatus === "PENDING") {
        setOnlyMine(true);
        toast.info(
          "Lowongan dikirim untuk moderasi",
          "Kiriman Anda menunggu persetujuan admin sebelum tayang ke publik.",
        );
      } else {
        toast.success(
          "Lowongan diterbitkan",
          `${created?.roleTitle || roleTitle.trim()} di ${created?.company || company.trim()} telah dipublikasikan.`,
        );
      }
      setRoleTitle("");
      setCompany("");
      setFormWorkMode("Hibrida");
      setLocation("");
      setDescription("");
      setApplicationUrl("");
      setModalOpen(false);
    } catch (err) {
      const message = getErrorMessage(err, "Gagal menerbitkan lowongan.");
      setFormError(message);
      toast.error("Gagal menerbitkan lowongan", message);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDeleteJob(jobId: string) {
    setDeletingId(jobId);
    try {
      await apiFetch(`/api/jobs/${jobId}`, { method: "DELETE" });
      setJobs((prev) => prev.filter((item) => item.id !== jobId));
      toast.success("Lowongan dihapus", "Lowongan kerja telah dihapus.");
    } catch (err) {
      const message = getErrorMessage(err, "Gagal menghapus lowongan.");
      setError(message);
      toast.error("Gagal menghapus lowongan", message);
    } finally {
      setDeletingId(null);
    }
  }

  const canManageContent = hasPermission("content.manage");
  const canCreateJob = hasPermission("jobs.create") || canManageContent;

  return (
    <div className="min-h-screen bg-[#FBFBFA] text-[#111111]">
      <TopNavbar activeNav="lowongan" />

      <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-12">
        <section className="flex flex-col justify-between gap-6 border-b border-[#E6E5E0] pb-7 md:flex-row md:items-end">
          <div>
            <h1 className="font-sans text-[26px] font-semibold leading-[1.2] tracking-[-0.025em] text-[#111111] sm:text-[32px]">
              Lowongan &amp; Peluang Magang
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-[1.65] text-[#6B6A66]">
              Rujukan posisi terbuka, kesempatan magang, dan kontak perekrutan
              langsung dari alumni Sistem Informasi Universitas Widyatama.
            </p>
          </div>
          {canCreateJob ? (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex h-10 shrink-0 items-center gap-2 self-start rounded-[6px] bg-[#111111] px-4 text-sm font-medium text-[#FFFFFF] transition-colors hover:bg-[#2F3437] md:self-auto"
            >
              <PlusIcon className="h-4 w-4" />
              <span>Bagikan Lowongan</span>
            </button>
          ) : (
            <span className="inline-flex shrink-0 items-center rounded-[6px] border border-[#E6E5E0] bg-[#F5F5F3] px-3.5 py-2 text-xs text-[#6B6A66]">
              Berbagi lowongan dibatasi pada akun Anda
            </span>
          )}
        </section>

        {/* Filter Bar */}
        <section className="mt-7 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="tablist"
              aria-label="Filter mode kerja"
              className="flex flex-wrap items-center gap-1.5"
            >
              {WORK_MODES.map((mode) => {
                const selected = workMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setWorkMode(mode)}
                    className={`whitespace-nowrap rounded-[6px] border px-3 py-1.5 text-xs font-medium transition-colors ${
                      selected
                        ? "border-[#111111] bg-[#111111] text-[#FFFFFF]"
                        : "border-[#E6E5E0] bg-[#FFFFFF] text-[#5C5C58] hover:border-[#D4D3CE] hover:text-[#111111]"
                    }`}
                  >
                    {mode}
                  </button>
                );
              })}
            </div>
            {user ? (
              <button
                type="button"
                aria-pressed={onlyMine}
                onClick={() => {
                  setIsLoading(true);
                  setOnlyMine((prev) => !prev);
                }}
                className={`whitespace-nowrap rounded-[6px] border px-3 py-1.5 text-xs font-medium transition-colors ${
                  onlyMine
                    ? "border-[#1B2A59]/30 bg-[#1B2A59]/[0.06] text-[#1B2A59]"
                    : "border-[#E6E5E0] bg-[#FFFFFF] text-[#5C5C58] hover:text-[#111111]"
                }`}
              >
                Kiriman Saya
              </button>
            ) : null}
          </div>

          <div className="relative w-full sm:w-72">
            <label htmlFor="jobs-search" className="sr-only">
              Cari lowongan berdasarkan posisi atau perusahaan
            </label>
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B6A66]" />
            <input
              id="jobs-search"
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari posisi, perusahaan, lokasi..."
              className={`${ADMIN_CONTROL_CLASS} w-full pl-9 placeholder:text-[#6B6A66]/80`}
            />
          </div>
        </section>

        {/* Jobs List */}
        <section aria-label="Daftar lowongan" className="mt-8">
          {isLoading ? (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="h-52 animate-pulse rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF] p-6"
                />
              ))}
            </div>
          ) : error ? (
            <div className="bento-card rounded-[10px] p-10 text-center">
              <p className="font-sans text-[18px] font-semibold tracking-[-0.015em] text-[#111111]">
                Gagal memuat lowongan
              </p>
              <p className="mt-2 text-sm text-[#6B6A66]">{error}</p>
              <button
                type="button"
                onClick={reloadJobs}
                className="mt-5 inline-flex items-center gap-1.5 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-[#111111] hover:bg-[#F5F5F3]"
              >
                <RefreshIcon className="h-3.5 w-3.5" />
                <span>Muat Ulang</span>
              </button>
            </div>
          ) : jobs.length === 0 ? (
            <div className="bento-card rounded-[10px] p-12 text-center">
              <BriefcaseIcon className="mx-auto h-7 w-7 text-[#6B6A66]" />
              <p className="mt-3 font-sans text-[18px] font-semibold tracking-[-0.015em] text-[#111111]">
                Belum ada lowongan yang sesuai
              </p>
              <p className="mt-1.5 text-sm text-[#6B6A66]">
                Coba ubah filter mode kerja atau bagikan informasi peluang karir
                dari tim Anda.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {jobs.map((job) => {
                const canDelete = Boolean(
                  user && (user.id === job.referrerId || canManageContent),
                );
                const moderationMeta =
                  job.moderationStatus && job.moderationStatus !== "APPROVED"
                    ? getModerationStatusMeta(job.moderationStatus)
                    : null;

                return (
                  <article
                    key={job.id}
                    className="bento-card flex flex-col justify-between rounded-[10px] p-6 sm:p-7"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="whitespace-nowrap rounded-[4px] bg-[#F5F5F3] px-2 py-0.5 text-[11px] font-medium text-[#5C5C58]">
                            {job.workMode}
                          </span>
                          {moderationMeta ? (
                            <AdminStatusDot
                              label={moderationMeta.label}
                              dotClass={moderationMeta.dotClass}
                            />
                          ) : null}
                        </div>
                        <time
                          dateTime={job.createdAt}
                          className="font-mono text-[11px] text-[#6B6A66]"
                        >
                          {formatRelativeTime(job.createdAt)}
                        </time>
                      </div>

                      <Link href={`/lowongan/${job.id}`} className="group block">
                        <h2 className="mt-3 min-w-0 break-words [overflow-wrap:anywhere] font-sans text-[18px] font-semibold leading-[1.3] tracking-[-0.02em] text-[#111111] transition-colors group-hover:text-[#1B2A59]">
                          {job.roleTitle}
                        </h2>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[#2F3437]">
                          <span className="min-w-0 break-words [overflow-wrap:anywhere] font-semibold">
                            {job.company}
                          </span>
                          <span className="text-[#6B6A66]">&middot;</span>
                          <span className="inline-flex min-w-0 items-center gap-1 text-[#6B6A66]">
                            <MapPinIcon className="h-3.5 w-3.5 shrink-0" />
                            <span className="break-words [overflow-wrap:anywhere]">
                              {job.location}
                            </span>
                          </span>
                        </div>

                        <p className="mt-3.5 line-clamp-3 min-w-0 break-words [overflow-wrap:anywhere] whitespace-pre-line text-sm leading-[1.65] text-[#2F3437]">
                          {job.description}
                        </p>
                      </Link>

                      {job.moderationNote ? (
                        <p className="mt-3 break-words [overflow-wrap:anywhere] rounded-[6px] border border-[#E6E5E0] bg-[#FBFBFA] px-3 py-2 text-xs text-[#6B6A66]">
                          Catatan moderator: {job.moderationNote}
                        </p>
                      ) : null}
                    </div>

                    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E6E5E0] pt-4">
                      <div className="min-w-0 break-words font-mono text-[11px] text-[#6B6A66]">
                        {job.referrer ? (
                          <span>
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
                          </span>
                        ) : (
                          <span>Rujukan Alumni SI</span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/lowongan/${job.id}`}
                          className="inline-flex items-center gap-1 rounded-[6px] border border-[#E6E5E0] bg-[#FBFBFA] px-2.5 py-1.5 font-mono text-xs tabular-nums text-[#5C5C58] transition-colors hover:border-[#D4D3CE] hover:text-[#111111]"
                        >
                          <CommentIcon className="h-3.5 w-3.5" />
                          <span>{job.commentCount ?? 0}</span>
                        </Link>

                        <Link
                          href={`/masukan?targetType=JOB&targetId=${encodeURIComponent(job.id)}&subject=${encodeURIComponent(`Laporan lowongan: ${job.roleTitle} - ${job.company}`)}`}
                          className="rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-2.5 py-1.5 text-xs text-[#6B6A66] transition-colors hover:bg-[#F5F5F3] hover:text-[#111111]"
                        >
                          Laporkan
                        </Link>

                        {job.applicationUrl ? (
                          <a
                            href={job.applicationUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#111111] px-3 py-1.5 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#2F3437]"
                          >
                            <span>Lamar</span>
                            <ExternalLinkIcon className="h-3 w-3" />
                          </a>
                        ) : null}

                        {canDelete ? (
                          <button
                            type="button"
                            disabled={deletingId === job.id}
                            onClick={() => void handleDeleteJob(job.id)}
                            aria-label={`Hapus lowongan ${job.roleTitle}`}
                            className="inline-flex items-center gap-1 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-2.5 py-1.5 text-xs text-[#9F2F2D] transition-colors hover:bg-[#FDEBEC] disabled:opacity-50"
                          >
                            <TrashIcon className="h-3.5 w-3.5" />
                            <span>Hapus</span>
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <PageFooter />

      {/* Share Job Modal */}
      {modalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-job-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/25 p-4 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isSubmitting) setModalOpen(false);
          }}
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-[12px] border border-[#E6E5E0] bg-[#FFFFFF] p-6 shadow-[0_2px_8px_rgba(0,0,0,0.04)] sm:p-8">
            <div className="flex items-start justify-between gap-4 border-b border-[#E6E5E0] pb-4">
              <div>
                <h2
                  id="share-job-title"
                  className="font-sans text-[18px] font-semibold tracking-[-0.015em] text-[#111111]"
                >
                  Bagikan Lowongan
                </h2>
                <p className="mt-1 text-xs text-[#6B6A66]">
                  Bagikan informasi posisi terbuka atau peluang magang untuk
                  rekan alumni dan mahasiswa SI.
                </p>
              </div>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setModalOpen(false)}
                aria-label="Tutup form bagikan lowongan"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border border-[#E6E5E0] text-[#6B6A66] hover:bg-[#F5F5F3] hover:text-[#111111]"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => void handleCreateJob(e)}
              noValidate
              className="mt-5 space-y-4"
            >
              {formError ? (
                <div
                  role="alert"
                  className="rounded-[8px] border border-[#9F2F2D]/15 bg-[#FDEBEC] px-3.5 py-2.5 text-xs text-[#9F2F2D]"
                >
                  {formError}
                </div>
              ) : null}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="job-role"
                    className="block text-xs font-medium text-[#111111]"
                  >
                    Nama Posisi
                  </label>
                  <input
                    id="job-role"
                    type="text"
                    value={roleTitle}
                    onChange={(e) => setRoleTitle(e.target.value)}
                    placeholder="Contoh: Analytics Engineer"
                    className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="job-company"
                    className="block text-xs font-medium text-[#111111]"
                  >
                    Perusahaan
                  </label>
                  <input
                    id="job-company"
                    type="text"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="Contoh: Bank Jago"
                    className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="job-mode"
                    className="block text-xs font-medium text-[#111111]"
                  >
                    Mode Kerja
                  </label>
                  <AdminSelect
                    id="job-mode"
                    value={formWorkMode}
                    onChange={(e) => setFormWorkMode(e.target.value)}
                    className="mt-1.5"
                  >
                    <option value="Hibrida">Hibrida</option>
                    <option value="Penuh Waktu">Penuh Waktu</option>
                    <option value="Remote">Remote</option>
                    <option value="Magang">Magang</option>
                  </AdminSelect>
                </div>

                <div>
                  <label
                    htmlFor="job-location"
                    className="block text-xs font-medium text-[#111111]"
                  >
                    Lokasi
                  </label>
                  <input
                    id="job-location"
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Contoh: Bandung / Jakarta Selatan"
                    className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="job-url"
                  className="block text-xs font-medium text-[#111111]"
                >
                  Tautan Pendaftaran (Opsional)
                </label>
                <input
                  id="job-url"
                  type="url"
                  value={applicationUrl}
                  onChange={(e) => setApplicationUrl(e.target.value)}
                  placeholder="https://karir.perusahaan.co.id/posisi"
                  className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="job-desc"
                  className="block text-xs font-medium text-[#111111]"
                >
                  Ringkasan &amp; Kualifikasi
                </label>
                <textarea
                  id="job-desc"
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Jelaskan ruang lingkup peran, kualifikasi utama, dan mekanisme rujukan alumni..."
                  className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-sm leading-relaxed text-[#111111] focus:border-[#111111] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-[#EAEAEA] pt-4">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setModalOpen(false)}
                  className="rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-[#2F3437] hover:bg-[#F7F6F3]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-[6px] bg-[#111111] px-4 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#333333] disabled:opacity-60"
                >
                  {isSubmitting ? "Menyimpan..." : "Terbitkan Lowongan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
