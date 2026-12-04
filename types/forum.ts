export type DiscussionCategory =
  | "Karir & Loker"
  | "Riset & Skripsi"
  | "Reuni Angkatan"
  | "Tech Talk";

export type CategoryFilter = "Semua" | DiscussionCategory;

export type NavSection =
  | "beranda"
  | "diskusi"
  | "direktori"
  | "lowongan";

export interface AlumniUser {
  id: string;
  name: string;
  initials: string;
  cohort: number;
  nim: string;
  role: string;
  company: string;
  concentration: string;
  email: string;
}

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
