# ERD & Alur Autentikasi — Forum Alumni Sistem Informasi Universitas Widyatama

Dokumen ini mendefinisikan skema basis data relasional aktual (**Entity-Relationship Diagram**) pada database PostgreSQL **`forum_alumni_si`** (18 model tabel pada `backend/prisma/schema.prisma`) serta alur autentikasi terpisah untuk anggota (`/login`) dan administrator (`/admin/login`), verifikasi kampus 5-tahap, dan tata kelola akun.

---

## 1. Spesifikasi Stack Basis Data

- **Database Engine**: **PostgreSQL** lokal (`forum_alumni_si`).
- **ORM & Migrasi**: **Prisma ORM 7** (`@prisma/client` + `@prisma/adapter-pg`) pada proyek standalone `backend/`.
- **Lokasi Skema & Migrasi**:
  - `backend/prisma/schema.prisma`
  - `backend/prisma/migrations/20261218142116_init/`
  - `backend/prisma/migrations/20261218153000_admin_rbac_governance/`
  - `backend/prisma/seed.ts`

---

## 2. Alur Autentikasi, Verifikasi 5-Tahap, & Route Guard

`frontend/proxy.ts` memisahkan rute anggota (redirect ke `/login`) dan rute konsol administrator `/admin/*` selain `/admin/login` (redirect ke `/admin/login`). Di backend, `resolveSession` memastikan hanya pengguna dengan `accountStatus === 'ACTIVE'` dan `isActive === true` yang dapat memakai sesi aktif; akun `SUSPENDED` atau `INACTIVE` ditolak dengan `403` dan sesi aktifnya segera dicabut.

```mermaid
flowchart TD
    Start["Pengguna membuka rute terproteksi"] --> IsAdminRoute{"Rute /admin/* (selain /admin/login)?"}
    IsAdminRoute -- "Ya" --> CheckAdminCookie{"Cookie sesi ada?"}
    CheckAdminCookie -- "Tidak" --> AdminLogin["Halaman /admin/login (POST /api/auth/admin-login)"]
    CheckAdminCookie -- "Ya" --> ValidateAdmin["GET /api/auth/me + isAdminRole()"]
    ValidateAdmin -- "Bukan admin / 401" --> Restricted["403 Akses Terbatas -> /admin/login"]
    ValidateAdmin -- "Admin valid" --> AdminShell["AdminShell + Sidebar berbasis permissions"]

    IsAdminRoute -- "Tidak" --> CheckUserCookie{"Cookie sesi ada?"}
    CheckUserCookie -- "Tidak" --> Login["Halaman /login (POST /api/auth/login)"]
    CheckUserCookie -- "Ya" --> ValidateUser["GET /api/auth/me"]
    ValidateUser -- "401 / tidak valid" --> Login
    ValidateUser -- "200 Valid" --> App["Website Alumni (/, /direktori, /profil, /masukan, ...)"]

    Login --> Register["/register -> POST /api/auth/register (status awal PENDING)"]
    Register --> VerifyEmail["/verify-email -> POST /api/auth/verify-email (OTP / Token)"]
    VerifyEmail --> MatchReg{"NIM cocok di academic_registries?"}
    MatchReg -- "Ya" --> Approved["APPROVED (isVerified = true) + Email"]
    MatchReg -- "Tidak" --> Pending["PENDING -> Review Admin (UNDER_REVIEW / NEEDS_REVISION / APPROVED / REJECTED)"]
    Pending --> Resubmit["Jika NEEDS_REVISION/REJECTED -> PATCH /api/users/me/resubmit-verification"]
    Resubmit --> Pending
```

---

## 3. Entity-Relationship Diagram (ERD) — 18 Model Prisma

