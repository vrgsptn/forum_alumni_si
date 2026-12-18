# Laporan Pengujian Fungsionalitas Website — Forum Alumni Sistem Informasi (Universitas Widyatama)

Dokumen ini merupakan laporan hasil pengujian fungsionalitas (*functional black-box testing*) terhadap aplikasi web **Forum Alumni Sistem Informasi Universitas Widyatama** pada tahap antarmuka (*frontend*) dan manajemen sesi (*route guard*). Pengujian dilaksanakan secara langsung pada aplikasi yang dijalankan di peramban untuk memastikan kesesuaian alur bisnis, validasi formulir, interaksi pengguna, serta mengidentifikasi kesiapan integrasi menuju basis data **Neon (Serverless PostgreSQL)**.

---

## 1. Informasi Proyek & Tim Penguji

| Keterangan | Detail |
| :--- | :--- |
| **Nama Aplikasi** | Forum Alumni Sistem Informasi — Universitas Widyatama |
| **Repositori** | `vrgsptn/forum_alumni_si` (branch `main`) |
| **Stack Teknologi** | Next.js 16.5.0 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS v4 |
| **Target Cloud Database** | Neon (Serverless PostgreSQL) — merujuk skema [docs/erd.md](./erd.md) |
| **Lingkungan Pengujian** | `http://localhost:3000`, Google Chrome (Desktop `1440x900`, sesi cookie bersih) |
| **Tanggal Pengujian** | 5 Desember 2026 |

### Anggota Kelompok & Pembagian Pengujian

| Anggota | Akun GitHub | Peran Pengujian | Cakupan Test Case |
| :--- | :--- | :--- | :--- |
| **Virgi** | `@vrgsptn` | Penguji Modul Beranda, Composer, & Filter | `TC06`, `TC07`, `TC08`, `TC09` |
| **Andra** | `@andraprdt` | Penguji Modul Route Guard, Login, & Sesi | `TC01`, `TC02`, `TC03`, `TC10` |
| **Dhamdani** | `@dhamdani` | Penguji Modul Registrasi Alumni & Validasi Form | `TC04`, `TC05` |

---

## 2. Identifikasi Fitur Utama

Berdasarkan struktur aplikasi saat ini (`proxy.ts`, `app/login/page.tsx`, `app/register/page.tsx`, dan `app/page.tsx`), fitur utama yang diuji meliputi:

1. **Route Guard & Proteksi Sesi (`proxy.ts`)**: Mengarahkan pengunjung tanpa sesi aktif dari `/` ke `/login`, serta menjaga pengguna yang sudah masuk agar tetap mengakses beranda.
2. **Autentikasi Masuk (`/login`)**: Mendukung input Email atau NIM, toggle visibilitas kata sandi, tautan pemulihan kata sandi, validasi input sisi klien, state loading, dan pesan error/sukses.
3. **Registrasi Alumni (`/register`)**: Formulir identitas akademik alumni (Nama Lengkap, NIM numerik 8–14 digit, Angkatan Tahun, Email Aktif, Konsentrasi SI, Kata Sandi dengan indikator kekuatan, dan Konfirmasi Kata Sandi).
4. **Tambah Data Utas Diskusi (`ComposerModal`)**: Pembuatan utas baru dengan pemilihan kategori (*Karir & Loker*, *Riset & Skripsi*, *Reuni Angkatan*, *Tech Talk*), validasi panjang judul dan isi, serta pembaruan feed langsung.
5. **Persistensi Data Pasca-Muat Ulang**: Pengujian apakah data utas yang baru diterbitkan tersimpan secara permanen saat halaman di-refresh sebelum koneksi ke **Neon Serverless PostgreSQL** diaktifkan.
6. **Filter Kategori, Pengurutan, & Pencarian (`DiscussionFeed` & `TopNavbar`)**: Penyaringan berdasarkan tag kategori muted pastel, pengurutan *Terbaru* vs *Terpopuler*, pencarian kata kunci utas/penulis, dan penanganan kondisi kosong (*empty state*).
7. **Keluar Akun (Logout)**: Penghapusan cookie sesi `forum_alumni_session` dan pengembalian akses ke `/login`.

---

## 3. Skenario & Hasil Pengujian Fungsionalitas

Pengujian mencakup kombinasi **Positive Testing** (skenario input valid/normal) dan **Negative Testing** (input tidak valid, kosong, akses tanpa sesi, dan pengujian persistensi penyimpanan).

