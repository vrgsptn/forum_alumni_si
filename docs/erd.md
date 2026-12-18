# ERD & Alur Autentikasi — Forum Alumni Sistem Informasi Universitas Widyatama

Dokumen ini mendefinisikan skema basis data relasional aktual (**Entity-Relationship Diagram**) pada database PostgreSQL **`forum_alumni_si`** (dikelola melalui Prisma ORM di `backend/prisma/schema.prisma`) serta alur autentikasi dan verifikasi kampus.

---

## 1. Spesifikasi Stack Basis Data

- **Database Engine**: **PostgreSQL** lokal (`forum_alumni_si`).
- **ORM & Migrasi**: **Prisma ORM 7** (`@prisma/client` + `@prisma/adapter-pg`) pada proyek standalone `backend/`.
- **Lokasi Skema & Seeder**:
  - `backend/prisma/schema.prisma`
  - `backend/prisma/migrations/20261218142116_init/`
  - `backend/prisma/seed.ts`

---

## 2. Alur Autentikasi, Verifikasi Kampus, & Route Guard

Setiap permintaan ke rute terproteksi (`/`, `/direktori`, `/lowongan`, `/pengumuman`, `/profil`, `/threads/*`, `/admin/*`) diperiksa oleh `frontend/proxy.ts` melalui keberadaan HTTP-only cookie `forum_alumni_session`. Validasi sesi dan peran (`ALUMNI` / `ADMIN`) dilakukan oleh middleware `requireAuth` & `requireAdmin` di backend serta `AuthProvider` (`GET /api/auth/me`) di frontend.

```mermaid
flowchart TD
    Start["Pengguna membuka rute terproteksi"] --> CheckCookie{"Cookie sesi ada?"}
    CheckCookie -- "Tidak" --> Login["Halaman /login"]
    CheckCookie -- "Ya" --> ValidateMe["GET /api/auth/me"]
    ValidateMe -- "401 / tidak valid" --> Login
    ValidateMe -- "200 Valid" --> Home["Akses Halaman Aplikasi"]

    Login --> Action{"Aksi pengguna"}
    Action -- "Daftar akun baru" --> Register["Halaman /register (Student/Alumni + Email Kampus + KTM)"]
    Register --> SubmitReg["POST /api/auth/register -> kirim OTP 6-digit & link"]
    SubmitReg --> VerifyPage["Halaman /verify-email"]
    VerifyPage --> VerifyEmail["POST /api/auth/verify-email (OTP / Token)"]
    VerifyEmail --> MatchRegistry{"NIM cocok di academic_registries?"}
    MatchRegistry -- "Ya" --> Verified["verificationStatus = VERIFIED"]
    MatchRegistry -- "Tidak" --> Pending["verificationStatus = PENDING_REVIEW (Tinjauan Admin)"]
    Verified --> Login
    Pending --> Login

    Action -- "Lupa kata sandi" --> Forgot["POST /api/auth/forgot-password"]
    Forgot --> ResetPage["Halaman /reset-password?token=..."]
    ResetPage --> Login

    Action -- "Submit Email/NIM & Sandi" --> VerifyCreds{"Kredensial valid & email terverifikasi?"}
    VerifyCreds -- "Belum verifikasi email (403)" --> VerifyPage
    VerifyCreds -- "Salah / terkunci" --> LoginError["Tampilkan pesan error"]
    LoginError --> Login
    VerifyCreds -- "Valid" --> CreateSession["Buat baris sessions & set HttpOnly cookie"]
    CreateSession --> Home
```

---

## 3. Entity-Relationship Diagram (ERD)

Skema berikut mencerminkan seluruh 14 tabel model pada `backend/prisma/schema.prisma` (ditambah tabel internal `_prisma_migrations`):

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
    USERS ||--o{ JOB_POSTINGS : "merujuk"
    USERS ||--o{ ANNOUNCEMENTS : "menerbitkan"
    USERS ||--o{ NOTIFICATIONS : "menerima"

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
        varchar university
        varchar faculty
        varchar studyProgram
        varchar concentration
        enum academicStatus "STUDENT | ALUMNI"
        enum role "ALUMNI | ADMIN"
        varchar roleTitle
        varchar company
        text bio
        varchar phone
        varchar linkedinUrl
        varchar city
        timestamp emailVerifiedAt
        boolean isVerified
        enum verificationStatus "UNVERIFIED | PENDING_REVIEW | VERIFIED | REJECTED"
        varchar verificationDocPath
        varchar verificationNote
        boolean isActive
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
```

---

## 4. Catatan Relasi, Enum, & Constraint PostgreSQL

- **`users` (`nim` & `email` UNIQUE)**: Mendukung login dengan Email maupun NIM; menyimpan status akademik (`STUDENT` / `ALUMNI`), peran RBAC (`ALUMNI` / `ADMIN`), status verifikasi (`UNVERIFIED` / `PENDING_REVIEW` / `VERIFIED` / `REJECTED`), path dokumen KTM, dan proteksi lockout (`failedLoginAttempts`, `lockedUntil`).
- **`academic_registries` (`nim` UNIQUE)**: Data induk mahasiswa & alumni terdaftar yang dicocokkan otomatis ketika pengguna menyelesaikan verifikasi email.
- **`verification_tokens`**: Menyimpan hash kode OTP 6-digit (`codeHash`) dan token tautan (`tokenHash` UNIQUE) untuk verifikasi email maupun reset kata sandi, lengkap dengan pelacakan `attempts`, `expiresAt`, dan `consumedAt`.
- **`sessions` (`tokenHash` UNIQUE)**: Menyimpan sesi aktif HTTP-only cookie beserta IP/User-Agent dan masa berlaku (`7` hari standar, `30` hari untuk *Remember Me*).
- **`thread_supports` & `thread_bookmarks`**: Menggunakan *composite unique constraint* `(threadId, userId)` untuk toggle idempoten dukungan dan simpan utas.
- **`event_rsvps`**: Menggunakan *composite unique constraint* `(eventId, userId)` untuk mencatat kehadiran acara alumni.
