export type UserRole =
  | "ALUMNI"
  | "ADMIN"
  | "SUPER_ADMIN"
  | "ADMIN_VERIFIKATOR"
  | "ADMIN_OPERATOR"
  | "ADMIN_VIEWER";

export type AcademicStatus = "STUDENT" | "ALUMNI";

export type VerificationStatus =
  | "PENDING"
  | "UNDER_REVIEW"
  | "NEEDS_REVISION"
  | "APPROVED"
  | "REJECTED";

export type AccountStatus = "ACTIVE" | "INACTIVE" | "SUSPENDED";

export type ModerationStatus = "PENDING" | "APPROVED" | "REJECTED" | "ARCHIVED";

export type ChangeRequestType =
  | "PROFILE_UPDATE"
  | "ACADEMIC_CORRECTION"
  | "ACCOUNT_DELETION";

export type ChangeRequestStatus =
  | "PENDING"
  | "UNDER_REVIEW"
  | "APPROVED"
  | "REJECTED";

export type ReportTargetType =
  | "THREAD"
  | "REPLY"
  | "JOB"
  | "USER"
  | "GENERAL_FEEDBACK";

export type ReportStatus = "OPEN" | "INVESTIGATING" | "RESOLVED" | "DISMISSED";

export type CommentTargetType = "JOB" | "EVENT" | "ANNOUNCEMENT";

export type PermissionEffect = "GRANT" | "REVOKE";

export interface UserPermissionOverride {
  permission: string;
  effect: PermissionEffect;
  reason: string | null;
  updatedAt: string;
  grantedBy?: {
    id: string;
    fullName: string;
    email: string;
  } | null;
}

export interface PermissionCatalogItem {
  key: string;
  label: string;
  description: string;
  group: string;
  scope: "ADMIN" | "COMMUNITY";
  dependencies?: string[];
}

export interface RbacRoleSummary {
  role: UserRole;
  label: string;
  description: string;
  isLocked: boolean;
  permissions: string[];
  defaultPermissions: string[];
  userCount: number;
}

export interface RbacCatalogResponse {
  permissions: PermissionCatalogItem[];
  roles: RbacRoleSummary[];
}

export interface UserPermissionsDetail {
  userId: string;
  role: UserRole;
  isSuperAdmin: boolean;
  rolePermissions: string[];
  overrides: UserPermissionOverride[];
  effectivePermissions: string[];
}

export type EventFormat = "Luring" | "Daring" | "Hibrida";

export type AnnouncementCategory =
  | "Akademik"
  | "Beasiswa"
  | "Karir"
  | "Kemahasiswaan"
  | "Umum";

export type SocialLinkPlatform =
  | "LINKEDIN"
  | "INSTAGRAM"
  | "WEBSITE"
  | "GITHUB"
  | "PORTFOLIO"
  | "X"
  | "YOUTUBE"
  | "CERTIFICATE"
  | "OTHER";

