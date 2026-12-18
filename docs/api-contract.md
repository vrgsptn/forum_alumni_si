# Kontrak API Full-Stack — Forum Alumni Sistem Informasi Universitas Widyatama

Dokumen ini merinci seluruh endpoint REST API pada `backend/` yang diakses oleh `frontend/` melalui Next.js rewrite `/api/:path* -> http://localhost:4000/api/:path*`.

---

## 1. Konvensi Umum, Autentikasi, & Format Respons

- **Base URL (melalui Next.js proxy)**: `/api` (same-origin pada `http://localhost:3000`)
- **Base URL (langsung ke Express)**: `http://localhost:4000/api` (ditambah `GET /health` pada root backend)
- **Autentikasi Sesi**: HTTP-only cookie bernama `forum_alumni_session` (`SameSite=Lax`, `Path=/`, `credentials: 'include'`).

### Envelope Sukses
```json
{
  "success": true,
  "data": {},
  "message": "Pesan opsional",
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 42,
    "totalPages": 3
  }
}
```

### Envelope Error
```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Deskripsi error yang ramah pengguna",
    "details": {}
  }
}
```

### Kode Error Standar
- `400`: `VALIDATION_ERROR`, `EMAIL_DOMAIN_NOT_ALLOWED`, `INVALID_OTP`, `ALREADY_VERIFIED`, `INVALID_JSON`, `FILE_TOO_LARGE`, `UPLOAD_ERROR`
- `401`: `UNAUTHORIZED`, `INVALID_CREDENTIALS`
- `403`: `FORBIDDEN`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_DISABLED`
- `404`: `NOT_FOUND`, `USER_NOT_FOUND`, `THREAD_NOT_FOUND`, `REPLY_NOT_FOUND`, `CATEGORY_NOT_FOUND`, `EVENT_NOT_FOUND`, `JOB_NOT_FOUND`, `NOTIFICATION_NOT_FOUND`
- `409`: `CONFLICT`, `DUPLICATE_ACCOUNT`, `EMAIL_EXISTS`, `NIM_EXISTS`
- `423`: `ACCOUNT_LOCKED`
- `429`: `RESEND_COOLDOWN`, rate-limit exceeded

---

## 2. Health Check

| Method | Path | Akses | Deskripsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Publik | Memeriksa status layanan backend dan konektivitas PostgreSQL (`200` `{ status: "ok", database: "connected", timestamp }` atau `503 DATABASE_UNAVAILABLE`). |

---

## 3. Autentikasi & Verifikasi Kampus (`/api/auth`)

| Method | Path | Akses | Request Body / Format | Respons Sukses |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Publik | `multipart/form-data` atau JSON: `fullName`, `nim` (8–14 digit), `cohortYear`, `university`, `faculty`, `studyProgram`, `concentration?`, `academicStatus` (`STUDENT`\|`ALUMNI`), `email` (domain kampus), `password`, `confirmPassword`, `verificationDocument?` (`.jpg/.jpeg/.png/.webp/.pdf`, maks 5 MB) | `201` `{ user, requiresEmailVerification: true }` |
| `POST` | `/api/auth/verify-email` | Publik | `{ email, otp }` (6 digit) **atau** `{ token }` | `200` `{ user, verificationStatus: "VERIFIED" \| "PENDING_REVIEW" }` |
| `POST` | `/api/auth/resend-verification` | Publik | `{ email }` (cooldown 60 detik) | `200` `{ email, cooldownSeconds }` |
| `POST` | `/api/auth/login` | Publik | `{ identifier (email atau NIM), password, rememberMe? }` | `200` `{ user }` + Set-Cookie `forum_alumni_session` |
| `POST` | `/api/auth/logout` | Publik | — | `200` `null` + hapus sesi & clear cookie |
| `GET` | `/api/auth/me` | `requireAuth` | — | `200` `{ user }` |
| `POST` | `/api/auth/forgot-password` | Publik | `{ email }` | `200` `null` (mengirim token reset ke email / `dev-outbox.log`) |
| `POST` | `/api/auth/reset-password` | Publik | `{ token, password, confirmPassword }` | `200` `null` + clear cookie |

---

## 4. Pengguna, Profil, & Direktori (`/api/users`)

| Method | Path | Akses | Query / Body | Respons Sukses |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/users/me` | `requireAuth` | — | `200` `{ user }` |
| `PATCH` | `/api/users/me` | `requireAuth` | `{ fullName?, roleTitle?, company?, concentration?, bio?, phone?, linkedinUrl?, city? }` | `200` `{ user }` |
| `POST` | `/api/users/me/change-password` | `requireAuth` | `{ currentPassword, newPassword, confirmNewPassword }` | `200` |
| `POST` | `/api/users/me/verification-document` | `requireAuth` | `multipart/form-data` field `verificationDocument` (atau `document`) | `200` `{ user }` (status menjadi `PENDING_REVIEW`) |
| `GET` | `/api/users/directory` | `optionalAuth` | Query: `search`, `cohort` / `cohortYear`, `studyProgram`, `concentration`, `academicStatus` (`STUDENT`\|`ALUMNI`), `page`, `limit` | `200` `{ items, facets: { cohorts, studyPrograms, concentrations }, meta }` |

