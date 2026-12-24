import { ApiError } from "@/lib/api";
import type {
  AcademicStatus,
  AccountStatus,
  AnnouncementCategory,
  AuthorSummary,
  ChangeRequestStatus,
  ChangeRequestType,
  Event,
  ModerationStatus,
  ReportStatus,
  ReportTargetType,
  Thread,
  UserRole,
  VerificationStatus,
} from "@/types/forum";

export const ADMIN_ROLES: readonly UserRole[] = [
  "ADMIN",
  "SUPER_ADMIN",
  "ADMIN_VERIFIKATOR",
  "ADMIN_OPERATOR",
  "ADMIN_VIEWER",
] as const;

export function isAdminRole(role?: UserRole | string | null): boolean {
  if (!role) return false;
  return (ADMIN_ROLES as readonly string[]).includes(role);
}

export function getRoleMeta(role?: UserRole | string | null): {
  label: string;
  shortLabel: string;
  badgeClass: string;
} {
  switch (role) {
    case "ADMIN":
    case "SUPER_ADMIN":
      return {
        label: "Super Admin",
        shortLabel: "Super Admin",
        badgeClass:
          "border border-[#1B2A59]/20 bg-[#1B2A59]/[0.06] text-[#1B2A59]",
      };
    case "ADMIN_VERIFIKATOR":
      return {
        label: "Admin Verifikator",
        shortLabel: "Verifikator",
        badgeClass: "border border-[#E6E5E0] bg-[#F5F5F3] text-[#111111]",
      };
    case "ADMIN_OPERATOR":
      return {
        label: "Admin Operator",
        shortLabel: "Operator",
        badgeClass: "border border-[#E6E5E0] bg-[#F5F5F3] text-[#111111]",
      };
    case "ADMIN_VIEWER":
      return {
        label: "Admin Viewer",
        shortLabel: "Viewer",
        badgeClass: "border border-[#E6E5E0] bg-[#FBFBFA] text-[#5C5C58]",
      };
    default:
      return {
        label: "Anggota Alumni",
        shortLabel: "Alumni",
        badgeClass: "border border-[#E6E5E0] bg-[#FBFBFA] text-[#5C5C58]",
      };
  }
}

const MONTHS_SHORT_ID = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MEI",
  "JUN",
  "JUL",
  "AGU",
  "SEP",
  "OKT",
  "NOV",
  "DES",
];

export function formatRelativeTime(isoDate?: string | null): string {
  if (!isoDate) return "";
  const parsed = Date.parse(isoDate);
  if (Number.isNaN(parsed)) return isoDate;

  const diffSeconds = Math.max(0, Math.floor((Date.now() - parsed) / 1000));
  if (diffSeconds < 60) return "Baru saja";
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes} menit lalu`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} jam lalu`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return "Kemarin";
  if (diffDays < 7) return `${diffDays} hari lalu`;

  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(parsed));
}

export function formatShortDateParts(isoDate?: string | null): {
  day: string;
  month: string;
} {
  if (!isoDate) return { day: "--", month: "---" };
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return { day: "--", month: "---" };
  return {
    day: String(date.getDate()).padStart(2, "0"),
    month: MONTHS_SHORT_ID[date.getMonth()] ?? "---",
  };
}

