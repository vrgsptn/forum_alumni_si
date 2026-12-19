"use client";

import { useState } from "react";
import { AdminSelect } from "@/components/admin/admin-ui";
import {
  BriefcaseIcon,
  EditIcon,
  MapPinIcon,
  PlusIcon,
  TrashIcon,
} from "@/components/home/forum-icons";
import { useToast } from "@/components/ui/toast-provider";
import { apiFetch } from "@/lib/api";
import { getErrorMessage } from "@/lib/formatters";
import {
  EMPLOYMENT_TYPE_OPTIONS,
  formatExperienceDuration,
  formatMonthYearId,
  monthInputToIso,
  toMonthInputValue,
} from "@/lib/profile";
import type { UserExperience } from "@/types/forum";

const MAX_EXPERIENCES = 30;

interface ExperiencesSectionProps {
  mode: "edit" | "view";
  experiences: UserExperience[];
  onExperiencesChange?: (next: UserExperience[]) => void;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

interface ExpFormState {
  title: string;
  company: string;
  employmentType: string;
  location: string;
  startMonth: string;
  isCurrent: boolean;
  endMonth: string;
  description: string;
}

const EMPTY_FORM: ExpFormState = {
  title: "",
  company: "",
  employmentType: "Full-time",
  location: "",
  startMonth: "",
  isCurrent: false,
  endMonth: "",
  description: "",
};

function extractExperience(payload: unknown): UserExperience | null {
  if (!payload || typeof payload !== "object") return null;
  const record = payload as Record<string, unknown>;
  if (
    "experience" in record &&
    record.experience &&
    typeof record.experience === "object"
  ) {
    return record.experience as UserExperience;
  }
  if ("item" in record && record.item && typeof record.item === "object") {
    return record.item as UserExperience;
  }
  if ("id" in record && "title" in record && "company" in record) {
    return payload as UserExperience;
  }
  return null;
}

function sortExperiences(items: UserExperience[]): UserExperience[] {
  return [...items].sort((a, b) => {
    if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
    return (b.startDate || "").localeCompare(a.startDate || "");
  });
}

export function ExperiencesSection({
  mode,
  experiences,
  onExperiencesChange,
  isLoading = false,
  error = null,
  onRetry,
}: ExperiencesSectionProps) {
  const toast = useToast();
  const isEdit = mode === "edit";
  const sorted = sortExperiences(experiences);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ExpFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const isAtLimit = sorted.length >= MAX_EXPERIENCES;

  function openNewForm() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setFormOpen(true);
    setConfirmDeleteId(null);
  }

  function openEditForm(exp: UserExperience) {
    setEditingId(exp.id);
    setForm({
      title: exp.title ?? "",
      company: exp.company ?? "",
      employmentType: exp.employmentType ?? "",
      location: exp.location ?? "",
      startMonth: toMonthInputValue(exp.startDate),
      isCurrent: Boolean(exp.isCurrent),
      endMonth: toMonthInputValue(exp.endDate),
      description: exp.description ?? "",
    });
    setFormError(null);
    setFormOpen(true);
    setConfirmDeleteId(null);
  }

