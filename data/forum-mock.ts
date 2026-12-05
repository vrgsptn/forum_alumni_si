import type {
  AlumniJob,
  AlumniSpotlight,
  AlumniUser,
  CategoryFilter,
  DiscussionCategory,
  DiscussionThread,
  ForumNotification,
  UpcomingEvent,
} from "@/types/forum";

export const CURRENT_ALUMNI: AlumniUser = {
  id: "alu-1906341820",
  name: "Raka Pradipta",
  initials: "RP",
  cohort: 2019,
  nim: "1906341820",
  role: "Product Systems Analyst",
  company: "Amartha",
  concentration: "Manajemen Produk & Desain Interaksi",
  email: "raka.pradipta@widyatama.ac.id",
};

export const CATEGORY_FILTERS: CategoryFilter[] = [
  "Semua",
  "Karir & Loker",
  "Riset & Skripsi",
  "Reuni Angkatan",
  "Tech Talk",
];

export const CATEGORY_STYLES: Record<
  DiscussionCategory,
  { bg: string; text: string; activeBorder: string }
> = {
  "Karir & Loker": {
    bg: "bg-[#E1F3FE]",
    text: "text-[#1F6C9F]",
    activeBorder: "border-[#1F6C9F]/30",
  },
  "Riset & Skripsi": {
    bg: "bg-[#EDF3EC]",
    text: "text-[#346538]",
    activeBorder: "border-[#346538]/30",
  },
  "Reuni Angkatan": {
    bg: "bg-[#FBF3DB]",
    text: "text-[#956400]",
    activeBorder: "border-[#956400]/30",
  },
  "Tech Talk": {
    bg: "bg-[#FDEBEC]",
    text: "text-[#9F2F2D]",
    activeBorder: "border-[#9F2F2D]/30",
  },
};

export const INITIAL_THREADS: DiscussionThread[] = [
  {
    id: "thr-01",
    title:
      "Panduan transisi dari Business Analyst ke Product Manager di sektor perbankan digital",
    excerpt:
      "Beberapa rekan angkatan 2020–2022 menanyakan portofolio apa yang paling relevan saat wawancara PM. Saya rangkum studi kasus PRD, metrik retensi, dan contoh alur riset pengguna yang pernah saya pakai.",
    category: "Karir & Loker",
    authorName: "Nadira Kusuma",
    authorInitials: "NK",
    authorCohort: 2016,
    authorRole: "Principal Product Manager, Bank Jago",
    replyCount: 28,
    supportCount: 64,
    createdAtLabel: "35 menit lalu",
    createdAtOrder: 6,
    isPinned: true,
  },
  {
    id: "thr-02",
    title:
      "Evaluasi migrasi data warehouse legacy ke arsitektur lakehouse untuk organisasi skala menengah",
    excerpt:
      "Setelah enam bulan memindahkan 140 tabel operasional dari SQL Server ke arsitektur lakehouse berbasis Parquet, kendala terbesar ternyata bukan di biaya komputasi melainkan tata kelola skema lintas divisi.",
    category: "Tech Talk",
    authorName: "Bagas Prakoso",
    authorInitials: "BP",
    authorCohort: 2014,
    authorRole: "Lead Data Architect, Telkom Indonesia",
    replyCount: 19,
    supportCount: 51,
    createdAtLabel: "2 jam lalu",
    createdAtOrder: 5,
  },
  {
    id: "thr-03",
    title:
      "Daftar topik skripsi & riset terapan SI 2026: audit kepatuhan UU PDP dan tata kelola AI generatif",
    excerpt:
      "Bagi mahasiswa tingkat akhir atau alumni yang sedang menempuh S2, kami membuka diskusi mengenai ketersediaan responden industri dan kerangka kerja COBIT 2019 yang cocok untuk studi kasus lokal.",
    category: "Riset & Skripsi",
    authorName: "Dr. Sekar Wulandari",
    authorInitials: "SW",
    authorCohort: 2011,
    authorRole: "Dosen & Peneliti Tata Kelola TI",
    replyCount: 23,
    supportCount: 47,
    createdAtLabel: "5 jam lalu",
    createdAtOrder: 4,
  },
  {
    id: "thr-04",
    title:
      "Koordinasi panitia Temu Alumni SI Lintas Angkatan 2026 & pembukaan sesi mentoring mahasiswa",
    excerpt:
      "Rapat persiapan kedua menghasilkan jadwal tentatif untuk bulan depan. Kami masih membutuhkan dua perwakilan dari angkatan 2017–2021 untuk mengoordinasikan sesi bedah CV dan simulasi wawancara.",
    category: "Reuni Angkatan",
    authorName: "Fajar Nugroho",
    authorInitials: "FN",
    authorCohort: 2015,
    authorRole: "Ketua Pelaksana Temu Alumni 2026",
    replyCount: 34,
    supportCount: 58,
    createdAtLabel: "Kemarin",
    createdAtOrder: 3,
  },
  {
    id: "thr-05",
    title:
      "Rujukan terbuka posisi Analytics Engineer dan BI Developer (Hybrid Jakarta Selatan)",
    excerpt:
      "Tim data kami membuka dua posisi untuk lulusan SI dengan pengalaman minimal satu tahun di SQL, dbt, dan pemodelan metrik keuangan. Silakan kirim tautan profil atau diskusikan detail tanggung jawab di utas ini.",
    category: "Karir & Loker",
    authorName: "Dimas Aryo",
    authorInitials: "DA",
    authorCohort: 2017,
    authorRole: "Analytics Engineering Lead, GoTo Financial",
    replyCount: 16,
    supportCount: 39,
    createdAtLabel: "2 hari lalu",
    createdAtOrder: 2,
  },
  {
    id: "thr-06",
    title:
      "Perbandingan implementasi RBAC dan ABAC pada sistem informasi akademik multi-fakultas",
    excerpt:
      "Berbagi catatan arsitektur dari proyek pembaruan portal akademik tahun lalu: kapan pemodelan peran sederhana sudah cukup dan kapan kebijakan berbasis atribut mulai diperlukan untuk menghindari ledakan peran.",
    category: "Tech Talk",
    authorName: "Larasati Putri",
    authorInitials: "LP",
    authorCohort: 2018,
    authorRole: "IT Governance & Security Specialist, Astra Digital",
    replyCount: 12,
    supportCount: 31,
    createdAtLabel: "3 hari lalu",
    createdAtOrder: 1,
  },
];

