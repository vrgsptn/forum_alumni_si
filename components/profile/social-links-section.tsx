"use client";

import { useState, type FormEvent } from "react";
import { AdminSelect } from "@/components/admin/admin-ui";
import {
  ArrowUpIcon,
  AwardIcon,
  BriefcaseIcon,
  ChevronDownIcon,
  CodeIcon,
  EditIcon,
  ExternalLinkIcon,
  GlobeIcon,
  InstagramIcon,
  LinkedinIcon,
  LinkIcon,
  PlusIcon,
  ShareIcon,
  TrashIcon,
} from "@/components/home/forum-icons";
import { useToast } from "@/components/ui/toast-provider";
import { apiFetch } from "@/lib/api";
import { getErrorMessage } from "@/lib/formatters";
import {
  getDisplayDomain,
  getSocialPlatformMeta,
  normalizeUrlForInput,
  SOCIAL_PLATFORM_OPTIONS,
} from "@/lib/profile";
import type { SocialLink, SocialLinkPlatform } from "@/types/forum";

const MAX_SOCIAL_LINKS = 15;

export function SocialPlatformIcon({
  platform,
  className = "h-4 w-4",
}: {
  platform?: SocialLinkPlatform | string | null;
  className?: string;
}) {
  switch (platform) {
    case "LINKEDIN":
      return <LinkedinIcon className={className} />;
    case "INSTAGRAM":
      return <InstagramIcon className={className} />;
    case "WEBSITE":
      return <GlobeIcon className={className} />;
    case "GITHUB":
      return <CodeIcon className={className} />;
    case "PORTFOLIO":
      return <BriefcaseIcon className={className} />;
    case "X":
      return <ShareIcon className={className} />;
    case "YOUTUBE":
      return <ShareIcon className={className} />;
    case "CERTIFICATE":
      return <AwardIcon className={className} />;
    default:
      return <LinkIcon className={className} />;
  }
}

interface SocialLinksSectionProps {
  mode: "edit" | "view";
  links: SocialLink[];
  onLinksChange?: (next: SocialLink[]) => void;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  fallbackLinkedinUrl?: string | null;
}

interface LinkFormState {
  platform: SocialLinkPlatform;
  label: string;
  url: string;
}

function extractSocialLink(payload: unknown): SocialLink | null {
  if (!payload || typeof payload !== "object") return null;
  const record = payload as Record<string, unknown>;
  if ("socialLink" in record && record.socialLink && typeof record.socialLink === "object") {
    return record.socialLink as SocialLink;
  }
  if ("item" in record && record.item && typeof record.item === "object") {
    return record.item as SocialLink;
  }
  if ("id" in record && "url" in record) {
    return payload as SocialLink;
  }
  return null;
}

function sortByOrder(items: SocialLink[]): SocialLink[] {
  return [...items].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
}