export interface SocialLink {
  id: string;
  platform: SocialLinkPlatform;
  label: string;
  url: string;
  displayOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface UserCertificate {
  id: string;
  name: string;
  issuer: string;
  issueDate?: string | null;
  expiryDate?: string | null;
  credentialId?: string | null;
  credentialUrl?: string | null;
  description?: string | null;
  displayOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface UserExperience {
  id: string;
  title: string;
  company: string;
  employmentType?: string | null;
  location?: string | null;
  startDate: string;
  endDate?: string | null;
  isCurrent: boolean;
  description?: string | null;
  displayOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface UserSkill {
  id: string;
  name: string;
  createdAt?: string;
}

export interface DirectoryCount {
  socialLinks?: number;
  certificates?: number;
  experiences?: number;
  skills?: number;
}

export interface PublicUserStats {
  threadCount: number;
  jobCount: number;
  eventCount: number;
}

export interface PublicUserProfile {
  id: string;
  nim: string;
  fullName: string;
  cohortYear: number;
  graduationYear?: number | null;
  university: string;
  faculty: string;
  studyProgram: string;
  concentration?: string | null;
  academicStatus: AcademicStatus;
  role: UserRole;
  roleTitle?: string | null;
  company?: string | null;
  headline?: string | null;
  bio?: string | null;
  linkedinUrl?: string | null;
  avatarUrl?: string | null;
  bannerUrl?: string | null;
  city?: string | null;
  email?: string | null;
  phone?: string | null;
  isVerified: boolean;
  verificationStatus: VerificationStatus;
  isVisibleInDirectory?: boolean;
  createdAt?: string;
  isSelf?: boolean;
  socialLinks: SocialLink[];
  certificates: UserCertificate[];
  experiences: UserExperience[];
  skills: UserSkill[];
  stats: PublicUserStats;
  recentThreads: Thread[];
  recentJobs: JobPosting[];
  recentEvents: Event[];
}

export interface AlumniUser {
  id: string;
  nim: string;
  email: string;
  fullName: string;
  cohortYear: number;
  graduationYear?: number | null;
  university: string;
  faculty: string;
  studyProgram: string;
  concentration?: string | null;
  academicStatus: AcademicStatus;
  role: UserRole;
  permissions?: string[];
  rolePermissions?: string[];
  permissionOverrides?: UserPermissionOverride[];
  overrideCount?: number;
  accountStatus: AccountStatus;
  suspendReason?: string | null;
  suspendedAt?: string | null;
  roleTitle?: string | null;
  company?: string | null;
  headline?: string | null;
  bio?: string | null;
  phone?: string | null;
  linkedinUrl?: string | null;
  city?: string | null;
  avatarUrl?: string | null;
  bannerUrl?: string | null;
  emailVerifiedAt?: string | null;
  isVerified: boolean;
  verificationStatus: VerificationStatus;
  verificationDocPath?: string | null;
  verificationNote?: string | null;
  isVisibleInDirectory?: boolean;
  showEmailInDirectory?: boolean;
  showPhoneInDirectory?: boolean;
  lastLoginAt?: string | null;
  internalAdminNote?: string | null;
  failedLoginAttempts?: number;
  lockedUntil?: string | null;
  isActive: boolean;
  socialLinks?: SocialLink[];
  _count?: DirectoryCount;
  createdAt?: string;
  updatedAt?: string;
}

export interface AuthorSummary {
  id: string;
  nim?: string;
  fullName: string;
  cohortYear: number;
  graduationYear?: number | null;
  academicStatus?: AcademicStatus;
  studyProgram?: string;
  concentration?: string | null;
  roleTitle?: string | null;
  company?: string | null;
  avatarUrl?: string | null;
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

export interface CommentItem {
  id: string;
  targetType?: CommentTargetType | "THREAD";
  targetId?: string;
  threadId?: string;
  authorId: string;
  parentId: string | null;
  content: string;
  isPinned: boolean;
  likeCount: number;
  isLiked: boolean;
  replyCount: number;
  isEdited?: boolean;
  createdAt: string;
  updatedAt: string;
  author: AuthorSummary;
  replies?: CommentItem[];
}

export interface ThreadReply {
  id: string;
  threadId: string;
  authorId: string;
  parentId?: string | null;
  content: string;
  isPinned?: boolean;
  likeCount?: number;
  isLiked?: boolean;
  replyCount?: number;
  isEdited?: boolean;
  createdAt: string;
  updatedAt: string;
  author: AuthorSummary;
  replies?: CommentItem[];
}

export interface Thread {
  id: string;
  authorId: string;
  categoryId: string;
  title: string;
  body: string;
  isPinned: boolean;
  moderationStatus?: ModerationStatus;
  moderationNote?: string | null;
  moderatedAt?: string | null;
  lastEditedAt?: string | null;
  isEdited?: boolean;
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
  moderationStatus?: ModerationStatus;
  moderationNote?: string | null;
  moderatedAt?: string | null;
  lastEditedAt?: string | null;
  isEdited?: boolean;
  commentCount?: number;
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
  moderationStatus?: ModerationStatus;
  moderationNote?: string | null;
  moderatedById?: string | null;
  moderatedAt?: string | null;
  lastEditedAt?: string | null;
  isEdited?: boolean;
  commentCount?: number;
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
  commentCount?: number;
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

export interface RegistrationStatusHistoryItem {
  id: string;
  userId: string;
  fromStatus?: VerificationStatus | null;
  toStatus: VerificationStatus;
  changedById?: string | null;
  changedBy?: {
    id: string;
    fullName: string;
    role: UserRole;
  } | null;
  reason?: string | null;
  internalNote?: string | null;
  createdAt: string;
}

export interface AuditLogItem {
  id: string;
  actorId?: string | null;
  actorEmail?: string | null;
  actorRole?: UserRole | string | null;
  actor?: {
    id: string;
    fullName: string;
    email: string;
    role: UserRole;
  } | null;
  action: string;
  targetType: string;
  targetId?: string | null;
  summary: string;
  metadata?: Record<string, unknown> | null;
  ipAddress?: string | null;
  createdAt: string;
}

export interface ProfileChangeRequest {
  id: string;
  userId: string;
  user?: Pick<
    AlumniUser,
    "id" | "fullName" | "nim" | "email" | "cohortYear" | "studyProgram"
  >;
  type: ChangeRequestType;
  payload: Record<string, unknown>;
  reason: string;
  status: ChangeRequestStatus;
  reviewedById?: string | null;
  reviewedBy?: {
    id: string;
    fullName: string;
    role: UserRole;
  } | null;
  reviewNote?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UserReport {
  id: string;
  reporterId: string;
  reporter?: Pick<
    AlumniUser,
    "id" | "fullName" | "nim" | "email" | "cohortYear"
  >;
  targetType: ReportTargetType;
  targetId?: string | null;
  subject: string;
  description: string;
  status: ReportStatus;
  assignedToId?: string | null;
  assignedTo?: {
    id: string;
    fullName: string;
    role: UserRole;
  } | null;
  resolutionNote?: string | null;
  resolvedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminStats {
  totalUsers: number;
  verifiedUsers: number;
  pendingReviewUsers: number;
  pendingVerifications?: number;
  unverifiedUsers?: number;
  rejectedUsers?: number;
  activeStudents?: number;
  totalStudents?: number;
  totalAlumni?: number;
  totalThreads: number;
  totalEvents: number;
  totalJobs: number;
  totalAnnouncements: number;
  totalRegistryEntries?: number;
}

export interface AdminOverviewPendingCounts {
  registrations: number;
  changeRequests: number;
  openReports: number;
  pendingJobs: number;
  pendingThreads?: number;
  pendingEvents?: number;
}

export interface AdminOverviewData {
  stats?: AdminStats;
  metrics?: Record<string, number>;
  registrationTrend: { date: string; label: string; count: number }[];
  pendingQueue: AlumniUser[];
  recentAudits: AuditLogItem[];
  pendingCounts: AdminOverviewPendingCounts;
}

export interface AdminAnalyticsData {
  period?: string;
  periodCounts?: {
    registrations: number;
    approvals: number;
    threads: number;
    jobs: number;
    events: number;
  };
  byStatus: Array<{ status: VerificationStatus | string; count: number }>;
  byStudyProgram: Array<{ studyProgram: string; count: number }>;
  byGraduationYear: Array<{ graduationYear: number | null; count: number }>;
  periodSeries: Array<{ date: string; label: string; count: number }>;
}

export interface AcademicRegistryEntry {
  id: string;
  nim: string;
  fullName: string;
  university: string;
  studyProgram: string;
  cohortYear: number;
  graduationYear?: number | null;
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

/* Legacy mock-era types retained for component compatibility */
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
