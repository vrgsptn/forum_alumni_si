"use client";

import { useState } from "react";
import {
  AwardIcon,
  EditIcon,
  ExternalLinkIcon,
  PlusIcon,
  TrashIcon,
} from "@/components/home/forum-icons";
import { useToast } from "@/components/ui/toast-provider";
import { apiFetch } from "@/lib/api";
import { getErrorMessage } from "@/lib/formatters";
import {
  formatMonthYearId,
  monthInputToIso,
  normalizeUrlForInput,
  toMonthInputValue,
} from "@/lib/profile";
import type { UserCertificate } from "@/types/forum";

const MAX_CERTIFICATES = 30;

interface CertificatesSectionProps {
  mode: "edit" | "view";
  certificates: UserCertificate[];
  onCertificatesChange?: (next: UserCertificate[]) => void;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

interface CertFormState {
  name: string;
  issuer: string;
  issueMonth: string;
  noExpiry: boolean;
  expiryMonth: string;
  credentialId: string;
  credentialUrl: string;
  description: string;
}

const EMPTY_FORM: CertFormState = {
  name: "",
  issuer: "",
  issueMonth: "",
  noExpiry: true,
  expiryMonth: "",
  credentialId: "",
  credentialUrl: "",
  description: "",
};

function extractCertificate(payload: unknown): UserCertificate | null {
  if (!payload || typeof payload !== "object") return null;
  const record = payload as Record<string, unknown>;
  if (
    "certificate" in record &&
    record.certificate &&
    typeof record.certificate === "object"
  ) {
    return record.certificate as UserCertificate;
  }
  if ("item" in record && record.item && typeof record.item === "object") {
    return record.item as UserCertificate;
  }
  if ("id" in record && "name" in record) {
    return payload as UserCertificate;
  }
  return null;
}

export function CertificatesSection({
  mode,
  certificates,
  onCertificatesChange,
  isLoading = false,
  error = null,
  onRetry,
}: CertificatesSectionProps) {
  const toast = useToast();
  const isEdit = mode === "edit";

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<CertFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const isAtLimit = certificates.length >= MAX_CERTIFICATES;

  function openNewForm() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setFormOpen(true);
    setConfirmDeleteId(null);
  }

