"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { AdminSelect, AdminStatusDot } from "@/components/admin/admin-ui";
import {
  ActivityIcon,
  ArrowRightIcon,
  CheckIcon,
  ExternalLinkIcon,
  FileTextIcon,
  LockIcon,
  RefreshIcon,
  ShieldCheckIcon,
  SlidersIcon,
  UploadIcon,
} from "@/components/home/forum-icons";
import { PageFooter } from "@/components/home/page-footer";
import { TopNavbar } from "@/components/home/top-navbar";
import { CertificatesSection } from "@/components/profile/certificates-section";
import { ExperiencesSection } from "@/components/profile/experiences-section";
import { ProfileMediaCard } from "@/components/profile/profile-media-card";
import { SkillsSection } from "@/components/profile/skills-section";
import { SocialLinksSection } from "@/components/profile/social-links-section";
import { useToast } from "@/components/ui/toast-provider";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { getInitials } from "@/lib/auth-session";
import {
  formatDateTimeId,
  getAcademicStatusLabel,
  getAccountStatusMeta,
  getChangeRequestStatusMeta,
  getChangeRequestTypeLabel,
  getErrorMessage,
  getRoleMeta,
  getVerificationMeta,
  unwrapItems,
} from "@/lib/formatters";
import type {
  AlumniUser,
  ChangeRequestType,
  ProfileChangeRequest,
  RegistrationStatusHistoryItem,
  SocialLink,
  UserCertificate,
  UserExperience,
  UserSkill,
} from "@/types/forum";

interface ProfilContentProps {
  user: AlumniUser;
  isVerifiedMember: boolean;
  canAccessCommunity: boolean;
  refreshUser: () => Promise<AlumniUser | null>;
  setUser: (user: AlumniUser | null) => void;
  justApproved: boolean;
  onCheckStatus: () => Promise<void>;
  checkingStatus: boolean;
  statusFeedback: string | null;
}

