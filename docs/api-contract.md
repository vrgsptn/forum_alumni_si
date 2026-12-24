# Kontrak API Full-Stack — Forum Alumni Sistem Informasi Universitas Widyatama

Dokumen ini merinci seluruh endpoint REST API pada `backend/` yang diakses oleh `frontend/` pada origin yang sama melalui `/api/*` (di produksi dirutekan langsung oleh Cloudflare Tunnel ke Express `127.0.0.1:4000`; di pengembangan lokal melalui Next.js rewrite `/api/:path* -> http://localhost:4000/api/:path*`).

---

## 1. Konvensi Umum, Autentikasi, CSRF, & Format Respons

- **Base URL (same-origin)**: `/api`
  - **Produksi**: `https://forum.vrgsptn.my.id/api` (Cloudflare Tunnel *path-based ingress* langsung ke Express `127.0.0.1:4000`)
  - **Lokal**: `http://localhost:3000/api` (melalui Next.js `next.config.ts` *rewrites* ke `http://localhost:4000/api`)
- **Base URL (langsung ke Express lokal)**: `http://localhost:4000/api` (ditambah `GET /health` pada root backend)
- **Autentikasi Sesi & Refresh Token (Dual-Token)**:
  - **Access Token (`forum_alumni_session`)**: HS256 JWT bertanda tangan (`HttpOnly`, `SameSite=Lax`, `Path=/`), masa berlaku singkat **15 menit** (`ACCESS_TOKEN_TTL_MINUTES=15`), memuat `{ sub, sid, fid, jti, iat, exp }`. Tetap diverifikasi terhadap baris `Session` di PostgreSQL sehingga pencabutan sesi/suspend berlaku seketika.
  - **Refresh Token (`forum_alumni_refresh`)**: Token acak 32 byte yang hanya disimpan sebagai hash SHA-256 pada tabel `refresh_tokens` (`HttpOnly`, `SameSite=Lax`, `Path=/`), masa berlaku absolut **7 hari** (`SESSION_TTL_DAYS=7`) atau **30 hari** (`REMEMBER_ME_TTL_DAYS=30`).
  - **Token Rotation & Reuse Detection**: Setiap `POST /api/auth/refresh` merotasi access token dan refresh token baru dalam `familyId` yang sama serta menandai token lama `revokedAt` + `replacedById`. Pemakaian ulang token lama langsung menghentikan seluruh sesi dalam `familyId` tersebut, mencatat `REFRESH_TOKEN_REUSE_DETECTED` ke `AuditLog`, menghapus kedua cookie, dan mengembalikan `401 TOKEN_REUSE_DETECTED`.
  - **Idle Timeout**: Batas tidak aktif **`SESSION_IDLE_TIMEOUT_MINUTES=30`** untuk alumni dan **`ADMIN_SESSION_IDLE_TIMEOUT_MINUTES=15`** untuk akun berizin `admin.access` (ditegakkan pada middleware autentikasi maupun endpoint refresh).
