"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  CloseIcon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
  TrashIcon,
} from "@/components/home/forum-icons";
import { apiFetch, apiFetchEnvelope } from "@/lib/api";
import { getAcademicStatusLabel, getErrorMessage } from "@/lib/formatters";
import type {
  AcademicRegistryEntry,
  AcademicStatus,
  PaginationMeta,
} from "@/types/forum";

export function AcademicRegistryTab() {
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [entries, setEntries] = useState<AcademicRegistryEntry[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [nim, setNim] = useState("");
  const [fullName, setFullName] = useState("");
  const [university, setUniversity] = useState("Universitas Widyatama");
  const [studyProgram, setStudyProgram] = useState("Sistem Informasi");
  const [cohortYear, setCohortYear] = useState("2024");
  const [academicStatus, setAcademicStatus] =
    useState<AcademicStatus>("STUDENT");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 280);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    if (debouncedSearch) params.set("search", debouncedSearch);
    params.set("page", String(page));
    params.set("limit", "50");

    apiFetchEnvelope<{
      items: AcademicRegistryEntry[];
      meta?: PaginationMeta;
    }>(`/api/admin/registry?${params.toString()}`)
      .then((envelope) => {
        if (cancelled) return;
        setEntries(envelope.data?.items ?? []);
        setMeta(envelope.meta ?? envelope.data?.meta ?? null);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(getErrorMessage(err, "Gagal memuat data induk akademik."));
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, page, reloadTick]);

  const reloadRegistry = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadTick((n) => n + 1);
  }, []);

  async function handleCreateEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!/^\d{8,14}$/.test(nim.trim())) {
      setFormError("NIM harus terdiri dari 8 sampai 14 digit angka.");
      return;
    }
    if (fullName.trim().length < 2) {
      setFormError("Nama lengkap minimal 2 karakter.");
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      const created = await apiFetch<AcademicRegistryEntry>(
        "/api/admin/registry",
        {
          method: "POST",
          body: JSON.stringify({
            nim: nim.trim(),
            fullName: fullName.trim(),
            university: university.trim() || "Universitas Widyatama",
            studyProgram: studyProgram.trim() || "Sistem Informasi",
            cohortYear: Number(cohortYear),
            academicStatus,
          }),
        },
      );
      setEntries((prev) => [created, ...prev]);
      setNim("");
      setFullName("");
      setModalOpen(false);
    } catch (err) {
      setFormError(
        getErrorMessage(err, "Gagal menambahkan data induk akademik."),
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteEntry(id: string) {
    setDeletingId(id);
    try {
      await apiFetch(`/api/admin/registry/${id}`, { method: "DELETE" });
      setEntries((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(getErrorMessage(err, "Gagal menghapus entri data induk."));
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="space-y-5">
      <div className="flex flex-col justify-between gap-3 rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF] p-4 sm:flex-row sm:items-center sm:p-5">
        <div className="relative w-full sm:w-80">
          <label htmlFor="registry-search" className="sr-only">
            Cari NIM atau nama di data induk akademik
          </label>
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#787774]" />
          <input
            id="registry-search"
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Cari NIM atau nama di data induk..."
            className="w-full rounded-[6px] border border-[#EAEAEA] py-2 pl-9 pr-3 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
          />
        </div>

        <button
          type="button"
          onClick={() => {
            setFormError(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 self-start rounded-[6px] bg-[#111111] px-3.5 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#333333] sm:self-auto"
        >
          <PlusIcon className="h-3.5 w-3.5" />
          <span>Tambah Data Induk NIM</span>
        </button>
      </div>

      {isLoading ? (
        <div className="h-64 animate-pulse rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF]" />
      ) : error ? (
        <div className="bento-card rounded-[10px] p-8 text-center">
          <p className="text-sm text-[#111111]">{error}</p>
          <button
            type="button"
            onClick={reloadRegistry}
            className="mt-4 inline-flex items-center gap-1.5 rounded-[6px] border border-[#EAEAEA] px-4 py-2 text-xs font-medium text-[#111111] hover:bg-[#F7F6F3]"
          >
            <RefreshIcon className="h-3.5 w-3.5" />
            <span>Muat Ulang</span>
          </button>
        </div>
      ) : entries.length === 0 ? (
        <div className="bento-card rounded-[10px] p-10 text-center text-xs text-[#787774]">
          Belum ada data induk akademik yang tercatat.
        </div>
      ) : (
        <div className="overflow-hidden rounded-[10px] border border-[#EAEAEA] bg-[#FFFFFF]">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#EAEAEA] bg-[#F7F6F3] font-mono text-[10px] uppercase tracking-[0.06em] text-[#787774]">
                  <th className="px-4 py-3 font-medium">NIM</th>
                  <th className="px-4 py-3 font-medium">Nama Lengkap</th>
                  <th className="px-4 py-3 font-medium">Program Studi</th>
                  <th className="px-4 py-3 font-medium">Angkatan</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAEAEA]">
                {entries.map((entry) => (
                  <tr
                    key={entry.id}
                    className="transition-colors hover:bg-[#F9F9F8]"
                  >
                    <td className="px-4 py-3 font-mono text-[11px] font-semibold text-[#111111]">
                      {entry.nim}
                    </td>
                    <td className="px-4 py-3 text-[#111111]">
                      {entry.fullName}
                    </td>
                    <td className="px-4 py-3 text-[#787774]">
                      {entry.studyProgram} &middot; {entry.university}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-[#2F3437]">
                      {entry.cohortYear}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.04em] ${
                          entry.academicStatus === "STUDENT"
                            ? "bg-[#E1F3FE] text-[#1F6C9F]"
                            : "bg-[#EDF3EC] text-[#346538]"
                        }`}
                      >
                        {getAcademicStatusLabel(entry.academicStatus)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        disabled={deletingId === entry.id}
                        onClick={() => void handleDeleteEntry(entry.id)}
                        aria-label={`Hapus NIM ${entry.nim}`}
                        className="inline-flex items-center gap-1 rounded-[5px] border border-[#EAEAEA] px-2 py-1 text-[11px] text-[#9F2F2D] hover:bg-[#FDEBEC] disabled:opacity-50"
                      >
                        <TrashIcon className="h-3 w-3" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {meta && meta.totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-[#EAEAEA] px-4 py-3">
              <span className="font-mono text-[11px] text-[#787774]">
                Halaman {meta.page} dari {meta.totalPages} ({meta.total} entri)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={meta.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-[5px] border border-[#EAEAEA] px-2.5 py-1 text-xs font-medium text-[#111111] hover:bg-[#F7F6F3] disabled:opacity-40"
                >
                  Sebelumnya
                </button>
                <button
                  type="button"
                  disabled={meta.page >= meta.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-[5px] border border-[#EAEAEA] px-2.5 py-1 text-xs font-medium text-[#111111] hover:bg-[#F7F6F3] disabled:opacity-40"
                >
                  Berikutnya
                </button>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* Modal: Tambah Data Induk */}
      {modalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/25 p-4 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submitting) setModalOpen(false);
          }}
        >
          <div className="w-full max-w-lg rounded-[12px] border border-[#EAEAEA] bg-[#FFFFFF] p-6 shadow-[0_2px_8px_rgba(0,0,0,0.04)]">
            <div className="flex items-center justify-between border-b border-[#EAEAEA] pb-3.5">
              <h3 className="font-serif text-xl text-[#111111]">
                Tambah Data Induk Akademik
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#EAEAEA] text-[#787774] hover:bg-[#F7F6F3]"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => void handleCreateEntry(e)}
              className="mt-4 space-y-3.5"
            >
              {formError ? (
                <div
                  role="alert"
                  className="rounded-[8px] border border-[#9F2F2D]/15 bg-[#FDEBEC] px-3.5 py-2.5 text-xs text-[#9F2F2D]"
                >
                  {formError}
                </div>
              ) : null}

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#111111]">
                    NIM
                  </label>
                  <input
                    type="text"
                    value={nim}
                    onChange={(e) => setNim(e.target.value)}
                    placeholder="2406999001"
                    className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-xs focus:border-[#111111] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#111111]">
                    Angkatan
                  </label>
                  <input
                    type="number"
                    value={cohortYear}
                    onChange={(e) => setCohortYear(e.target.value)}
                    className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-xs focus:border-[#111111] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#111111]">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-xs focus:border-[#111111] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#111111]">
                    Universitas
                  </label>
                  <input
                    type="text"
                    value={university}
                    onChange={(e) => setUniversity(e.target.value)}
                    className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-xs focus:border-[#111111] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#111111]">
                    Program Studi
                  </label>
                  <input
                    type="text"
                    value={studyProgram}
                    onChange={(e) => setStudyProgram(e.target.value)}
                    className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-xs focus:border-[#111111] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#111111]">
                  Status Akademik
                </label>
                <select
                  value={academicStatus}
                  onChange={(e) =>
                    setAcademicStatus(e.target.value as AcademicStatus)
                  }
                  className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-xs focus:border-[#111111] focus:outline-none"
                >
                  <option value="STUDENT">Mahasiswa</option>
                  <option value="ALUMNI">Alumni</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 border-t border-[#EAEAEA] pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-[6px] border border-[#EAEAEA] px-4 py-2 text-xs font-medium text-[#2F3437] hover:bg-[#F7F6F3]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-[6px] bg-[#111111] px-4 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#333333] disabled:opacity-60"
                >
                  {submitting ? "Menyimpan..." : "Tambah ke Induk"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </section>
  );
}