function ProfilContent({
  user,
  isVerifiedMember,
  canAccessCommunity,
  refreshUser,
  setUser,
  justApproved,
  onCheckStatus,
  checkingStatus,
  statusFeedback,
}: ProfilContentProps) {
  const toast = useToast();
  const resubmitSectionRef = useRef<HTMLElement | null>(null);

  // 1. Biodata form state initialized from user prop
  const [fullName, setFullName] = useState(user.fullName ?? "");
  const [graduationYear, setGraduationYear] = useState(
    user.graduationYear ? String(user.graduationYear) : "",
  );
  const [roleTitle, setRoleTitle] = useState(user.roleTitle ?? "");
  const [company, setCompany] = useState(user.company ?? "");
  const [headline, setHeadline] = useState(user.headline ?? "");
  const [concentration, setConcentration] = useState(user.concentration ?? "");
  const [city, setCity] = useState(user.city ?? "");
  const [phone, setPhone] = useState(user.phone ?? "");
  const [linkedinUrl, setLinkedinUrl] = useState(user.linkedinUrl ?? "");
  const [bio, setBio] = useState(user.bio ?? "");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);

  // 2. Resubmit verification form state
  const [resubmitFullName, setResubmitFullName] = useState(user.fullName ?? "");
  const [resubmitNim, setResubmitNim] = useState(user.nim ?? "");
  const [resubmitCohortYear, setResubmitCohortYear] = useState(
    String(user.cohortYear ?? ""),
  );
  const [resubmitGradYear, setResubmitGradYear] = useState(
    user.graduationYear ? String(user.graduationYear) : "",
  );
  const [resubmitUniversity, setResubmitUniversity] = useState(
    user.university ?? "Universitas Widyatama",
  );
  const [resubmitFaculty, setResubmitFaculty] = useState(
    user.faculty ?? "Fakultas Teknik",
  );
  const [resubmitStudyProgram, setResubmitStudyProgram] = useState(
    user.studyProgram ?? "Sistem Informasi",
  );
  const [resubmitConcentration, setResubmitConcentration] = useState(
    user.concentration ?? "",
  );
  const [docFile, setDocFile] = useState<File | null>(null);
  const [resubmitSaving, setResubmitSaving] = useState(false);
  const [resubmitError, setResubmitError] = useState<string | null>(null);
  const [resubmitSuccess, setResubmitSuccess] = useState<string | null>(null);

  // 1b. Portfolio state (social links, certificates, experiences, skills)
  const [socialLinks, setSocialLinks] = useState<SocialLink[]>([]);
  const [socialLinksLoading, setSocialLinksLoading] = useState(true);
  const [socialLinksError, setSocialLinksError] = useState<string | null>(null);
  const [socialLinksTick, setSocialLinksTick] = useState(0);

  const [certificates, setCertificates] = useState<UserCertificate[]>([]);
  const [certificatesLoading, setCertificatesLoading] = useState(true);
  const [certificatesError, setCertificatesError] = useState<string | null>(null);
  const [certificatesTick, setCertificatesTick] = useState(0);

  const [experiences, setExperiences] = useState<UserExperience[]>([]);
  const [experiencesLoading, setExperiencesLoading] = useState(true);
  const [experiencesError, setExperiencesError] = useState<string | null>(null);
  const [experiencesTick, setExperiencesTick] = useState(0);

  const [skills, setSkills] = useState<UserSkill[]>([]);
  const [skillsLoading, setSkillsLoading] = useState(true);
  const [skillsError, setSkillsError] = useState<string | null>(null);
  const [skillsTick, setSkillsTick] = useState(0);

  // 3. Registration timeline state
  const [history, setHistory] = useState<RegistrationStatusHistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyTick, setHistoryTick] = useState(0);

  // 4. Privacy settings state
  const [isVisibleInDirectory, setIsVisibleInDirectory] = useState(
    user.isVisibleInDirectory ?? true,
  );
  const [showEmailInDirectory, setShowEmailInDirectory] = useState(
    user.showEmailInDirectory ?? false,
  );
  const [showPhoneInDirectory, setShowPhoneInDirectory] = useState(
    user.showPhoneInDirectory ?? false,
  );
  const [privacySaving, setPrivacySaving] = useState(false);
  const [privacyError, setPrivacyError] = useState<string | null>(null);
  const [privacySuccess, setPrivacySuccess] = useState<string | null>(null);

  // 5. Change requests state
  const [requests, setRequests] = useState<ProfileChangeRequest[]>([]);
  const [requestsLoading, setRequestsLoading] = useState(true);
  const [requestsError, setRequestsError] = useState<string | null>(null);
  const [requestsTick, setRequestsTick] = useState(0);

  const [reqType, setReqType] = useState<ChangeRequestType>(
    isVerifiedMember ? "ACADEMIC_CORRECTION" : "ACCOUNT_DELETION",
  );
  const [reqNim, setReqNim] = useState(user.nim ?? "");
  const [reqFullName, setReqFullName] = useState(user.fullName ?? "");
  const [reqCohortYear, setReqCohortYear] = useState(
    String(user.cohortYear ?? ""),
  );
  const [reqGradYear, setReqGradYear] = useState(
    user.graduationYear ? String(user.graduationYear) : "",
  );
  const [reqStudyProgram, setReqStudyProgram] = useState(
    user.studyProgram ?? "Sistem Informasi",
  );
  const [reqConcentration, setReqConcentration] = useState(
    user.concentration ?? "",
  );
  const [reqRoleTitle, setReqRoleTitle] = useState(user.roleTitle ?? "");
  const [reqCompany, setReqCompany] = useState(user.company ?? "");
  const [reqCity, setReqCity] = useState(user.city ?? "");
  const [reqConfirmDelete, setReqConfirmDelete] = useState(false);
  const [reqReason, setReqReason] = useState("");
  const [reqSubmitting, setReqSubmitting] = useState(false);
  const [reqFormError, setReqFormError] = useState<string | null>(null);
  const [reqFormSuccess, setReqFormSuccess] = useState<string | null>(null);

  // 6. Password form state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSuccess, setPwSuccess] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiFetch<
      | RegistrationStatusHistoryItem[]
      | { items?: RegistrationStatusHistoryItem[] }
    >("/api/users/me/registration-history")
      .then((res) => {
        if (cancelled) return;
        setHistory(unwrapItems<RegistrationStatusHistoryItem>(res, ["history"]));
        setHistoryError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setHistoryError(
          getErrorMessage(err, "Gagal memuat riwayat proses verifikasi."),
        );
      })
      .finally(() => {
        if (!cancelled) setHistoryLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [historyTick]);

  useEffect(() => {
    let cancelled = false;
    apiFetch<SocialLink[] | { items?: SocialLink[] }>(
      "/api/users/me/social-links",
    )
      .then((res) => {
        if (cancelled) return;
        setSocialLinks(unwrapItems<SocialLink>(res, ["items", "data"]));
        setSocialLinksError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setSocialLinksError(
          getErrorMessage(err, "Gagal memuat tautan pribadi & sosial Anda."),
        );
      })
      .finally(() => {
        if (!cancelled) setSocialLinksLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [socialLinksTick]);

  useEffect(() => {
    let cancelled = false;
    apiFetch<UserCertificate[] | { items?: UserCertificate[] }>(
      "/api/users/me/certificates",
    )
      .then((res) => {
        if (cancelled) return;
        setCertificates(
          unwrapItems<UserCertificate>(res, ["certificates", "items", "data"]),
        );
        setCertificatesError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setCertificatesError(
          getErrorMessage(err, "Gagal memuat daftar lisensi & sertifikasi."),
        );
      })
      .finally(() => {
        if (!cancelled) setCertificatesLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [certificatesTick]);

  useEffect(() => {
    let cancelled = false;
    apiFetch<UserExperience[] | { items?: UserExperience[] }>(
      "/api/users/me/experiences",
    )
      .then((res) => {
        if (cancelled) return;
        setExperiences(
          unwrapItems<UserExperience>(res, ["experiences", "items", "data"]),
        );
        setExperiencesError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setExperiencesError(
          getErrorMessage(err, "Gagal memuat riwayat pengalaman."),
        );
      })
      .finally(() => {
        if (!cancelled) setExperiencesLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [experiencesTick]);

  useEffect(() => {
    let cancelled = false;
    apiFetch<UserSkill[] | { items?: UserSkill[] }>("/api/users/me/skills")
      .then((res) => {
        if (cancelled) return;
        setSkills(unwrapItems<UserSkill>(res, ["skills", "items", "data"]));
        setSkillsError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setSkillsError(getErrorMessage(err, "Gagal memuat daftar keahlian."));
      })
      .finally(() => {
        if (!cancelled) setSkillsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [skillsTick]);

  useEffect(() => {
    let cancelled = false;
    apiFetch<ProfileChangeRequest[] | { items?: ProfileChangeRequest[] }>(
      "/api/requests/me",
    )
      .then((res) => {
        if (cancelled) return;
        setRequests(unwrapItems<ProfileChangeRequest>(res, ["requests"]));
        setRequestsError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setRequestsError(
          getErrorMessage(err, "Gagal memuat daftar pengajuan perubahan data."),
        );
      })
      .finally(() => {
        if (!cancelled) setRequestsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [requestsTick]);

  const reloadHistory = useCallback(() => {
    setHistoryLoading(true);
    setHistoryError(null);
    setHistoryTick((n) => n + 1);
  }, []);

  const reloadRequests = useCallback(() => {
    setRequestsLoading(true);
    setRequestsError(null);
    setRequestsTick((n) => n + 1);
  }, []);

  const reloadSocialLinks = useCallback(() => {
    setSocialLinksLoading(true);
    setSocialLinksError(null);
    setSocialLinksTick((n) => n + 1);
  }, []);

  const reloadCertificates = useCallback(() => {
    setCertificatesLoading(true);
    setCertificatesError(null);
    setCertificatesTick((n) => n + 1);
  }, []);

  const reloadExperiences = useCallback(() => {
    setExperiencesLoading(true);
    setExperiencesError(null);
    setExperiencesTick((n) => n + 1);
  }, []);

  const reloadSkills = useCallback(() => {
    setSkillsLoading(true);
    setSkillsError(null);
    setSkillsTick((n) => n + 1);
  }, []);

  function scrollToResubmit() {
    resubmitSectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  async function handleSaveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (fullName.trim().length < 2) {
      setProfileError("Nama lengkap minimal 2 karakter.");
      return;
    }

    const parsedGradYear = graduationYear.trim()
      ? Number(graduationYear.trim())
      : null;
    if (
      parsedGradYear !== null &&
      (!Number.isInteger(parsedGradYear) ||
        parsedGradYear < 1990 ||
        parsedGradYear > 2040)
    ) {
      setProfileError("Tahun lulus harus berada di antara 1990 dan 2040.");
      return;
    }

    setProfileSaving(true);
    setProfileError(null);
    setProfileSuccess(null);
    try {
      await apiFetch<{ user: AlumniUser }>("/api/users/me", {
        method: "PATCH",
        body: JSON.stringify({
          fullName: fullName.trim(),
          graduationYear: parsedGradYear,
          roleTitle: roleTitle.trim() || null,
          company: company.trim() || null,
          headline: headline.trim() || null,
          concentration: concentration.trim() || null,
          bio: bio.trim() || null,
          phone: phone.trim() || null,
          linkedinUrl: linkedinUrl.trim() || null,
          city: city.trim() || null,
        }),
      });
      await refreshUser();
      setProfileSuccess("Biodata profil berhasil diperbarui.");
      toast.success("Profil diperbarui", "Biodata dan informasi karir telah disimpan.");
    } catch (err) {
      const message = getErrorMessage(err, "Gagal memperbarui biodata profil.");
      setProfileError(message);
      toast.error("Gagal memperbarui profil", message);
    } finally {
      setProfileSaving(false);
    }
  }

  async function handleResubmitVerification(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (resubmitFullName.trim().length < 2) {
      setResubmitError("Nama lengkap minimal 2 karakter.");
      return;
    }
    if (!/^\d{8,14}$/.test(resubmitNim.trim())) {
      setResubmitError("NIM harus terdiri dari 8 sampai 14 digit angka.");
      return;
    }

    setResubmitSaving(true);
    setResubmitError(null);
    setResubmitSuccess(null);
    try {
      const formData = new FormData();
      formData.append("fullName", resubmitFullName.trim());
      formData.append("nim", resubmitNim.trim());
      if (resubmitCohortYear.trim()) {
        formData.append("cohortYear", resubmitCohortYear.trim());
      }
      if (resubmitGradYear.trim()) {
        formData.append("graduationYear", resubmitGradYear.trim());
      }
      if (resubmitUniversity.trim()) {
        formData.append("university", resubmitUniversity.trim());
      }
      if (resubmitFaculty.trim()) {
        formData.append("faculty", resubmitFaculty.trim());
      }
      if (resubmitStudyProgram.trim()) {
        formData.append("studyProgram", resubmitStudyProgram.trim());
      }
      formData.append("concentration", resubmitConcentration.trim());
      if (docFile) {
        formData.append("verificationDocument", docFile);
      }

      const res = await apiFetch<{ user?: AlumniUser }>(
        "/api/users/me/resubmit-verification",
        {
          method: "PATCH",
          body: formData,
        },
      );

      if (res?.user) {
        setUser(res.user);
      } else {
        await refreshUser();
      }
      setDocFile(null);
      reloadHistory();
      setResubmitSuccess(
        "Data dan dokumen verifikasi berhasil dikirim ulang untuk ditinjau admin.",
      );
      toast.success(
        "Verifikasi dikirim ulang",
        "Data dan dokumen Anda masuk kembali ke antrean peninjauan.",
      );
    } catch (err) {
      const message = getErrorMessage(
        err,
        "Gagal mengirim ulang pengajuan verifikasi.",
      );
      setResubmitError(message);
      toast.error("Gagal mengirim ulang verifikasi", message);
    } finally {
      setResubmitSaving(false);
    }
  }

  async function handleSavePrivacy(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPrivacySaving(true);
    setPrivacyError(null);
    setPrivacySuccess(null);
    try {
      const res = await apiFetch<{ user?: AlumniUser }>("/api/users/me/privacy", {
        method: "PATCH",
        body: JSON.stringify({
          isVisibleInDirectory,
          showEmailInDirectory,
          showPhoneInDirectory,
        }),
      });
      if (res?.user) {
        setUser(res.user);
      } else {
        await refreshUser();
      }
      setPrivacySuccess("Pengaturan privasi direktori berhasil disimpan.");
      toast.success(
        "Privasi direktori disimpan",
        "Preferensi tampilan kontak Anda telah diperbarui.",
      );
    } catch (err) {
      const message = getErrorMessage(err, "Gagal menyimpan pengaturan privasi.");
      setPrivacyError(message);
      toast.error("Gagal menyimpan privasi", message);
    } finally {
      setPrivacySaving(false);
    }
  }

  async function handleSubmitChangeRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const effectiveType: ChangeRequestType = isVerifiedMember
      ? reqType
      : "ACCOUNT_DELETION";

    if (reqReason.trim().length < 10) {
      setReqFormError("Alasan pengajuan minimal 10 karakter.");
      return;
    }
    if (effectiveType === "ACCOUNT_DELETION" && !reqConfirmDelete) {
      setReqFormError(
        "Centang konfirmasi permintaan penghapusan/penonaktifan akun terlebih dahulu.",
      );
      return;
    }

    let payload: Record<string, unknown> = {};
    if (effectiveType === "ACADEMIC_CORRECTION") {
      payload = {
        ...(reqFullName.trim() ? { fullName: reqFullName.trim() } : {}),
        ...(reqNim.trim() ? { nim: reqNim.trim() } : {}),
        ...(reqCohortYear.trim()
          ? { cohortYear: Number(reqCohortYear.trim()) }
          : {}),
        ...(reqGradYear.trim()
          ? { graduationYear: Number(reqGradYear.trim()) }
          : {}),
        ...(reqStudyProgram.trim()
          ? { studyProgram: reqStudyProgram.trim() }
          : {}),
        concentration: reqConcentration.trim() || null,
      };
    } else if (effectiveType === "PROFILE_UPDATE") {
      payload = {
        ...(reqFullName.trim() ? { fullName: reqFullName.trim() } : {}),
        roleTitle: reqRoleTitle.trim() || null,
        company: reqCompany.trim() || null,
        city: reqCity.trim() || null,
      };
    } else {
      payload = { confirmDeletion: true };
    }

    setReqSubmitting(true);
    setReqFormError(null);
    setReqFormSuccess(null);
    try {
      const created = await apiFetch<ProfileChangeRequest>("/api/requests", {
        method: "POST",
        body: JSON.stringify({
          type: effectiveType,
          payload,
          reason: reqReason.trim(),
        }),
      });
      setRequests((prev) => [created, ...prev]);
      setReqReason("");
      setReqConfirmDelete(false);
      setReqFormSuccess(
        "Pengajuan perubahan data berhasil dikirim untuk ditinjau admin.",
      );
      toast.success(
        "Pengajuan terkirim",
        "Permintaan perubahan data Anda akan ditinjau oleh administrator.",
      );
    } catch (err) {
      const message = getErrorMessage(err, "Gagal mengirim pengajuan.");
      setReqFormError(message);
      toast.error("Gagal mengirim pengajuan", message);
    } finally {
      setReqSubmitting(false);
    }
  }

  async function handleChangePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!currentPassword) {
      setPwError("Kata sandi saat ini wajib diisi.");
      return;
    }
    if (newPassword.length < 8) {
      setPwError("Kata sandi baru minimal 8 karakter.");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwError("Konfirmasi kata sandi baru tidak cocok.");
      return;
    }

    setPwSaving(true);
    setPwError(null);
    setPwSuccess(null);
    try {
      await apiFetch("/api/users/me/change-password", {
        method: "POST",
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmNewPassword,
        }),
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      setPwSuccess("Kata sandi berhasil diperbarui.");
      toast.success(
        "Kata sandi diperbarui",
        "Keamanan akun Anda telah diperbarui dengan kata sandi baru.",
      );
    } catch (err) {
      const message = getErrorMessage(err, "Gagal mengubah kata sandi.");
      setPwError(message);
      toast.error("Gagal mengubah kata sandi", message);
    } finally {
      setPwSaving(false);
    }
  }

  const verificationMeta = getVerificationMeta(
    user.verificationStatus,
    user.isVerified,
  );
  const accountMeta = getAccountStatusMeta(user.accountStatus, user.isActive);
  const roleMeta = getRoleMeta(user.role);
  const isUnderReview = user.verificationStatus === "UNDER_REVIEW";
  const canResubmitVerification =
    !isVerifiedMember &&
    (user.verificationStatus === "NEEDS_REVISION" ||
      user.verificationStatus === "REJECTED" ||
      user.verificationStatus === "PENDING");
  const showVerificationBanner = !isVerifiedMember;
  const showCommunityRevokedBanner = isVerifiedMember && !canAccessCommunity;

  const verificationSection = (
    <section
      id="verifikasi-resubmit"
      ref={resubmitSectionRef}
      className="bento-card rounded-[12px] p-6 sm:p-8"
    >
      <div className="flex items-start gap-3 border-b border-[#E6E5E0] pb-4">
        <ShieldCheckIcon className="mt-0.5 h-5 w-5 shrink-0 text-[#6B6A66]" />
        <div>
          <h2 className="font-sans text-[17px] font-semibold tracking-[-0.015em] text-[#111111]">
            {isUnderReview
              ? "Verifikasi Sedang Ditinjau"
              : "Perbaiki & Ajukan Ulang Verifikasi"}
          </h2>
          <p className="mt-1 text-xs text-[#6B6A66]">
            {isUnderReview
              ? "Data dan dokumen Anda saat ini sedang diperiksa oleh tim verifikator."
              : "Perbarui data akademik atau unggah ulang pindaian KTM/ijazah (JPG/PNG/PDF, maks. 5 MB) agar dapat ditinjau ulang oleh admin verifikator."}
          </p>
        </div>
      </div>

      {isUnderReview ? (
        <div className="mt-5 rounded-[8px] border border-[#E6E5E0] border-l-[3px] border-l-[#2563EB] bg-[#FBFBFA] px-4 py-3.5 text-xs leading-relaxed text-[#2F3437]">
          <p className="font-semibold text-[#111111]">
            Pengajuan Ulang Dikunci Sementara
          </p>
          <p className="mt-1 text-[#6B6A66]">
            Tim verifikator sedang meninjau berkas Anda. Formulir perbaikan akan
            kembali terbuka apabila verifikator meminta revisi data atau
            dokumen.
          </p>
        </div>
      ) : (
        <form
          onSubmit={(e) => void handleResubmitVerification(e)}
          className="mt-5 space-y-4"
        >
          {resubmitError ? (
            <div
              role="alert"
              className="rounded-[8px] border border-[#9F2F2D]/15 bg-[#FDEBEC] px-3.5 py-2.5 text-xs text-[#9F2F2D]"
            >
              {resubmitError}
            </div>
          ) : null}
          {resubmitSuccess ? (
            <div
              role="status"
              className="rounded-[8px] border border-[#346538]/20 bg-[#EDF3EC] px-3.5 py-2.5 text-xs text-[#346538]"
            >
              {resubmitSuccess}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="resubmit-fullname"
                className="block text-xs font-medium text-[#111111]"
              >
                Nama Lengkap Sesuai Dokumen
              </label>
              <input
                id="resubmit-fullname"
                type="text"
                value={resubmitFullName}
                onChange={(e) => setResubmitFullName(e.target.value)}
                className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="resubmit-nim"
                className="block text-xs font-medium text-[#111111]"
              >
                NIM
              </label>
              <input
                id="resubmit-nim"
                type="text"
                value={resubmitNim}
                onChange={(e) => setResubmitNim(e.target.value)}
                className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div>
              <label
                htmlFor="resubmit-cohort"
                className="block text-xs font-medium text-[#111111]"
              >
                Angkatan
              </label>
              <input
                id="resubmit-cohort"
                type="number"
                value={resubmitCohortYear}
                onChange={(e) => setResubmitCohortYear(e.target.value)}
                className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="resubmit-grad"
                className="block text-xs font-medium text-[#111111]"
              >
                Tahun Lulus
              </label>
              <input
                id="resubmit-grad"
                type="number"
                placeholder="2023"
                value={resubmitGradYear}
                onChange={(e) => setResubmitGradYear(e.target.value)}
                className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="resubmit-prodi"
                className="block text-xs font-medium text-[#111111]"
              >
                Program Studi
              </label>
              <input
                id="resubmit-prodi"
                type="text"
                value={resubmitStudyProgram}
                onChange={(e) => setResubmitStudyProgram(e.target.value)}
                className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="resubmit-conc"
                className="block text-xs font-medium text-[#111111]"
              >
                Konsentrasi
              </label>
              <input
                id="resubmit-conc"
                type="text"
                value={resubmitConcentration}
                onChange={(e) => setResubmitConcentration(e.target.value)}
                className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="resubmit-univ"
                className="block text-xs font-medium text-[#111111]"
              >
                Universitas
              </label>
              <input
                id="resubmit-univ"
                type="text"
                value={resubmitUniversity}
                onChange={(e) => setResubmitUniversity(e.target.value)}
                className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="resubmit-faculty"
                className="block text-xs font-medium text-[#111111]"
              >
                Fakultas
              </label>
              <input
                id="resubmit-faculty"
                type="text"
                value={resubmitFaculty}
                onChange={(e) => setResubmitFaculty(e.target.value)}
                className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
              />
            </div>
          </div>

          {user.verificationDocPath ? (
            <p className="font-mono text-[11px] text-[#787774]">
              Berkas tersimpan saat ini:{" "}
              <span className="text-[#111111]">
                {user.verificationDocPath.split("/").pop()}
              </span>
            </p>
          ) : null}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <label className="flex flex-1 cursor-pointer items-center gap-3 rounded-[8px] border border-dashed border-[#CFCFCF] bg-[#F9F9F8] px-4 py-3 text-xs text-[#2F3437] transition-colors hover:border-[#111111]">
              <UploadIcon className="h-4 w-4 shrink-0 text-[#787774]" />
              <span className="truncate">
                {docFile
                  ? docFile.name
                  : "Pilih berkas KTM / Ijazah baru (opsional jika hanya memperbaiki teks)..."}
              </span>
              <input
                type="file"
                accept="image/*,.pdf"
                onChange={(e) => {
                  setDocFile(e.target.files?.[0] ?? null);
                  setResubmitError(null);
                }}
                className="sr-only"
              />
            </label>

            <button
              type="submit"
              disabled={resubmitSaving}
              className="rounded-[6px] bg-[#111111] px-4 py-3 text-xs font-medium text-[#FFFFFF] transition-all hover:bg-[#333333] disabled:opacity-50"
            >
              {resubmitSaving ? "Mengirim..." : "Kirim Ulang Verifikasi"}
            </button>
          </div>
        </form>
      )}
    </section>
  );

  const verificationBannerAccent =
    user.verificationStatus === "REJECTED"
      ? "border-l-[#DC2626]"
      : user.verificationStatus === "UNDER_REVIEW"
        ? "border-l-[#2563EB]"
        : "border-l-[#D97706]";

  return (
    <div className="mt-8 space-y-8">
      {/* Status & Access Banners */}
      {justApproved && canAccessCommunity ? (
        <div
          role="status"
          className="flex flex-col justify-between gap-4 rounded-[10px] border border-[#E6E5E0] border-l-[3px] border-l-[#16A34A] bg-[#FFFFFF] px-5 py-5 sm:flex-row sm:items-center sm:px-6"
        >
          <div className="flex items-start gap-3">
            <CheckIcon className="mt-0.5 h-5 w-5 shrink-0 text-[#16A34A]" />
            <div>
              <p className="text-sm font-semibold text-[#111111]">
                Akun Anda telah disetujui dan terverifikasi
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#6B6A66]">
                Seluruh fitur forum diskusi, direktori alumni, lowongan, dan
                pengumuman kini sudah dapat diakses penuh.
              </p>
            </div>
          </div>
          <Link
            href="/"
            className="inline-flex shrink-0 items-center gap-2 self-start rounded-[6px] bg-[#111111] px-4 py-2 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#2F3437] sm:self-auto"
          >
            <span>Masuk ke Beranda</span>
            <ArrowRightIcon className="h-3.5 w-3.5" />
          </Link>
        </div>
      ) : null}

      {showVerificationBanner ? (
        <section
          aria-label="Status verifikasi akun"
          className={`rounded-[10px] border border-[#E6E5E0] border-l-[3px] ${verificationBannerAccent} bg-[#FFFFFF] p-5 sm:p-6`}
        >
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <AdminStatusDot
                  label={verificationMeta.label}
                  dotClass={verificationMeta.dotClass}
                />
                <span className="text-[#D4D3CE]">&middot;</span>
                <span className="text-xs text-[#6B6A66]">
                  Akses terbatas ke halaman profil
                </span>
              </div>

              <h2 className="font-sans text-[18px] font-semibold tracking-[-0.015em] text-[#111111]">
                {user.verificationStatus === "NEEDS_REVISION"
                  ? "Verifikasi Akun Memerlukan Perbaikan"
                  : user.verificationStatus === "REJECTED"
                    ? "Pengajuan Verifikasi Ditolak"
                    : user.verificationStatus === "UNDER_REVIEW"
                      ? "Akun Anda Sedang Ditinjau Verifikator"
                      : "Akun Anda Menunggu Verifikasi Administrator"}
              </h2>

              <p className="max-w-2xl text-xs leading-relaxed text-[#2F3437]">
                {user.verificationStatus === "NEEDS_REVISION"
                  ? "Administrator meminta Anda memperbarui data akademik atau mengunggah ulang dokumen KTM/ijazah sebelum akses penuh forum dibuka."
                  : user.verificationStatus === "REJECTED"
                    ? "Pengajuan verifikasi sebelumnya tidak dapat disetujui. Perbaiki data/dokumen Anda di bawah ini untuk mengajukan peninjauan ulang."
                    : user.verificationStatus === "UNDER_REVIEW"
                      ? "Dokumen Anda sedang diperiksa oleh tim verifikator. Akses ke beranda, direktori, lowongan, dan pengumuman akan terbuka otomatis setelah disetujui."
                      : "Saat ini akses Anda dibatasi hanya pada halaman Profil & Verifikasi hingga administrator menyetujui keanggotaan Anda."}
              </p>

              {user.verificationNote ? (
                <div className="min-w-0 break-words [overflow-wrap:anywhere] rounded-[8px] border border-[#E6E5E0] bg-[#FBFBFA] px-4 py-3 text-xs text-[#111111]">
                  <span className="font-semibold">
                    Catatan dari Administrator:{" "}
                  </span>
                  <span>{user.verificationNote}</span>
                </div>
              ) : null}

              {statusFeedback ? (
                <p className="font-mono text-[11px] text-[#6B6A66]">
                  {statusFeedback}
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2 md:shrink-0">
              {canResubmitVerification ? (
                <button
                  type="button"
                  onClick={scrollToResubmit}
                  className="h-9 whitespace-nowrap rounded-[6px] bg-[#111111] px-3.5 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#2F3437]"
                >
                  Perbaiki Data &amp; Dokumen
                </button>
              ) : null}
              <button
                type="button"
                disabled={checkingStatus}
                onClick={() => void onCheckStatus()}
                className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3.5 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F5F5F3] disabled:opacity-60"
              >
                <RefreshIcon className="h-3.5 w-3.5" />
                <span>{checkingStatus ? "Memeriksa..." : "Periksa Status"}</span>
              </button>
            </div>
          </div>
        </section>
      ) : null}

      {showCommunityRevokedBanner ? (
        <div
          role="status"
          className="rounded-[10px] border border-[#E6E5E0] border-l-[3px] border-l-[#D97706] bg-[#FFFFFF] px-5 py-4 text-xs leading-relaxed text-[#2F3437]"
        >
          Akses portal komunitas Anda sedang dibatasi oleh administrator. Anda
          tetap dapat mengelola profil dan notifikasi di halaman ini.
        </div>
      ) : null}

      {/* Compact Public Profile Overview Strip */}
      <div className="flex flex-col justify-between gap-3 rounded-[10px] border border-[#E6E5E0] bg-[#FFFFFF] px-5 py-3.5 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#111111]">
            Profil Publik Direktori Alumni
          </p>
          <p className="mt-0.5 text-[11px] text-[#6B6A66]">
            {isVerifiedMember && canAccessCommunity
              ? user.isVisibleInDirectory === false
                ? "Profil Anda sedang disembunyikan dari pencarian direktori, namun Anda tetap dapat melihat pratinjau."
                : "Lihat tampilan publik profil lengkap beserta pengalaman, sertifikat, keahlian, dan tautan Anda."
              : "Profil publik akan dapat diakses oleh sesama anggota setelah akun Anda terverifikasi."}
          </p>
        </div>
        {isVerifiedMember && canAccessCommunity ? (
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <Link
              href="/kiriman-saya"
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[6px] border border-[#E6E5E0] bg-[#FFFFFF] px-3.5 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F5F5F3]"
            >
              <span>Kiriman Saya</span>
            </Link>
            <Link
              href={`/alumni/${user.id}`}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[6px] bg-[#111111] px-3.5 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#333333]"
            >
              <span>Lihat Profil Publik Saya</span>
              <ExternalLinkIcon className="h-3.5 w-3.5" />
            </Link>
          </div>
        ) : (
          <span className="inline-flex h-8 shrink-0 items-center self-start rounded-[6px] border border-[#E6E5E0] bg-[#F5F5F3] px-3 font-mono text-[10px] text-[#6B6A66] sm:self-auto">
            Menunggu verifikasi
          </span>
        )}
      </div>

      {/* 1. Academic & Verification Identity Card + Timeline */}
      <section className="bento-card rounded-[12px] p-6 sm:p-8">
        <ProfileMediaCard user={user} onUserUpdated={setUser} />
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
          <div className="flex items-start gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-[8px] border border-[#1B2A59]/20 bg-[#1B2A59] font-mono text-base font-semibold text-[#FFFFFF]">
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
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="min-w-0 break-words [overflow-wrap:anywhere] font-sans text-[20px] font-semibold tracking-[-0.015em] text-[#111111]">
                  {user.fullName}
                </h2>
                <AdminStatusDot
                  label={verificationMeta.label}
                  dotClass={verificationMeta.dotClass}
                />
                <AdminStatusDot
                  label={`Akun ${accountMeta.label}`}
                  dotClass={accountMeta.dotClass}
                  muted
                />
              </div>
              <p className="mt-1 break-all font-mono text-xs text-[#6B6A66]">
                NIM {user.nim} &middot; {user.email}
              </p>
              <p className="mt-1 min-w-0 break-words [overflow-wrap:anywhere] text-xs text-[#2F3437]">
                {getAcademicStatusLabel(user.academicStatus)} &middot;{" "}
                {user.studyProgram} (Angkatan {user.cohortYear}
                {user.graduationYear ? `, Lulus ${user.graduationYear}` : ""})
                &middot; {user.university}
              </p>
            </div>
          </div>

          <div className="rounded-[8px] border border-[#E6E5E0] bg-[#FBFBFA] px-4 py-3 font-mono text-[11px] text-[#6B6A66]">
            <div>
              Email Terkonfirmasi:{" "}
              <span className="text-[#111111]">
                {user.emailVerifiedAt
                  ? formatDateTimeId(user.emailVerifiedAt)
                  : "Belum terkonfirmasi"}
              </span>
            </div>
            <div className="mt-1">
              Peran Akun:{" "}
              <span className="text-[#111111]">{roleMeta.label}</span>
            </div>
          </div>
        </div>

        {/* Registration Timeline */}
        <div className="mt-6 border-t border-[#E6E5E0] pt-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ActivityIcon className="h-4 w-4 text-[#6B6A66]" />
              <h3 className="text-[13px] font-semibold text-[#111111]">
                Riwayat proses pendaftaran &amp; verifikasi
              </h3>
            </div>
            <button
              type="button"
              onClick={reloadHistory}
              className="inline-flex items-center gap-1 font-mono text-[11px] text-[#6B6A66] hover:text-[#111111]"
            >
              <RefreshIcon className="h-3 w-3" />
              <span>Segarkan</span>
            </button>
          </div>

          {historyLoading ? (
            <div className="mt-3 h-16 animate-pulse rounded-[8px] bg-[#F5F5F3]" />
          ) : historyError ? (
            <p className="mt-3 text-xs text-[#9F2F2D]">{historyError}</p>
          ) : history.length === 0 ? (
            <p className="mt-3 text-xs text-[#6B6A66]">
              Belum ada catatan perubahan status verifikasi.
            </p>
          ) : (
            <ol className="mt-4 space-y-3 border-l border-[#E6E5E0] pl-4">
              {history.map((item) => {
                const toMeta = getVerificationMeta(item.toStatus);
                return (
                  <li key={item.id} className="relative text-xs">
                    <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full border border-[#E6E5E0] bg-[#111111]" />
                    <div className="flex flex-wrap items-center gap-2.5">
                      <AdminStatusDot
                        label={toMeta.label}
                        dotClass={toMeta.dotClass}
                      />
                      <time className="font-mono text-[11px] text-[#6B6A66]">
                        {formatDateTimeId(item.createdAt)}
                      </time>
                      {item.changedBy ? (
                        <span className="font-mono text-[11px] text-[#6B6A66]">
                          oleh {item.changedBy.fullName}
                        </span>
                      ) : null}
                    </div>
                    {item.reason ? (
                      <p className="mt-1 min-w-0 break-words [overflow-wrap:anywhere] text-xs text-[#2F3437]">
                        {item.reason}
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </section>

      {/* For unverified users, place Resubmission immediately above portfolio & biodata */}
      {!isVerifiedMember ? verificationSection : null}

      {/* 2. LinkedIn-style Portfolio Sections */}
      <div className="space-y-6">
        <ExperiencesSection
          mode="edit"
          experiences={experiences}
          onExperiencesChange={setExperiences}
          isLoading={experiencesLoading}
          error={experiencesError}
          onRetry={reloadExperiences}
        />

        <CertificatesSection
          mode="edit"
          certificates={certificates}
          onCertificatesChange={setCertificates}
          isLoading={certificatesLoading}
          error={certificatesError}
          onRetry={reloadCertificates}
        />

        <SkillsSection
          mode="edit"
          skills={skills}
          onSkillsChange={setSkills}
          isLoading={skillsLoading}
          error={skillsError}
          onRetry={reloadSkills}
        />

        <SocialLinksSection
          mode="edit"
          links={socialLinks}
          onLinksChange={setSocialLinks}
          isLoading={socialLinksLoading}
          error={socialLinksError}
          onRetry={reloadSocialLinks}
        />
      </div>

      {/* 3. Edit Biodata + Privacy + Password Grid */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* Form Edit Biodata */}
        <section className="bento-card rounded-[12px] p-6 sm:p-8 lg:col-span-7">
          <h2 className="border-b border-[#E6E5E0] pb-4 font-sans text-[17px] font-semibold tracking-[-0.015em] text-[#111111]">
            Ubah Biodata &amp; Informasi Karir
          </h2>

          <form
            onSubmit={(e) => void handleSaveProfile(e)}
            className="mt-5 space-y-4"
          >
            {profileError ? (
              <div
                role="alert"
                className="rounded-[8px] border border-[#9F2F2D]/15 bg-[#FDEBEC] px-3.5 py-2.5 text-xs text-[#9F2F2D]"
              >
                {profileError}
              </div>
            ) : null}
            {profileSuccess ? (
              <div
                role="status"
                className="rounded-[8px] border border-[#346538]/20 bg-[#EDF3EC] px-3.5 py-2.5 text-xs text-[#346538]"
              >
                {profileSuccess}
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label
                  htmlFor="prof-fullname"
                  className="block text-xs font-medium text-[#111111]"
                >
                  Nama Lengkap
                </label>
                <input
                  id="prof-fullname"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="prof-grad-year"
                  className="block text-xs font-medium text-[#111111]"
                >
                  Tahun Lulus
                </label>
                <input
                  id="prof-grad-year"
                  type="number"
                  value={graduationYear}
                  onChange={(e) => setGraduationYear(e.target.value)}
                  placeholder="2023"
                  className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="prof-headline"
                  className="block text-xs font-medium text-[#111111]"
                >
                  Headline Profil
                </label>
                <span className="font-mono text-[10px] tabular-nums text-[#6B6A66]">
                  {headline.length} / 160
                </span>
              </div>
              <input
                id="prof-headline"
                type="text"
                maxLength={160}
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="Contoh: Product Systems Analyst | Membantu UMKM Go-Digital · SI '20"
                className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
              />
              <p className="mt-1 text-[11px] text-[#6B6A66]">
                Ringkasan satu baris yang tampil tepat di bawah nama Anda pada
                direktori &amp; halaman profil publik.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="prof-role"
                  className="block text-xs font-medium text-[#111111]"
                >
                  Jabatan / Peran
                </label>
                <input
                  id="prof-role"
                  type="text"
                  value={roleTitle}
                  onChange={(e) => setRoleTitle(e.target.value)}
                  placeholder="Contoh: Product Systems Analyst"
                  className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="prof-company"
                  className="block text-xs font-medium text-[#111111]"
                >
                  Perusahaan / Instansi
                </label>
                <input
                  id="prof-company"
                  type="text"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Contoh: Amartha"
                  className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="prof-concentration"
                  className="block text-xs font-medium text-[#111111]"
                >
                  Konsentrasi Studi
                </label>
                <input
                  id="prof-concentration"
                  type="text"
                  value={concentration}
                  onChange={(e) => setConcentration(e.target.value)}
                  placeholder="Contoh: Enterprise Architecture"
                  className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="prof-city"
                  className="block text-xs font-medium text-[#111111]"
                >
                  Kota Domisili
                </label>
                <input
                  id="prof-city"
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Contoh: Bandung"
                  className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="prof-phone"
                  className="block text-xs font-medium text-[#111111]"
                >
                  Nomor Telepon
                </label>
                <input
                  id="prof-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Contoh: +62 812 3456 7890"
                  className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="prof-linkedin"
                  className="block text-xs font-medium text-[#111111]"
                >
                  URL Profil LinkedIn
                </label>
                <input
                  id="prof-linkedin"
                  type="url"
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                  placeholder="https://linkedin.com/in/nama-anda"
                  className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="prof-bio"
                className="block text-xs font-medium text-[#111111]"
              >
                Ringkasan Profil / Bio
              </label>
              <textarea
                id="prof-bio"
                rows={4}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Ceritakan fokus keahlian, pengalaman proyek, atau bidang yang ingin Anda bagikan..."
                className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm leading-relaxed text-[#111111] focus:border-[#111111] focus:outline-none"
              />
            </div>

            <div className="flex justify-end border-t border-[#EAEAEA] pt-4">
              <button
                type="submit"
                disabled={profileSaving}
                className="rounded-[6px] bg-[#111111] px-4 py-2 text-xs font-medium text-[#FFFFFF] transition-all hover:bg-[#333333] active:scale-[0.98] disabled:opacity-60"
              >
                {profileSaving ? "Menyimpan..." : "Simpan Perubahan"}
              </button>
            </div>
          </form>
        </section>

        {/* Right Column: Privacy Settings + Password */}
        <div className="space-y-8 lg:col-span-5">
          {/* Pengaturan Privasi Direktori */}
          <section className="bento-card rounded-[12px] p-6 sm:p-8">
            <div className="flex items-center gap-2 border-b border-[#E6E5E0] pb-4">
              <SlidersIcon className="h-4 w-4 text-[#6B6A66]" />
              <h2 className="font-sans text-[17px] font-semibold tracking-[-0.015em] text-[#111111]">
                Pengaturan Privasi Direktori
              </h2>
            </div>

            {!isVerifiedMember ? (
              <p className="mt-4 rounded-[8px] border border-[#EAEAEA] bg-[#F9F9F8] px-4 py-3.5 text-xs leading-relaxed text-[#787774]">
                Pengaturan privasi direktori tersedia setelah akun Anda
                diverifikasi.
              </p>
            ) : (
              <form
                onSubmit={(e) => void handleSavePrivacy(e)}
                className="mt-5 space-y-3.5"
              >
                {privacyError ? (
                  <div
                    role="alert"
                    className="rounded-[8px] border border-[#9F2F2D]/15 bg-[#FDEBEC] px-3.5 py-2.5 text-xs text-[#9F2F2D]"
                  >
                    {privacyError}
                  </div>
                ) : null}
                {privacySuccess ? (
                  <div
                    role="status"
                    className="rounded-[8px] border border-[#346538]/20 bg-[#EDF3EC] px-3.5 py-2.5 text-xs text-[#346538]"
                  >
                    {privacySuccess}
                  </div>
                ) : null}

                <label className="flex items-start gap-3 rounded-[8px] border border-[#EAEAEA] bg-[#F9F9F8] p-3 text-xs">
                  <input
                    type="checkbox"
                    checked={isVisibleInDirectory}
                    onChange={(e) => setIsVisibleInDirectory(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-[#EAEAEA] accent-[#111111]"
                  />
                  <span>
                    <strong className="block font-medium text-[#111111]">
                      Tampilkan profil saya di Direktori Alumni
                    </strong>
                    <span className="mt-0.5 block text-[#787774]">
                      Jika dimatikan, profil Anda tidak muncul pada hasil
                      pencarian direktori publik.
                    </span>
                  </span>
                </label>

                <label className="flex items-start gap-3 rounded-[8px] border border-[#EAEAEA] bg-[#F9F9F8] p-3 text-xs">
                  <input
                    type="checkbox"
                    checked={showEmailInDirectory}
                    onChange={(e) => setShowEmailInDirectory(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-[#EAEAEA] accent-[#111111]"
                  />
                  <span>
                    <strong className="block font-medium text-[#111111]">
                      Tampilkan email kampus di kartu direktori
                    </strong>
                    <span className="mt-0.5 block text-[#787774]">
                      Memudahkan alumni atau rekruter menghubungi Anda via email.
                    </span>
                  </span>
                </label>

                <label className="flex items-start gap-3 rounded-[8px] border border-[#EAEAEA] bg-[#F9F9F8] p-3 text-xs">
                  <input
                    type="checkbox"
                    checked={showPhoneInDirectory}
                    onChange={(e) => setShowPhoneInDirectory(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-[#EAEAEA] accent-[#111111]"
                  />
                  <span>
                    <strong className="block font-medium text-[#111111]">
                      Tampilkan nomor telepon di kartu direktori
                    </strong>
                    <span className="mt-0.5 block text-[#787774]">
                      Hanya terlihat oleh anggota forum yang sudah masuk.
                    </span>
                  </span>
                </label>

                <div className="flex justify-end border-t border-[#EAEAEA] pt-4">
                  <button
                    type="submit"
                    disabled={privacySaving}
                    className="rounded-[6px] bg-[#111111] px-4 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#333333] disabled:opacity-60"
                  >
                    {privacySaving ? "Menyimpan..." : "Simpan Privasi"}
                  </button>
                </div>
              </form>
            )}
          </section>

          {/* Form Ganti Kata Sandi */}
          <section className="bento-card rounded-[12px] p-6 sm:p-8">
            <div className="flex items-center gap-2 border-b border-[#E6E5E0] pb-4">
              <LockIcon className="h-4 w-4 text-[#6B6A66]" />
              <h2 className="font-sans text-[17px] font-semibold tracking-[-0.015em] text-[#111111]">
                Ganti Kata Sandi
              </h2>
            </div>

            <form
              onSubmit={(e) => void handleChangePassword(e)}
              className="mt-5 space-y-4"
            >
              {pwError ? (
                <div
                  role="alert"
                  className="rounded-[8px] border border-[#9F2F2D]/15 bg-[#FDEBEC] px-3.5 py-2.5 text-xs text-[#9F2F2D]"
                >
                  {pwError}
                </div>
              ) : null}
              {pwSuccess ? (
                <div
                  role="status"
                  className="rounded-[8px] border border-[#346538]/20 bg-[#EDF3EC] px-3.5 py-2.5 text-xs text-[#346538]"
                >
                  {pwSuccess}
                </div>
              ) : null}

              <div>
                <label
                  htmlFor="pw-current"
                  className="block text-xs font-medium text-[#111111]"
                >
                  Kata Sandi Saat Ini
                </label>
                <input
                  id="pw-current"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="pw-new"
                  className="block text-xs font-medium text-[#111111]"
                >
                  Kata Sandi Baru
                </label>
                <input
                  id="pw-new"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
                />
                <p className="mt-1 font-mono text-[10px] text-[#787774]">
                  Minimal 8 karakter dengan kombinasi huruf dan angka.
                </p>
              </div>

              <div>
                <label
                  htmlFor="pw-confirm"
                  className="block text-xs font-medium text-[#111111]"
                >
                  Konfirmasi Kata Sandi Baru
                </label>
                <input
                  id="pw-confirm"
                  type="password"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111] focus:border-[#111111] focus:outline-none"
                />
              </div>

              <div className="flex justify-end border-t border-[#EAEAEA] pt-4">
                <button
                  type="submit"
                  disabled={pwSaving}
                  className="rounded-[6px] border border-[#111111] bg-[#111111] px-4 py-2 text-xs font-medium text-[#FFFFFF] transition-all hover:bg-[#333333] active:scale-[0.98] disabled:opacity-60"
                >
                  {pwSaving ? "Memproses..." : "Perbarui Kata Sandi"}
                </button>
              </div>
            </form>
          </section>
        </div>
      </div>

      {/* 4. Pengajuan Perubahan Data / Koreksi Akademik / Hapus Akun */}
      <section className="bento-card rounded-[12px] p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-4 border-b border-[#E6E5E0] pb-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <FileTextIcon className="mt-0.5 h-5 w-5 shrink-0 text-[#6B6A66]" />
            <div>
              <h2 className="font-sans text-[17px] font-semibold tracking-[-0.015em] text-[#111111]">
                {isVerifiedMember
                  ? "Pengajuan Perubahan Data & Koreksi Akademik"
                  : "Permintaan Penghapusan Akun"}
              </h2>
              <p className="mt-1 text-xs text-[#6B6A66]">
                {isVerifiedMember
                  ? "Ajukan koreksi NIM, angkatan, tahun lulus, program studi, atau permohonan penonaktifan/penghapusan akun melalui peninjauan admin."
                  : "Untuk perbaikan nama, NIM, atau data akademik sebelum disetujui, gunakan formulir Pengajuan Ulang Verifikasi di atas."}
              </p>
            </div>
          </div>
          {canAccessCommunity ? (
            <Link
              href="/masukan"
              className="shrink-0 text-xs font-medium text-[#111111] underline decoration-[#D4D3CE] underline-offset-4 hover:decoration-[#111111]"
            >
              Masukan &amp; Laporan Penyalahgunaan
            </Link>
          ) : null}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <form
            onSubmit={(e) => void handleSubmitChangeRequest(e)}
            className="space-y-4 lg:col-span-6"
          >
            {reqFormError ? (
              <div
                role="alert"
                className="rounded-[8px] border border-[#9F2F2D]/15 bg-[#FDEBEC] px-3.5 py-2.5 text-xs text-[#9F2F2D]"
              >
                {reqFormError}
              </div>
            ) : null}
            {reqFormSuccess ? (
              <div
                role="status"
                className="rounded-[8px] border border-[#346538]/20 bg-[#EDF3EC] px-3.5 py-2.5 text-xs text-[#346538]"
              >
                {reqFormSuccess}
              </div>
            ) : null}

            {isVerifiedMember ? (
              <div>
                <label
                  htmlFor="req-type"
                  className="block text-xs font-medium text-[#111111]"
                >
                  Jenis Pengajuan
                </label>
                <AdminSelect
                  id="req-type"
                  value={reqType}
                  onChange={(e) => {
                    setReqType(e.target.value as ChangeRequestType);
                    setReqFormError(null);
                  }}
                  className="mt-1.5"
                >
                  <option value="ACADEMIC_CORRECTION">
                    Koreksi Data Akademik (NIM / Angkatan / Tahun Lulus / Prodi)
                  </option>
                  <option value="PROFILE_UPDATE">
                    Pembaruan Data Profil via Admin
                  </option>
                  <option value="ACCOUNT_DELETION">
                    Permintaan Penghapusan / Penonaktifan Akun
                  </option>
                </AdminSelect>
              </div>
            ) : (
              <div className="rounded-[8px] border border-[#EAEAEA] bg-[#F9F9F8] px-3.5 py-2.5 text-xs text-[#787774]">
                Jenis pengajuan yang tersedia sebelum akun diverifikasi:{" "}
                <strong className="text-[#111111]">
                  Permintaan Penghapusan / Penonaktifan Akun
                </strong>
                .
              </div>
            )}

            {isVerifiedMember && reqType === "ACADEMIC_CORRECTION" ? (
              <div className="space-y-3 rounded-[8px] border border-[#EAEAEA] bg-[#F9F9F8] p-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] font-medium text-[#111111]">
                      NIM Usulan
                    </label>
                    <input
                      type="text"
                      value={reqNim}
                      onChange={(e) => setReqNim(e.target.value)}
                      className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-2.5 py-1.5 text-xs focus:border-[#111111] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#111111]">
                      Nama Lengkap Usulan
                    </label>
                    <input
                      type="text"
                      value={reqFullName}
                      onChange={(e) => setReqFullName(e.target.value)}
                      className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-2.5 py-1.5 text-xs focus:border-[#111111] focus:outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[#111111]">
                      Angkatan
                    </label>
                    <input
                      type="number"
                      value={reqCohortYear}
                      onChange={(e) => setReqCohortYear(e.target.value)}
                      className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-2.5 py-1.5 text-xs focus:border-[#111111] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#111111]">
                      Tahun Lulus
                    </label>
                    <input
                      type="number"
                      value={reqGradYear}
                      onChange={(e) => setReqGradYear(e.target.value)}
                      placeholder="2023"
                      className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-2.5 py-1.5 text-xs focus:border-[#111111] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#111111]">
                      Program Studi
                    </label>
                    <input
                      type="text"
                      value={reqStudyProgram}
                      onChange={(e) => setReqStudyProgram(e.target.value)}
                      className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-2.5 py-1.5 text-xs focus:border-[#111111] focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#111111]">
                    Konsentrasi
                  </label>
                  <input
                    type="text"
                    value={reqConcentration}
                    onChange={(e) => setReqConcentration(e.target.value)}
                    className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-2.5 py-1.5 text-xs focus:border-[#111111] focus:outline-none"
                  />
                </div>
              </div>
            ) : isVerifiedMember && reqType === "PROFILE_UPDATE" ? (
              <div className="grid grid-cols-1 gap-3 rounded-[8px] border border-[#EAEAEA] bg-[#F9F9F8] p-4 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-medium text-[#111111]">
                    Nama Lengkap
                  </label>
                  <input
                    type="text"
                    value={reqFullName}
                    onChange={(e) => setReqFullName(e.target.value)}
                    className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-2.5 py-1.5 text-xs focus:border-[#111111] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#111111]">
                    Jabatan
                  </label>
                  <input
                    type="text"
                    value={reqRoleTitle}
                    onChange={(e) => setReqRoleTitle(e.target.value)}
                    className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-2.5 py-1.5 text-xs focus:border-[#111111] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#111111]">
                    Perusahaan
                  </label>
                  <input
                    type="text"
                    value={reqCompany}
                    onChange={(e) => setReqCompany(e.target.value)}
                    className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-2.5 py-1.5 text-xs focus:border-[#111111] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#111111]">
                    Kota
                  </label>
                  <input
                    type="text"
                    value={reqCity}
                    onChange={(e) => setReqCity(e.target.value)}
                    className="mt-1 w-full rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-2.5 py-1.5 text-xs focus:border-[#111111] focus:outline-none"
                  />
                </div>
              </div>
            ) : (
              <div className="rounded-[8px] border border-[#9F2F2D]/20 bg-[#FDEBEC] p-4 text-xs text-[#9F2F2D]">
                <p className="font-semibold">Perhatian Penghapusan Akun</p>
                <p className="mt-1 leading-relaxed">
                  Setelah disetujui administrator, akun Anda akan dinonaktifkan
                  dan seluruh sesi aktif akan dicabut.
                </p>
                <label className="mt-3 flex items-center gap-2 font-medium">
                  <input
                    type="checkbox"
                    checked={reqConfirmDelete}
                    onChange={(e) => setReqConfirmDelete(e.target.checked)}
                    className="h-4 w-4 rounded border-[#9F2F2D] accent-[#9F2F2D]"
                  />
                  <span>Saya memahami dan mengonfirmasi pengajuan ini</span>
                </label>
              </div>
            )}

            <div>
              <label
                htmlFor="req-reason"
                className="block text-xs font-medium text-[#111111]"
              >
                Alasan / Keterangan Pengajuan
              </label>
              <textarea
                id="req-reason"
                rows={3}
                value={reqReason}
                onChange={(e) => setReqReason(e.target.value)}
                placeholder="Jelaskan alasan pengajuan Anda secara ringkas (min. 10 karakter)..."
                className="mt-1.5 w-full rounded-[6px] border border-[#EAEAEA] px-3 py-2 text-xs leading-relaxed text-[#111111] focus:border-[#111111] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={reqSubmitting}
              className="rounded-[6px] bg-[#111111] px-4 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#333333] disabled:opacity-60"
            >
              {reqSubmitting ? "Mengirim..." : "Kirim Pengajuan"}
            </button>
          </form>

          {/* Submitted Change Requests List */}
          <div className="space-y-3 lg:col-span-6">
            <div className="flex items-center justify-between">
              <h3 className="text-[13px] font-semibold text-[#111111]">
                Riwayat pengajuan saya
              </h3>
              <button
                type="button"
                onClick={reloadRequests}
                className="inline-flex items-center gap-1 font-mono text-[11px] text-[#6B6A66] hover:text-[#111111]"
              >
                <RefreshIcon className="h-3 w-3" />
                <span>Segarkan</span>
              </button>
            </div>

            {requestsLoading ? (
              <div className="h-40 animate-pulse rounded-[8px] bg-[#F5F5F3]" />
            ) : requestsError ? (
              <p className="text-xs text-[#9F2F2D]">{requestsError}</p>
            ) : requests.length === 0 ? (
              <div className="rounded-[8px] border border-[#E6E5E0] bg-[#FBFBFA] p-6 text-center text-xs text-[#6B6A66]">
                Belum ada pengajuan perubahan data yang dikirim.
              </div>
            ) : (
              <ul className="space-y-3">
                {requests.map((reqItem) => {
                  const statusMeta = getChangeRequestStatusMeta(reqItem.status);
                  return (
                    <li
                      key={reqItem.id}
                      className="rounded-[8px] border border-[#E6E5E0] bg-[#FBFBFA] p-4 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[#111111]">
                          {getChangeRequestTypeLabel(reqItem.type)}
                        </span>
                        <AdminStatusDot
                          label={statusMeta.label}
                          dotClass={statusMeta.dotClass}
                        />
                      </div>
                      <p className="mt-2 min-w-0 break-words [overflow-wrap:anywhere] leading-relaxed text-[#2F3437]">
                        {reqItem.reason}
                      </p>
                      {reqItem.reviewNote ? (
                        <p className="mt-2 min-w-0 break-words [overflow-wrap:anywhere] rounded-[6px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-[11px] text-[#787774]">
                          Catatan Admin: {reqItem.reviewNote}
                        </p>
                      ) : null}
                      <p className="mt-2 font-mono text-[10px] text-[#787774]">
                        Dikirim {formatDateTimeId(reqItem.createdAt)}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

export default function ProfilPage() {
  const {
    user,
    isLoading,
    isVerifiedMember,
    canAccessCommunity,
    refreshUser,
    setUser,
  } = useAuth();
  const toast = useToast();
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [justApproved, setJustApproved] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  async function handleCheckStatus() {
    const wasVerified = isVerifiedMember;
    setCheckingStatus(true);
    setStatusFeedback(null);
    const updated = await refreshUser();
    setCheckingStatus(false);

    if (!updated) {
      setStatusFeedback("Gagal memeriksa status terbaru. Coba lagi sesaat.");
      toast.error(
        "Gagal memeriksa status",
        "Tidak dapat memuat status verifikasi akun terbaru.",
      );
      return;
    }

    const nowApproved =
      updated.verificationStatus === "APPROVED" && updated.isVerified === true;
    if (!wasVerified && nowApproved) {
      setJustApproved(true);
      setStatusFeedback(null);
      toast.success(
        "Akun Anda telah disetujui",
        "Akses penuh portal alumni kini sudah terbuka.",
      );
    } else {
      const meta = getVerificationMeta(
        updated.verificationStatus,
        updated.isVerified,
      );
      setStatusFeedback(`Status verifikasi terbaru: ${meta.label}.`);
      toast.info(
        "Status verifikasi diperiksa",
        `Status saat ini: ${meta.label}.`,
      );
    }
  }

  return (
    <div className="min-h-screen bg-[#FBFBFA] text-[#111111]">
      <TopNavbar />

      <main className="mx-auto max-w-5xl px-5 py-10 sm:px-8 sm:py-12">
        <section className="border-b border-[#E6E5E0] pb-7">
          <h1 className="font-sans text-[26px] font-semibold leading-[1.2] tracking-[-0.025em] text-[#111111] sm:text-[32px]">
            Profil &amp; Verifikasi Saya
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-[1.65] text-[#6B6A66]">
            Kelola informasi profesional Anda di direktori alumni, pantau
            riwayat verifikasi keanggotaan, atur privasi, dan ajukan koreksi
            data akademik.
          </p>
        </section>

        {isLoading || !user ? (
          <div className="mt-8 space-y-6">
            <div className="h-44 animate-pulse rounded-[12px] border border-[#E6E5E0] bg-[#FFFFFF]" />
            <div className="h-80 animate-pulse rounded-[12px] border border-[#E6E5E0] bg-[#FFFFFF]" />
          </div>
        ) : (
          <ProfilContent
            key={`${user.id}:${user.updatedAt ?? ""}:${user.verificationStatus}:${String(isVerifiedMember)}`}
            user={user}
            isVerifiedMember={isVerifiedMember}
            canAccessCommunity={canAccessCommunity}
            refreshUser={refreshUser}
            setUser={setUser}
            justApproved={justApproved}
            onCheckStatus={handleCheckStatus}
            checkingStatus={checkingStatus}
            statusFeedback={statusFeedback}
          />
        )}
      </main>

      <PageFooter />
    </div>
  );
}