  function closeForm() {
    setFormOpen(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError(null);
  }

  async function submitForm(keepOpenForAnother: boolean) {
    if (!onExperiencesChange) return;

    if (!editingId && isAtLimit) {
      setFormError(`Maksimal ${MAX_EXPERIENCES} riwayat pengalaman.`);
      return;
    }

    const title = form.title.trim();
    const company = form.company.trim();
    if (title.length < 2) {
      setFormError("Jabatan / posisi minimal 2 karakter.");
      return;
    }
    if (company.length < 2) {
      setFormError("Nama perusahaan / organisasi minimal 2 karakter.");
      return;
    }
    const startDate = monthInputToIso(form.startMonth);
    if (!startDate) {
      setFormError("Bulan & tahun mulai wajib diisi.");
      return;
    }
    if (!form.isCurrent && form.endMonth && form.endMonth < form.startMonth) {
      setFormError("Bulan selesai tidak boleh lebih awal dari bulan mulai.");
      return;
    }

    const payload = {
      title,
      company,
      employmentType: form.employmentType.trim() || null,
      location: form.location.trim() || null,
      startDate,
      endDate: form.isCurrent ? null : monthInputToIso(form.endMonth),
      isCurrent: form.isCurrent,
      description: form.description.trim() || null,
    };

    setSaving(true);
    setFormError(null);
    try {
      if (editingId) {
        const res = await apiFetch<
          UserExperience | { experience: UserExperience }
        >(`/api/users/me/experiences/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        const updated = extractExperience(res);
        onExperiencesChange(
          sortExperiences(
            experiences.map((item) =>
              item.id === editingId
                ? updated ?? { ...item, ...payload }
                : item,
            ),
          ),
        );
        toast.success(
          "Pengalaman diperbarui",
          `${title} di ${company} telah disimpan.`,
        );
        closeForm();
      } else {
        const res = await apiFetch<
          UserExperience | { experience: UserExperience }
        >("/api/users/me/experiences", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        const created = extractExperience(res);
        if (created) {
          onExperiencesChange(sortExperiences([created, ...experiences]));
        }
        toast.success(
          "Pengalaman ditambahkan",
          `${title} di ${company} telah disimpan.`,
        );
        if (keepOpenForAnother && experiences.length + 1 < MAX_EXPERIENCES) {
          setForm(EMPTY_FORM);
          setEditingId(null);
        } else {
          closeForm();
        }
      }
    } catch (err) {
      const message = getErrorMessage(err, "Gagal menyimpan pengalaman.");
      setFormError(message);
      toast.error("Gagal menyimpan pengalaman", message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(exp: UserExperience) {
    if (!onExperiencesChange) return;
    setDeletingId(exp.id);
    try {
      await apiFetch(`/api/users/me/experiences/${exp.id}`, {
        method: "DELETE",
      });
      onExperiencesChange(experiences.filter((item) => item.id !== exp.id));
      if (editingId === exp.id) {
        closeForm();
      }
      setConfirmDeleteId(null);
      toast.success(
        "Pengalaman dihapus",
        `${exp.title} di ${exp.company} telah dihapus.`,
      );
    } catch (err) {
      toast.error(
        "Gagal menghapus pengalaman",
        getErrorMessage(err, "Tidak dapat menghapus pengalaman saat ini."),
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section
      aria-label="Pengalaman"
      className="bento-card rounded-[12px] p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E6E5E0] pb-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-sans text-[17px] font-semibold tracking-[-0.015em] text-[#111111]">
              Pengalaman
            </h2>
            {isEdit ? (
              <span className="rounded-[5px] border border-[#E6E5E0] bg-[#F5F5F3] px-2 py-0.5 font-mono text-[10px] tabular-nums text-[#6B6A66]">
                {sorted.length} / {MAX_EXPERIENCES}
              </span>
            ) : null}
          </div>
          {isEdit ? (
            <p className="mt-1 text-xs text-[#6B6A66]">
              Bagikan perjalanan karir, magang, atau pengalaman organisasi Anda
              secara kronologis.
            </p>
          ) : null}
        </div>

        {isEdit && !isAtLimit && !formOpen ? (
          <button
            type="button"
            onClick={openNewForm}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F5F5F3]"
          >
            <PlusIcon className="h-3.5 w-3.5" />
            <span>Tambah Pengalaman</span>
          </button>
        ) : null}
      </div>

      {/* Add / Edit Form */}
      {isEdit && formOpen ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitForm(false);
          }}
          className="mt-4 space-y-4 rounded-[8px] border border-[#E6E5E0] bg-[#F9F9F8] p-4 sm:p-5"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-[#111111]">
              {editingId ? "Sunting Pengalaman" : "Tambah Pengalaman Baru"}
            </h3>
            <button
              type="button"
              onClick={closeForm}
              className="text-[11px] font-medium text-[#6B6A66] hover:text-[#111111]"
            >
              Batal
            </button>
          </div>

          {formError ? (
            <div
              role="alert"
              className="rounded-[6px] border border-[#9F2F2D]/20 bg-[#FDEBEC] px-3 py-2 text-xs text-[#9F2F2D]"
            >
              {formError}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="exp-title"
                className="block text-[11px] font-medium text-[#111111]"
              >
                Jabatan / Posisi <span className="text-[#9F2F2D]">*</span>
              </label>
              <input
                id="exp-title"
                type="text"
                maxLength={120}
                value={form.title}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, title: e.target.value }))
                }
                placeholder="Contoh: Senior System Analyst"
                className="mt-1 h-9 w-full rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 text-xs text-[#111111] placeholder:text-[#6B6A66]/70 focus:border-[#111111] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="exp-company"
                className="block text-[11px] font-medium text-[#111111]"
              >
                Perusahaan / Organisasi <span className="text-[#9F2F2D]">*</span>
              </label>
              <input
                id="exp-company"
                type="text"
                maxLength={120}
                value={form.company}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, company: e.target.value }))
                }
                placeholder="Contoh: PT Teknologi Nusantara"
                className="mt-1 h-9 w-full rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 text-xs text-[#111111] placeholder:text-[#6B6A66]/70 focus:border-[#111111] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="exp-type"
                className="block text-[11px] font-medium text-[#111111]"
              >
                Tipe Pekerjaan
              </label>
              <AdminSelect
                id="exp-type"
                value={form.employmentType}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    employmentType: e.target.value,
                  }))
                }
                className="mt-1"
              >
                <option value="">Pilih tipe (opsional)</option>
                {EMPLOYMENT_TYPE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </AdminSelect>
            </div>

            <div>
              <label
                htmlFor="exp-location"
                className="block text-[11px] font-medium text-[#111111]"
              >
                Lokasi (opsional)
              </label>
              <input
                id="exp-location"
                type="text"
                maxLength={100}
                value={form.location}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, location: e.target.value }))
                }
                placeholder="Contoh: Bandung · Hibrida"
                className="mt-1 h-9 w-full rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 text-xs text-[#111111] placeholder:text-[#6B6A66]/70 focus:border-[#111111] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="exp-start"
                className="block text-[11px] font-medium text-[#111111]"
              >
                Bulan / Tahun Mulai <span className="text-[#9F2F2D]">*</span>
              </label>
              <input
                id="exp-start"
                type="month"
                value={form.startMonth}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, startMonth: e.target.value }))
                }
                className="mt-1 h-9 w-full rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="exp-end"
                className="block text-[11px] font-medium text-[#111111]"
              >
                Bulan / Tahun Selesai
              </label>
              <input
                id="exp-end"
                type="month"
                disabled={form.isCurrent}
                value={form.isCurrent ? "" : form.endMonth}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, endMonth: e.target.value }))
                }
                className="mt-1 h-9 w-full rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 text-xs text-[#111111] focus:border-[#111111] focus:outline-none disabled:cursor-not-allowed disabled:bg-[#F5F5F3] disabled:text-[#6B6A66]"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-[#2F3437]">
            <input
              type="checkbox"
              checked={form.isCurrent}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  isCurrent: e.target.checked,
                  endMonth: e.target.checked ? "" : prev.endMonth,
                }))
              }
              className="h-4 w-4 rounded border-[#E6E5E0] accent-[#111111]"
            />
            <span>Saya masih bekerja di posisi ini</span>
          </label>

          <div>
            <label
              htmlFor="exp-desc"
              className="block text-[11px] font-medium text-[#111111]"
            >
              Deskripsi Tanggung Jawab / Pencapaian (opsional)
            </label>
            <textarea
              id="exp-desc"
              rows={3}
              maxLength={1200}
              value={form.description}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, description: e.target.value }))
              }
              placeholder="Ringkas peran utama, teknologi yang digunakan, atau dampak yang dicapai..."
              className="mt-1 w-full rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 py-2 text-xs leading-relaxed text-[#111111] placeholder:text-[#6B6A66]/70 focus:border-[#111111] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#E6E5E0] pt-3">
            <button
              type="button"
              onClick={closeForm}
              className="h-8 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 text-xs font-medium text-[#6B6A66] hover:bg-[#F5F5F3]"
            >
              Batal
            </button>
            {!editingId ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => void submitForm(true)}
                className="h-8 rounded-[6px] border border-[#111111] bg-[#FFFFFF] px-3 text-xs font-medium text-[#111111] hover:bg-[#F5F5F3] disabled:opacity-50"
              >
                Simpan &amp; Tambah Lain
              </button>
            ) : null}
            <button
              type="submit"
              disabled={saving}
              className="h-8 rounded-[6px] bg-[#111111] px-4 text-xs font-medium text-[#FFFFFF] hover:bg-[#333333] disabled:opacity-50"
            >
              {saving ? "Menyimpan..." : "Simpan"}
            </button>
          </div>
        </form>
      ) : null}

      {/* Timeline */}
      {isLoading ? (
        <div className="mt-4 space-y-3">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="h-24 animate-pulse rounded-[8px] border border-[#E6E5E0] bg-[#F5F5F3]"
            />
          ))}
        </div>
      ) : error ? (
        <div className="mt-4 rounded-[8px] border border-[#9F2F2D]/20 bg-[#FDEBEC] px-4 py-3 text-xs text-[#9F2F2D]">
          <p>{error}</p>
          {onRetry ? (
            <button
              type="button"
              onClick={onRetry}
              className="mt-2 font-medium underline underline-offset-4"
            >
              Coba Lagi
            </button>
          ) : null}
        </div>
      ) : sorted.length === 0 ? (
        <div className="mt-4 rounded-[8px] border border-dashed border-[#E6E5E0] bg-[#F9F9F8] px-5 py-7 text-center">
          <BriefcaseIcon className="mx-auto h-5 w-5 text-[#6B6A66]" />
          <p className="mt-2 text-xs font-medium text-[#111111]">
            Belum ada riwayat pengalaman
          </p>
          <p className="mt-1 text-[11px] text-[#6B6A66]">
            {isEdit
              ? "Klik tombol Tambah Pengalaman untuk menambahkan posisi kerja atau organisasi."
              : "Pemilik profil belum menambahkan riwayat pengalaman."}
          </p>
        </div>
      ) : (
        <ol className="mt-5 ml-2 space-y-6 border-l border-[#E6E5E0] pl-5">
          {sorted.map((exp) => {
            const startLabel = formatMonthYearId(exp.startDate);
            const endLabel = exp.isCurrent
              ? "Sekarang"
              : formatMonthYearId(exp.endDate);
            const duration = formatExperienceDuration(
              exp.startDate,
              exp.endDate,
              exp.isCurrent,
            );
            const periodParts: string[] = [];
            if (startLabel) {
              periodParts.push(
                endLabel ? `${startLabel} – ${endLabel}` : startLabel,
              );
            }
            if (duration) {
              periodParts.push(duration);
            }
            const isConfirming = isEdit && confirmDeleteId === exp.id;

            return (
              <li key={exp.id} className="relative">
                {/* Timeline dot */}
                <span
                  className={`absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--surface)] ${
                    exp.isCurrent ? "bg-[#111111]" : "bg-[#9CA3AF]"
                  }`}
                />

                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="min-w-0 break-words [overflow-wrap:anywhere] text-sm font-semibold text-[#111111]">
                      {exp.title}
                    </h3>
                    <p className="mt-0.5 min-w-0 break-words [overflow-wrap:anywhere] text-xs font-medium text-[#2F3437]">
                      {exp.company}
                      {exp.employmentType ? (
                        <span className="font-normal text-[#6B6A66]">
                          {" "}
                          &middot; {exp.employmentType}
                        </span>
                      ) : null}
                    </p>

                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#6B6A66]">
                      {periodParts.length > 0 ? (
                        <span>{periodParts.join(" · ")}</span>
                      ) : null}
                      {exp.location ? (
                        <span className="inline-flex items-center gap-1">
                          <MapPinIcon className="h-3 w-3 shrink-0" />
                          <span>{exp.location}</span>
                        </span>
                      ) : null}
                    </div>

                    {exp.description ? (
                      <p className="mt-2.5 min-w-0 whitespace-pre-line break-words [overflow-wrap:anywhere] text-xs leading-relaxed text-[#2F3437]">
                        {exp.description}
                      </p>
                    ) : null}
                  </div>

                  {isEdit ? (
                    <div className="flex shrink-0 items-center gap-1">
                      {isConfirming ? (
                        <>
                          <span className="mr-1 text-[11px] font-medium text-[#9F2F2D]">
                            Hapus?
                          </span>
                          <button
                            type="button"
                            disabled={deletingId === exp.id}
                            onClick={() => void handleDelete(exp)}
                            className="h-7 rounded-[5px] bg-[#9F2F2D] px-2.5 text-[11px] font-medium text-[#FFFFFF] hover:opacity-90 disabled:opacity-50"
                          >
                            {deletingId === exp.id ? "..." : "Ya"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="h-7 rounded-[5px] border border-[#E6E5E0] bg-[#FFFFFF] px-2.5 text-[11px] font-medium text-[#6B6A66] hover:bg-[#F5F5F3]"
                          >
                            Batal
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditForm(exp)}
                            title="Sunting pengalaman"
                            aria-label={`Sunting ${exp.title}`}
                            className="flex h-7 w-7 items-center justify-center rounded-[5px] border border-[#E6E5E0] bg-[#FFFFFF] text-[#6B6A66] transition-colors hover:bg-[#F5F5F3] hover:text-[#111111]"
                          >
                            <EditIcon className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(exp.id)}
                            title="Hapus pengalaman"
                            aria-label={`Hapus ${exp.title}`}
                            className="flex h-7 w-7 items-center justify-center rounded-[5px] border border-[#E6E5E0] bg-[#FFFFFF] text-[#6B6A66] transition-colors hover:bg-[#FDEBEC] hover:text-[#9F2F2D]"
                          >
                            <TrashIcon className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
