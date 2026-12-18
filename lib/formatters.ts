import { ApiError } from "@/lib/api";
import type {
  AcademicStatus,
  AnnouncementCategory,
  AuthorSummary,
  Event,
  Thread,
  VerificationStatus,
} from "@/types/forum";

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
  status?: VerificationStatus | null,
  isVerified?: boolean,
): {
  label: string;
  badgeClass: string;
  borderClass: string;
} {
  if (status === "VERIFIED" || isVerified) {
    return {
      label: "Terverifikasi",
      badgeClass: "bg-[#EDF3EC] text-[#346538]",
      borderClass: "border-[#346538]/25",
    };
  }
  if (status === "PENDING_REVIEW") {
    return {
      label: "Menunggu Tinjauan",
      badgeClass: "bg-[#FBF3DB] text-[#956400]",
      borderClass: "border-[#956400]/25",
    };
  }
  if (status === "REJECTED") {
    return {
      label: "Ditolak",
      badgeClass: "bg-[#FDEBEC] text-[#9F2F2D]",
      borderClass: "border-[#9F2F2D]/25",
    };
  }
  return {
    label: "Belum Verifikasi",
    badgeClass: "bg-[#F7F6F3] text-[#787774]",
    borderClass: "border-[#EAEAEA]",
  };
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