```mermaid
erDiagram
    USERS ||--o{ SESSIONS : "memiliki"
    USERS ||--o{ VERIFICATION_TOKENS : "memiliki"
    USERS ||--o{ THREADS : "membuat"
    USERS ||--o{ THREAD_REPLIES : "menulis"
    USERS ||--o{ THREAD_SUPPORTS : "memberi dukungan"
    USERS ||--o{ THREAD_BOOKMARKS : "menyimpan"
    USERS ||--o{ EVENTS : "mengelola"
    USERS ||--o{ EVENT_RSVPS : "mendaftar hadir"
    USERS ||--o{ JOB_POSTINGS : "merujuk / memoderasi"
    USERS ||--o{ ANNOUNCEMENTS : "menerbitkan"
    USERS ||--o{ NOTIFICATIONS : "menerima"
    USERS ||--o{ AUDIT_LOGS : "pelaku aksi"
    USERS ||--o{ REGISTRATION_STATUS_HISTORIES : "riwayat status & reviewer"
    USERS ||--o{ PROFILE_CHANGE_REQUESTS : "mengajukan / meninjau"
    USERS ||--o{ USER_REPORTS : "melaporkan / ditugaskan"

    CATEGORIES ||--o{ THREADS : "mengelompokkan"
    THREADS ||--o{ THREAD_REPLIES : "memiliki"
    THREADS ||--o{ THREAD_SUPPORTS : "menerima"
    THREADS ||--o{ THREAD_BOOKMARKS : "disimpan pada"
    EVENTS ||--o{ EVENT_RSVPS : "memiliki peserta"

    USERS {
        uuid id PK
        varchar nim UK
        varchar email UK
        varchar passwordHash
        varchar fullName
        int cohortYear
        int graduationYear
        varchar university
        varchar faculty
        varchar studyProgram
        varchar concentration
        enum academicStatus "STUDENT | ALUMNI"
        enum role "ALUMNI | ADMIN | SUPER_ADMIN | ADMIN_VERIFIKATOR | ADMIN_OPERATOR | ADMIN_VIEWER"
        varchar roleTitle
        varchar company
        text bio
        varchar phone
        varchar linkedinUrl
        varchar city
        timestamp emailVerifiedAt
        boolean isVerified
        enum verificationStatus "PENDING | UNDER_REVIEW | NEEDS_REVISION | APPROVED | REJECTED"
        varchar verificationDocPath
        varchar verificationNote
        enum accountStatus "ACTIVE | INACTIVE | SUSPENDED"
        varchar suspendReason
        timestamp suspendedAt
        boolean isActive
        text internalAdminNote
        boolean isVisibleInDirectory
        boolean showEmailInDirectory
        boolean showPhoneInDirectory
        timestamp lastLoginAt
        int failedLoginAttempts
        timestamp lockedUntil
        timestamp createdAt
        timestamp updatedAt
    }

    ACADEMIC_REGISTRIES {
        uuid id PK
        varchar nim UK
        varchar fullName
        varchar university
        varchar studyProgram
        int cohortYear
        int graduationYear
        enum academicStatus "STUDENT | ALUMNI"
        timestamp createdAt
    }

    SESSIONS {
        uuid id PK
        uuid userId FK
        varchar tokenHash UK
        boolean rememberMe
        varchar ipAddress
        varchar userAgent
        timestamp expiresAt
        timestamp createdAt
    }

    VERIFICATION_TOKENS {
        uuid id PK
        uuid userId FK
        enum type "EMAIL_VERIFICATION | PASSWORD_RESET"
        varchar codeHash
        varchar tokenHash UK
        varchar targetEmail
        int attempts
        timestamp expiresAt
        timestamp consumedAt
        timestamp createdAt
    }

    CATEGORIES {
        uuid id PK
        varchar slug UK
        varchar name
        varchar pastelBg
        varchar pastelText
        int sortOrder
    }

    THREADS {
        uuid id PK
        uuid authorId FK
        uuid categoryId FK
        varchar title
        text body
        boolean isPinned
        timestamp createdAt
        timestamp updatedAt
    }

    THREAD_REPLIES {
        uuid id PK
        uuid threadId FK
        uuid authorId FK
        text content
        timestamp createdAt
        timestamp updatedAt
    }

    THREAD_SUPPORTS {
        uuid id PK
        uuid threadId FK
        uuid userId FK
        timestamp createdAt
    }

    THREAD_BOOKMARKS {
        uuid id PK
        uuid threadId FK
        uuid userId FK
        timestamp createdAt
    }

    EVENTS {
        uuid id PK
        uuid creatorId FK
        varchar title
        text description
        enum format "Luring | Daring | Hibrida"
        varchar location
        timestamp eventDate
        timestamp createdAt
        timestamp updatedAt
    }

    EVENT_RSVPS {
        uuid id PK
        uuid eventId FK
        uuid userId FK
        varchar status
        timestamp createdAt
    }

    JOB_POSTINGS {
        uuid id PK
        uuid referrerId FK
        varchar roleTitle
        varchar company
        varchar workMode
        varchar location
        text description
        varchar applicationUrl
        boolean isActive
        enum moderationStatus "PENDING | APPROVED | REJECTED | ARCHIVED"
        varchar moderationNote
        uuid moderatedById FK
        timestamp moderatedAt
        timestamp createdAt
        timestamp updatedAt
    }

    ANNOUNCEMENTS {
        uuid id PK
        uuid authorId FK
        varchar title
        enum category "Akademik | Beasiswa | Karir | Kemahasiswaan | Umum"
        text body
        boolean isPinned
        timestamp publishedAt
        timestamp createdAt
        timestamp updatedAt
    }

    NOTIFICATIONS {
        uuid id PK
        uuid userId FK
        varchar title
        text detail
        varchar linkUrl
        boolean isRead
        timestamp createdAt
    }

    AUDIT_LOGS {
        uuid id PK
        uuid actorId FK
        varchar actorEmail
        varchar actorRole
        varchar action
        varchar targetType
        varchar targetId
        varchar summary
        json metadata
        varchar ipAddress
        timestamp createdAt
    }

    REGISTRATION_STATUS_HISTORIES {
        uuid id PK
        uuid userId FK
        enum fromStatus "VerificationStatus?"
        enum toStatus "VerificationStatus"
        uuid changedById FK
        varchar reason
        varchar internalNote
        timestamp createdAt
    }

    PROFILE_CHANGE_REQUESTS {
        uuid id PK
        uuid userId FK
        enum type "PROFILE_UPDATE | ACADEMIC_CORRECTION | ACCOUNT_DELETION"
        json payload
        text reason
        enum status "PENDING | UNDER_REVIEW | APPROVED | REJECTED"
        uuid reviewedById FK
        varchar reviewNote
        timestamp reviewedAt
        timestamp createdAt
        timestamp updatedAt
    }

    USER_REPORTS {
        uuid id PK
        uuid reporterId FK
        enum targetType "THREAD | REPLY | JOB | USER | GENERAL_FEEDBACK"
        varchar targetId
        varchar subject
        text description
        enum status "OPEN | INVESTIGATING | RESOLVED | DISMISSED"
        uuid assignedToId FK
        varchar resolutionNote
        timestamp resolvedAt
        timestamp createdAt
        timestamp updatedAt
    }
```