  function openEditForm(cert: UserCertificate) {
    setEditingId(cert.id);
    setForm({
      name: cert.name ?? "",
      issuer: cert.issuer ?? "",
      issueMonth: toMonthInputValue(cert.issueDate),
      noExpiry: !cert.expiryDate,
      expiryMonth: toMonthInputValue(cert.expiryDate),
      credentialId: cert.credentialId ?? "",
      credentialUrl: cert.credentialUrl ?? "",
      description: cert.description ?? "",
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
    if (!onCertificatesChange) return;

    if (!editingId && isAtLimit) {
      setFormError(`Maksimal ${MAX_CERTIFICATES} sertifikat.`);
      return;
    }

    const name = form.name.trim();
    const issuer = form.issuer.trim();
    if (name.length < 2) {
      setFormError("Nama sertifikat minimal 2 karakter.");
      return;
    }
    if (issuer.length < 2) {
      setFormError("Penerbit sertifikat minimal 2 karakter.");
      return;
    }

    let normalizedCredUrl: string | null = null;
    if (form.credentialUrl.trim()) {
      const result = normalizeUrlForInput(form.credentialUrl);
      if (!result.url) {
        setFormError(result.error ?? "URL kredensial tidak valid.");
        return;
      }
      normalizedCredUrl = result.url;
    }

    if (
      !form.noExpiry &&
      form.issueMonth &&
      form.expiryMonth &&
      form.expiryMonth < form.issueMonth
    ) {
      setFormError("Tanggal kedaluwarsa tidak boleh sebelum tanggal terbit.");
      return;
    }

    const payload = {
      name,
      issuer,
      issueDate: monthInputToIso(form.issueMonth),
      expiryDate: form.noExpiry ? null : monthInputToIso(form.expiryMonth),
      credentialId: form.credentialId.trim() || null,
      credentialUrl: normalizedCredUrl,
      description: form.description.trim() || null,
    };

    setSaving(true);
    setFormError(null);
    try {
      if (editingId) {
        const res = await apiFetch<
          UserCertificate | { certificate: UserCertificate }
        >(`/api/users/me/certificates/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        const updated = extractCertificate(res);
        onCertificatesChange(
          certificates.map((item) =>
            item.id === editingId
              ? updated ?? { ...item, ...payload }
              : item,
          ),
        );
        toast.success("Sertifikat diperbarui", `${name} berhasil disimpan.`);
        closeForm();
      } else {
        const res = await apiFetch<
          UserCertificate | { certificate: UserCertificate }
        >("/api/users/me/certificates", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        const created = extractCertificate(res);
        if (created) {
          onCertificatesChange([created, ...certificates]);
        }
        toast.success("Sertifikat ditambahkan", `${name} telah disimpan.`);
        if (keepOpenForAnother && certificates.length + 1 < MAX_CERTIFICATES) {
          setForm(EMPTY_FORM);
          setEditingId(null);
        } else {
          closeForm();
        }
      }
    } catch (err) {
      const message = getErrorMessage(err, "Gagal menyimpan sertifikat.");
      setFormError(message);
      toast.error("Gagal menyimpan sertifikat", message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(cert: UserCertificate) {
    if (!onCertificatesChange) return;
    setDeletingId(cert.id);
    try {
      await apiFetch(`/api/users/me/certificates/${cert.id}`, {
        method: "DELETE",
      });
      onCertificatesChange(certificates.filter((item) => item.id !== cert.id));
      if (editingId === cert.id) {
        closeForm();
      }
      setConfirmDeleteId(null);
      toast.success("Sertifikat dihapus", `${cert.name} telah dihapus.`);
    } catch (err) {
      toast.error(
        "Gagal menghapus sertifikat",
        getErrorMessage(err, "Tidak dapat menghapus sertifikat saat ini."),
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section
      aria-label="Lisensi dan sertifikasi"
      className="bento-card rounded-[12px] p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E6E5E0] pb-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-sans text-[17px] font-semibold tracking-[-0.015em] text-[#111111]">
              Lisensi &amp; Sertifikasi
            </h2>
            {isEdit ? (
              <span className="rounded-[5px] border border-[#E6E5E0] bg-[#F5F5F3] px-2 py-0.5 font-mono text-[10px] tabular-nums text-[#6B6A66]">
                {certificates.length} / {MAX_CERTIFICATES}
              </span>
            ) : null}
          </div>
          {isEdit ? (
            <p className="mt-1 text-xs text-[#6B6A66]">
              Tampilkan sertifikasi profesional, pelatihan, atau lisensi yang
              memperkuat kredibilitas keahlian Anda.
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
            <span>Tambah Sertifikat</span>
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
              {editingId ? "Sunting Sertifikat" : "Tambah Sertifikat Baru"}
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
                htmlFor="cert-name"
                className="block text-[11px] font-medium text-[#111111]"
              >
                Nama Sertifikat <span className="text-[#9F2F2D]">*</span>
              </label>
              <input
                id="cert-name"
                type="text"
                maxLength={140}
                value={form.name}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, name: e.target.value }))
                }
                placeholder="Contoh: AWS Certified Cloud Practitioner"
                className="mt-1 h-9 w-full rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 text-xs text-[#111111] placeholder:text-[#6B6A66]/70 focus:border-[#111111] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="cert-issuer"
                className="block text-[11px] font-medium text-[#111111]"
              >
                Penerbit <span className="text-[#9F2F2D]">*</span>
              </label>
              <input
                id="cert-issuer"
                type="text"
                maxLength={120}
                value={form.issuer}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, issuer: e.target.value }))
                }
                placeholder="Contoh: Amazon Web Services"
                className="mt-1 h-9 w-full rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 text-xs text-[#111111] placeholder:text-[#6B6A66]/70 focus:border-[#111111] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="cert-issue-date"
                className="block text-[11px] font-medium text-[#111111]"
              >
                Bulan / Tahun Terbit
              </label>
              <input
                id="cert-issue-date"
                type="month"
                value={form.issueMonth}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, issueMonth: e.target.value }))
                }
                className="mt-1 h-9 w-full rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="cert-expiry-date"
                className="block text-[11px] font-medium text-[#111111]"
              >
                Bulan / Tahun Kedaluwarsa
              </label>
              <input
                id="cert-expiry-date"
                type="month"
                disabled={form.noExpiry}
                value={form.noExpiry ? "" : form.expiryMonth}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, expiryMonth: e.target.value }))
                }
                className="mt-1 h-9 w-full rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 text-xs text-[#111111] focus:border-[#111111] focus:outline-none disabled:cursor-not-allowed disabled:bg-[#F5F5F3] disabled:text-[#6B6A66]"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-[#2F3437]">
            <input
              type="checkbox"
              checked={form.noExpiry}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  noExpiry: e.target.checked,
                  expiryMonth: e.target.checked ? "" : prev.expiryMonth,
                }))
              }
              className="h-4 w-4 rounded border-[#E6E5E0] accent-[#111111]"
            />
            <span>Tidak memiliki tanggal kedaluwarsa</span>
          </label>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="cert-cred-id"
                className="block text-[11px] font-medium text-[#111111]"
              >
                ID Kredensial (opsional)
              </label>
              <input
                id="cert-cred-id"
                type="text"
                maxLength={120}
                value={form.credentialId}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, credentialId: e.target.value }))
                }
                placeholder="Contoh: CERT-2026-00123"
                className="mt-1 h-9 w-full rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 font-mono text-xs text-[#111111] placeholder:font-sans placeholder:text-[#6B6A66]/70 focus:border-[#111111] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="cert-cred-url"
                className="block text-[11px] font-medium text-[#111111]"
              >
                URL Kredensial (opsional)
              </label>
              <input
                id="cert-cred-url"
                type="text"
                value={form.credentialUrl}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    credentialUrl: e.target.value,
                  }))
                }
                placeholder="https://credential.net/..."
                className="mt-1 h-9 w-full rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 text-xs text-[#111111] placeholder:text-[#6B6A66]/70 focus:border-[#111111] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="cert-desc"
              className="block text-[11px] font-medium text-[#111111]"
            >
              Deskripsi Singkat (opsional)
            </label>
            <textarea
              id="cert-desc"
              rows={2}
              maxLength={600}
              value={form.description}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, description: e.target.value }))
              }
              placeholder="Cakupan kompetensi atau proyek akhir sertifikasi..."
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

      {/* List */}
      {isLoading ? (
        <div className="mt-4 space-y-3">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="h-20 animate-pulse rounded-[8px] border border-[#E6E5E0] bg-[#F5F5F3]"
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
      ) : certificates.length === 0 ? (
        <div className="mt-4 rounded-[8px] border border-dashed border-[#E6E5E0] bg-[#F9F9F8] px-5 py-7 text-center">
          <AwardIcon className="mx-auto h-5 w-5 text-[#6B6A66]" />
          <p className="mt-2 text-xs font-medium text-[#111111]">
            Belum ada lisensi atau sertifikasi
          </p>
          <p className="mt-1 text-[11px] text-[#6B6A66]">
            {isEdit
              ? "Klik tombol Tambah Sertifikat untuk menampilkan pencapaian Anda."
              : "Pemilik profil belum menambahkan sertifikasi."}
          </p>
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-[#E6E5E0]">
          {certificates.map((cert) => {
            const issueLabel = formatMonthYearId(cert.issueDate);
            const expiryLabel = formatMonthYearId(cert.expiryDate);
            const dateMeta = issueLabel
              ? expiryLabel
                ? `Terbit ${issueLabel} · Berlaku s.d. ${expiryLabel}`
                : `Terbit ${issueLabel} · Tidak Kedaluwarsa`
              : expiryLabel
                ? `Berlaku s.d. ${expiryLabel}`
                : null;
            const isConfirming = isEdit && confirmDeleteId === cert.id;

            return (
              <li key={cert.id} className="py-4 first:pt-1 last:pb-1">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-1 items-start gap-3.5">
                    <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] border border-[#E6E5E0] bg-[#F5F5F3] text-[#111111]">
                      <AwardIcon className="h-5 w-5" />
                    </span>

                    <div className="min-w-0 flex-1">
                      <h3 className="min-w-0 break-words [overflow-wrap:anywhere] text-sm font-semibold text-[#111111]">
                        {cert.name}
                      </h3>
                      <p className="mt-0.5 min-w-0 break-words [overflow-wrap:anywhere] text-xs font-medium text-[#2F3437]">
                        {cert.issuer}
                      </p>

                      {dateMeta ? (
                        <p className="mt-1 text-[11px] text-[#6B6A66]">
                          {dateMeta}
                        </p>
                      ) : null}

                      {cert.credentialId ? (
                        <p className="mt-1 min-w-0 break-all font-mono text-[11px] text-[#6B6A66]">
                          ID Kredensial: {cert.credentialId}
                        </p>
                      ) : null}

                      {cert.description ? (
                        <p className="mt-2 min-w-0 whitespace-pre-line break-words [overflow-wrap:anywhere] text-xs leading-relaxed text-[#2F3437]">
                          {cert.description}
                        </p>
                      ) : null}

                      {cert.credentialUrl ? (
                        <a
                          href={cert.credentialUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-2.5 inline-flex items-center gap-1.5 rounded-[6px] border border-[#E6E5E0] bg-[#FBFBFA] px-3 py-1.5 text-[11px] font-medium text-[#111111] transition-colors hover:border-[#111111] hover:bg-[#F5F5F3]"
                        >
                          <span>Lihat Kredensial</span>
                          <ExternalLinkIcon className="h-3 w-3 text-[#6B6A66]" />
                        </a>
                      ) : null}
                    </div>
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
                            disabled={deletingId === cert.id}
                            onClick={() => void handleDelete(cert)}
                            className="h-7 rounded-[5px] bg-[#9F2F2D] px-2.5 text-[11px] font-medium text-[#FFFFFF] hover:opacity-90 disabled:opacity-50"
                          >
                            {deletingId === cert.id ? "..." : "Ya"}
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
                            onClick={() => openEditForm(cert)}
                            title="Sunting sertifikat"
                            aria-label={`Sunting ${cert.name}`}
                            className="flex h-7 w-7 items-center justify-center rounded-[5px] border border-[#E6E5E0] bg-[#FFFFFF] text-[#6B6A66] transition-colors hover:bg-[#F5F5F3] hover:text-[#111111]"
                          >
                            <EditIcon className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(cert.id)}
                            title="Hapus sertifikat"
                            aria-label={`Hapus ${cert.name}`}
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
        </ul>
      )}
    </section>
  );
}