export const UPCOMING_EVENTS: UpcomingEvent[] = [
  {
    id: "evt-01",
    day: "19",
    month: "DES",
    title: "Temu Alumni SI Widyatama Lintas Angkatan 2026",
    format: "Luring",
    location: "Auditorium Gedung B, Universitas Widyatama, Bandung",
    attendeeCount: 142,
  },
  {
    id: "evt-02",
    day: "27",
    month: "DES",
    title: "Bedah Kasus: Tata Kelola Data & Kepatuhan UU PDP",
    format: "Daring",
    location: "Sesi Diskusi Terbuka via Zoom",
    attendeeCount: 86,
  },
  {
    id: "evt-03",
    day: "10",
    month: "JAN",
    title: "Klinik Review CV & Portofolio SI Angkatan 2022",
    format: "Hibrida",
    location: "Ruang Kolaborasi Lab SI, Universitas Widyatama",
    attendeeCount: 64,
  },
];

export const FEATURED_JOBS: AlumniJob[] = [
  {
    id: "job-01",
    role: "Senior Business Analyst",
    company: "Bank Jago",
    workMode: "Hibrida",
    location: "Jakarta Selatan",
    referredBy: "Nadira Kusuma",
    referrerCohort: 2016,
  },
  {
    id: "job-02",
    role: "Analytics Engineer",
    company: "GoTo Financial",
    workMode: "Hibrida",
    location: "Jakarta Selatan",
    referredBy: "Dimas Aryo",
    referrerCohort: 2017,
  },
  {
    id: "job-03",
    role: "IT Governance & Audit Specialist",
    company: "Astra Digital",
    workMode: "Penuh Waktu",
    location: "Jakarta Utara",
    referredBy: "Larasati Putri",
    referrerCohort: 2018,
  },
];

export const ALUMNI_SPOTLIGHTS: AlumniSpotlight[] = [
  {
    id: "spt-01",
    name: "Hendrawan Wijaya",
    initials: "HW",
    cohort: 2012,
    role: "VP of Enterprise Systems",
    company: "Mandiri Digital",
    highlight: "Mentor aktif program magang arsitektur sistem sejak 2022.",
    accentBg: "bg-[#E1F3FE]",
    accentText: "text-[#1F6C9F]",
  },
  {
    id: "spt-02",
    name: "Ayu Rahmadani",
    initials: "AR",
    cohort: 2018,
    role: "Lead UX Researcher",
    company: "Halodoc",
    highlight: "Menyusun repositori studi kasus riset pengguna bagi mahasiswa SI.",
    accentBg: "bg-[#EDF3EC]",
    accentText: "text-[#346538]",
  },
  {
    id: "spt-03",
    name: "Pratama Santoso",
    initials: "PS",
    cohort: 2020,
    role: "ERP Implementation Consultant",
    company: "SAP Partner Indonesia",
    highlight: "Kontributor utama utas sertifikasi & jalur karir konsultan ERP.",
    accentBg: "bg-[#FBF3DB]",
    accentText: "text-[#956400]",
  },
];

export const INITIAL_NOTIFICATIONS: ForumNotification[] = [
  {
    id: "not-01",
    title: "Balasan baru pada utas Anda",
    detail: "Nadira Kusuma menanggapi pertanyaan Anda tentang struktur dokumen PRD.",
    timeLabel: "12 menit lalu",
    unread: true,
  },
  {
    id: "not-02",
    title: "Pengingat Agenda Terdekat",
    detail: "Pendaftaran Temu Alumni SI Lintas Angkatan 2026 ditutup dalam 5 hari.",
    timeLabel: "3 jam lalu",
    unread: true,
  },
  {
    id: "not-03",
    title: "Lowongan baru sesuai konsentrasi",
    detail: "Dimas Aryo membagikan posisi Analytics Engineer di GoTo Financial.",
    timeLabel: "Kemarin",
    unread: false,
  },
];
