export type UserRole = "ALUMNI" | "ADMIN";

export type AcademicStatus = "STUDENT" | "ALUMNI";

export type VerificationStatus =
  | "UNVERIFIED"
  | "PENDING_REVIEW"
  | "VERIFIED"
  | "REJECTED";

export type EventFormat = "Luring" | "Daring" | "Hibrida";

export type AnnouncementCategory =
  | "Akademik"
  | "Beasiswa"
  | "Karir"
  | "Kemahasiswaan"
  | "Umum";

export interface AlumniUser {
  id: string;
  nim: string;
  email: string;
  fullName: string;
  cohortYear: number;
  university: string;
  faculty: string;
  studyProgram: string;
  concentration?: string | null;
  academicStatus: AcademicStatus;
  role: UserRole;
  roleTitle?: string | null;
  company?: string | null;
  bio?: string | null;
  phone?: string | null;
  linkedinUrl?: string | null;
  city?: string | null;
  emailVerifiedAt?: string | null;
  isVerified: boolean;
  verificationStatus: VerificationStatus;
  verificationDocPath?: string | null;
  verificationNote?: string | null;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface AuthorSummary {
  id: string;
  nim?: string;
  fullName: string;
  cohortYear: number;
  academicStatus?: AcademicStatus;
  studyProgram?: string;
  concentration?: string | null;
  roleTitle?: string | null;
  company?: string | null;
  isVerified?: boolean;
  verificationStatus?: VerificationStatus;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  pastelBg: string;
  pastelText: string;
  sortOrder: number;
}

export interface ThreadReply {
  id: string;
  threadId: string;
  authorId: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  author: AuthorSummary;
}

export interface Thread {
  id: string;
  authorId: string;
  categoryId: string;
  title: string;
  body: string;
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
  author: AuthorSummary;
  category: Category;
  replyCount?: number;
  supportCount?: number;
  isSupported?: boolean;
  isBookmarked?: boolean;
  _count?: {
    replies?: number;
    supports?: number;
    bookmarks?: number;
  };
  replies?: ThreadReply[];
}

export interface Event {
  id: string;
  creatorId: string;
  title: string;
  description: string;
  format: EventFormat | string;
  location: string;
  eventDate: string;
  createdAt: string;
  updatedAt: string;
  creator?: AuthorSummary;
  attendeeCount?: number;
  isRsvped?: boolean;
  _count?: {
    rsvps?: number;
  };
}

export interface JobPosting {
  id: string;
  referrerId: string;
  roleTitle: string;
  company: string;
  workMode: string;
  location: string;
  description: string;
  applicationUrl?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  referrer?: AuthorSummary;
}

export interface Announcement {
  id: string;
  authorId: string;
  title: string;
  category: AnnouncementCategory;
  body: string;
  isPinned: boolean;
  publishedAt: string;
  createdAt: string;
  updatedAt: string;
  author?: AuthorSummary;
}

export interface Notification {
  id: string;
  userId?: string;
  title: string;
  detail: string;
  linkUrl?: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface AdminStats {
  totalUsers: number;
  verifiedUsers: number;
  pendingReviewUsers: number;
  unverifiedUsers?: number;
  rejectedUsers?: number;
  activeStudents?: number;
  totalAlumni?: number;
  totalThreads: number;
  totalEvents: number;
  totalJobs: number;
  totalAnnouncements: number;
  totalRegistryEntries?: number;
}

export interface AcademicRegistryEntry {
  id: string;
  nim: string;
  fullName: string;
  university: string;
  studyProgram: string;
  cohortYear: number;
  academicStatus: AcademicStatus;
  createdAt: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export type NavSection =
  | "beranda"
  | "diskusi"
  | "direktori"
  | "lowongan"
  | "pengumuman"
  | "admin";

/* Legacy mock-era types retained until Wave 2 migrates homepage components */
export type DiscussionCategory =
  | "Karir & Loker"
  | "Riset & Skripsi"
  | "Reuni Angkatan"
  | "Tech Talk";

export type CategoryFilter = "Semua" | DiscussionCategory;

export interface DiscussionThread {
  id: string;
  title: string;
  excerpt: string;
  category: DiscussionCategory;
  authorName: string;
  authorInitials: string;
  authorCohort: number;
  authorRole: string;
  replyCount: number;
  supportCount: number;
  createdAtLabel: string;
  createdAtOrder: number;
  isPinned?: boolean;
}

export interface UpcomingEvent {
  id: string;
  day: string;
  month: string;
  title: string;
  format: string;
  location: string;
  attendeeCount: number;
}

export interface AlumniJob {
  id: string;
  role: string;
  company: string;
  workMode: string;
  location: string;
  referredBy: string;
  referrerCohort: number;
}

export interface AlumniSpotlight {
  id: string;
  name: string;
  initials: string;
  cohort: number;
  role: string;
  company: string;
  highlight: string;
  accentBg: string;
  accentText: string;
}

export interface ForumNotification {
  id: string;
  title: string;
  detail: string;
  timeLabel: string;
  unread: boolean;
}