---

## 5. Kategori & Forum Diskusi (`/api/categories`, `/api/threads`)

| Method | Path | Akses | Query / Body | Respons Sukses |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/categories` | Publik | — | `200` `Category[]` |
| `GET` | `/api/threads` | `optionalAuth` | Query: `category` (slug/nama/id), `search`, `sort` (`latest`\|`popular`), `bookmarked`, `page`, `limit` | `200` `{ items: Thread[], meta }` |
| `GET` | `/api/threads/:id` | `optionalAuth` | — | `200` `Thread` beserta `replies: ThreadReply[]` |
| `POST` | `/api/threads` | `requireAuth` | `{ title (min 10), categoryId, body (min 20) }` | `201` `Thread` |
| `PATCH` | `/api/threads/:id` | `requireAuth` (Author / `ADMIN`) | `{ title?, categoryId?, body?, isPinned? (Admin) }` | `200` `Thread` |
| `DELETE` | `/api/threads/:id` | `requireAuth` (Author / `ADMIN`) | — | `200` |
| `POST` | `/api/threads/:id/replies` | `requireAuth` | `{ content (min 2) }` (juga membuat notifikasi untuk penulis utas) | `201` `ThreadReply` |
| `DELETE` | `/api/threads/:threadId/replies/:replyId` | `requireAuth` (Author balasan / `ADMIN`) | — | `200` |
| `POST` | `/api/threads/:id/support` | `requireAuth` | Toggle dukungan (*upvote*) idempoten | `200` `{ supported, supportCount }` |
| `POST` | `/api/threads/:id/bookmark` | `requireAuth` | Toggle simpan (*bookmark*) idempoten | `200` `{ bookmarked }` |

---

## 6. Acara, Lowongan, Pengumuman, & Notifikasi

### Acara (`/api/events`)
| Method | Path | Akses | Query / Body | Respons Sukses |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/events` | `optionalAuth` | — | `200` `Event[]` (`attendeeCount`, `isRsvped`, `creator`) |
| `POST` | `/api/events` | `requireAuth` (`ADMIN` atau user terverifikasi) | `{ title, description, format ('Luring'\|'Daring'\|'Hibrida'), location, eventDate }` | `201` `Event` |
| `PATCH` | `/api/events/:id` | `requireAuth` (Creator / `ADMIN`) | Field parsial acara | `200` `Event` |
| `DELETE` | `/api/events/:id` | `requireAuth` (Creator / `ADMIN`) | — | `200` |
| `POST` | `/api/events/:id/rsvp` | `requireAuth` | Toggle RSVP | `200` `{ attending, attendeeCount }` |

