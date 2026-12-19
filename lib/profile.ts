import type { SocialLinkPlatform } from "@/types/forum";

export const EMPLOYMENT_TYPE_OPTIONS = [
  "Full-time",
  "Part-time",
  "Magang",
  "Freelance",
  "Kontrak",
  "Wiraswasta",
] as const;

export interface SocialPlatformOption {
  value: SocialLinkPlatform;
  label: string;
  shortLabel: string;
  placeholder: string;
  defaultLabel: string;
}

export const SOCIAL_PLATFORM_OPTIONS: readonly SocialPlatformOption[] = [
  {
    value: "LINKEDIN",
    label: "LinkedIn",
    shortLabel: "LinkedIn",
    placeholder: "https://linkedin.com/in/nama-anda",
    defaultLabel: "LinkedIn",
  },
  {
    value: "INSTAGRAM",
    label: "Instagram",
    shortLabel: "Instagram",
    placeholder: "https://instagram.com/username",
    defaultLabel: "Instagram",
  },
  {
    value: "WEBSITE",
    label: "Website Pribadi",
    shortLabel: "Website",
    placeholder: "https://namaanda.com",
    defaultLabel: "Website Pribadi",
  },
  {
    value: "GITHUB",
    label: "GitHub",
    shortLabel: "GitHub",
    placeholder: "https://github.com/username",
    defaultLabel: "GitHub",
  },
  {
    value: "PORTFOLIO",
    label: "Portofolio",
    shortLabel: "Portofolio",
    placeholder: "https://portofolio-anda.com",
    defaultLabel: "Portofolio",
  },
  {
    value: "X",
    label: "X (Twitter)",
    shortLabel: "X",
    placeholder: "https://x.com/username",
    defaultLabel: "X",
  },
  {
    value: "YOUTUBE",
    label: "YouTube",
    shortLabel: "YouTube",
    placeholder: "https://youtube.com/@channel",
    defaultLabel: "YouTube",
  },
  {
    value: "CERTIFICATE",
    label: "Sertifikat",
    shortLabel: "Sertifikat",
    placeholder: "https://credential.net/...",
    defaultLabel: "Sertifikat",
  },
  {
    value: "OTHER",
    label: "Lainnya",
    shortLabel: "Tautan",
    placeholder: "https://contoh.com",
    defaultLabel: "Tautan Lainnya",
  },
] as const;

const PLATFORM_MAP = new Map<SocialLinkPlatform, SocialPlatformOption>(
  SOCIAL_PLATFORM_OPTIONS.map((opt) => [opt.value, opt]),
);

export function getSocialPlatformMeta(
  platform?: SocialLinkPlatform | string | null,
): SocialPlatformOption {
  if (platform && PLATFORM_MAP.has(platform as SocialLinkPlatform)) {
    return PLATFORM_MAP.get(platform as SocialLinkPlatform)!;
  }
  return PLATFORM_MAP.get("OTHER")!;
}

const MONTHS_ID_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
] as const;

function parseYearMonth(dateStr?: string | null): {
  year: number;
  monthIndex: number;
} | null {
  if (!dateStr) return null;
  const isoMatch = /^(\d{4})-(\d{2})/.exec(dateStr.trim());
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const monthIndex = Number(isoMatch[2]) - 1;
    if (
      Number.isInteger(year) &&
      Number.isInteger(monthIndex) &&
      monthIndex >= 0 &&
      monthIndex <= 11
    ) {
      return { year, monthIndex };
    }
  }
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return null;
  return {
    year: date.getUTCFullYear(),
    monthIndex: date.getUTCMonth(),
  };
}

export function formatMonthYearId(dateStr?: string | null): string {
  const parsed = parseYearMonth(dateStr);
  if (!parsed) return "";
  return `${MONTHS_ID_SHORT[parsed.monthIndex]} ${parsed.year}`;
}

export function formatExperienceDuration(
  startDate?: string | null,
  endDate?: string | null,
  isCurrent?: boolean,
): string {
  const start = parseYearMonth(startDate);
  if (!start) return "";

  const end = isCurrent
    ? {
        year: new Date().getFullYear(),
        monthIndex: new Date().getMonth(),
      }
    : parseYearMonth(endDate);

  if (!end) return "";

  const totalMonths =
    (end.year - start.year) * 12 + (end.monthIndex - start.monthIndex) + 1;
  if (totalMonths <= 0) return "";

  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;

  if (years > 0 && months > 0) return `${years} thn ${months} bln`;
  if (years > 0) return `${years} thn`;
  return `${months} bln`;
}

export function toMonthInputValue(dateStr?: string | null): string {
  const parsed = parseYearMonth(dateStr);
  if (!parsed) return "";
  return `${parsed.year}-${String(parsed.monthIndex + 1).padStart(2, "0")}`;
}

export function monthInputToIso(val?: string | null): string | null {
  if (!val) return null;
  const trimmed = val.trim();
  const match = /^(\d{4})-(\d{2})$/.exec(trimmed);
  if (!match) return null;
  const month = Number(match[2]);
  if (month < 1 || month > 12) return null;
  return `${match[1]}-${match[2]}-01T00:00:00.000Z`;
}

const DISALLOWED_PROTOCOL_RE = /^(javascript|data|vbscript|file|blob):/i;

export function normalizeUrlForInput(raw: string): {
  url: string | null;
  error?: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { url: null, error: "URL tidak boleh kosong." };
  }

  if (DISALLOWED_PROTOCOL_RE.test(trimmed)) {
    return {
      url: null,
      error: "Skema URL tidak diizinkan. Gunakan http:// atau https://.",
    };
  }

  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return {
        url: null,
        error: "URL harus menggunakan protokol http:// atau https://.",
      };
    }
    if (!parsed.hostname || !parsed.hostname.includes(".")) {
      return {
        url: null,
        error: "Format domain URL tidak valid. Contoh: https://contoh.com",
      };
    }
    return { url: parsed.toString() };
  } catch {
    return {
      url: null,
      error: "Format URL tidak valid. Contoh: instagram.com/namaanda",
    };
  }
}

export function getDisplayDomain(rawUrl?: string | null): string {
  if (!rawUrl) return "";
  try {
    const parsed = new URL(
      /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`,
    );
    const host = parsed.hostname.replace(/^www\./i, "");
    const path = parsed.pathname === "/" ? "" : parsed.pathname;
    const combined = `${host}${path}`;
    return combined.length > 40 ? `${combined.slice(0, 39)}…` : combined;
  } catch {
    return rawUrl.length > 40 ? `${rawUrl.slice(0, 39)}…` : rawUrl;
  }
}
