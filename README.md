# Forum Alumni Sistem Informasi — Universitas Widyatama

Portal komunitas, direktori, pengumuman resmi, lowongan kerja, tata kelola keanggotaan, dan konsol administrasi terpisah untuk alumni serta mahasiswa aktif **Program Studi Sistem Informasi, Universitas Widyatama**.

Aplikasi ini menggunakan arsitektur **full-stack terpisah (sibling repositories)**:
- **`frontend/`**: Next.js 16.5.0 (App Router, React 19.3.1, TypeScript, Tailwind CSS v4) dengan estetika *warm monochrome editorial* untuk website alumni dan shell konsol terpisah (`#141413` charcoal sidebar) untuk portal administrator.
- **`backend/`**: Express 5, TypeScript 6, Prisma ORM 7, dan PostgreSQL lokal (`forum_alumni_si`).

---

## 1. Arsitektur Integrasi Frontend & Backend

### Produksi (`https://forum.vrgsptn.my.id`)

Pada lingkungan produksi, **Cloudflare Tunnel** menerapkan *path-based routing* sehingga Frontend dan Backend API dapat di-deploy secara independen namun tetap *same-origin* untuk cookie sesi HttpOnly:

```text
Browser (https://forum.vrgsptn.my.id)
   │
   └─► Cloudflare Tunnel (path-based ingress, same-origin)
          ├─ /api/*  ──► Express Backend API (127.0.0.1:4000, PM2: forum-backend)
          │                 └─ PostgreSQL (127.0.0.1:5432, database: forum_alumni_si)
          └─ /*      ──► Next.js App Router (127.0.0.1:3000, PM2: forum-frontend)
                            ├─ Portal Alumni & Mahasiswa (/login, /register, /, /direktori, /profil, /masukan, ...)
                            ├─ Konsol Administrator Terpisah (/admin/login, /admin, /admin/*)
                            └─ Route Guard (proxy.ts) memvalidasi sesi langsung ke BACKEND_URL (127.0.0.1:4000)
```

### Pengembangan Lokal (`http://localhost:3000`)

Untuk pengembangan lokal tanpa Cloudflare Tunnel, `next.config.ts` tetap mempertahankan *rewrites* `/api/:path*` ke `${BACKEND_URL || http://localhost:4000}/api/:path*` agar cookie sesi tetap *same-origin* di `http://localhost:3000`.

---

## 2. Daftar Rute Aplikasi (`frontend/`)

### A. Rute Publik & Autentikasi Anggota
| Rute | Akses | Deskripsi |
| :--- | :--- | :--- |
| `/login` | Publik (redirect `/` jika sudah login) | Halaman masuk anggota via Email atau NIM + panel lupa kata sandi |
| `/register` | Publik (redirect `/` jika sudah login) | Pendaftaran mahasiswa aktif (`STUDENT`) / alumni (`ALUMNI`), tahun lulus opsional, & unggah KTM |
| `/verify-email` | Publik | Verifikasi email via tautan token otomatis atau kode OTP 6-digit + kirim ulang |
| `/reset-password` | Publik | Atur ulang kata sandi menggunakan token pemulihan email |

### B. Rute Terproteksi Website Alumni
| Rute | Akses | Deskripsi |
| :--- | :--- | :--- |
| `/` | Terproteksi | Beranda forum diskusi: filter kategori, pencarian shortcut `/`, composer utas, agenda RSVP, lowongan & sorotan |
| `/threads/[id]` | Terproteksi | Detail utas diskusi, dukungan (*upvote*), simpan (*bookmark*), edit/hapus utas, balasan komentar, & tautan laporkan |
| `/direktori` | Terproteksi | Direktori alumni & mahasiswa terverifikasi dengan filter angkatan, tahun lulus, prodi, konsentrasi, status, & privasi email/telepon |
| `/lowongan` | Terproteksi | Portal lowongan kerja alumni dengan filter mode kerja, modal rujukan loker, badge status moderasi, & filter *Kiriman Saya* |
| `/pengumuman` | Terproteksi | Pusat berita/pengumuman resmi Prodi SI dan manajemen acara alumni + RSVP |
| `/profil` | Terproteksi | Status verifikasi 5-tahap & status akun, riwayat pendaftaran, ajukan ulang KTM, edit biodata, privasi direktori, ajuan perubahan data, & ganti sandi |
| `/masukan` | Terproteksi | Kirim masukan atau laporan penyalahgunaan (`THREAD`, `REPLY`, `JOB`, `USER`, `GENERAL_FEEDBACK`) & pantau status penyelesaian |