### Lowongan Kerja (`/api/jobs`)
| Method | Path | Akses | Query / Body | Respons Sukses |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/jobs` | `optionalAuth` | Query: `search`, `workMode`, `page`, `limit` | `200` `{ items: JobPosting[], meta }` |
| `POST` | `/api/jobs` | `requireAuth` | `{ roleTitle, company, workMode, location, description, applicationUrl? }` | `201` `JobPosting` |
| `PATCH` | `/api/jobs/:id` | `requireAuth` (Referrer / `ADMIN`) | Field parsial lowongan + `isActive?` | `200` `JobPosting` |
| `DELETE` | `/api/jobs/:id` | `requireAuth` (Referrer / `ADMIN`) | — | `200` |

### Pengumuman Resmi (`/api/announcements`)
| Method | Path | Akses | Query / Body | Respons Sukses |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/announcements` | `optionalAuth` | Query: `category`, `search`, `page`, `limit` | `200` `{ items: Announcement[], meta }` |
| `POST` | `/api/announcements` | `requireAuth` + `requireAdmin` | `{ title, category ('Akademik'\|'Beasiswa'\|'Karir'\|'Kemahasiswaan'\|'Umum'), body, isPinned?, publishedAt? }` | `201` `Announcement` |
| `PATCH` | `/api/announcements/:id` | `requireAuth` + `requireAdmin` | Field parsial pengumuman | `200` `Announcement` |
| `DELETE` | `/api/announcements/:id` | `requireAuth` + `requireAdmin` | — | `200` |

### Notifikasi (`/api/notifications`)
| Method | Path | Akses | Deskripsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/notifications` | `requireAuth` | Mengembalikan `{ items: Notification[], unreadCount }` (maks 50 terbaru) |
| `PATCH` | `/api/notifications/read-all` | `requireAuth` | Menandai seluruh notifikasi pengguna sebagai sudah dibaca (`{ updatedCount }`) |
| `PATCH` | `/api/notifications/:id/read` | `requireAuth` (Pemilik) | Menandai satu notifikasi sebagai sudah dibaca |

---

## 7. Administrasi, RBAC, Verifikasi KTM, & Ekspor (`/api/admin`)

Seluruh endpoint di bawah ini wajib memiliki peran `ADMIN` (`requireAuth` + `requireAdmin`), kecuali `/api/admin/verifications/:userId/document` yang juga mengizinkan pemilik dokumen.

| Method | Path | Akses | Query / Body | Respons Sukses |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/admin/verifications/:userId/document` | `requireAuth` (`ADMIN` atau pemilik) | — | Stream berkas dokumen KTM (`.jpg/.png/.webp/.pdf`) dengan validasi path traversal |
| `GET` | `/api/admin/stats` | `ADMIN` | — | `200` metrik ringkasan (`totalUsers`, `verifiedUsers`, `pendingReviewUsers`, `totalThreads`, `totalEvents`, `totalJobs`, `totalAnnouncements`, dll.) |
| `GET` | `/api/admin/users` | `ADMIN` | Query: `search`, `role`, `verificationStatus`, `academicStatus`, `isActive`, `page`, `limit` | `200` `{ items, meta }` |
| `POST` | `/api/admin/users` | `ADMIN` | Buat akun pengguna baru langsung | `201` `{ user }` |
| `PATCH` | `/api/admin/users/:id` | `ADMIN` | Perbarui biodata, `role`, `isActive`, `isVerified`, `verificationStatus`, atau `unlockAccount: true` | `200` `{ user }` |
| `DELETE` | `/api/admin/users/:id` | `ADMIN` | Melarang penghapusan akun sendiri (`400`) | `200` |
| `POST` | `/api/admin/verifications/:userId/review` | `ADMIN` | `{ decision: "APPROVE" \| "REJECT", note? }` (juga mengirim notifikasi ke pengguna) | `200` `{ user }` |
| `GET` | `/api/admin/registry` | `ADMIN` | Query: `search`, `page`, `limit` | `200` `{ items, meta }` |
| `POST` | `/api/admin/registry` | `ADMIN` | `{ nim, fullName, university, studyProgram, cohortYear, academicStatus }` | `201` `AcademicRegistryEntry` |
| `DELETE` | `/api/admin/registry/:id` | `ADMIN` | — | `200` |
| `GET` | `/api/admin/export/users` | `ADMIN` | Query: `format` (`csv` \| `xlsx`), `verificationStatus?`, `cohort?`, `academicStatus?`, `search?` | Unduhan file `data-alumni-si.csv` (UTF-8 BOM) atau `data-alumni-si.xlsx` (`exceljs`) |