| ID | Fitur | Skenario Pengujian | Hasil yang Diharapkan | Hasil Aktual | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TC01** | Route Guard (`proxy.ts`) | Mengakses `http://localhost:3000/` secara langsung tanpa cookie sesi aktif (*Negative / Security*). | Sistem menolak akses langsung ke beranda dan otomatis mengarahkan pengguna ke `/login`. | Berhasil diarahkan otomatis ke `http://localhost:3000/login` dengan tampilan halaman masuk Universitas Widyatama. | **Pass** |
| **TC02** | Login (`/login`) | Memasukkan email `raka.pradipta@widyatama.ac.id` dan kata sandi salah `salah123`, lalu klik **Masuk ke Forum** (*Negative*). | Sistem tetap berada di `/login` dan menampilkan pesan kesalahan verifikasi akun. | Muncul alert merah: *"Gagal memverifikasi akun — Kombinasi email/NIM dan kata sandi tidak ditemukan..."* dan URL tetap `/login`. | **Pass** |
| **TC03** | Login (`/login`) | Memasukkan email valid `raka.pradipta@widyatama.ac.id` dan kata sandi `widyatama2026`, lalu klik **Masuk ke Forum** (*Positive*). | Sistem memverifikasi login, menyimpan sesi, dan mengarahkan langsung ke halaman beranda (`/`). | Berhasil diarahkan ke `http://localhost:3000/`. Halaman beranda tampil lengkap dengan sambutan *"Selamat datang kembali, Raka."*, banner *l'Arc d'Academia*, feed, dan sidebar. | **Pass** |
| **TC04** | Registrasi (`/register`) | Mengisi form registrasi dengan NIM tidak valid (`1234`, kurang dari 8 digit) serta konfirmasi kata sandi tidak cocok (`Widyatama#2026` vs `BedaSandi123`), lalu klik **Daftarkan Akun Alumni** (*Negative*). | Formulir tidak terkirim dan sistem menampilkan pesan validasi di bawah field NIM dan Konfirmasi Kata Sandi. | Pengiriman ditolak di `/register`. Muncul pesan validasi *"Masukkan NIM numerik 8–14 digit tanpa spasi."* dan *"Konfirmasi kata sandi tidak cocok."* (`aria-invalid="true"`). | **Pass** |
| **TC05** | Registrasi (`/register`) | Memperbaiki NIM menjadi `2006412098`, Angkatan `2020`, Email `dhamdani.putra@widyatama.ac.id`, Konsentrasi *Rekayasa Data & Analitik Bisnis*, dan Konfirmasi Kata Sandi `Widyatama#2026`, lalu submit (*Positive*). | Sistem menerima pendaftaran, menampilkan notifikasi sukses, kartu ringkasan pendaftaran, dan tombol lanjut ke `/login`. | Muncul alert hijau *"Pendaftaran akun alumni diterima"*, kartu ringkasan *"Dhamdani Putra — 2006412098 / 2020"*, dan tombol **Lanjut ke Halaman Masuk**. | **Pass** |
| **TC06** | Tambah Data Utas (`ComposerModal`) | Membuka modal **Buat Utas Diskusi** di `/`, mengosongkan Judul Utas dan Isi Diskusi, lalu klik **Terbitkan Utas** (*Negative*). | Modal tetap terbuka, utas tidak diterbitkan, dan sistem menampilkan pesan validasi field wajib. | Muncul peringatan di dalam modal: *"Judul utas minimal terdiri dari 10 karakter agar jelas."* | **Pass** |
| **TC07** | Tambah Data Utas (`ComposerModal`) | Memilih kategori `Tech Talk`, mengisi judul *"Integrasi Neon PostgreSQL dengan Next.js App Router untuk Forum Alumni SI"* dan isi diskusi valid, lalu klik **Terbitkan Utas** (*Positive*). | Modal tertutup dan utas baru langsung tampil di feed diskusi dengan penanda waktu terbaru. | Modal tertutup, jumlah utas bertambah dari `6 utas aktif` menjadi `7 utas aktif`, dan utas baru muncul dengan badge `TECH TALK`, label `Baru saja`, dan `1` dukungan. | **Pass** |
| **TC08** | Persistensi Data Utas | Melakukan muat ulang (*reload*) halaman `http://localhost:3000/` setelah menerbitkan utas baru pada TC07 (*Negative / Storage*). | Data utas baru tetap tersimpan dan tampil kembali di feed setelah halaman dimuat ulang. | Sesi login tetap aktif, namun utas baru dari TC07 **hilang** dan jumlah kembali menjadi `6 utas aktif` karena belum terhubung ke database **Neon PostgreSQL**. | **Fail** |
| **TC09** | Pencarian, Filter Kategori, & Urutan | Memilih tab kategori `Karir & Loker`, mengganti urutan `Terpopuler` ↔ `Terbaru`, lalu mengetik kata kunci `Analytics` di kolom pencarian navbar (*Positive*). | Tab kategori tetap sejajar rapi dalam satu baris tanpa turun ke bawah, dan feed menyaring utas yang cocok. | Kelima tab kategori tetap sejajar horizontal (`top: 564px`, tinggi `28px`, tidak membungkus ke baris kedua) dan feed menampilkan 1 utas relevan (*Rujukan terbuka posisi Analytics Engineer...*). | **Pass** |
| **TC10** | Pencarian Kosong & Logout | (a) Mencari kata kunci tidak ada `zzz_tidak_ada_123` (*Negative*). (b) Klik profil **Raka Pradipta** → **Keluar ke Halaman Masuk**, lalu akses ulang `/` (*Positive + Security*). | (a) Tampil *empty state* dengan tombol reset. (b) Sesi terhapus, redirect ke `/login`, dan akses ulang `/` kembali diarahkan ke `/login`. | (a) Tampil pesan *"Belum ada utas yang sesuai"* dan tombol **Tampilkan semua utas**. (b) Logout mengarahkan ke `/login`, dan akses ulang `http://localhost:3000/` kembali di-redirect ke `/login`. | **Pass** |