### C. Rute Konsol Administrator Terpisah (`/admin/*`)
| Rute | Permission / Akses | Deskripsi |
| :--- | :--- | :--- |
| `/admin/login` | Publik (Admin) | Halaman masuk khusus administrator (`POST /api/auth/admin-login`) terpisah dari login alumni |
| `/admin` | `admin.access` | Ringkasan eksekutif: 6 kartu KPI, grafik tren pendaftaran SVG, antrean aksi cepat, & preview audit log |
| `/admin/registrations` | `registrations.read` / `review` | Alur review pendaftaran 5-status (`PENDING`, `UNDER_REVIEW`, `NEEDS_REVISION`, `APPROVED`, `REJECTED`), preview KTM, catatan internal, & riwayat status |
| `/admin/users` | `users.read` / `write` / `role` / `delete` | Manajemen pengguna dengan pemisahan `verificationStatus` vs `accountStatus` (`ACTIVE`/`INACTIVE`/`SUSPENDED`), detail modal, & ubah role |
| `/admin/requests` | `requests.read` / `review`, `content.manage` | Tinjauan ajuan perubahan data/koreksi akademik/hapus akun & moderasi lowongan kerja |
| `/admin/feedback` | `reports.read` / `manage` | Pengelolaan masukan dan laporan penyalahgunaan (`OPEN`, `INVESTIGATING`, `RESOLVED`, `DISMISSED`) |
| `/admin/content` | `content.manage` / `registry.read` | CRUD Pengumuman resmi, CRUD Acara & daftar peserta RSVP, serta CRUD `AcademicRegistry` |
| `/admin/admins` | `admins.manage` (`SUPER_ADMIN`) | Manajemen akun 4-role admin (`SUPER_ADMIN`, `ADMIN_VERIFIKATOR`, `ADMIN_OPERATOR`, `ADMIN_VIEWER`) & matriks hak akses |
| `/admin/reports` | `analytics.read`, `export.data` | Analitik periode (`7d`/`30d`/`90d`/`12m`), distribusi prodi/status/tahun lulus, & ekspor CSV/XLSX |
| `/admin/audit` | `audit.read` | Audit Log Viewer dengan filter aktor, aksi, target, & inspeksi metadata |

---

## 3. Cara Menjalankan Secara Lokal

### Prasyarat
- Node.js 20+ (direkomendasikan **Node.js 22** sesuai lingkungan CI & produksi) dan npm
- PostgreSQL lokal berjalan di port `5432` dengan database `forum_alumni_si`

### A. Jalankan Backend (`backend/`)

```bash
cd ../backend
npm install
cp .env.example .env
npm run db:migrate
MAIL_MODE=dev-outbox npm run db:seed
npm run dev
```

Backend berjalan di `http://localhost:4000` (health check: `GET /health`). Lihat [`backend/README.md`](../backend/README.md) untuk detail variabel `.env`, matriks 4-role RBAC, mode email `dev-outbox`, dan daftar akun seed.

### B. Jalankan Frontend (`frontend/`)

```bash
cd ../frontend
npm install
npm run dev
```

Buka `http://localhost:3000` (atau `http://localhost:3000/admin/login` untuk konsol admin). Variabel opsional `BACKEND_URL` dapat disetel jika backend berjalan selain di `http://localhost:4000`.

---

## 4. Perintah Verifikasi & Pengujian

### Frontend (`frontend/`)
```bash
npx next typegen
npx tsc --noEmit
npm run lint
npm run build
```

### Backend (`backend/`)
```bash
npx tsc --noEmit
npm run build
MAIL_MODE=dev-outbox npm test
```

---

## 5. Deployment & CI/CD Independen (Frontend)

Repositori frontend memiliki alur CI/CD independen melalui GitHub Actions pada [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml) yang terpisah dari deployment backend:

- **Pemicu**: otomatis saat `push` ke branch `main` atau manual melalui **Actions → Deploy Frontend → Run workflow** (`workflow_dispatch`).
- **Concurrency**: grup `deploy-frontend` dengan `cancel-in-progress: false` agar proses deploy berjalan berurutan dan tidak saling membatalkan.
- **Job `verify`**: menjalankan verifikasi pada **Node.js 22** (`npm ci`, `npx next typegen`, `npx tsc --noEmit`, `npm run lint`).
- **Job `deploy`** (`needs: verify`): terhubung ke VPS via SSH dan mengeksekusi skrip `/root/forum-alumni/deploy-frontend.sh`.

### GitHub Secrets yang Dibutuhkan

Atur *Repository Secrets* berikut di **Settings → Secrets and variables → Actions**:

| Secret | Deskripsi |
| :--- | :--- |
| `VPS_HOST` | Hostname atau IP VPS produksi |
| `VPS_PORT` | Port SSH VPS |
| `VPS_USER` | Username SSH untuk deployment |
| `VPS_SSH_KEY` | Private key SSH (OpenSSH ed25519) yang public key-nya terdaftar di `authorized_keys` VPS |

### Fallback Deployment Manual (VPS)

Jika perlu menjalankan deployment secara manual langsung dari VPS:

```bash
/root/forum-alumni/deploy-frontend.sh
```

Skrip ini menarik perubahan terbaru dari `origin/main`, menginstal dependensi (`npm ci`), membangun aplikasi (`npm run build`), me-restart proses PM2 `forum-frontend`, dan memverifikasi layanan merespons di `http://127.0.0.1:3000/login`.

---

## 6. Dokumentasi Proyek

- [Kontrak API Full-Stack (`docs/api-contract.md`)](./docs/api-contract.md)
- [ERD & Alur Autentikasi (`docs/erd.md`)](./docs/erd.md)
- [Audit Kelengkapan Fitur & Governance (`docs/cek-kelengkapan-fitur.md`)](./docs/cek-kelengkapan-fitur.md)
- [Dokumentasi Backend (`../backend/README.md`)](../backend/README.md)