- **Proteksi CSRF (`csrfProtection`)**: Seluruh request mutasi (`POST`, `PUT`, `PATCH`, `DELETE`) pada `/api/*` memvalidasi header `Origin` / `Referer` (harus cocok dengan `FRONTEND_URL` atau `localhost:3000`) dan menolak `Sec-Fetch-Site: cross-site` dengan `403`.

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
- `401`: `UNAUTHORIZED`, `INVALID_CREDENTIALS`, `ACCESS_TOKEN_EXPIRED`, `SESSION_IDLE_TIMEOUT`, `REFRESH_TOKEN_MISSING`, `INVALID_REFRESH_TOKEN`, `REFRESH_TOKEN_EXPIRED`, `TOKEN_REUSE_DETECTED`
- `403`: `FORBIDDEN`, `ADMIN_REQUIRED`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_DISABLED`, `ACCOUNT_INACTIVE`, `ACCOUNT_SUSPENDED`, `CSRF_FORBIDDEN`
- `404`: `NOT_FOUND`, `USER_NOT_FOUND`, `THREAD_NOT_FOUND`, `REPLY_NOT_FOUND`, `CATEGORY_NOT_FOUND`, `EVENT_NOT_FOUND`, `JOB_NOT_FOUND`, `NOTIFICATION_NOT_FOUND`
- `409`: `CONFLICT`, `DUPLICATE_ACCOUNT`, `EMAIL_EXISTS`, `NIM_EXISTS`
- `423`: `ACCOUNT_LOCKED`
- `429`: `RESEND_COOLDOWN`, rate-limit exceeded

---

## 2. Health Check

| Method | Path | Akses | Deskripsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Publik | Memeriksa status layanan backend dan konektivitas PostgreSQL (`200` atau `503 DATABASE_UNAVAILABLE`). |

---

## 3. Autentikasi & Verifikasi Kampus (`/api/auth`)

| Method | Path | Akses | Request Body / Format | Respons Sukses |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Publik | `multipart/form-data` atau JSON: `fullName`, `nim` (8–14 digit), `cohortYear`, `graduationYear?`, `university`, `faculty`, `studyProgram`, `concentration?`, `academicStatus` (`STUDENT`\|`ALUMNI`), `email` (domain kampus), `password`, `confirmPassword`, `verificationDocument?` (maks 5 MB) | `201` `{ user, requiresEmailVerification: true }` (status verifikasi awal `PENDING`, catat `RegistrationStatusHistory`) |
| `POST` | `/api/auth/verify-email` | Publik | `{ email, otp }` (6 digit) **atau** `{ token }` | `200` `{ user, verificationStatus: "APPROVED" \| "PENDING", registryMatched }` + kirim email konfirmasi |
| `POST` | `/api/auth/resend-verification` | Publik | `{ email }` (cooldown 60 detik) | `200` `{ email, cooldownSeconds }` |
| `POST` | `/api/auth/login` | Publik | `{ identifier (email atau NIM), password, rememberMe? }` | `200` `{ user, session }` + Set-Cookie `forum_alumni_session` + update `lastLoginAt` (`403` jika `SUSPENDED` / `INACTIVE` / `EMAIL_NOT_VERIFIED`) |
| `POST` | `/api/auth/admin-login` | Publik (Admin) | `{ identifier (email atau NIM), password, rememberMe? }` | `200` `{ user, session }` (verifikasi `isAdminRole`, tolak `403 ADMIN_REQUIRED` untuk non-admin, catat `AuditLog`) |
| `POST` | `/api/auth/refresh` | Publik (cookie refresh) | — (cookie `forum_alumni_refresh`) | `200` `{ user, session }` + rotasi kedua cookie (reuse token lama memicu `401 TOKEN_REUSE_DETECTED` & pencabutan `familyId`) |
| `POST` | `/api/auth/logout` | Publik | — | `200` `null` + hapus sesi & clear kedua cookie |
| `POST` | `/api/auth/logout-all` | `requireAuth` | `{ includeCurrent?: boolean }` | `200` `{ revokedCount }` (keluar semua perangkat lain atau seluruh perangkat) |
| `GET` | `/api/auth/sessions` | `requireAuth` | — | `200` `{ items: ActiveSessionItem[] }` (daftar perangkat aktif beserta `isCurrent`) |
| `DELETE` | `/api/auth/sessions/:id` | `requireAuth` | — | `200` `{ id }` (cabut satu sesi perangkat milik sendiri) |
| `GET` | `/api/auth/me` | `requireAuth` | — | `200` `{ user, session }` (menyertakan `permissions` serta `session: { id, expiresAt, lastActivityAt, idleTimeoutMs, idleExpiresAt, rememberMe }`, tanpa `internalAdminNote`) |
| `POST` | `/api/auth/keep-alive` | `requireAuth` | — | `200` `{ session }` + perbarui `lastActivityAt` sesi aktif |
| `POST` | `/api/auth/forgot-password` | Publik | `{ email }` | `200` `null` |
| `POST` | `/api/auth/reset-password` | Publik | `{ token, password, confirmPassword }` | `200` `null` + clear cookie |

---

## 4. Pengguna, Profil, Privasi, & Direktori (`/api/users`)

| Method | Path | Akses | Query / Body | Respons Sukses |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/users/me` | `requireAuth` | — | `200` `{ user }` |
| `PATCH` | `/api/users/me` | `requireAuth` | `{ fullName?, graduationYear?, roleTitle?, company?, concentration?, bio?, phone?, linkedinUrl?, city? }` | `200` `{ user }` |
| `PATCH` | `/api/users/me/privacy` | `requireAuth` | `{ isVisibleInDirectory?, showEmailInDirectory?, showPhoneInDirectory? }` | `200` `{ user }` + `AuditLog` |
| `GET` | `/api/users/me/registration-history` | `requireAuth` | — | `200` `{ items: RegistrationStatusHistoryItem[] }` (`internalNote` tidak disertakan) |
| `PATCH` | `/api/users/me/resubmit-verification` | `requireAuth` | `multipart/form-data`: `fullName?`, `nim?`, `cohortYear?`, `graduationYear?`, `university?`, `faculty?`, `studyProgram?`, `concentration?`, `academicStatus?`, `verificationDocument?` | `200` `{ user }` (reset status ke `PENDING`, catat `RegistrationStatusHistory`, notifikasi admin, `AuditLog`) |
| `POST` | `/api/users/me/change-password` | `requireAuth` | `{ currentPassword, newPassword, confirmNewPassword }` | `200` |
| `POST` | `/api/users/me/verification-document` | `requireAuth` | `multipart/form-data` field `verificationDocument` (atau `document`) | `200` `{ user }` (status menjadi `PENDING`) |
| `GET` | `/api/users/directory` | `optionalAuth` | Query: `search`, `cohort`/`cohortYear`, `graduationYear`, `studyProgram`, `concentration`, `academicStatus`, `page`, `limit` | `200` `{ items, facets: { cohorts, graduationYears, studyPrograms, concentrations }, meta }` (hanya user `APPROVED`, `accountStatus: ACTIVE`, `isVisibleInDirectory: true`; `email`/`phone` mengikuti flag privasi) |

