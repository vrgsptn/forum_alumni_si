# Forum Alumni Sistem Informasi — Universitas Widyatama

Portal komunitas, direktori, pengumuman resmi, lowongan kerja, dan pusat administrasi untuk alumni serta mahasiswa aktif **Program Studi Sistem Informasi, Universitas Widyatama**.

Aplikasi ini menggunakan arsitektur **full-stack terpisah (sibling repositories)**:
- **`frontend/`**: Next.js 16.5.0 (App Router, React 19, TypeScript, Tailwind CSS v4) dengan estetika *warm monochrome editorial*.
- **`backend/`**: Express 5, TypeScript, Prisma ORM 7, dan PostgreSQL lokal (`forum_alumni_si`).

---

## 1. Arsitektur Integrasi Frontend & Backend

```text
Browser (http://localhost:3000)
   │
   ├─► Next.js App Router (frontend/)
   │      └─ next.config.ts rewrites: /api/:path* ──► http://localhost:4000/api/:path*
   │         (Cookie sesi HttpOnly tetap same-origin di localhost:3000)
   │
   └─► Express + Prisma API (backend/)
          └─ PostgreSQL lokal (database: forum_alumni_si)
```

---

## 2. Daftar Rute Aplikasi (`frontend/`)

| Rute | Akses | Deskripsi |
| :--- | :--- | :--- |
| `/login` | Publik (redirect `/` jika sudah login) | Halaman masuk via Email atau NIM + panel lupa kata sandi |
| `/register` | Publik (redirect `/` jika sudah login) | Pendaftaran mahasiswa aktif (`STUDENT`) / alumni (`ALUMNI`) + unggah opsional KTM |
| `/verify-email` | Publik | Verifikasi email via tautan token otomatis atau kode OTP 6-digit + kirim ulang |
| `/reset-password` | Publik | Atur ulang kata sandi menggunakan token pemulihan email |
| `/` | Terproteksi | Beranda forum diskusi: filter kategori, pencarian shortcut `/`, composer utas, agenda RSVP, lowongan & sorotan |
| `/threads/[id]` | Terproteksi | Detail utas diskusi, dukungan (*upvote*), simpan (*bookmark*), edit/hapus utas, dan balasan komentar |
| `/direktori` | Terproteksi | Direktori alumni & mahasiswa terverifikasi dengan filter angkatan, program studi, konsentrasi, & status |
| `/lowongan` | Terproteksi | Portal lowongan kerja alumni dengan filter mode kerja dan modal rujukan loker |
| `/pengumuman` | Terproteksi | Pusat berita/pengumuman resmi Prodi SI dan manajemen acara alumni + RSVP |
| `/profil` | Terproteksi | Status verifikasi kampus, edit biodata & karier, unggah ulang KTM, dan ganti kata sandi |
| `/admin` | Khusus `ADMIN` (RBAC) | Dashboard statistik, antrean verifikasi KTM (`APPROVE`/`REJECT`), CRUD Master Data Alumni, `AcademicRegistry`, & ekspor CSV/Excel |

---

## 3. Cara Menjalankan Secara Lokal

### Prasyarat
- Node.js 20+ dan npm
- PostgreSQL lokal berjalan di port `5432` dengan database `forum_alumni_si`

### A. Jalankan Backend (`backend/`)

```bash
cd ../backend
npm install
cp .env.example .env
npm run db:migrate
npm run db:seed
npm run dev
```

Backend berjalan di `http://localhost:4000` (health check: `GET /health`). Lihat [`backend/README.md`](../backend/README.md) untuk detail variabel `.env`, mode email `dev-outbox`, dan daftar akun seed.

### B. Jalankan Frontend (`frontend/`)

```bash
cd ../frontend
npm install
npm run dev
```

Buka `http://localhost:3000`. Variabel opsional `BACKEND_URL` dapat disetel jika backend berjalan selain di `http://localhost:4000`.

---

## 4. Perintah Verifikasi & Pengujian

### Frontend (`frontend/`)
```bash
npx tsc --noEmit
npm run lint
npm run build
```

### Backend (`backend/`)
```bash
npx tsc --noEmit
npm run build
npm test
```

---

## 5. Dokumentasi Proyek

- [Kontrak API Full-Stack (`docs/api-contract.md`)](./docs/api-contract.md)
- [ERD & Alur Autentikasi (`docs/erd.md`)](./docs/erd.md)
- [Audit Kelengkapan 12 Fitur (`docs/cek-kelengkapan-fitur.md`)](./docs/cek-kelengkapan-fitur.md)
- [Dokumentasi Backend (`../backend/README.md`)](../backend/README.md)
