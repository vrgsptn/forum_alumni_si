"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { CameraIcon, TrashIcon } from "@/components/home/forum-icons";
import { useToast } from "@/components/ui/toast-provider";
import { apiFetch } from "@/lib/api";
import { getInitials } from "@/lib/auth-session";
import { getErrorMessage } from "@/lib/formatters";
import type { AlumniUser } from "@/types/forum";

interface ProfileMediaCardProps {
  user: AlumniUser;
  onUserUpdated: (updated: AlumniUser) => void;
}

const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function ProfileMediaCard({
  user,
  onUserUpdated,
}: ProfileMediaCardProps) {
  const toast = useToast();
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const [busyKind, setBusyKind] = useState<"avatar" | "banner" | null>(null);

  async function handleUpload(
    kind: "avatar" | "banner",
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      toast.error(
        "Format gambar tidak didukung",
        "Gunakan file JPG, PNG, atau WEBP.",
      );
      return;
    }

    const maxBytes = kind === "avatar" ? 3 * 1024 * 1024 : 5 * 1024 * 1024;
    if (file.size > maxBytes) {
      toast.error(
        "Ukuran file terlalu besar",
        kind === "avatar"
          ? "Maksimal 3 MB untuk foto profil."
          : "Maksimal 5 MB untuk foto banner.",
      );
      return;
    }

    setBusyKind(kind);
    try {
      const formData = new FormData();
      formData.append(kind, file);
      const res = await apiFetch<{ user?: AlumniUser } | AlumniUser>(
        `/api/users/me/${kind}`,
        { method: "POST", body: formData },
      );
      const updated =
        res && typeof res === "object" && "user" in res && res.user
          ? res.user
          : (res as AlumniUser);
      if (updated?.id) {
        onUserUpdated(updated);
      }
      toast.success(
        kind === "avatar"
          ? "Foto profil diperbarui"
          : "Banner profil diperbarui",
      );
    } catch (err) {
      toast.error(
        kind === "avatar"
          ? "Gagal mengunggah foto profil"
          : "Gagal mengunggah banner",
        getErrorMessage(err, "Silakan coba beberapa saat lagi."),
      );
    } finally {
      setBusyKind(null);
    }
  }

  async function handleDelete(kind: "avatar" | "banner") {
    setBusyKind(kind);
    try {
      const res = await apiFetch<{ user?: AlumniUser } | AlumniUser>(
        `/api/users/me/${kind}`,
        { method: "DELETE" },
      );
      const updated =
        res && typeof res === "object" && "user" in res && res.user
          ? res.user
          : (res as AlumniUser);
      if (updated?.id) {
        onUserUpdated(updated);
      }
      toast.info(
        kind === "avatar" ? "Foto profil dihapus" : "Banner profil dihapus",
      );
    } catch (err) {
      toast.error(
        kind === "avatar"
          ? "Gagal menghapus foto profil"
          : "Gagal menghapus banner",
        getErrorMessage(err, "Silakan coba beberapa saat lagi."),
      );
    } finally {
      setBusyKind(null);
    }
  }

  return (
    <div className="mb-6 overflow-hidden rounded-[10px] border border-[#E6E5E0] bg-[#FBFBFA]">
      <input
        ref={avatarInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => void handleUpload("avatar", e)}
        className="hidden"
      />
      <input
        ref={bannerInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => void handleUpload("banner", e)}
        className="hidden"
      />

      {/* Banner Preview */}
      <div className="editorial-grid-bg relative h-28 overflow-hidden border-b border-[#E6E5E0] bg-[#F5F5F3] sm:h-36">
        {user.bannerUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={user.bannerUrl}
            alt={`Banner ${user.fullName}`}
            className="h-full w-full object-cover object-center"
          />
        ) : null}

        <div className="absolute right-3 top-3 flex items-center gap-1.5">
          <button
            type="button"
            disabled={busyKind !== null}
            onClick={() => bannerInputRef.current?.click()}
            className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF]/90 px-2.5 text-[11px] font-medium text-[#111111] backdrop-blur-sm transition-colors hover:bg-[#FFFFFF] disabled:opacity-60"
          >
            <CameraIcon className="h-3.5 w-3.5" />
            <span>
              {busyKind === "banner"
                ? "Mengunggah..."
                : user.bannerUrl
                  ? "Ubah Banner"
                  : "Upload Banner"}
            </span>
          </button>
          {user.bannerUrl ? (
            <button
              type="button"
              disabled={busyKind !== null}
              onClick={() => void handleDelete("banner")}
              aria-label="Hapus banner"
              className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF]/90 text-[#9F2F2D] backdrop-blur-sm transition-colors hover:bg-[#FDEBEC] disabled:opacity-60"
            >
              <TrashIcon className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Avatar Row */}
      <div className="flex flex-wrap items-end justify-between gap-4 px-5 pb-4">
        <div className="relative z-10 -mt-10 flex items-end gap-3.5">
          <div className="relative h-20 w-20 shrink-0">
            <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-[12px] border-[3px] border-[var(--surface)] bg-[#1B2A59] font-mono text-xl font-semibold text-[#FFFFFF]">
              {user.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={user.avatarUrl}
                  alt={user.fullName}
                  className="h-full w-full object-cover"
                />
              ) : (
                getInitials(user.fullName)
              )}
            </span>
            <button
              type="button"
              disabled={busyKind !== null}
              onClick={() => avatarInputRef.current?.click()}
              aria-label="Ubah foto profil"
              className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[var(--surface)] bg-[#111111] text-[#FFFFFF] transition-colors hover:bg-[#333333] disabled:opacity-60"
            >
              <CameraIcon className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="pb-1 text-xs text-[#6B6A66]">
            <p className="font-medium text-[#111111]">Foto Profil &amp; Banner</p>
            <p className="text-[11px]">
              JPG, PNG, atau WEBP &middot; Foto maks. 3 MB, banner maks. 5 MB
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busyKind !== null}
            onClick={() => avatarInputRef.current?.click()}
            className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F5F5F3] disabled:opacity-60"
          >
            <CameraIcon className="h-3.5 w-3.5" />
            <span>
              {busyKind === "avatar"
                ? "Mengunggah..."
                : user.avatarUrl
                  ? "Ganti Foto"
                  : "Upload Foto"}
            </span>
          </button>
          {user.avatarUrl ? (
            <button
              type="button"
              disabled={busyKind !== null}
              onClick={() => void handleDelete("avatar")}
              className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 text-xs font-medium text-[#9F2F2D] transition-colors hover:bg-[#FDEBEC] disabled:opacity-60"
            >
              <TrashIcon className="h-3.5 w-3.5" />
              <span>Hapus Foto</span>
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