---

## 5. Pengajuan Perubahan Data & Laporan Pengguna (`/api/requests`, `/api/reports`)

| Method | Path | Akses | Request Body | Respons Sukses |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/requests` | `requireAuth` | `{ type: "PROFILE_UPDATE" \| "ACADEMIC_CORRECTION" \| "ACCOUNT_DELETION", payload: object, reason }` | `201` `ProfileChangeRequest` + notifikasi admin + `AuditLog` |
| `GET` | `/api/requests/me` | `requireAuth` | — | `200` `{ items: ProfileChangeRequest[] }` |
| `POST` | `/api/reports` | `requireAuth` | `{ targetType: "THREAD" \| "REPLY" \| "JOB" \| "USER" \| "GENERAL_FEEDBACK", targetId?, subject, description }` | `201` `UserReport` + notifikasi admin + `AuditLog` |
| `GET` | `/api/reports/me` | `requireAuth` | — | `200` `{ items: UserReport[] }` |

---

## 6. Kategori & Forum Diskusi (`/api/categories`, `/api/threads`)

| Method | Path | Akses | Query / Body | Respons Sukses |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/categories` | Publik | — | `200` `Category[]` |
| `GET` | `/api/threads` | `optionalAuth` | Query: `category`, `search`, `sort` (`latest`\|`popular`), `bookmarked`, `page`, `limit` | `200` `{ items: Thread[], meta }` |
| `GET` | `/api/threads/:id` | `optionalAuth` | — | `200` `Thread` beserta `replies: ThreadReply[]` |
| `POST` | `/api/threads` | `requireAuth` | `{ title (min 10), categoryId, body (min 20) }` | `201` `Thread` |
| `PATCH` | `/api/threads/:id` | `requireAuth` (Author / Admin) | `{ title?, categoryId?, body?, isPinned? (Admin) }` | `200` `Thread` |
| `DELETE` | `/api/threads/:id` | `requireAuth` (Author / Admin) | — | `200` |
| `POST` | `/api/threads/:id/replies` | `requireAuth` | `{ content (min 2) }` | `201` `ThreadReply` |
| `DELETE` | `/api/threads/:threadId/replies/:replyId` | `requireAuth` (Author / Admin) | — | `200` |
| `POST` | `/api/threads/:id/support` | `requireAuth` | Toggle dukungan idempoten | `200` `{ supported, supportCount }` |
| `POST` | `/api/threads/:id/bookmark` | `requireAuth` | Toggle simpan idempoten | `200` `{ bookmarked }` |

---

## 7. Acara, Lowongan, Pengumuman, & Notifikasi