export function SocialLinksSection({
  mode,
  links,
  onLinksChange,
  isLoading = false,
  error = null,
  onRetry,
  fallbackLinkedinUrl = null,
}: SocialLinksSectionProps) {
  const toast = useToast();
  const isEdit = mode === "edit";
  const sortedLinks = sortByOrder(links);

  const hasLinkedinLink = sortedLinks.some((item) => item.platform === "LINKEDIN");
  const displayLinks: SocialLink[] =
    !isEdit && fallbackLinkedinUrl && !hasLinkedinLink
      ? [
          {
            id: "__fallback_linkedin__",
            platform: "LINKEDIN",
            label: "LinkedIn",
            url: fallbackLinkedinUrl,
            displayOrder: -1,
          },
          ...sortedLinks,
        ]
      : sortedLinks;

  const [newForm, setNewForm] = useState<LinkFormState>({
    platform: "INSTAGRAM",
    label: "",
    url: "",
  });
  const [formOpen, setFormOpen] = useState(sortedLinks.length === 0);
  const [formError, setFormError] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<LinkFormState | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [reorderingId, setReorderingId] = useState<string | null>(null);

  const isAtLimit = sortedLinks.length >= MAX_SOCIAL_LINKS;
  const newPlatformMeta = getSocialPlatformMeta(newForm.platform);

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!onLinksChange) return;
    if (isAtLimit) {
      setFormError(`Maksimal ${MAX_SOCIAL_LINKS} tautan pribadi & sosial.`);
      return;
    }

    const normalized = normalizeUrlForInput(newForm.url);
    if (!normalized.url) {
      setFormError(normalized.error ?? "Masukkan URL yang valid.");
      return;
    }

    const resolvedLabel = newForm.label.trim() || newPlatformMeta.defaultLabel;
    const nextOrder =
      sortedLinks.length > 0
        ? Math.max(...sortedLinks.map((l) => l.displayOrder ?? 0)) + 1
        : 0;

    setIsAdding(true);
    setFormError(null);
    try {
      const res = await apiFetch<SocialLink | { socialLink: SocialLink }>(
        "/api/users/me/social-links",
        {
          method: "POST",
          body: JSON.stringify({
            platform: newForm.platform,
            label: resolvedLabel,
            url: normalized.url,
            displayOrder: nextOrder,
          }),
        },
      );
      const created = extractSocialLink(res);
      if (created) {
        onLinksChange(sortByOrder([...sortedLinks, created]));
      }
      // Keep the form open & ready for rapid multiple-add
      setNewForm((prev) => ({
        platform: prev.platform,
        label: "",
        url: "",
      }));
      toast.success("Tautan ditambahkan", `${resolvedLabel} telah disimpan.`);
    } catch (err) {
      const message = getErrorMessage(err, "Gagal menambahkan tautan.");
      setFormError(message);
      toast.error("Gagal menambahkan tautan", message);
    } finally {
      setIsAdding(false);
    }
  }

  function startEdit(link: SocialLink) {
    setEditingId(link.id);
    setEditForm({
      platform: link.platform,
      label: link.label ?? "",
      url: link.url,
    });
    setEditError(null);
    setConfirmDeleteId(null);
  }

  async function handleSaveEdit(id: string) {
    if (!onLinksChange || !editForm) return;

    const normalized = normalizeUrlForInput(editForm.url);
    if (!normalized.url) {
      setEditError(normalized.error ?? "Masukkan URL yang valid.");
      return;
    }

    const resolvedLabel =
      editForm.label.trim() || getSocialPlatformMeta(editForm.platform).defaultLabel;

    setIsSavingEdit(true);
    setEditError(null);
    try {
      const res = await apiFetch<SocialLink | { socialLink: SocialLink }>(
        `/api/users/me/social-links/${id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            platform: editForm.platform,
            label: resolvedLabel,
            url: normalized.url,
          }),
        },
      );
      const updated = extractSocialLink(res);
      onLinksChange(
        sortByOrder(
          sortedLinks.map((item) =>
            item.id === id
              ? updated ?? {
                  ...item,
                  platform: editForm.platform,
                  label: resolvedLabel,
                  url: normalized.url!,
                }
              : item,
          ),
        ),
      );
      setEditingId(null);
      setEditForm(null);
      toast.success("Tautan diperbarui", `${resolvedLabel} berhasil disimpan.`);
    } catch (err) {
      const message = getErrorMessage(err, "Gagal memperbarui tautan.");
      setEditError(message);
      toast.error("Gagal memperbarui tautan", message);
    } finally {
      setIsSavingEdit(false);
    }
  }

  async function handleDelete(link: SocialLink) {
    if (!onLinksChange) return;
    setDeletingId(link.id);
    try {
      await apiFetch(`/api/users/me/social-links/${link.id}`, {
        method: "DELETE",
      });
      onLinksChange(sortedLinks.filter((item) => item.id !== link.id));
      if (editingId === link.id) {
        setEditingId(null);
        setEditForm(null);
      }
      setConfirmDeleteId(null);
      toast.success("Tautan dihapus", `${link.label} telah dihapus.`);
    } catch (err) {
      toast.error(
        "Gagal menghapus tautan",
        getErrorMessage(err, "Tidak dapat menghapus tautan saat ini."),
      );
    } finally {
      setDeletingId(null);
    }
  }

  async function handleMove(index: number, direction: "up" | "down") {
    if (!onLinksChange) return;
    const swapIndex = direction === "up" ? index - 1 : index + 1;
    if (swapIndex < 0 || swapIndex >= sortedLinks.length) return;

    const currentItem = sortedLinks[index];
    const targetItem = sortedLinks[swapIndex];
    const reordered = [...sortedLinks];
    reordered[index] = targetItem;
    reordered[swapIndex] = currentItem;

    // Assign clean sequential displayOrder values
    const withOrders = reordered.map((item, idx) => ({
      ...item,
      displayOrder: idx,
    }));

    const prevSnapshot = sortedLinks;
    onLinksChange(withOrders);
    setReorderingId(currentItem.id);

    try {
      const movedCurrent = withOrders[swapIndex];
      const movedTarget = withOrders[index];
      await Promise.all([
        apiFetch(`/api/users/me/social-links/${movedCurrent.id}`, {
          method: "PATCH",
          body: JSON.stringify({ displayOrder: movedCurrent.displayOrder }),
        }),
        apiFetch(`/api/users/me/social-links/${movedTarget.id}`, {
          method: "PATCH",
          body: JSON.stringify({ displayOrder: movedTarget.displayOrder }),
        }),
      ]);
      toast.success("Urutan diperbarui", "Urutan tautan telah disimpan.");
    } catch (err) {
      onLinksChange(prevSnapshot);
      toast.error(
        "Gagal mengurutkan tautan",
        getErrorMessage(err, "Perubahan urutan gagal disimpan."),
      );
    } finally {
      setReorderingId(null);
    }
  }

  return (
    <section
      aria-label="Tautan pribadi dan sosial"
      className="bento-card rounded-[12px] p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E6E5E0] pb-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-sans text-[17px] font-semibold tracking-[-0.015em] text-[#111111]">
              Tautan Pribadi &amp; Sosial
            </h2>
            {isEdit ? (
              <span className="rounded-[5px] border border-[#E6E5E0] bg-[#F5F5F3] px-2 py-0.5 font-mono text-[10px] tabular-nums text-[#6B6A66]">
                {sortedLinks.length} / {MAX_SOCIAL_LINKS} tautan
              </span>
            ) : null}
          </div>
          {isEdit ? (
            <p className="mt-1 text-xs text-[#6B6A66]">
              Tambahkan beberapa tautan seperti LinkedIn, Instagram, GitHub,
              website pribadi, atau portofolio agar mudah ditemukan alumni lain.
            </p>
          ) : null}
        </div>

        {isEdit && !isAtLimit ? (
          <button
            type="button"
            onClick={() => {
              setFormOpen((v) => !v);
              setFormError(null);
            }}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F5F5F3]"
          >
            <PlusIcon className="h-3.5 w-3.5" />
            <span>{formOpen ? "Tutup Form" : "Tambah Tautan"}</span>
          </button>
        ) : null}
      </div>

      {isLoading ? (
        <div className="mt-4 space-y-2.5">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="h-14 animate-pulse rounded-[8px] border border-[#E6E5E0] bg-[#F5F5F3]"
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
      ) : displayLinks.length === 0 ? (
        <div className="mt-4 rounded-[8px] border border-dashed border-[#E6E5E0] bg-[#F9F9F8] px-5 py-6 text-center">
          <LinkIcon className="mx-auto h-5 w-5 text-[#6B6A66]" />
          <p className="mt-2 text-xs font-medium text-[#111111]">
            Belum ada tautan yang ditambahkan
          </p>
          <p className="mt-1 text-[11px] text-[#6B6A66]">
            {isEdit
              ? "Gunakan formulir di bawah untuk menambahkan Instagram, GitHub, website pribadi, atau sertifikat."
              : "Pemilik profil belum mencantumkan tautan eksternal."}
          </p>
        </div>
      ) : (
        <ul className="mt-4 space-y-2.5">
          {displayLinks.map((link, index) => {
            const meta = getSocialPlatformMeta(link.platform);
            const isEditing = isEdit && editingId === link.id;
            const isConfirming = isEdit && confirmDeleteId === link.id;
            const domainText = getDisplayDomain(link.url);

            if (isEditing && editForm) {
              const editMeta = getSocialPlatformMeta(editForm.platform);
              return (
                <li
                  key={link.id}
                  className="rounded-[8px] border border-[#111111]/30 bg-[#F9F9F8] p-4"
                >
                  <div className="space-y-3">
                    {editError ? (
                      <p
                        role="alert"
                        className="rounded-[6px] border border-[#9F2F2D]/20 bg-[#FDEBEC] px-3 py-2 text-[11px] text-[#9F2F2D]"
                      >
                        {editError}
                      </p>
                    ) : null}

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label className="block text-[11px] font-medium text-[#111111]">
                          Platform
                        </label>
                        <AdminSelect
                          value={editForm.platform}
                          onChange={(e) =>
                            setEditForm((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    platform: e.target.value as SocialLinkPlatform,
                                  }
                                : null,
                            )
                          }
                          className="mt-1"
                        >
                          {SOCIAL_PLATFORM_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </AdminSelect>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-medium text-[#111111]">
                          Label Tampilan
                        </label>
                        <input
                          type="text"
                          maxLength={60}
                          value={editForm.label}
                          onChange={(e) =>
                            setEditForm((prev) =>
                              prev ? { ...prev, label: e.target.value } : null,
                            )
                          }
                          placeholder={editMeta.defaultLabel}
                          className="mt-1 h-9 w-full rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-[#111111]">
                        URL Tautan
                      </label>
                      <input
                        type="text"
                        value={editForm.url}
                        onChange={(e) =>
                          setEditForm((prev) =>
                            prev ? { ...prev, url: e.target.value } : null,
                          )
                        }
                        placeholder={editMeta.placeholder}
                        className="mt-1 h-9 w-full rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(null);
                          setEditForm(null);
                          setEditError(null);
                        }}
                        className="h-8 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 text-xs font-medium text-[#6B6A66] hover:bg-[#F5F5F3]"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={isSavingEdit}
                        onClick={() => void handleSaveEdit(link.id)}
                        className="h-8 rounded-[6px] bg-[#111111] px-3.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#333333] disabled:opacity-50"
                      >
                        {isSavingEdit ? "Menyimpan..." : "Simpan"}
                      </button>
                    </div>
                  </div>
                </li>
              );
            }

            return (
              <li
                key={link.id}
                className="flex flex-col gap-2.5 rounded-[8px] border border-[#E6E5E0] bg-[#FBFBFA] px-3.5 py-3 transition-colors hover:border-[#D6D5D0] sm:flex-row sm:items-center sm:justify-between"
              >
                <a
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex min-w-0 flex-1 items-center gap-3"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] text-[#111111]">
                    <SocialPlatformIcon platform={link.platform} className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-xs font-semibold text-[#111111] group-hover:underline group-hover:underline-offset-4">
                        {link.label || meta.defaultLabel}
                      </span>
                      <span className="hidden shrink-0 rounded-[4px] border border-[#E6E5E0] bg-[#F5F5F3] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-[#6B6A66] sm:inline-block">
                        {meta.shortLabel}
                      </span>
                    </div>
                    <p className="truncate font-mono text-[11px] text-[#6B6A66]">
                      {domainText}
                    </p>
                  </div>
                  {!isEdit ? (
                    <ExternalLinkIcon className="h-3.5 w-3.5 shrink-0 text-[#6B6A66] transition-colors group-hover:text-[#111111]" />
                  ) : null}
                </a>

                {isEdit ? (
                  <div className="flex shrink-0 items-center justify-end gap-1 border-t border-[#E6E5E0] pt-2 sm:border-t-0 sm:pt-0">
                    {isConfirming ? (
                      <>
                        <span className="mr-1 text-[11px] font-medium text-[#9F2F2D]">
                          Hapus?
                        </span>
                        <button
                          type="button"
                          disabled={deletingId === link.id}
                          onClick={() => void handleDelete(link)}
                          className="h-7 rounded-[5px] bg-[#9F2F2D] px-2.5 text-[11px] font-medium text-[#FFFFFF] hover:opacity-90 disabled:opacity-50"
                        >
                          {deletingId === link.id ? "..." : "Ya"}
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
                          disabled={index === 0 || reorderingId !== null}
                          onClick={() => void handleMove(index, "up")}
                          title="Geser ke atas"
                          aria-label={`Geser ${link.label} ke atas`}
                          className="flex h-7 w-7 items-center justify-center rounded-[5px] border border-[#E6E5E0] bg-[#FFFFFF] text-[#6B6A66] transition-colors hover:bg-[#F5F5F3] hover:text-[#111111] disabled:opacity-35"
                        >
                          <ArrowUpIcon className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={
                            index === sortedLinks.length - 1 || reorderingId !== null
                          }
                          onClick={() => void handleMove(index, "down")}
                          title="Geser ke bawah"
                          aria-label={`Geser ${link.label} ke bawah`}
                          className="flex h-7 w-7 items-center justify-center rounded-[5px] border border-[#E6E5E0] bg-[#FFFFFF] text-[#6B6A66] transition-colors hover:bg-[#F5F5F3] hover:text-[#111111] disabled:opacity-35"
                        >
                          <ChevronDownIcon className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(link)}
                          title="Sunting tautan"
                          aria-label={`Sunting ${link.label}`}
                          className="flex h-7 w-7 items-center justify-center rounded-[5px] border border-[#E6E5E0] bg-[#FFFFFF] text-[#6B6A66] transition-colors hover:bg-[#F5F5F3] hover:text-[#111111]"
                        >
                          <EditIcon className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(link.id)}
                          title="Hapus tautan"
                          aria-label={`Hapus ${link.label}`}
                          className="flex h-7 w-7 items-center justify-center rounded-[5px] border border-[#E6E5E0] bg-[#FFFFFF] text-[#6B6A66] transition-colors hover:bg-[#FDEBEC] hover:text-[#9F2F2D]"
                        >
                          <TrashIcon className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {isEdit && formOpen && !isAtLimit ? (
        <form
          onSubmit={(e) => void handleAdd(e)}
          className="mt-5 rounded-[8px] border border-[#E6E5E0] bg-[#F9F9F8] p-4"
        >
          <p className="text-xs font-semibold text-[#111111]">
            Tambah tautan baru
          </p>
          <p className="mt-0.5 text-[11px] text-[#6B6A66]">
            Anda dapat menambahkan beberapa tautan sekaligus. Awalan{" "}
            <code className="font-mono text-[10px]">https://</code> akan
            ditambahkan otomatis jika belum ditulis.
          </p>

          {formError ? (
            <div
              role="alert"
              className="mt-3 rounded-[6px] border border-[#9F2F2D]/20 bg-[#FDEBEC] px-3 py-2 text-xs text-[#9F2F2D]"
            >
              {formError}
            </div>
          ) : null}

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-3">
              <label
                htmlFor="social-platform"
                className="block text-[11px] font-medium text-[#111111]"
              >
                Platform
              </label>
              <AdminSelect
                id="social-platform"
                value={newForm.platform}
                onChange={(e) =>
                  setNewForm((prev) => ({
                    ...prev,
                    platform: e.target.value as SocialLinkPlatform,
                  }))
                }
                className="mt-1"
              >
                {SOCIAL_PLATFORM_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </AdminSelect>
            </div>

            <div className="sm:col-span-4">
              <label
                htmlFor="social-label"
                className="block text-[11px] font-medium text-[#111111]"
              >
                Label (opsional)
              </label>
              <input
                id="social-label"
                type="text"
                maxLength={60}
                value={newForm.label}
                onChange={(e) =>
                  setNewForm((prev) => ({ ...prev, label: e.target.value }))
                }
                placeholder={`Contoh: ${newPlatformMeta.defaultLabel}`}
                className="mt-1 h-9 w-full rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 text-xs text-[#111111] placeholder:text-[#6B6A66]/70 focus:border-[#111111] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-5">
              <label
                htmlFor="social-url"
                className="block text-[11px] font-medium text-[#111111]"
              >
                URL Tautan
              </label>
              <input
                id="social-url"
                type="text"
                value={newForm.url}
                onChange={(e) => {
                  setNewForm((prev) => ({ ...prev, url: e.target.value }));
                  if (formError) setFormError(null);
                }}
                placeholder={newPlatformMeta.placeholder}
                className="mt-1 h-9 w-full rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 text-xs text-[#111111] placeholder:text-[#6B6A66]/70 focus:border-[#111111] focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-3 flex justify-end">
            <button
              type="submit"
              disabled={isAdding}
              className="inline-flex h-8 items-center gap-1.5 rounded-[6px] bg-[#111111] px-4 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#333333] disabled:opacity-50"
            >
              <PlusIcon className="h-3.5 w-3.5" />
              <span>{isAdding ? "Menambahkan..." : "Tambahkan Tautan"}</span>
            </button>
          </div>
        </form>
      ) : null}

      {isEdit && isAtLimit ? (
        <p className="mt-4 rounded-[6px] border border-[#E6E5E0] bg-[#F5F5F3] px-3 py-2 text-[11px] text-[#6B6A66]">
          Anda telah mencapai batas maksimal {MAX_SOCIAL_LINKS} tautan. Hapus
          salah satu tautan jika ingin menambahkan tautan baru.
        </p>
      ) : null}
    </section>
  );
}