export function formatDateId(isoDate?: string | null): string {
  if (!isoDate) return "-";
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export function formatDateTimeId(isoDate?: string | null): string {
  if (!isoDate) return "-";
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function getVerificationMeta(
  status?: VerificationStatus | string | null,
  isVerified?: boolean,
): {
  label: string;
  badgeClass: string;
  borderClass: string;
  dotClass: string;
} {
  if (status === "APPROVED" || (isVerified && !status)) {
    return {
      label: "Disetujui",
      badgeClass: "bg-[#EDF3EC] text-[#346538]",
      borderClass: "border-[#346538]/25",
      dotClass: "bg-[#16A34A]",
    };
  }
  if (status === "UNDER_REVIEW") {
    return {
      label: "Sedang Ditinjau",
      badgeClass: "bg-[#E1F3FE] text-[#1F6C9F]",
      borderClass: "border-[#1F6C9F]/25",
      dotClass: "bg-[#2563EB]",
    };
  }
  if (status === "NEEDS_REVISION") {
    return {
      label: "Perlu Perbaikan",
      badgeClass: "bg-[#FBF3DB] text-[#956400]",
      borderClass: "border-[#956400]/25",
      dotClass: "bg-[#D97706]",
    };
  }
  if (status === "REJECTED") {
    return {
      label: "Ditolak",
      badgeClass: "bg-[#FDEBEC] text-[#9F2F2D]",
      borderClass: "border-[#9F2F2D]/25",
      dotClass: "bg-[#DC2626]",
    };
  }
  if (status === "PENDING") {
    return {
      label: "Menunggu Verifikasi",
      badgeClass: "bg-[#FBF3DB] text-[#956400]",
      borderClass: "border-[#956400]/25",
      dotClass: "bg-[#D97706]",
    };
  }
  return {
    label: isVerified ? "Disetujui" : "Menunggu Verifikasi",
    badgeClass: isVerified
      ? "bg-[#EDF3EC] text-[#346538]"
      : "bg-[#F7F6F3] text-[#787774]",
    borderClass: isVerified ? "border-[#346538]/25" : "border-[#E6E5E0]",
    dotClass: isVerified ? "bg-[#16A34A]" : "bg-[#9CA3AF]",
  };
}

export function getAccountStatusMeta(
  status?: AccountStatus | string | null,
  isActive?: boolean,
): {
  label: string;
  badgeClass: string;
  dotClass: string;
} {
  const resolved = status ?? (isActive === false ? "INACTIVE" : "ACTIVE");
  if (resolved === "SUSPENDED") {
    return {
      label: "Ditangguhkan",
      badgeClass: "bg-[#FDEBEC] text-[#9F2F2D]",
      dotClass: "bg-[#DC2626]",
    };
  }
  if (resolved === "INACTIVE") {
    return {
      label: "Nonaktif",
      badgeClass: "bg-[#F7F6F3] text-[#787774]",
      dotClass: "bg-[#9CA3AF]",
    };
  }
  return {
    label: "Aktif",
    badgeClass: "bg-[#EDF3EC] text-[#346538]",
    dotClass: "bg-[#16A34A]",
  };
}

export function getChangeRequestTypeLabel(
  type?: ChangeRequestType | string | null,
): string {
  switch (type) {
    case "PROFILE_UPDATE":
      return "Pembaruan Biodata";
    case "ACADEMIC_CORRECTION":
      return "Koreksi Data Akademik";
    case "ACCOUNT_DELETION":
      return "Permintaan Hapus Akun";
    default:
      return "Pengajuan Perubahan";
  }
}

export function getChangeRequestStatusMeta(
  status?: ChangeRequestStatus | string | null,
): {
  label: string;
  badgeClass: string;
  dotClass: string;
} {
  switch (status) {
    case "APPROVED":
      return {
        label: "Disetujui",
        badgeClass: "bg-[#EDF3EC] text-[#346538]",
        dotClass: "bg-[#16A34A]",
      };
    case "UNDER_REVIEW":
      return {
        label: "Sedang Ditinjau",
        badgeClass: "bg-[#E1F3FE] text-[#1F6C9F]",
        dotClass: "bg-[#2563EB]",
      };
    case "REJECTED":
      return {
        label: "Ditolak",
        badgeClass: "bg-[#FDEBEC] text-[#9F2F2D]",
        dotClass: "bg-[#DC2626]",
      };
    default:
      return {
        label: "Menunggu",
        badgeClass: "bg-[#FBF3DB] text-[#956400]",
        dotClass: "bg-[#D97706]",
      };
  }
}

export function getReportTargetLabel(
  targetType?: ReportTargetType | string | null,
): string {
  switch (targetType) {
    case "THREAD":
      return "Utas Diskusi";
    case "REPLY":
      return "Komentar / Balasan";
    case "JOB":
      return "Lowongan Kerja";
    case "USER":
      return "Akun Pengguna";
    case "GENERAL_FEEDBACK":
      return "Masukan Umum";
    default:
      return "Laporan";
  }
}

export function getReportStatusMeta(status?: ReportStatus | string | null): {
  label: string;
  badgeClass: string;
  dotClass: string;
} {
  switch (status) {
    case "INVESTIGATING":
      return {
        label: "Investigasi",
        badgeClass: "bg-[#E1F3FE] text-[#1F6C9F]",
        dotClass: "bg-[#2563EB]",
      };
    case "RESOLVED":
      return {
        label: "Diselesaikan",
        badgeClass: "bg-[#EDF3EC] text-[#346538]",
        dotClass: "bg-[#16A34A]",
      };
    case "DISMISSED":
      return {
        label: "Ditutup",
        badgeClass: "bg-[#F7F6F3] text-[#787774]",
        dotClass: "bg-[#9CA3AF]",
      };
    default:
      return {
        label: "Terbuka",
        badgeClass: "bg-[#FDEBEC] text-[#9F2F2D]",
        dotClass: "bg-[#DC2626]",
      };
  }
}

export function getModerationStatusMeta(
  status?: ModerationStatus | string | null,
): {
  label: string;
  badgeClass: string;
  dotClass: string;
} {
  switch (status) {
    case "APPROVED":
      return {
        label: "Disetujui",
        badgeClass: "bg-[#EDF3EC] text-[#346538]",
        dotClass: "bg-[#16A34A]",
      };
    case "REJECTED":
      return {
        label: "Ditolak",
        badgeClass: "bg-[#FDEBEC] text-[#9F2F2D]",
        dotClass: "bg-[#DC2626]",
      };
    case "ARCHIVED":
      return {
        label: "Diarsipkan",
        badgeClass: "bg-[#F7F6F3] text-[#787774]",
        dotClass: "bg-[#9CA3AF]",
      };
    default:
      return {
        label: "Menunggu Moderasi",
        badgeClass: "bg-[#FBF3DB] text-[#956400]",
        dotClass: "bg-[#D97706]",
      };
  }
}

export function getAcademicStatusLabel(status?: AcademicStatus | null): string {
  return status === "STUDENT" ? "Mahasiswa" : "Alumni";
}

export function getAuthorHeadline(author?: Partial<AuthorSummary> | null): string {
  if (!author) return "Anggota Forum SI";
  if (author.roleTitle && author.company) {
    return `${author.roleTitle}, ${author.company}`;
  }
  if (author.roleTitle) return author.roleTitle;
  if (author.company) return author.company;
  return author.academicStatus === "STUDENT"
    ? "Mahasiswa Sistem Informasi"
    : "Alumni Sistem Informasi";
}

export function getAnnouncementCategoryStyle(category: AnnouncementCategory): {
  bg: string;
  text: string;
} {
  switch (category) {
    case "Akademik":
      return { bg: "bg-[#EDF3EC]", text: "text-[#346538]" };
    case "Beasiswa":
      return { bg: "bg-[#FBF3DB]", text: "text-[#956400]" };
    case "Karir":
      return { bg: "bg-[#E1F3FE]", text: "text-[#1F6C9F]" };
    case "Kemahasiswaan":
      return { bg: "bg-[#FDEBEC]", text: "text-[#9F2F2D]" };
    default:
      return { bg: "bg-[#F7F6F3]", text: "text-[#2F3437]" };
  }
}

export function getThreadReplyCount(thread: Thread): number {
  return thread.replyCount ?? thread._count?.replies ?? thread.replies?.length ?? 0;
}

export function getThreadSupportCount(thread: Thread): number {
  return thread.supportCount ?? thread._count?.supports ?? 0;
}

export type EventWithAttendance = Event & {
  isAttending?: boolean;
};

export function isEventAttending(event: EventWithAttendance): boolean {
  return Boolean(event.isAttending ?? event.isRsvped);
}

export function getEventAttendeeCount(event: EventWithAttendance): number {
  return event.attendeeCount ?? event._count?.rsvps ?? 0;
}

export function getErrorMessage(
  error: unknown,
  fallback = "Terjadi kesalahan saat memuat data. Silakan coba lagi.",
): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

export function unwrapItems<T>(
  payload: unknown,
  nestedKeys: string[] = ["items"],
): T[] {
  if (Array.isArray(payload)) {
    return payload as T[];
  }
  if (payload && typeof payload === "object") {
    const record = payload as Record<string, unknown>;
    for (const key of ["items", ...nestedKeys]) {
      if (Array.isArray(record[key])) {
        return record[key] as T[];
      }
    }
  }
  return [];
}

/**
 * Formats a raw HTTP User-Agent string into a concise human-readable device label.
 */
export function parseUserAgentLabel(ua?: string | null): string {
  if (!ua) return "Perangkat tidak dikenal";

  let browser = "Browser";
  if (/Edg\//.test(ua)) browser = "Edge";
  else if (/OPR\/|Opera/.test(ua)) browser = "Opera";
  else if (/Firefox\//.test(ua)) browser = "Firefox";
  else if (/Chrome\//.test(ua) && !/Chromium/.test(ua)) browser = "Chrome";
  else if (/Safari\//.test(ua) && !/Chrome\//.test(ua)) browser = "Safari";
  else if (/curl/i.test(ua)) browser = "CLI / cURL";

  let os = "";
  if (/iPhone|iPad|iPod/.test(ua)) os = "iOS";
  else if (/Android/.test(ua)) os = "Android";
  else if (/Mac OS X|Macintosh/.test(ua)) os = "macOS";
  else if (/Windows NT/.test(ua)) os = "Windows";
  else if (/Linux/.test(ua)) os = "Linux";

  return os ? `${browser} di ${os}` : browser;
}