### Acara (`/api/events`)
| Method | Path | Akses | Query / Body | Respons Sukses |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/events` | `optionalAuth` | — | `200` `Event[]` (`attendeeCount`, `isRsvped`, `creator`) |
| `POST` | `/api/events` | `requireAuth` (Admin atau `isVerified`) | `{ title, description, format, location, eventDate }` | `201` `Event` |
| `PATCH` | `/api/events/:id` | `requireAuth` (Creator / Admin) | Field parsial acara | `200` `Event` |
| `DELETE` | `/api/events/:id` | `requireAuth` (Creator / Admin) | — | `200` |
| `POST` | `/api/events/:id/rsvp` | `requireAuth` | Toggle RSVP | `200` `{ attending, attendeeCount }` |

### Lowongan Kerja (`/api/jobs`)
| Method | Path | Akses | Query / Body | Respons Sukses |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/jobs` | `optionalAuth` | Query: `search`, `workMode`, `mine` (`true`\|`false`), `page`, `limit` | `200` `{ items: JobPosting[], meta }` (publik hanya `isActive: true` & `moderationStatus: APPROVED`; `mine=true` menampilkan kiriman user login) |
| `POST` | `/api/jobs` | `requireAuth` | `{ roleTitle, company, workMode, location, description, applicationUrl? }` | `201` `JobPosting` (auto `APPROVED` untuk admin/`isVerified`, `PENDING` untuk belum terverifikasi) |
| `PATCH` | `/api/jobs/:id` | `requireAuth` (Referrer / Admin) | Field parsial lowongan + `isActive?` | `200` `JobPosting` |
| `DELETE` | `/api/jobs/:id` | `requireAuth` (Referrer / Admin) | — | `200` |

### Pengumuman Resmi (`/api/announcements`)
| Method | Path | Akses | Query / Body | Respons Sukses |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/announcements` | `optionalAuth` | Query: `category`, `search`, `page`, `limit` | `200` `{ items: Announcement[], meta }` |
| `POST` | `/api/announcements` | `requireAuth` + `content.manage` | `{ title, category, body, isPinned?, publishedAt? }` | `201` `Announcement` + `AuditLog` |
| `PATCH` | `/api/announcements/:id` | `requireAuth` + `content.manage` | Field parsial pengumuman | `200` `Announcement` + `AuditLog` |
| `DELETE` | `/api/announcements/:id` | `requireAuth` + `content.manage` | — | `200` + `AuditLog` |

### Notifikasi (`/api/notifications`)
| Method | Path | Akses | Deskripsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/notifications` | `requireAuth` | `{ items: Notification[], unreadCount }` (maks 50 terbaru) |
| `PATCH` | `/api/notifications/read-all` | `requireAuth` | Tandai seluruh notifikasi dibaca (`{ updatedCount }`) |
| `PATCH` | `/api/notifications/:id/read` | `requireAuth` (Pemilik) | Tandai satu notifikasi dibaca |

---

## 8. Konsol Administrator, RBAC, Governance, & Audit (`/api/admin`)

Semua route `/api/admin/*` (kecuali `/verifications/:userId/document` yang juga mengizinkan pemilik berkas) mensyaratkan `requireAuth`, `requireAnyAdmin`, dan `requirePermission(...)`.

### Ringkasan, Analitik, & Audit Log
| Method | Path | Permission | Query / Deskripsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/admin/stats` | `analytics.read` | Statistik ringkas total pengguna, verifikasi, diskusi, acara, lowongan, pengumuman |
| `GET` | `/api/admin/overview` | `analytics.read` | Query `period` (`7d`\|`30d`\|`90d`\|`12m`): metrik, `registrationTrend`, `pendingQueue`, `recentAudits`, `pendingCounts` |
| `GET` | `/api/admin/analytics` | `analytics.read` | Query `period`, `studyProgram`, `cohort`, `graduationYear`: distribusi status, prodi, tahun lulus, tren |
| `GET` | `/api/admin/audit-logs` | `audit.read` | Query `search`, `action`, `targetType`, `actorId`, `page`, `limit` |

### Alur Pendaftaran 5-Status & Dokumen KTM
| Method | Path | Permission | Request / Deskripsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/admin/verifications/:userId/document` | `registrations.read` atau pemilik | Stream dokumen KTM (`.jpg/.png/.webp/.pdf`) dengan validasi path traversal |
| `GET` | `/api/admin/registrations` | `registrations.read` | Query `status` (`VerificationStatus`), `search`, `cohort`, `page`, `limit` |
| `GET` | `/api/admin/registrations/:userId` | `registrations.read` | Detail pendaftar + `internalAdminNote` + `statusHistories` |
| `POST` | `/api/admin/registrations/:userId/status` | `registrations.review` | `{ status: "PENDING"\|"UNDER_REVIEW"\|"NEEDS_REVISION"\|"APPROVED"\|"REJECTED", reason?, internalNote? }` (`reason` wajib untuk `NEEDS_REVISION`/`REJECTED`); catat histori, kirim email & notifikasi, tulis `AuditLog` |
| `PATCH` | `/api/admin/registrations/:userId/note` | `registrations.review` | `{ internalAdminNote }` + `AuditLog` |
| `POST` | `/api/admin/verifications/:userId/review` | `registrations.review` | Kompatibilitas mundur (`{ decision: "APPROVE"\|"REJECT", note? }`) |