---

## 4. Catatan Enum, Relasi, & Constraint PostgreSQL

- **`Role`**: `ALUMNI`, `ADMIN` (alias `SUPER_ADMIN`), `SUPER_ADMIN`, `ADMIN_VERIFIKATOR`, `ADMIN_OPERATOR`, `ADMIN_VIEWER`.
- **`VerificationStatus` vs `AccountStatus`**:
  - `VerificationStatus` (`PENDING`, `UNDER_REVIEW`, `NEEDS_REVISION`, `APPROVED`, `REJECTED`) melacak status verifikasi akademik/KTM (`isVerified` tersinkron menjadi `true` hanya saat `APPROVED`).
  - `AccountStatus` (`ACTIVE`, `INACTIVE`, `SUSPENDED`) mengontrol izin akses akun secara terpisah (`isActive` tersinkron menjadi `true` hanya saat `ACTIVE`), lengkap dengan `suspendReason` dan `suspendedAt`.
- **Privasi Direktori pada `users`**: `isVisibleInDirectory`, `showEmailInDirectory`, dan `showPhoneInDirectory` mengontrol visibilitas profil serta eksposur email/telepon di endpoint `GET /api/users/directory`.
- **`internalAdminNote` & `RegistrationStatusHistory.internalNote`**: Hanya diserialisasi pada endpoint admin (`sanitizeAdminUser`), tidak pernah dikirim ke endpoint alumni (`/api/auth/me`, `/api/users/me/registration-history`).
- **`job_postings.moderationStatus`**: `PENDING`, `APPROVED`, `REJECTED`, `ARCHIVED` untuk moderasi lowongan sebelum tampil di daftar publik.
- **`audit_logs`**: Menyimpan jejak audit dengan `actorId` (`onDelete: SetNull`) dan snapshot `actorEmail` / `actorRole` agar histori audit tetap utuh meski akun aktor dihapus.
- **Composite Unique Constraints**: `(threadId, userId)` pada `thread_supports` & `thread_bookmarks`, serta `(eventId, userId)` pada `event_rsvps`.