---

## 4. Bukti Pelaksanaan Pengujian (Screenshot)

Setiap skenario di atas telah dijalankan secara langsung di Chrome dan didokumentasikan pada tangkapan layar berikut:

### TC01 — Route Guard Redirect ke `/login` (Penguji: Andra)
![TC01 Route Guard Redirect](./screenshots/tc01-route-guard.png)

### TC02 — Login Gagal dengan Kata Sandi Salah (Penguji: Andra)
![TC02 Login Gagal](./screenshots/tc02-login-gagal.png)

### TC03 — Login Berhasil & Redirect ke Homepage (Penguji: Andra)
![TC03 Login Berhasil](./screenshots/tc03-login-berhasil.png)

### TC04 — Validasi Form Registrasi Input Tidak Valid (Penguji: Dhamdani)
![TC04 Registrasi Validasi Gagal](./screenshots/tc04-register-validasi.png)

### TC05 — Registrasi Alumni Berhasil (Penguji: Dhamdani)
![TC05 Registrasi Berhasil](./screenshots/tc05-register-berhasil.png)

### TC06 — Validasi Field Wajib pada Modal Buat Utas Diskusi (Penguji: Virgi)
![TC06 Tambah Utas Validasi](./screenshots/tc06-tambah-utas-validasi.png)

### TC07 — Utas Diskusi Baru Berhasil Ditambahkan ke Feed (Penguji: Virgi)
![TC07 Tambah Utas Berhasil](./screenshots/tc07-tambah-utas-berhasil.png)

### TC08 — Uji Persistensi Setelah Reload Halaman (Penguji: Virgi)
![TC08 Reload Halaman Utas Hilang](./screenshots/tc08-reload-persistensi.png)

### TC09 — Filter Kategori, Toggle Urutan, & Pencarian Utas (Penguji: Virgi)
![TC09 Filter Kategori dan Pencarian](./screenshots/tc09-filter-pencarian.png)

### TC10a — Empty State Pencarian Tidak Ditemukan (Penguji: Andra)
![TC10a Pencarian Kosong](./screenshots/tc10a-pencarian-kosong.png)

### TC10b — Logout Menghapus Sesi & Redirect ke `/login` (Penguji: Andra)
![TC10b Logout dan Redirect](./screenshots/tc10b-logout-redirect.png)

---

## 5. Rekapitulasi Hasil Pengujian

| Metrik Pengujian | Jumlah | Persentase |
| :--- | :---: | :---: |
| **Total Test Case Dijalankan** | 10 | 100% |
| **Status Pass** | 9 | 90% |
| **Status Fail** | 1 | 10% |
| **JavaScript Runtime Console Error** | 0 | — |

