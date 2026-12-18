# Laporan Pengujian Fungsionalitas Website (Ringkas — 2 Skenario) — Forum Alumni Sistem Informasi (Universitas Widyatama)

Dokumen ini merupakan laporan pengujian fungsionalitas ringkas (*functional black-box testing*) yang disusun khusus untuk sesi presentasi awal terhadap **2 skenario utama yang berstatus Pass** pada aplikasi web **Forum Alumni Sistem Informasi Universitas Widyatama**. Laporan pengujian lengkap (10 skenario) tetap tersimpan terpisah pada [laporan-pengujian-fungsionalitas.md](./laporan-pengujian-fungsionalitas.md).

---

## 1. Informasi Proyek & Tim Penguji

| Keterangan | Detail |
| :--- | :--- |
| **Nama Aplikasi** | Forum Alumni Sistem Informasi — Universitas Widyatama |
| **Repositori** | `vrgsptn/forum_alumni_si` (branch `main`) |
| **Stack Teknologi** | Next.js 16.5.0 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS v4 |
| **Target Cloud Database** | Neon (Serverless PostgreSQL) — merujuk skema [erd.md](./erd.md) |
| **Lingkungan Pengujian** | `http://localhost:3000`, Google Chrome (Desktop `1440x900`, sesi cookie bersih) |
<!-- | **Versi Google Docs** | [Laporan Pengujian Fungsionalitas - Forum Alumni SI (Virgi & Andra)](https://docs.google.com/document/d/1Bex_G_9QCYz8Eu6QsRf_QZ_hxuTLWrPY1-DE2CaaQNY/edit?usp=drivesdk) | -->
| **Folder Bukti Drive** | [Folder Screenshots (Google Drive)](https://drive.google.com/drive/folders/1x4tt_XM7OHtKZHBY-dzYnGo9i2cy-EL9) |
| **Tanggal Pengujian** | 5 Desember 2026 |

### Anggota Penguji & Pembagian Skenario

| Anggota | Akun GitHub | Peran Pengujian | Cakupan Test Case |
| :--- | :--- | :--- | :--- |
| **Andra** | `@andraprdt` | Penguji Modul Autentikasi Login & Route Guard | `TC01` |
| **Virgi** | `@vrgsptn` | Penguji Modul Beranda & Tambah Utas Diskusi | `TC02` |

---

## 2. Identifikasi Fitur yang Diuji

Untuk kebutuhan demonstrasi hari ini, pengujian difokuskan pada 2 alur inti (*core happy-path*):

1. **Autentikasi Login & Route Guard (`proxy.ts` & `/login`)**: Menguji alur masuk alumni menggunakan email terverifikasi, pembentukan cookie sesi `forum_alumni_session`, dan pengalihan otomatis ke halaman beranda (`/`).
2. **Tambah Data Utas Diskusi Baru (`ComposerModal` pada `/`)**: Menguji pembukaan modal *Buat Utas Diskusi*, pemilihan kategori (`Tech Talk`), pengisian judul serta konteks diskusi, dan pembaruan daftar utas secara langsung pada feed beranda.

---

## 3. Skenario & Hasil Pengujian Fungsionalitas

| ID | Fitur | Skenario Pengujian | Hasil yang Diharapkan | Hasil Aktual | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TC01** | Login & Route Guard (`/login` → `/`) | Memasukkan email valid `raka.pradipta@widyatama.ac.id` dan kata sandi valid `widyatama2026` pada halaman `/login`, lalu klik tombol **Masuk ke Forum**. *(Penguji: Andra)* | Sistem memverifikasi input, menyimpan cookie sesi aktif, dan langsung mengarahkan pengguna ke halaman beranda (`/`). | Berhasil masuk dan diarahkan ke `http://localhost:3000/`. Halaman beranda tampil lengkap dengan sambutan *"Selamat datang kembali, Raka."*, logo serta banner *l'Arc d'Academia* Universitas Widyatama, feed diskusi, dan sidebar. | **Pass** |
| **TC02** | Tambah Data Utas Diskusi (`ComposerModal`) | Membuka modal **Buat Utas Diskusi** di beranda, memilih kategori `Tech Talk`, mengisi judul *"Integrasi Neon PostgreSQL dengan Next.js App Router untuk Forum Alumni SI"* serta konteks diskusi valid, lalu klik **Terbitkan Utas**. *(Penguji: Virgi)* | Modal tertutup otomatis dan utas baru langsung tampil pada feed diskusi beranda dengan label kategori dan penanda waktu terbaru. | Modal tertutup, penghitung utas aktif bertambah dari `6 utas aktif` menjadi `7 utas aktif`, dan utas baru tampil di feed dengan badge `TECH TALK`, label `Baru saja`, penulis `Raka Pradipta (SI '19)`, dan `1` dukungan. | **Pass** |

---

## 4. Bukti Pelaksanaan Pengujian (Screenshot)

Seluruh bukti tangkapan layar resolusi asli tersimpan di repositori lokal (`docs/screenshots/`) maupun pada [Folder Screenshots (Google Drive)](https://drive.google.com/drive/folders/1x4tt_XM7OHtKZHBY-dzYnGo9i2cy-EL9).

### TC01 — Login Valid & Redirect Otomatis ke Beranda (Penguji: Andra)

**Tahap 1 — Verifikasi Login Berhasil di Halaman Masuk (`/login`)**
![TC01 Verifikasi Login Berhasil di Halaman Masuk](./screenshots/tc01-login-terverifikasi.jpg)
- Menampilkan status notifikasi hijau *"Berhasil masuk — Sesi alumni terverifikasi. Mengarahkan Anda ke beranda Forum Alumni SI..."* setelah memasukkan email `raka.pradipta@widyatama.ac.id` dan kata sandi valid pada `forumalumnisi.vercel.app`.

**Tahap 2 — Redirect Otomatis ke Halaman Beranda (`/`)**
![TC01 Login Berhasil](./screenshots/tc03-login-berhasil.png)
- **Tautan Bukti di Google Drive**: [tc03-login-berhasil.png](https://drive.google.com/file/d/1PUojP0wMOT6K1tX5hMmenX7zD7i04sHp/view?usp=drivesdk)

### TC02 — Tambah Data Utas Diskusi Baru pada Beranda (Penguji: Virgi)
![TC02 Tambah Utas Berhasil](./screenshots/tc07-tambah-utas-berhasil.png)
- **Tautan Bukti di Google Drive**: [tc07-tambah-utas-berhasil.png](https://drive.google.com/file/d/1mataVgx5Hr5Wm3XuouPfo5WNUWLF5xIO/view?usp=drivesdk)

---

## 5. Rekapitulasi Hasil Pengujian

| Metrik Pengujian | Jumlah | Persentase |
| :--- | :---: | :---: |
| **Total Test Case Dijalankan** | 2 | 100% |
| **Status Pass** | 2 | 100% |
| **Status Fail** | 0 | 0% |
| **JavaScript Runtime Console Error** | 0 | — |

---

## 6. Catatan & Rencana Pengembangan Tahap Berikutnya

1. **Tidak Ada Bug Pemblokir**: Pada kedua skenario yang diuji (`TC01` dan `TC02`), seluruh alur masuk dari `/login` ke `/` dan penambahan utas diskusi baru berjalan sesuai spesifikasi tanpa kesalahan konsol JavaScript.
2. **Tahap Integrasi Basis Data Neon**: Pada sprint selanjutnya, skema relasional di [erd.md](./erd.md) akan diimplementasikan menggunakan **Neon (Serverless PostgreSQL)** untuk penyimpanan permanen akun alumni, sesi login, dan utas diskusi melalui API `POST /api/auth/login` dan `POST /api/threads`.

---

## 7. Evaluasi & Kesimpulan

Berdasarkan pelaksanaan 2 skenario pengujian fungsionalitas utama oleh tim penguji (**Andra** dan **Virgi**), seluruh fitur yang didemonstrasikan—yakni autentikasi login beserta pengalihan ke halaman beranda (`TC01`) dan penambahan utas diskusi baru (`TC02`)—memperoleh status **100% Pass (2/2)**. Antarmuka dan alur kerja pengguna dinyatakan siap dipresentasikan serta siap dilanjutkan ke tahap integrasi backend dan basis data **Neon PostgreSQL**.
