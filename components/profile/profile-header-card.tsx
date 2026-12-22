"use client";

import { useRef, useState, type ChangeEvent } from "react";
import Link from "next/link";
import { AdminStatusDot } from "@/components/admin/admin-ui";
import {
  CameraIcon,
  CopyIcon,
  EditIcon,
  ExternalLinkIcon,
  MapPinIcon,
  TrashIcon,
} from "@/components/home/forum-icons";
import { SocialPlatformIcon } from "@/components/profile/social-links-section";
import { useToast } from "@/components/ui/toast-provider";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { getInitials } from "@/lib/auth-session";
import {
  getAcademicStatusLabel,
  getAuthorHeadline,
  getErrorMessage,
  getVerificationMeta,
} from "@/lib/formatters";
import { getSocialPlatformMeta } from "@/lib/profile";
import type { AlumniUser, PublicUserProfile } from "@/types/forum";

interface ProfileHeaderCardProps {
  profile: PublicUserProfile;
  onMediaChange?: (updated: {
    avatarUrl?: string | null;
    bannerUrl?: string | null;
  }) => void;
}

const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function ProfileHeaderCard({
  profile,
  onMediaChange,
}: ProfileHeaderCardProps) {
  const toast = useToast();
  const { setUser } = useAuth();
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);

  const verification = getVerificationMeta(
    profile.verificationStatus,
    profile.isVerified,
  );
  const headline = profile.headline?.trim() || getAuthorHeadline(profile);
  const sortedLinks = [...(profile.socialLinks ?? [])].sort(
    (a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0),
  );
  const hasLinkedin = sortedLinks.some((item) => item.platform === "LINKEDIN");
  const quickLinks =
    profile.linkedinUrl && !hasLinkedin
      ? [
          {
            id: "__linkedin__",
            platform: "LINKEDIN" as const,
            label: "LinkedIn",
            url: profile.linkedinUrl,
            displayOrder: -1,
          },
          ...sortedLinks,
        ].slice(0, 4)
      : sortedLinks.slice(0, 4);
  const remainingLinksCount =
    (profile.linkedinUrl && !hasLinkedin
      ? sortedLinks.length + 1
      : sortedLinks.length) - quickLinks.length;

  const summaryParts: string[] = [];
  if (profile.experiences?.length > 0) {
    summaryParts.push(`${profile.experiences.length} pengalaman`);
  }
  if (profile.certificates?.length > 0) {
    summaryParts.push(`${profile.certificates.length} sertifikat`);
  }
  if (profile.skills?.length > 0) {
    summaryParts.push(`${profile.skills.length} keahlian`);
  }

  async function handleCopyProfileLink() {
    try {
      const url = `${window.location.origin}/alumni/${profile.id}`;
      await navigator.clipboard.writeText(url);
      toast.success(
        "Tautan profil disalin",
        "Anda dapat membagikan tautan ini kepada sesama alumni.",
      );
    } catch {
      toast.error(
        "Gagal menyalin tautan",
        "Browser tidak mengizinkan akses papan klip.",
      );
    }
  }

  async function handleUploadMedia(
    kind: "avatar" | "banner",
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      toast.error(
        "Format file tidak didukung",
        "Gunakan gambar JPG, PNG, atau WEBP.",
      );
      return;
    }

    const maxBytes = kind === "avatar" ? 3 * 1024 * 1024 : 5 * 1024 * 1024;
    if (file.size > maxBytes) {
      toast.error(
        "Ukuran file terlalu besar",
        kind === "avatar"
          ? "Ukuran maksimal foto profil adalah 3 MB."
          : "Ukuran maksimal foto banner adalah 5 MB.",
      );
      return;
    }

    const setter =
      kind === "avatar" ? setUploadingAvatar : setUploadingBanner;
    setter(true);
    try {
      const formData = new FormData();
      formData.append(kind, file);
      const res = await apiFetch<{ user?: AlumniUser } | AlumniUser>(
        `/api/users/me/${kind}`,
        { method: "POST", body: formData },
      );
      const updatedUser =
        res && typeof res === "object" && "user" in res && res.user
          ? res.user
          : (res as AlumniUser);
      if (updatedUser?.id) {
        setUser(updatedUser);
        onMediaChange?.({
          avatarUrl: updatedUser.avatarUrl ?? null,
          bannerUrl: updatedUser.bannerUrl ?? null,
        });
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
      setter(false);
    }
  }

  async function handleDeleteMedia(kind: "avatar" | "banner") {
    const setter =
      kind === "avatar" ? setUploadingAvatar : setUploadingBanner;
    setter(true);
    try {
      const res = await apiFetch<{ user?: AlumniUser } | AlumniUser>(
        `/api/users/me/${kind}`,
        { method: "DELETE" },
      );
      const updatedUser =
        res && typeof res === "object" && "user" in res && res.user
          ? res.user
          : (res as AlumniUser);
      if (updatedUser?.id) {
        setUser(updatedUser);
        onMediaChange?.({
          avatarUrl: updatedUser.avatarUrl ?? null,
          bannerUrl: updatedUser.bannerUrl ?? null,
        });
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
      setter(false);
    }
  }

  return (
    <section className="bento-card overflow-hidden rounded-[12px]">
      {/* Hidden file inputs for self */}
      {profile.isSelf ? (
        <>
          <input
            ref={avatarInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => void handleUploadMedia("avatar", e)}
            className="hidden"
          />
          <input
            ref={bannerInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => void handleUploadMedia("banner", e)}
            className="hidden"
          />
        </>
      ) : null}

      {/* Header Banner */}
      <div className="editorial-grid-bg relative h-32 overflow-hidden border-b border-[#E6E5E0] bg-[#F5F5F3] sm:h-40">
        {profile.bannerUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={profile.bannerUrl}
            alt={`Banner profil ${profile.fullName}`}
            className="h-full w-full object-cover object-center"
          />
        ) : null}

        <div className="absolute inset-0 flex items-start justify-between p-4 sm:p-5">
          {profile.isSelf ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={uploadingBanner}
                onClick={() => bannerInputRef.current?.click()}
                className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF]/90 px-2.5 text-[11px] font-medium text-[#111111] backdrop-blur-sm transition-colors hover:bg-[#FFFFFF] disabled:opacity-60"
              >
                <CameraIcon className="h-3.5 w-3.5" />
                <span>
                  {uploadingBanner
                    ? "Mengunggah..."
                    : profile.bannerUrl
                      ? "Ubah Banner"
                      : "Tambah Banner"}
                </span>
              </button>
              {profile.bannerUrl ? (
                <button
                  type="button"
                  disabled={uploadingBanner}
                  onClick={() => void handleDeleteMedia("banner")}
                  aria-label="Hapus banner"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF]/90 text-[#9F2F2D] backdrop-blur-sm transition-colors hover:bg-[#FDEBEC] disabled:opacity-60"
                >
                  <TrashIcon className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
          ) : (
            <span />
          )}

          <span className="rounded-[5px] border border-[#E6E5E0] bg-[#FFFFFF]/90 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-[#6B6A66] backdrop-blur-sm">
            {getAcademicStatusLabel(profile.academicStatus)} &middot; SI &apos;
            {String(profile.cohortYear).slice(-2)}
          </span>
        </div>
      </div>

      <div className="px-6 pb-6 sm:px-8 sm:pb-7">
        {/* Avatar overlapping header band + Actions */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="relative z-10 -mt-12 flex items-end gap-4 sm:-mt-14">
            <div className="relative h-24 w-24 shrink-0 sm:h-28 sm:w-28">
              <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-[14px] border-[4px] border-[var(--surface)] bg-[#1B2A59] font-mono text-2xl font-semibold text-[#FFFFFF] sm:text-[28px]">
                {profile.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={profile.avatarUrl}
                    alt={profile.fullName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  getInitials(profile.fullName)
                )}
              </span>

              {profile.isSelf ? (
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => avatarInputRef.current?.click()}
                  aria-label="Ubah foto profil"
                  title="Ubah foto profil"
                  className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border-2 border-[var(--surface)] bg-[#111111] text-[#FFFFFF] transition-colors hover:bg-[#333333] disabled:opacity-60"
                >
                  <CameraIcon className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:pb-1">
            {profile.isSelf && profile.avatarUrl ? (
              <button
                type="button"
                disabled={uploadingAvatar}
                onClick={() => void handleDeleteMedia("avatar")}
                className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3 text-xs font-medium text-[#9F2F2D] transition-colors hover:bg-[#FDEBEC] disabled:opacity-60"
              >
                <TrashIcon className="h-3.5 w-3.5" />
                <span>Hapus Foto</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => void handleCopyProfileLink()}
              className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3.5 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F5F5F3]"
            >
              <CopyIcon className="h-3.5 w-3.5" />
              <span>Salin Tautan Profil</span>
            </button>

            {profile.isSelf ? (
              <Link
                href="/profil"
                className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-[#111111] px-4 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#333333]"
              >
                <EditIcon className="h-3.5 w-3.5" />
                <span>Edit Profil</span>
              </Link>
            ) : null}
          </div>
        </div>

        {/* Identity & Headline */}
        <div className="mt-4 min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="min-w-0 break-words [overflow-wrap:anywhere] font-sans text-[24px] font-semibold leading-[1.2] tracking-[-0.025em] text-[#111111] sm:text-[28px]">
              {profile.fullName}
            </h1>
            <AdminStatusDot
              label={verification.label}
              dotClass={verification.dotClass}
            />
          </div>

          <p className="mt-1.5 min-w-0 break-words [overflow-wrap:anywhere] text-sm font-medium text-[#2F3437] sm:text-[15px]">
            {headline}
          </p>

          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#6B6A66]">
            <span className="min-w-0 break-words">
              {profile.studyProgram} &middot; Angkatan {profile.cohortYear}
              {profile.graduationYear ? ` · Lulus ${profile.graduationYear}` : ""}
            </span>
            {profile.city ? (
              <span className="inline-flex items-center gap-1">
                <MapPinIcon className="h-3.5 w-3.5 shrink-0" />
                <span>{profile.city}</span>
              </span>
            ) : null}
            <span className="font-mono text-[11px]">NIM {profile.nim}</span>
          </div>

          {summaryParts.length > 0 ? (
            <p className="mt-2 font-mono text-[11px] text-[#6B6A66]">
              {summaryParts.join(" · ")}
            </p>
          ) : null}

          {/* Quick external social link chips */}
          {quickLinks.length > 0 ? (
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#E6E5E0] pt-4">
              {quickLinks.map((link) => {
                const meta = getSocialPlatformMeta(link.platform);
                return (
                  <a
                    key={link.id}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex max-w-full items-center gap-1.5 rounded-[6px] border border-[#E6E5E0] bg-[#FBFBFA] px-2.5 py-1.5 text-[11px] font-medium text-[#111111] transition-colors hover:border-[#111111] hover:bg-[#F5F5F3]"
                  >
                    <SocialPlatformIcon
                      platform={link.platform}
                      className="h-3.5 w-3.5 shrink-0 text-[#6B6A66]"
                    />
                    <span className="max-w-[160px] truncate">
                      {link.label || meta.shortLabel}
                    </span>
                    <ExternalLinkIcon className="h-3 w-3 shrink-0 text-[#6B6A66]" />
                  </a>
                );
              })}
              {remainingLinksCount > 0 ? (
                <span className="px-1.5 font-mono text-[11px] text-[#6B6A66]">
                  +{remainingLinksCount} tautan lainnya
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