- **Positive Testing (`TC03`, `TC05`, `TC07`, `TC09`)**: 4/4 **Pass** (100%).
- **Negative / Security & Storage Testing (`TC01`, `TC02`, `TC04`, `TC06`, `TC08`, `TC10`)**: 5/6 **Pass**, 1 **Fail** (`TC08` pada aspek persistensi data di database).

---

## 6. Daftar Bug & Rekomendasi Perbaikan

Berdasarkan hasil pelaksanaan pengujian dan inspeksi perilaku aplikasi di peramban, ditemukan ketidaksesuaian dan catatan teknis berikut:

| ID Bug | Tingkat Keparahan | Temuan / Deskripsi Bug | Terkait TC | Rekomendasi Perbaikan |
| :--- | :---: | :--- | :---: | :--- |
| **BUG-01** | **High** | Data utas baru yang dibuat melalui modal *Buat Utas Diskusi* serta data registrasi alumni hilang saat halaman dimuat ulang karena seluruh state masih menggunakan *mock data* di memori peramban (`INITIAL_THREADS`). | `TC08` | Hubungkan aplikasi ke **Neon (Serverless PostgreSQL)** sesuai skema di [docs/erd.md](./erd.md) menggunakan Prisma/Drizzle (Issue #5), lalu simpan utas & akun baru melalui API `POST /api/threads` dan `POST /api/auth/register` (Issue #6 & #7). |
| **BUG-02** | **High** | Validasi kredensial pada `/login` masih bersifat simulasi sisi klien (hanya menolak kata sandi `salah123` atau email `gagal@alumni-si.ac.id`) dan menyimpan cookie statis `forum_alumni_session=active` tanpa verifikasi server. | `TC02`, `TC03` | Implementasikan endpoint `POST /api/auth/login` dan `GET /api/auth/me` yang memverifikasi hash kata sandi (bcrypt/argon2) terhadap tabel `users` dan menyimpan token terenkripsi pada tabel `sessions` di Neon PostgreSQL menggunakan HTTP-only cookie (Issue #6). |
| **BUG-03** | **Medium** | Pada bilah navigasi atas (`TopNavbar`), menu **Direktori Alumni** dan **Diskusi** belum mengarah ke rute halaman terpisah (saat diklik URL tetap di `/` tanpa perubahan tampilan yang membedakan dengan *Beranda*). | Inspeksi Navigasi | Buat halaman khusus `/direktori` (Issue #9) serta halaman detail utas `/threads/[id]` (Issue #8) agar seluruh menu navigasi berfungsi penuh. |
| **BUG-04** | **Low** | (1) Ketika pengguna berpindah dari `/register` ke `/login` lewat tautan *Lanjut ke Halaman Masuk*, state pesan error login sebelumnya tidak ter-reset jika komponen tidak di-remount penuh. (2) DevTools melaporkan 2 peringatan aksesibilitas DOM pada input pencarian navbar (`A form field element should have an id or name attribute` dan `No label associated with a form field`). | `TC05` → `TC03`, DevTools | Tambahkan atribut `id`, `name`, dan `<label htmlFor="..." className="sr-only">` pada input pencarian di `components/home/top-navbar.tsx`, serta pastikan state pesan alert pada `LoginForm` dibersihkan saat navigasi/mount. |

---

## 7. Evaluasi & Kesimpulan

1. **Kualitas Antarmuka & Alur Klien (Sangat Baik)**: Seluruh fitur antarmuka, validasi form sisi klien, layout editorial responsif (*Universitas Widyatama*), proteksi akses awal menuju `/login` via `proxy.ts`, pembuatan utas sementara, filter kategori muted pastel, pengurutan tanpa pergeseran tata letak, pencarian real-time, serta alur logout berjalan **90% (9/10 Pass)** tanpa satu pun *JavaScript runtime error* di konsol.
2. **Kesiapan Integrasi Backend & Basis Data**: Satu-satunya kegagalan fungsional (`TC08`) serta kelemahan keamanan autentikasi (`BUG-02`) bersumber dari belum terhubungnya aplikasi ke basis data persisten.
3. **Langkah Selanjutnya**: Dengan ditetapkannya **Neon (Serverless PostgreSQL)** sebagai cloud database proyek, tim direkomendasikan untuk segera mengeksekusi **Issue #5** (migrasi skema ERD ke Neon), **Issue #6** (API autentikasi & sesi), dan **Issue #7** (API utas diskusi) agar skor pengujian fungsionalitas mencapai 100% (*persistent end-to-end*).