### Manajemen Pengguna & Admin RBAC
| Method | Path | Permission | Request / Deskripsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/admin/users` | `users.read` | Query `search`, `role`, `verificationStatus`, `accountStatus`, `academicStatus`, `isActive`, `page`, `limit` |
| `GET` | `/api/admin/users/:id/detail` | `users.read` | Detail lengkap pengguna + `statusHistories` + ringkasan aktivitas |
| `POST` | `/api/admin/users` | `users.write` | Buat akun pengguna baru (`AuditLog`) |
| `PATCH` | `/api/admin/users/:id` | `users.write` | Perbarui biodata, `graduationYear`, `verificationStatus`, `accountStatus`, `unlockAccount` |
| `PATCH` | `/api/admin/users/:id/account-status` | `users.write` | `{ accountStatus: "ACTIVE"\|"INACTIVE"\|"SUSPENDED", reason? }` (cabut semua sesi jika non-`ACTIVE`; larang suspend diri sendiri) |
| `PATCH` | `/api/admin/users/:id/role` | `users.role` | `{ role }` (`ALUMNI` \| `SUPER_ADMIN` \| `ADMIN_VERIFIKATOR` \| `ADMIN_OPERATOR` \| `ADMIN_VIEWER`) |
| `DELETE` | `/api/admin/users/:id` | `users.delete` | Hapus akun pengguna (larang hapus diri sendiri `400`) |
| `GET` | `/api/admin/admins` | `admins.manage` | Daftar akun ber-role admin |
| `POST` | `/api/admin/admins` | `admins.manage` | Buat akun admin baru (`SUPER_ADMIN`, `ADMIN_VERIFIKATOR`, `ADMIN_OPERATOR`, `ADMIN_VIEWER`) |

### Governance, Moderasi Konten, Registry, & Ekspor
| Method | Path | Permission | Request / Deskripsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/admin/change-requests` | `requests.read` | Query `status`, `type`, `page`, `limit` |
| `POST` | `/api/admin/change-requests/:id/review` | `requests.review` | `{ decision: "APPROVE"\|"REJECT", reviewNote? }` (jika `APPROVE`, terapkan perubahan biodata/koreksi akademik atau nonaktifkan akun + hapus sesi; kirim email & notifikasi) |
| `GET` | `/api/admin/moderation/jobs` | `content.manage` | Query `moderationStatus`, `search`, `page`, `limit` |
| `POST` | `/api/admin/moderation/jobs/:id` | `content.manage` | `{ moderationStatus: "PENDING"\|"APPROVED"\|"REJECTED"\|"ARCHIVED", moderationNote? }` |
| `GET` | `/api/admin/events/:id/participants` | `admin.access` | Daftar peserta RSVP per acara |
| `GET` | `/api/admin/reports` | `reports.read` | Query `status`, `targetType`, `page`, `limit` |
| `POST` | `/api/admin/reports/:id/review` | `reports.manage` | `{ status: "OPEN"\|"INVESTIGATING"\|"RESOLVED"\|"DISMISSED", resolutionNote? }` |
| `GET` | `/api/admin/registry` | `registry.read` | Query `search`, `page`, `limit` |
| `POST` | `/api/admin/registry` | `registry.write` | `{ nim, fullName, university, studyProgram, cohortYear, graduationYear?, academicStatus }` |
| `DELETE` | `/api/admin/registry/:id` | `registry.write` | Hapus entri `AcademicRegistry` |
| `GET` | `/api/admin/export/users` | `export.data` | Query `format` (`csv`\|`xlsx`), `verificationStatus?`, `accountStatus?`, `cohort?`, `academicStatus?`, `search?`; mengunduh CSV UTF-8 BOM atau XLSX (`exceljs`) + `AuditLog` |
