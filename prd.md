# PRODUCT REQUIREMENTS DOCUMENT (PRD)

# SORA KMK — Sistem E-Voting Keluarga Mahasiswa Katolik ITERA

**Versi dokumen:** 1.2  
**Tanggal revisi:** 12 Oktober 2026  
**Status:** Baseline kebutuhan produk untuk desain database dan implementasi awal  
**Organisasi:** Keluarga Mahasiswa Katolik (KMK), Institut Teknologi Sumatera (ITERA)  
**Nama produk:** SORA KMK (ini hanyalah nama sementara, bisa ganti kapan saja)
**Dokumen sebelumnya:** PRD SORA KMK v1.1

---

## Ringkasan Eksekutif

SORA KMK adalah sistem pemilihan digital yang digunakan oleh Keluarga Mahasiswa Katolik (KMK) ITERA. Sistem memiliki tiga aplikasi web yang dipisahkan berdasarkan tanggung jawab:

1. **Voting** — digunakan mahasiswa untuk login, melihat status verifikasi, memilih kandidat pada setiap jabatan yang dikonfigurasi, dan melihat status pemilihan.
2. **Validating** — digunakan panitia Validator untuk melihat daftar akun yang telah login pada periode aktif, mencari partisipan, memeriksa identitas/kelayakan sesuai prosedur KMK, dan memberikan verifikasi.
3. **Admin/Main** — digunakan pengelola untuk membuat periode pemilu, mengatur jabatan dan kandidat, mengelola email Validator, membuka/menutup/mengunci periode secara manual, melihat rekapitulasi setelah pemilu ditutup, dan mengekspor data sesuai kewenangan.

Ketiga aplikasi dikembangkan dalam satu GitHub monorepo, menggunakan Next.js App Router, TypeScript, Tailwind CSS, Supabase PostgreSQL, Supabase Auth, Supabase Realtime, serta Supabase Storage untuk foto kandidat bila dibutuhkan.

Sistem **tidak menggunakan DPT** atau impor daftar pemilih pada versi ini. Pada aplikasi Voting, pengguna masuk melalui Google OAuth. Email dari sesi autentikasi diperiksa agar berakhiran tepat `@student.itera.ac.id`. Sistem mengekstrak NIM dari pola email `nama.NIM@student.itera.ac.id`, dengan NIM berupa tepat sembilan digit setelah titik terakhir sebelum `@`. Email menjadi identitas bisnis utama; NIM merupakan data turunan untuk tampilan dan kebutuhan operasional. Nama tampilan boleh disimpan untuk membantu Validator mencocokkan identitas. Validasi domain tidak menggunakan klaim Google Workspace `hd`; sistem memakai pemeriksaan akhiran email yang sederhana, disertai pemeriksaan server-side pada akses aplikasi.

Login tidak otomatis membuat pengguna memenuhi syarat memilih. Jika periode berstatus `OPEN`, sistem membuat satu catatan partisipan bila belum ada. Validator memeriksa identitas fisik dan kelayakan sesuai prosedur KMK. Dashboard Validator adalah **daftar partisipan persisten, bukan antrean**. Tidak ada status penolakan khusus: status yang digunakan adalah `PENDING`, `VALIDATED`, dan `VOTED`. Bila Validator belum menyetujui seseorang, statusnya tetap `PENDING`. Timestamp aplikasi hanya mencatat waktu verifikasi (`validated_at`) dan waktu suara berhasil diberikan (`voted_at`); tabel aplikasi tidak mencatat waktu login.

Data setiap periode independen. Riwayat verifikasi atau suara tahun sebelumnya tidak menentukan kelayakan periode baru. Tabel PostgreSQL yang sama digunakan untuk semua periode dengan `election_id`; sistem tidak membuat tabel fisik baru setiap tahun. Maksimal satu periode boleh berstatus `OPEN` pada satu waktu. Lifecycle periode diatur manual oleh Admin/Main: `DRAFT → OPEN → CLOSED → LOCKED`. Konfigurasi jabatan/kandidat hanya dapat diubah pada `DRAFT`. Setelah `CLOSED`, Admin dapat melihat dan mengekspor hasil agregat. Setelah `LOCKED`, data historis hanya dapat dibaca melalui akses yang diizinkan dan tidak dapat diubah melalui operasi normal.

Setiap jabatan yang dibuat Admin wajib diisi dengan **tepat satu kandidat** oleh pemilih. Admin dapat menentukan nama jabatan dan berapa kandidat yang tersedia, tanpa pengaturan minimum/maksimum jumlah pilihan. Setiap jabatan harus memiliki setidaknya satu kandidat sebelum pemilu dibuka. Jabatan serta kandidat tidak di-hardcode di aplikasi.

Prinsip keamanan voting terpenting adalah memisahkan catatan partisipasi dari isi surat suara. Tabel surat suara dan pilihan tidak boleh memiliki NIM, email, `auth_user_id`, ID partisipan, atau ID validasi yang langsung menghubungkan pilihan ke identitas pemilih. Pengiriman suara hanya boleh melalui fungsi database tepercaya yang memeriksa periode, validasi, dan status pemilihan, kemudian menyimpan seluruh pilihan serta mengisi `voted_at` dalam satu transaksi atomik. RLS dan izin SQL membatasi akses setiap role.

> **Batasan keamanan penting:** pemisahan tabel mengurangi hubungan langsung antara identitas dan isi suara, tetapi tidak menjamin anonimitas absolut terhadap administrator database berprivilege. Korelasi waktu, log, akses infrastruktur, dan jalur administratif masih merupakan risiko yang perlu dinilai sebelum pemilu resmi. PRD ini tidak menyatakan bahwa anonimitas absolut telah terbukti.

---

## Daftar Isi

1. [Latar Belakang dan Tujuan](#1-latar-belakang-dan-tujuan)
2. [Ruang Lingkup dan Keputusan Produk](#2-ruang-lingkup-dan-keputusan-produk)
3. [Aktor dan Hak Akses](#3-aktor-dan-hak-akses)
4. [Arsitektur dan Teknologi](#4-arsitektur-dan-teknologi)
5. [Aturan Identitas dan Login](#5-aturan-identitas-dan-login)
6. [Lifecycle dan Isolasi Periode](#6-lifecycle-dan-isolasi-periode)
7. [PRD Web Voting](#7-prd-web-1--voting)
8. [PRD Web Validating](#8-prd-web-2--validating)
9. [PRD Web Admin/Main](#9-prd-web-3--adminmain)
10. [Model Data Konseptual](#10-model-data-konseptual)
11. [Aturan Surat Suara dan Rekapitulasi](#11-aturan-surat-suara-dan-rekapitulasi)
12. [Keamanan, Privasi, dan Otorisasi](#12-keamanan-privasi-dan-otorisasi)
13. [Supabase Realtime](#13-supabase-realtime)
14. [Cron/Heartbeat dan Batas Paket Gratis](#14-cronheartbeat-dan-batas-paket-gratis)
15. [Kebutuhan Nonfungsional](#15-kebutuhan-nonfungsional)
16. [Edge Cases](#16-edge-cases)
17. [Pengujian dan Kriteria Penerimaan](#17-pengujian-dan-kriteria-penerimaan)
18. [Tahapan Implementasi](#18-tahapan-implementasi)
19. [Risiko dan Hal yang Ditunda](#19-risiko-dan-hal-yang-ditunda)
20. [Glosarium](#20-glosarium)
21. [Referensi Teknis](#21-referensi-teknis)
22. [Riwayat Perubahan](#22-riwayat-perubahan)

---

## 1. Latar Belakang dan Tujuan

### 1.1 Latar Belakang

SORA KMK dikembangkan sebagai sistem pemilihan digital untuk KMK ITERA yang dapat digunakan kembali pada periode-periode berikutnya. Sistem lama memakai tiga aplikasi (Attending, Validating, dan Voting) serta MongoDB. Pada desain baru, aplikasi Attending dihapus dan sistem menjadi tiga aplikasi: Voting, Validating, dan Admin/Main. Database berpindah ke Supabase PostgreSQL.

Desain baru tidak memakai DPT universitas dan tidak mengimpor daftar pemilih. Login Google dengan email mahasiswa ITERA menjadi cara awal mencatat identitas pengguna. Validator tetap bertanggung jawab memeriksa identitas fisik dan kelayakan anggota KMK sesuai prosedur organisasi. Data antarperiode dipisahkan menggunakan `election_id` dan status periode.

### 1.2 Tujuan Produk

- Menyediakan proses pemilihan digital yang mudah digunakan anggota KMK.
- Menyediakan daftar partisipan yang login pada periode aktif tanpa mekanisme antrean terpisah.
- Memungkinkan Validator menyetujui kelayakan memilih secara eksplisit.
- Mendukung beragam jabatan pemilihan yang ditentukan Admin, tidak terbatas pada Kahim atau Senator.
- Memastikan setiap jabatan yang dikonfigurasi wajib dipilih tepat satu kandidat.
- Mencegah suara ganda di dalam satu periode, termasuk pada permintaan bersamaan.
- Memisahkan data identitas/partisipasi dari isi surat suara.
- Mendukung penyimpanan beberapa periode dalam struktur tabel yang sama dan penguncian data historis.
- Menyediakan ringkasan partisipasi dan rekapitulasi hasil setelah periode ditutup.

### 1.3 Indikator Keberhasilan

- Email di luar domain yang diizinkan tidak dapat mengakses fungsi pemilu atau membuat record partisipan.
- Format email yang tidak memungkinkan ekstraksi NIM sesuai aturan tidak dapat membuat record partisipan.
- Login berulang pada periode yang sama tidak menghasilkan record tambahan dan tidak mengubah status verifikasi/sudah memilih.
- Peserta yang sudah memilih pada periode lama tetap dapat login dan diverifikasi secara independen pada periode baru.
- Peserta berstatus `PENDING` tidak dapat mengirim suara.
- Satu partisipan hanya dapat menghasilkan satu surat suara sukses per periode.
- Posisi dan kandidat tidak dapat diubah melalui operasi normal setelah periode berstatus `OPEN`.
- Tidak ada jalur akses langsung yang memungkinkan klien menulis surat suara tanpa fungsi voting yang ditetapkan.
- Periode `LOCKED` menolak perubahan data normal.
- CSV hasil tidak berisi identitas yang dapat dipasangkan dengan pilihan individual.

---

## 2. Ruang Lingkup dan Keputusan Produk

### 2.1 Termasuk dalam Versi Awal

- Tiga aplikasi web: Voting, Validating, dan Admin/Main.
- Google OAuth melalui Supabase Auth.
- Pemeriksaan domain email mahasiswa melalui suffix `@student.itera.ac.id`.
- Ekstraksi NIM otomatis dari email.
- Daftar partisipan per periode yang tercatat saat login ketika periode `OPEN`.
- Status partisipan `PENDING`, `VALIDATED`, dan `VOTED`.
- Timestamp validasi dan waktu suara berhasil diberikan; tidak ada timestamp login pada tabel aplikasi.
- Penetapan email Validator dari Admin/Main.
- Periode multi-tahun berbasis `election_id`.
- Konfigurasi jabatan dan kandidat secara dinamis.
- Upload foto kandidat melalui Supabase Storage.
- Pembukaan, penutupan, dan penguncian periode secara manual.
- Supabase Realtime untuk menyegarkan daftar partisipan dan status validasi.
- Fungsi database untuk pengiriman suara atomik.
- Rekap agregat dan ekspor CSV secara terpisah dari data pilihan individual.
- Audit tindakan administrasi dan verifikasi yang relevan.

### 2.2 Tidak Termasuk dalam Versi Awal

- Aplikasi Attending/presensi terpisah.
- DPT, impor DPT, atau sinkronisasi data DPT eksternal.
- Sistem keanggotaan KMK sebagai sumber kebenaran otomatis. Pemeriksaan kelayakan tetap merupakan keputusan Validator sesuai prosedur organisasi.
- Tabel PostgreSQL fisik baru untuk tiap tahun ajaran.
- Firebase Realtime Database.
- NextAuth.js sebagai autentikasi utama; autentikasi memakai Supabase Auth.
- Status `REJECTED` sebagai status aplikasi/database. Pengguna yang belum disetujui tetap `PENDING`.
- Status login online/presence sebagai penentu kehadiran fisik.
- Timestamp login buatan aplikasi, `first_login_at`, atau `last_login_at` di tabel partisipan.
- Pengaturan `min_selections` / `max_selections` per jabatan. Pemilih selalu wajib memilih tepat satu kandidat untuk setiap jabatan.
- Tampilan perolehan suara per kandidat ketika periode `OPEN`.
- Pembukaan, penutupan, atau penguncian periode otomatis oleh Cron.
- Fitur backup/restore lengkap pada dashboard untuk versi awal.
- Jaminan anonimitas absolut terhadap administrator infrastruktur berprivilege tanpa protokol tambahan dan audit independen.

### 2.3 Keputusan Tetap

1. Email dari sesi Supabase Auth adalah identitas bisnis utama. `auth_user_id` menjadi penghubung ke autentikasi; NIM diekstrak dari email dan bukan kunci login utama.
2. Periode adalah batas independensi data. Riwayat tahun sebelumnya tidak menjadi faktor kelayakan tahun ini.
3. Tidak ada status penolakan terpisah. Validator hanya menyetujui; pengguna yang belum disetujui tetap `PENDING`.
4. Semua jabatan yang dikonfigurasi wajib dipilih, tepat satu kandidat per jabatan.
5. Perubahan posisi dan kandidat hanya diperbolehkan ketika `DRAFT`.
6. `CLOSED` dan `LOCKED` tidak dapat dibuka kembali melalui UI normal.
7. Admin/Main adalah satu role gabungan; tidak ada role Super Admin terpisah.

---

## 3. Aktor dan Hak Akses

### 3.1 Voter (Mahasiswa/Pengguna)

- Login melalui Google OAuth dengan email sesuai pola yang diperbolehkan.
- Melihat nama/email/NIM dan status periode yang relevan.
- Mengetahui apakah statusnya `PENDING`, `VALIDATED`, atau `VOTED`.
- Mengakses konfigurasi kandidat pada periode `OPEN`.
- Mengirim satu surat suara setelah disetujui Validator.
- Tidak dapat membaca daftar partisipan orang lain, isi surat suara mentah, atau data Admin.

### 3.2 Validator

- Login menggunakan Supabase Auth.
- Akses diberikan hanya jika email telah didaftarkan dan statusnya aktif dalam daftar izin staf.
- Melihat daftar partisipan untuk periode yang sedang dipilih/aktif.
- Mencari partisipan berdasarkan nama tampilan, email, atau NIM.
- Melihat status validasi, waktu verifikasi, nama/email Validator yang melakukan verifikasi bila diperlukan, serta indikator sudah/belum memilih.
- Menyetujui pengguna yang telah diperiksa dan dinilai layak sesuai prosedur KMK.
- Tidak mempunyai tombol/status `REJECTED`; jika belum layak disetujui, status tetap `PENDING`.
- Tidak dapat mengubah konfigurasi periode/kandidat, mengunci periode, atau melihat pilihan surat suara individual.

### 3.3 Admin/Main

Satu role administrasi gabungan. Akun Admin/Main pertama dibuat secara manual melalui Supabase Dashboard atau SQL/migration terkontrol. Tidak ada pendaftaran Admin publik.

Admin/Main dapat:

- Membuat dan mengatur periode pemilu.
- Menambah, mengubah, dan menonaktifkan email Validator.
- Mengelola posisi/jabatan dan kandidat selama `DRAFT`.
- Mengunggah foto kandidat.
- Membuka, menutup, dan mengunci periode secara manual.
- Memantau jumlah partisipan, validasi, dan suara selama `OPEN`, tanpa melihat perolehan per kandidat.
- Melihat rekap agregat setelah `CLOSED`.
- Mengekspor CSV hasil dan data administratif melalui keluaran terpisah.
- Membaca data historis yang telah `LOCKED`, tetapi tidak mengubahnya melalui operasi normal.

### 3.4 Aturan Role

- Role tidak pernah ditentukan dari input browser atau user metadata yang dapat diubah pengguna.
- Setiap halaman/server action/route handler memeriksa sesi dan role di sisi server.
- Role Admin/Main pertama disiapkan melalui jalur bootstrap terkontrol.
- Admin/Main dapat mendaftarkan atau menonaktifkan email Validator; perubahan disimpan dalam audit log.
- Akun Validator yang dinonaktifkan tidak memperoleh akses operasional baru. Koneksi Realtime aktif perlu dihentikan/refetch atau menunggu token diperbarui/kedaluwarsa; aplikasi harus tidak mengandalkan cache role yang lama.

---

## 4. Arsitektur dan Teknologi

### 4.1 Monorepo

Nama repository usulan: `sora-kmk`.

```text
sora-kmk/
├── apps/
│   ├── voting/                 # Web mahasiswa, port lokal 3010
│   ├── validating/             # Web Validator, port lokal 3020
│   └── admin/                  # Web Admin/Main, port lokal usulan 3030
├── packages/
│   └── shared/                 # Tipe/validasi bersama bila benar-benar diperlukan
├── supabase/
│   ├── migrations/             # Perubahan skema SQL
│   ├── seed.sql                # Data pengembangan nonrahasia
│   └── tests/                  # Pengujian fungsi dan RLS
├── docs/
│   ├── PRD.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE.md
│   └── SECURITY.md
├── .github/workflows/
├── .env.example
├── package.json
├── pnpm-workspace.yaml
└── pnpm-lock.yaml
```

Setiap aplikasi adalah proyek Next.js terpisah dalam satu repository dan dapat di-deploy ke URL berbeda. Folder `packages/shared` bersifat opsional dan hanya digunakan untuk komponen/tipe yang benar-benar dipakai bersama.

### 4.2 Stack Teknologi

- Next.js App Router — framework masing-masing aplikasi.
- TypeScript — bahasa utama.
- Tailwind CSS — styling.
- Supabase PostgreSQL — sumber data utama.
- Supabase Auth — login Google dan sesi.
- Supabase Realtime — pembaruan daftar partisipan dan status validasi.
- Supabase Storage — penyimpanan foto kandidat.
- Zod atau validasi setara — validasi input.
- pnpm workspaces — pengelolaan monorepo.
- GitHub Actions — lint, test, pemeriksaan type, dan build.

Versi patch dan status dukungan framework/dependensi harus diperiksa saat implementasi. PRD menetapkan kebutuhan produk, bukan mengunci semua versi patch paket.

### 4.3 Prinsip Teknis

1. PostgreSQL adalah sumber kebenaran untuk periode, validasi, status voting, kandidat, dan hasil.
2. Browser tidak boleh menetapkan identitas sendiri melalui NIM/email pada body request; server memakai sesi Supabase Auth yang tepercaya.
3. Akses database memakai prinsip least privilege dan RLS.
4. Semua mutasi sensitif divalidasi di server dan/atau fungsi database.
5. Surat suara hanya ditulis oleh fungsi voting resmi.
6. Konfigurasi periode/kandidat diverifikasi ulang di database ketika perubahan dilakukan.
7. Secret/service-role key tidak boleh ada dalam bundle browser, repository, atau nilai environment yang dipublikasikan.
8. Semua perubahan skema harus melalui migration yang dapat ditinjau dan diuji.

---

## 5. Aturan Identitas dan Login

### 5.1 Format Email dan NIM

Format email yang diasumsikan:

```text
nama.NIM@student.itera.ac.id
```

Contoh:

```text
mario.123140023@student.itera.ac.id
```

NIM diekstrak sebagai sembilan digit angka setelah titik terakhir sebelum `@`:

```text
123140023
```

Email dinormalisasi dengan memangkas spasi dan mengubah huruf menjadi lowercase. Pemeriksaan domain harus memastikan akhir string tepat `@student.itera.ac.id`, bukan sekadar teks yang mengandung domain tersebut.

Pola ekstraksi konseptual:

```regex
\.([0-9]{9})@student\.itera\.ac\.id$
```

Aturan ini mengambil sembilan digit di akhir bagian lokal. NIM tidak dimasukkan manual oleh pengguna, tidak dipercaya dari request browser, dan tidak digunakan sebagai identitas autentikasi utama.

### 5.2 Google OAuth melalui Supabase Auth

- Pengguna login melalui Google menggunakan Supabase Auth.
- Aplikasi menggunakan email dari objek user/sesi Supabase yang telah diautentikasi, bukan dari parameter URL atau form.
- Aplikasi memeriksa domain email persis `student.itera.ac.id` dan format NIM.
- Aplikasi tidak mensyaratkan klaim Google Workspace `hd`; kebutuhan saat ini adalah pemeriksaan suffix email yang sederhana.
- Pemeriksaan domain harus dilakukan pada jalur server yang menegakkan akses, bukan hanya komponen frontend.
- Jika hook `Before User Created` Supabase digunakan, hook dapat menerapkan aturan suffix yang sama untuk menolak pembuatan akun baru dari domain lain. Namun, hook itu bukan pengganti pemeriksaan akses pada setiap permintaan, khususnya untuk akun yang sudah ada.
- Jika email/domain/NIM tidak sesuai, tidak ada record partisipan yang dibuat dan aplikasi tidak memberikan akses ke data pemilu.
- Email yang tidak sesuai menerima pesan yang jelas: “Gunakan akun Google mahasiswa ITERA dengan format email institusi yang benar.”

**Batasan:** pemeriksaan suffix email adalah kebijakan aplikasi sesuai keputusan produk. Sistem tidak melakukan verifikasi keanggotaan KMK secara otomatis dan tidak menggunakan DPT.

### 5.3 Nama dan Profil

- Nama tampilan dari profil Google boleh disimpan pada baris partisipan untuk memudahkan Validator mencocokkan identitas.
- Email dan NIM tetap tersedia dalam data partisipan.
- Avatar/foto profil mahasiswa tidak wajib disimpan.
- Tabel bisnis tidak memiliki timestamp login seperti `first_login_at` atau `last_login_at`.
- Supabase Auth dapat memelihara metadata operasional internalnya sendiri; aplikasi tidak memakai timestamp login internal tersebut sebagai bagian dari user flow dan tidak menampilkannya di dashboard.

### 5.4 Identitas Bisnis dan Keunikan Record

Email ternormalisasi adalah identitas bisnis utama. `auth_user_id` menghubungkan baris partisipan ke identitas autentikasi. NIM adalah nilai turunan dari email.

Constraint yang disarankan pada `election_participants`:

- `UNIQUE (election_id, normalized_email)`.
- `UNIQUE (election_id, auth_user_id)`.

Sistem tidak membutuhkan kolom nama pada kunci unik dan tidak memakai riwayat tahun sebelumnya untuk memblokir login. Jika akun autentikasi yang sama mencoba terhubung ke email yang berbeda atau terjadi konflik unik, operasi dihentikan dengan pesan aman untuk diperiksa; sistem tidak membuat dua record atau menggabungkan akun secara otomatis.

---

## 6. Lifecycle dan Isolasi Periode

### 6.1 Status Periode

| Status | Perilaku |
|---|---|
| `DRAFT` | Admin mengatur nama periode, jabatan, kandidat, foto, dan konfigurasi. Login tidak membuat record partisipan. |
| `OPEN` | Login valid membuat/menggunakan record partisipan. Validator dapat memverifikasi. Voting diizinkan jika partisipan tervalidasi dan belum memilih. Konfigurasi dibekukan. |
| `CLOSED` | Tidak menerima partisipan baru dan tidak menerima suara baru. Admin dapat memeriksa hasil agregat dan mengekspor data sesuai izin. |
| `LOCKED` | Data historis bersifat read-only untuk akses yang diizinkan. Operasi perubahan normal ditolak. |

### 6.2 Transisi Status

Transisi normal:

```text
DRAFT -> OPEN -> CLOSED -> LOCKED
```

- Semua transisi dilakukan manual oleh Admin/Main.
- Cron/heartbeat tidak membuka, menutup, atau mengunci pemilu.
- Maksimal satu periode boleh `OPEN` pada satu waktu.
- Periode yang berstatus `CLOSED` atau `LOCKED` tidak dapat dibuka kembali melalui UI normal.
- Jika terjadi kebutuhan pengecualian, proses manual di luar alur normal harus disetujui oleh pihak berwenang, dicatat, dan dinilai secara khusus sebelum implementasi. PRD versi awal tidak mensyaratkan tombol reopen.

### 6.3 Efek Login pada Status Periode

- **DRAFT:** pengguna boleh menyelesaikan autentikasi jika perlu, tetapi tidak ada record partisipan yang dibuat. UI menyatakan belum ada periode pemilu terbuka.
- **OPEN:** sistem membuat satu record partisipan bila belum ada untuk akun/email pada periode tersebut. Jika sudah ada, record yang sama dipakai. Tidak ada timestamp login pada tabel aplikasi.
- **CLOSED:** tidak ada partisipan baru dan tidak ada suara baru. Pengunjung Voting mendapat informasi bahwa pemilu telah ditutup. Data periode yang ada tetap dapat dibaca melalui halaman dan hak akses yang sesuai.
- **LOCKED:** tidak ada mutasi. Admin dapat membaca arsip; pengguna biasa tidak dapat membuka bilik suara.

### 6.4 Isolasi Antarperiode

- Setiap tabel terkait pemilu memakai `election_id`.
- Partisipasi, validasi, dan pemungutan suara per periode berdiri sendiri.
- Tidak ada pemeriksaan `voted_at` atau status validasi pada periode sebelumnya untuk memutuskan status saat ini.
- Ketika periode baru dibuka, peserta dibuat atau ditemukan hanya pada periode baru.
- Tabel PostgreSQL fisik tidak dibuat ulang setiap tahun.

### 6.5 Penguncian

Penguncian adalah aturan logis per `election_id`, ditegakkan di database, bukan sekadar tombol UI. Pada `LOCKED`, operasi normal `INSERT`, `UPDATE`, dan `DELETE` terhadap data periode ditolak. Pembacaan historis dan ekspor yang diotorisasi tetap dapat dilakukan.

---

## 7. PRD Web 1 — Voting

**Direktori:** `apps/voting/`  
**Port lokal:** `3010`  
**Aktor:** Mahasiswa/pemilih

### 7.1 Tujuan

Memberikan pengalaman login yang sederhana, memperlihatkan status verifikasi untuk periode aktif, menampilkan jabatan dan kandidat yang dikonfigurasi Admin, memungkinkan pemilihan yang lengkap, serta memastikan pemilih tidak mengirim suara lebih dari sekali pada periode yang sama.

### 7.2 Halaman Utama

1. Halaman masuk Google.
2. Halaman status periode (belum dibuka, sedang berlangsung, ditutup).
3. Halaman status pemilih (`PENDING`, `VALIDATED`, atau `VOTED`).
4. Halaman surat suara dinamis.
5. Dialog/tampilan konfirmasi sebelum submit.
6. Halaman selesai setelah suara berhasil disimpan.
7. Halaman kesalahan akses/koneksi yang aman.

### 7.3 Kebutuhan Fungsional

#### VOT-FR-01 — Login

- Tampilkan tombol “Masuk dengan Google ITERA”.
- Gunakan Supabase Auth Google OAuth.
- Periksa email tepercaya dari sesi dan suffix tepat `@student.itera.ac.id`.
- Ekstrak NIM sesuai pola email yang disepakati.
- Email invalid atau pola NIM tidak cocok tidak boleh membuat record partisipan atau menggunakan fungsi pemilu.

#### VOT-FR-02 — Pembuatan Partisipan saat Periode OPEN

- Jika tidak ada periode `OPEN`, tampilkan pesan bahwa pemilu belum dibuka atau sudah berakhir.
- Jika ada periode `OPEN`, buat atau gunakan kembali satu record partisipan untuk kombinasi periode dan akun/email.
- Gunakan operasi upsert/logic transaksi yang aman terhadap login bersamaan.
- Login berkali-kali tidak menambah record, tidak mereset `validation_status`, tidak mereset `validated_at`, tidak menghapus `validated_by`, dan tidak mengubah/menghapus `voted_at`.
- Tidak ada `first_login_at`, `last_login_at`, atau timestamp login lain yang dibuat pada tabel bisnis.

#### VOT-FR-03 — Pemeriksaan Status

Status tampilan diturunkan dari data partisipasi:

1. Jika `voted_at IS NOT NULL`: `VOTED` / “Sudah Memilih”.
2. Jika `voted_at IS NULL` dan `validation_status = VALIDATED`: `VALIDATED` / “Tervalidasi — siap memilih”.
3. Jika belum tervalidasi dan belum memilih: `PENDING` / “Belum Diverifikasi”.

Tidak ada status `REJECTED`. Email di luar domain ditolak sebelum membuat partisipan; keputusan Validator yang belum disetujui tetap `PENDING`.

#### VOT-FR-04 — Tampilan Profil

- Tampilkan nama tampilan bila tersedia, email institusi, dan NIM hasil ekstraksi.
- Tampilkan status verifikasi dan timestamp validasi apabila statusnya `VALIDATED`.
- Tampilkan status “Sudah Memilih” setelah suara berhasil dikonfirmasi oleh backend.
- Jangan menampilkan pilihan kandidat pada halaman status setelah submit.

#### VOT-FR-05 — Gate Akses Bilik Suara

Sebelum membuka formulir surat suara, server/database memastikan:

- Ada periode `OPEN`.
- Ada partisipan pada periode yang benar.
- `validation_status = VALIDATED`.
- `voted_at IS NULL`.
- Setidaknya satu posisi pemilihan dikonfigurasi.
- Posisi dan kandidat berasal dari `election_id` yang sama.

Pemeriksaan ini diulang saat submit. Menyembunyikan tombol di frontend bukan pengamanan yang cukup.

#### VOT-FR-06 — Jabatan dan Kandidat Dinamis

- Baca daftar posisi dari konfigurasi periode, bukan array statis pada kode.
- Setiap posisi memiliki nama, urutan tampilan, dan kumpulan kandidat.
- Nama posisi dapat berupa Ketua Umum, Kahim, Sekretaris, Senator, atau nama lain yang ditentukan Admin.
- Kandidat menampilkan nama, nomor urut bila digunakan, foto, profil, visi, misi, dan program kerja jika tersedia.
- Posisi dan kandidat dari periode lain tidak boleh tampil.
- Semua posisi yang dikonfigurasi wajib diisi.
- Untuk setiap posisi, pemilih wajib memilih tepat satu kandidat.
- Tidak ada pengaturan minimum/maksimum jumlah pilihan oleh Admin.

#### VOT-FR-07 — Konfirmasi Surat Suara

- Pemilih memilih tepat satu kandidat di setiap posisi.
- Sebelum submit, tampilkan ringkasan pilihan berdasarkan nama jabatan dan kandidat.
- Pengiriman hanya dapat dilakukan setelah semua posisi terisi tepat satu pilihan.
- Setelah menekan konfirmasi, aplikasi memanggil fungsi voting tepercaya.
- Backend tidak boleh mempercayai kandidat/posisi dari browser tanpa memeriksa bahwa semua ID benar, aktif pada periode ini, serta masing-masing pilihan tepat satu per posisi.
- Setelah suara sukses tersimpan, pilihan tidak dapat diganti melalui alur normal.

#### VOT-FR-08 — Satu Jalur Pengiriman Suara

- Hanya fungsi database voting tepercaya yang boleh membuat `ballots` dan `ballot_selections`.
- Klien tidak memperoleh hak direct `INSERT`, `UPDATE`, atau `DELETE` ke tabel surat suara.
- Fungsi memperoleh identitas pengguna dari konteks autentikasi yang tepercaya; ia tidak menerima `auth_user_id`, email, NIM, atau participant ID sebagai bukti identitas dari body request.
- Fungsi mengunci row partisipan yang sesuai, memeriksa ulang status periode, `VALIDATED`, `voted_at IS NULL`, serta validitas semua pilihan.
- Fungsi membuat satu ballot anonim, menulis selection untuk semua posisi, mengisi `voted_at` pada record partisipan, lalu commit dalam satu transaksi.
- Bila satu langkah gagal, transaksi dibatalkan seluruhnya.
- Dua permintaan bersamaan untuk partisipan yang sama maksimal menghasilkan satu suara sukses.

#### VOT-FR-09 — Selesai dan Login Ulang

- Setelah fungsi database mengembalikan sukses, tampilkan ucapan terima kasih dan status “Sudah Memilih”.
- Status bersumber dari database, bukan localStorage atau state browser saja.
- Reload, logout, login ulang, atau tab baru tetap menampilkan `VOTED` untuk periode yang sama.
- Jika request mengalami timeout, UI memeriksa status partisipasi sebelum mengizinkan retry; jangan menganggap gagal atau sukses hanya dari status jaringan.
- Periode baru memakai catatan partisipasi baru; status `VOTED` dari periode lama tidak diwariskan.

#### VOT-FR-10 — Informasi Hasil

- Tidak menampilkan jumlah suara per kandidat selama periode `OPEN`.
- Saat periode `CLOSED` atau `LOCKED`, hasil agregat dapat tersedia sesuai kebijakan Admin.
- Tidak tersedia fitur untuk meninjau pilihan individual yang telah dikirim.

### 7.4 Edge Cases Voting

| Kondisi | Perilaku |
|---|---|
| Email di luar domain | Tolak akses; jangan buat record partisipan. |
| NIM tidak ditemukan pada pola email | Tolak proses partisipasi dan tampilkan pesan format email tidak sesuai. |
| Tidak ada periode `OPEN` | Tampilkan status bahwa pemilu belum dibuka atau telah ditutup. |
| Periode `DRAFT` | Tidak membuat record partisipan. |
| Partisipan `PENDING` | Tampilkan instruksi untuk menemui Validator; jangan buka surat suara. |
| Partisipan `VALIDATED` | Boleh membuka surat suara selama periode masih `OPEN` dan belum memilih. |
| `voted_at` sudah terisi | Tampilkan `VOTED`; tolak submit baru. |
| Pilihan belum lengkap | Jangan submit; tandai jabatan yang belum dipilih. |
| ID kandidat dimanipulasi | Fungsi database menolak transaksi. |
| Periode berubah menjadi `CLOSED` sebelum submit | Fungsi database menolak suara. |
| Dua submit bersamaan | Hanya satu transaksi dapat sukses. |
| Jaringan gagal setelah submit | Ambil status terbaru sebelum mencoba ulang. |
| Sudah memilih tahun sebelumnya | Login dan proses validasi periode baru tetap diperbolehkan. |

### 7.5 Kriteria Penerimaan Voting

- [ ] Domain dan pola email diperiksa di server.
- [ ] Tidak ada pemeriksaan DPT atau riwayat pemilu sebelumnya.
- [ ] Catatan partisipan dibuat hanya pada periode `OPEN`.
- [ ] Login berulang tidak membuat baris baru atau timestamp login di tabel aplikasi.
- [ ] Status final `VOTED` diturunkan dari `voted_at`.
- [ ] Partisipan `PENDING` tidak dapat memberikan suara.
- [ ] Semua posisi aktif wajib dipilih tepat satu kandidat.
- [ ] Pengiriman hanya melalui satu fungsi database yang tepercaya.
- [ ] Suara ganda ditolak, termasuk pada permintaan paralel.
- [ ] Setelah sukses, login ulang tidak membuka voting kembali pada periode sama.
- [ ] Partisipasi periode baru independen dari periode terdahulu.

---

## 8. PRD Web 2 — Validating

**Direktori:** `apps/validating/`  
**Port lokal:** `3020`  
**Aktor:** Validator

### 8.1 Tujuan

Memberikan kepada Validator daftar partisipan yang telah login pada periode `OPEN`, beserta identitas minimum dan status validasi. Validator dapat mencari partisipan, memeriksa identitas fisik dan kelayakan sesuai prosedur KMK, lalu menyetujui hak pilih. Sistem tidak membuat antrean dan tidak merekam status penolakan terpisah.

### 8.2 Prinsip Operasional

- Catatan partisipan dibuat ketika pengguna login dengan email valid saat periode `OPEN`.
- Login bukan bukti hadir secara fisik atau bukti anggota KMK.
- Dashboard adalah daftar partisipan, bukan antrean yang harus diproses berurutan.
- Tidak ada timestamp login yang ditampilkan/disimpan di tabel aplikasi.
- Validator hanya membuat perubahan pada status validasi melalui aksi yang disediakan dan terotorisasi.
- Jika seorang pengguna belum dinilai layak, status tetap `PENDING`; tidak ada aksi `REJECTED`.

### 8.3 Halaman

1. Login panitia.
2. Pemilihan/peringkasan periode aktif.
3. Dashboard daftar partisipan.
4. Filter dan pencarian.
5. Detail partisipan.
6. Dialog konfirmasi verifikasi.
7. Riwayat verifikasi yang dilakukan.
8. Indikator koneksi Realtime dan refresh manual.

### 8.4 Kebutuhan Fungsional

#### VAL-FR-01 — Login dan Role Gate

- Validator login melalui Supabase Auth.
- Sesudah autentikasi, sistem membandingkan email sesi dengan daftar `staff_access` yang aktif dan mempunyai role `VALIDATOR`.
- Email yang tidak berada di allowlist aktif tidak boleh menggunakan Web Validating, meskipun dapat login ke Supabase Auth.
- Tidak ada pendaftaran Validator oleh publik.

#### VAL-FR-02 — Daftar Partisipan

- Dashboard menampilkan semua partisipan yang memiliki record pada periode terkait.
- Nama tampilan (bila tersedia), email, NIM, status validasi, `validated_at`, `validated_by`, dan status sudah/belum memilih dapat ditampilkan.
- Tidak menampilkan waktu login, karena timestamp login tidak disimpan di tabel aplikasi.
- Daftar tidak menunjukkan status online/offline; record menunjukkan akun yang pernah tercatat pada periode itu.
- Partisipan tetap tampil setelah logout dan login ulang.

#### VAL-FR-03 — Filter dan Pencarian

Filter minimum:

- **Semua** — semua record partisipan pada periode yang dipilih.
- **Pending / Belum Diverifikasi** — `validation_status = PENDING` dan `voted_at IS NULL`.
- **Validated / Tervalidasi** — `validation_status = VALIDATED` dan `voted_at IS NULL`.
- **Voted / Sudah Memilih** — `voted_at IS NOT NULL`.

Pencarian dapat memakai email, NIM, atau nama tampilan. Default sorting dapat berdasarkan email atau NIM; tidak ada sorting berdasarkan waktu login. Filter dan pencarian hanya memengaruhi tampilan dan tidak mengubah status data.

#### VAL-FR-04 — Pemeriksaan Fisik dan Verifikasi

- Validator membuka detail partisipan.
- Validator mencocokkan profil/email/NIM dengan orang yang hadir secara fisik dan memeriksa kelayakan keanggotaan sesuai SOP KMK.
- Sistem tidak otomatis menentukan keanggotaan KMK dan tidak memakai DPT.
- Tombol aksi utama adalah “Verifikasi”. Tidak ada tombol atau status `REJECTED`.
- Jika Validator belum dapat menyetujui, ia membiarkan record `PENDING`.
- Sebelum menyimpan, server memeriksa role Validator aktif, periode `OPEN`, dan status validasi saat ini.
- Persetujuan menyimpan `validation_status = VALIDATED`, `validated_at = now()` dan `validated_by`.
- Persetujuan berulang tidak boleh menghapus timestamp atau mengganti Validator/waktu awal tanpa tindakan koreksi terotorisasi.
- Tidak dapat memvalidasi setelah periode `CLOSED` atau `LOCKED`.
- Partisipan yang sudah `VOTED` tidak dapat diproses ulang untuk mengubah keputusan validasi melalui operasi normal.

#### VAL-FR-05 — Realtime

- Daftar diperbarui saat record partisipan baru dibuat atau status validasi berubah.
- Realtime digunakan sebagai pemberitahuan/perbaruan tampilan, bukan sebagai sumber kebenaran.
- Saat koneksi pulih, aplikasi melakukan query ulang untuk menyamakan tampilan dengan database.
- Sediakan refresh manual.
- Payload tidak boleh memuat isi surat suara atau pilihan kandidat.

#### VAL-FR-06 — Audit

- Setiap persetujuan validasi mencatat `validated_by` dan `validated_at` pada record partisipan.
- Tindakan penting seperti penetapan/penonaktifan Validator dan perubahan status periode juga tercatat di audit log oleh sistem/Admin.
- Tidak ada log pilihan kandidat individual.

### 8.5 Edge Cases Validating

| Kondisi | Perilaku |
|---|---|
| Email/akun tidak ada di allowlist Validator | Tolak akses. |
| Tidak ada periode aktif | Tampilkan pesan tidak ada pemilu `OPEN`. |
| Partisipan tidak ditemukan | Tampilkan pesan dan jangan membuat data manual secara bebas. |
| Partisipan belum diperiksa | Tetap `PENDING`; Validator dapat memeriksa kemudian. |
| Partisipan sudah `VALIDATED` | Tampilkan waktu dan Validator yang menyetujui; hindari persetujuan ganda. |
| Partisipan sudah `VOTED` | Tampilkan status sudah memilih; jangan buka isi surat suara. |
| Periode ditutup saat halaman terbuka | Backend menolak aksi validasi baru. |
| Dua Validator mengklik bersamaan | Operasi atomik/conditional update memastikan satu keputusan validasi yang tercatat. |
| Realtime terputus | Tampilkan indikator dan gunakan refresh/refetch saat koneksi pulih. |

### 8.6 Kriteria Penerimaan Validating

- [ ] Hanya email Validator aktif yang dapat mengakses aplikasi.
- [ ] Dashboard menampilkan daftar persisten, bukan antrean.
- [ ] Tidak ada timestamp login pada tabel aplikasi atau filter waktu login.
- [ ] Filter Semua, Pending, Validated, dan Voted bekerja.
- [ ] Pencarian email, NIM, dan nama tampilan bekerja.
- [ ] Tidak ada status/tombol `REJECTED`.
- [ ] Validasi hanya dapat diberikan saat periode `OPEN`.
- [ ] Persetujuan menyimpan timestamp dan pelaku.
- [ ] Validator tidak dapat melihat pilihan surat suara individual.
- [ ] Realtime dan refresh ulang menampilkan data yang konsisten.

---

## 9. PRD Web 3 — Admin/Main

**Direktori:** `apps/admin/`  
**Port lokal usulan:** `3030`  
**Aktor:** Admin/Main

### 9.1 Tujuan

Menyediakan satu panel administrasi untuk mengelola periode pemilu, menetapkan email Validator, mengatur jabatan dan kandidat, membuka/menutup/mengunci periode, melihat statistik partisipasi, memeriksa hasil setelah penutupan, dan mengekspor CSV.

### 9.2 Halaman Utama

1. Login Admin/Main.
2. Dashboard ringkasan periode.
3. Daftar dan detail periode.
4. Form membuat/mengubah periode `DRAFT`.
5. Pengelolaan jabatan/posisi.
6. Pengelolaan kandidat dan foto.
7. Pengelolaan email Validator.
8. Konfirmasi buka/tutup/kunci periode.
9. Statistik partisipasi saat `OPEN`.
10. Rekapitulasi dan ekspor setelah `CLOSED`.
11. Arsip periode `LOCKED` (read-only).
12. Riwayat audit administratif.

### 9.3 Kebutuhan Fungsional

#### ADM-FR-01 — Login dan Hak Akses

- Login melalui Supabase Auth.
- Email harus terdaftar sebagai role `ADMIN` aktif pada `staff_access`.
- Admin/Main pertama di-bootstrap melalui Supabase Dashboard atau SQL/migration terkontrol.
- Tidak ada pendaftaran Admin publik atau peningkatan role sendiri.
- Semua operasi sensitif diverifikasi server-side.

#### ADM-FR-02 — Manajemen Periode

- Admin dapat membuat record periode baru dengan label/nama periode dan status awal `DRAFT`.
- Periode baru menggunakan struktur tabel yang sama dan `election_id` baru.
- Tidak ada pembuatan tabel SQL fisik baru tiap tahun.
- Admin dapat melihat daftar periode lama beserta statusnya.
- Periode historis tidak digunakan untuk menentukan kelayakan periode baru.
- Hanya satu periode boleh `OPEN` secara global.
- Admin membuka, menutup, dan mengunci periode secara manual.
- Setiap transisi status memeriksa keadaan sebelumnya, role Admin, dan kondisi kesiapan yang relevan.
- Status `CLOSED` atau `LOCKED` tidak dapat dikembalikan ke `OPEN` melalui UI normal.

#### ADM-FR-03 — Konfigurasi Jabatan Dinamis

- Pada `DRAFT`, Admin dapat membuat posisi/jabatan pemilihan dengan nama bebas dan urutan tampil.
- Contoh: Ketua Umum, Kahim, Sekretaris, Senator, atau nama lain.
- Satu periode boleh memiliki satu atau banyak posisi.
- Tidak ada nama jabatan yang di-hardcode ke dalam voting frontend.
- Semua posisi yang dibuat untuk surat suara wajib diisi.
- Pemilih wajib memilih tepat satu kandidat untuk setiap posisi.
- Admin tidak mengatur min/max jumlah pilihan; aturan tersebut tetap satu pilihan per posisi.
- Sebelum membuka periode, setiap posisi harus mempunyai setidaknya satu kandidat yang aktif.
- Admin dapat mengubah atau menghapus posisi hanya saat `DRAFT` dan sebelum kandidat/suara terhubung dengan periode yang terbuka.

#### ADM-FR-04 — Manajemen Kandidat

- Admin dapat membuat dan mengubah kandidat selama `DRAFT`.
- Data kandidat dapat meliputi nama, nomor urut opsional, foto, profil singkat, visi, misi, dan program kerja.
- Jumlah kandidat dapat ditentukan sesuai kebutuhan pemilihan; tidak ada konstanta jumlah kandidat di frontend.
- Setiap kandidat terhubung ke tepat satu posisi dan satu periode.
- Kandidat dan posisi harus berasal dari periode yang sama.
- Foto diunggah ke Supabase Storage; database menyimpan path/referensi, bukan blob gambar.
- Selama `DRAFT`, Admin dapat mengganti foto. Setelah `OPEN`, upload, update, atau penghapusan file kandidat untuk periode itu ditolak oleh policy Storage.
- Setelah `OPEN`, perubahan normal pada nama, nomor urut, posisi, foto, visi, misi, dan program kerja dibekukan.

#### ADM-FR-05 — Manajemen Validator

- Admin dapat menambahkan email Validator ke allowlist.
- Admin dapat menonaktifkan/mengaktifkan email Validator.
- Penambahan/perubahan role harus tercatat di audit log.
- Akun Validator harus login menggunakan email yang cocok dengan allowlist aktif.
- Menambahkan email ke daftar tidak membuat akun Supabase Auth otomatis; pengguna tetap melakukan autentikasi secara normal.
- Admin tidak boleh membagikan service-role key atau membuat akses admin di browser.

#### ADM-FR-06 — Statistik Saat OPEN

Admin dapat melihat angka agregat berikut:

- Jumlah akun/partisipan unik yang telah tercatat untuk periode tersebut.
- Jumlah partisipan `PENDING`.
- Jumlah partisipan `VALIDATED` yang belum memilih.
- Jumlah partisipan yang `VOTED`.

Saat status `OPEN`, Admin tidak boleh melihat jumlah suara per kandidat atau isi surat suara. Karena tidak ada DPT/jumlah populasi anggota sebagai denominator, sistem tidak mengklaim persentase partisipasi dari seluruh anggota KMK. Jika persentase dari partisipan yang sudah tercatat ditampilkan pada tahap implementasi berikutnya, label dan denominatornya harus eksplisit agar tidak disalahartikan sebagai persentase kehadiran seluruh anggota.

#### ADM-FR-07 — Menutup dan Mengunci Periode

- Admin menutup periode dengan tindakan manual dan konfirmasi.
- Setelah `CLOSED`, fungsi voting serta validasi baru ditolak.
- Admin dapat memeriksa agregat suara dan mengekspor hasil.
- Admin mengunci periode setelah pemeriksaan akhir.
- Sebelum `LOCKED`, UI menjelaskan bahwa data terkait akan menjadi read-only melalui operasi normal.
- Lock disimpan sebagai status periode dan ditegakkan oleh kebijakan/fungsi database untuk semua tabel terkait.
- Penguncian tidak hanya menyembunyikan tombol edit pada frontend.
- Setelah `LOCKED`, Admin masih boleh membaca laporan dan mengekspor data yang diizinkan.

#### ADM-FR-08 — Rekapitulasi Hasil

- Hasil dihitung per periode, per posisi, dan per kandidat.
- Rekap baru tersedia untuk Admin setelah status `CLOSED` atau `LOCKED`.
- Rekap hanya berupa agregat: jumlah suara per kandidat dan statistik agregat yang relevan.
- Admin tidak dapat melihat daftar pilihan individual dari peserta tertentu.
- Query rekap tidak boleh memerlukan penggabungan ballot dengan tabel identitas partisipan.
- Ketika periode `LOCKED`, hasil harus tetap konsisten karena isi suara tidak dapat berubah melalui operasi normal.

#### ADM-FR-09 — Ekspor CSV

- Sediakan kemampuan ekspor CSV untuk hasil agregat dan laporan partisipasi administratif sebagai keluaran terpisah.
- CSV hasil tidak berisi email, NIM, `auth_user_id`, participant ID, atau pilihan individual.
- CSV partisipasi hanya tersedia bagi Admin/Main dan tidak memasangkan identitas dengan pilihan kandidat.
- Format kolom CSV rinci akan diputuskan saat implementasi; tahap PRD ini hanya menetapkan pemisahan dan batas akses.
- Aktivitas ekspor dicatat di audit log tanpa menyimpan isi file sensitif secara penuh.
- Nilai teks yang berasal dari pengguna harus ditangani agar tidak dieksekusi sebagai formula berbahaya pada aplikasi spreadsheet.

#### ADM-FR-10 — Audit

Audit log mencatat peristiwa administratif penting, misalnya:

- Bootstrap/perubahan akses staf bila dapat dicatat.
- Penambahan atau penonaktifan email Validator.
- Pembuatan/perubahan konfigurasi periode saat `DRAFT`.
- Perubahan jabatan/kandidat selama `DRAFT`.
- Perubahan status `DRAFT → OPEN → CLOSED → LOCKED`.
- Ekspor CSV.
- Operasi koreksi berprivilege jika kelak disediakan.

Audit log tidak mencatat token OAuth, secret, password, pilihan kandidat individual, atau pasangan identitas dengan ID ballot. Login pengguna umum tidak dicatat sebagai timestamp login pada tabel bisnis.

### 9.4 Validasi Pembukaan Pemilu

Sebelum `DRAFT` dapat diubah menjadi `OPEN`, sistem memeriksa:

- Belum ada periode lain yang `OPEN`.
- Ada setidaknya satu posisi pemilihan.
- Setiap posisi memiliki setidaknya satu kandidat aktif.
- Seluruh kandidat terhubung ke posisi/periode yang benar.
- Semua konfigurasi wajib lengkap.
- Storage foto kandidat yang diperlukan dapat dibaca oleh Voting.
- Konfigurasi dibekukan setelah transisi sukses.

Tidak ada persyaratan minimum dua kandidat pada PRD versi ini; jumlah kandidat dikelola Admin. Minimal satu kandidat per posisi diperlukan agar posisi tidak kosong.

### 9.5 Edge Cases Admin

| Kondisi | Perilaku |
|---|---|
| Admin mencoba membuat periode dengan label duplikat | Tolak atau minta label periode yang unik. |
| Ada periode lain berstatus `OPEN` | Blokir pembukaan periode baru. |
| Posisi belum memiliki kandidat | Blokir pembukaan dan jelaskan posisi yang perlu dilengkapi. |
| Mengubah posisi/kandidat saat `OPEN` | Database menolak. |
| Menutup periode | Konfirmasi tindakan dan jelaskan voting tidak lagi menerima suara. |
| Mengunci ketika masih `OPEN` | Wajib menutup terlebih dahulu. |
| Mengubah data `LOCKED` | Tolak melalui semua jalur tulis normal. |
| Email Validator tidak valid/duplikat | Validasi format dan keunikan sebelum menyimpan. |
| Validator dinonaktifkan | Tolak akses operasional setelah perubahan otorisasi berlaku. |
| Rekap dipanggil saat `OPEN` | Tolak akses hasil kandidat; hanya statistik partisipasi tersedia. |
| Ekspor oleh role selain Admin | Tolak akses. |

### 9.6 Kriteria Penerimaan Admin

- [ ] Admin dapat membuat periode `DRAFT` tanpa DPT.
- [ ] Admin dapat mengatur jabatan dengan nama bebas.
- [ ] Admin dapat mengatur jumlah kandidat, detail kandidat, dan foto.
- [ ] Semua posisi wajib dipilih tepat satu kandidat oleh pemilih.
- [ ] Email Validator dapat ditambahkan/dinonaktifkan melalui Admin.
- [ ] Admin/Main pertama dapat di-bootstrap secara terkontrol.
- [ ] Pembukaan/penutupan/penguncian dilakukan manual.
- [ ] Hanya satu periode dapat `OPEN`.
- [ ] Posisi/kandidat tidak dapat diubah setelah `OPEN`.
- [ ] Admin hanya melihat statistik partisipasi saat `OPEN`, bukan suara per kandidat.
- [ ] Rekap agregat tersedia setelah `CLOSED`.
- [ ] CSV hasil dan CSV administratif terpisah.
- [ ] Data periode `LOCKED` tidak dapat diubah melalui operasi normal.

---

## 10. Model Data Konseptual

Model di bawah merupakan baseline yang perlu diturunkan menjadi migration SQL dan diuji. Penamaan/tipe final dapat disesuaikan secara konsisten pada tahap implementasi.

### 10.1 Tabel Utama

| Tabel | Tanggung jawab | Aturan penting |
|---|---|---|
| `elections` | Metadata periode, status, pelaku/waktu transisi | Satu `election_id` per periode; maksimal satu `OPEN` secara global. |
| `staff_access` | Allowlist email dan role staf | Role `ADMIN` atau `VALIDATOR`; email dinormalisasi; tidak ada self-assignment. |
| `election_participants` | Identitas akun yang tercatat pada periode, status validasi, waktu validasi dan suara | Unik berdasarkan periode+email serta periode+auth user; tidak ada timestamp login aplikasi. |
| `election_positions` | Jabatan/posisi dinamis per periode | Semua posisi yang aktif harus wajib dipilih tepat satu kandidat. |
| `candidates` | Kandidat untuk posisi tertentu | Memiliki `election_id`/`position_id` yang konsisten; konfigurasi beku setelah `OPEN`. |
| `ballots` | Wadah anonim untuk satu surat suara sukses | Berisi ID acak dan `election_id`; tidak menyimpan identitas atau timestamp pemilih yang rinci. |
| `ballot_selections` | Pilihan kandidat per posisi dalam ballot | Satu pilihan per posisi pada satu ballot; kandidat harus cocok dengan posisi/periode. |
| `audit_logs` | Jejak tindakan Admin/Validator yang relevan | Tidak berisi isi pilihan individual, token, atau secret. |

Tidak ada tabel DPT, `election_voters`, `attending`, `sign_data`, atau antrean validasi terpisah.

### 10.2 Kolom Konseptual `elections`

- `id` — UUID primary key.
- `name` — nama tampilan periode/pemilu.
- `academic_year` atau `period_key` — label unik periode, misalnya `2026/2027`.
- `status` — `DRAFT`, `OPEN`, `CLOSED`, `LOCKED`.
- `created_by` — Admin pembuat.
- `created_at` — waktu pembuatan periode.
- `opened_by`, `opened_at` — dicatat saat dibuka.
- `closed_by`, `closed_at` — dicatat saat ditutup.
- `locked_by`, `locked_at` — dicatat saat dikunci.

Timestamp lifecycle ini bukan timestamp login mahasiswa.

### 10.3 Kolom Konseptual `staff_access`

- `id` — UUID.
- `email_normalized` — email staf yang diizinkan.
- `role` — `ADMIN` atau `VALIDATOR`.
- `is_active` — status izin.
- `created_by` — Admin yang menambahkan.
- `created_at`, `updated_at` — waktu perubahan akses staf.

Email Admin/Main pertama diinisialisasi melalui proses terkontrol. UI Admin dapat menambah atau menonaktifkan Validator; aturan tambahan untuk mengganti/menonaktifkan Admin utama perlu dilindungi agar tidak terjadi penguncian akses administratif.

### 10.4 Kolom Konseptual `election_participants`

- `id` — UUID.
- `election_id` — periode.
- `auth_user_id` — FK/logical reference ke `auth.users.id`.
- `email_normalized` — email institusi sebagai identitas bisnis utama.
- `nim` — sembilan digit yang diekstrak dari email.
- `display_name` — nama tampilan dari profil Google bila tersedia.
- `validation_status` — hanya `PENDING` atau `VALIDATED`.
- `validated_at` — timestamp validasi; null saat `PENDING`.
- `validated_by` — referensi Validator yang memvalidasi.
- `voted_at` — timestamp ketika suara berhasil dicatat; null jika belum memilih.

Tidak ada `first_login_at`, `last_login_at`, `created_at`, atau `updated_at` pada tabel ini yang digunakan untuk mencatat waktu login. Status tampilan dihitung sebagai berikut:

- `voted_at IS NOT NULL` → `VOTED`.
- `voted_at IS NULL AND validation_status = 'VALIDATED'` → `VALIDATED`.
- Selain itu → `PENDING`.

Constraint integritas memastikan `voted_at` tidak dapat terisi jika belum `VALIDATED` dan `validated_at` belum tercatat. `VOTED` adalah status tampilan turunan, bukan nilai ketiga pada `validation_status`.

Keunikan yang wajib:

- `UNIQUE (election_id, email_normalized)`.
- `UNIQUE (election_id, auth_user_id)`.

NIM bukan kunci login dan tidak dipakai untuk membandingkan riwayat antarperiode. Konflik email/akun harus dihentikan, bukan secara otomatis membuat duplikat atau menggabungkan identitas.

### 10.5 Kolom Konseptual `election_positions`

- `id` — UUID.
- `election_id` — periode.
- `name` — nama jabatan.
- `display_order` — urutan pada surat suara.
- `is_active` — apakah posisi tampil pada konfigurasi `DRAFT`.
- `created_by` dan timestamp administrasi sesuai kebutuhan.

Setiap posisi yang ikut pemilu wajib diisi. Tidak ada kolom min/max pilihan yang dapat dikonfigurasi; aturan tetap tepat satu pilihan.

### 10.6 Kolom Konseptual `candidates`

- `id` — UUID.
- `election_id` — periode.
- `position_id` — posisi.
- `candidate_number` — nomor urut opsional sesuai kebutuhan.
- `name` — nama kandidat.
- `photo_path` — path Supabase Storage.
- `profile`, `vision`, `mission`, `work_program` — konten kandidat, bisa kosong sesuai kebutuhan.
- `is_active` — digunakan pada konfigurasi `DRAFT`.

Keunikan nomor urut diterapkan dalam scope posisi/periode jika nomor urut digunakan. Hubungan posisi-kandidat harus dijaga agar kandidat dari periode lain tidak bisa dipilih.

### 10.7 `ballots` dan `ballot_selections`

`ballots` menyimpan ID acak dan `election_id`, tanpa identitas pemilih dan tanpa timestamp submission individual yang tidak diperlukan. `ballot_selections` menyimpan referensi ballot, posisi, dan kandidat, tetapi tidak menghubungkan selection ke peserta.

Aturan integritas:

- Satu `ballot` dihasilkan untuk satu transaksi voting sukses.
- Satu `ballot` memiliki tepat satu `ballot_selection` per posisi pada periode tersebut.
- Semua posisi wajib pada konfigurasi periode harus terwakili.
- Kandidat harus berasal dari posisi dan periode yang benar.
- Insert ballot/selection hanya diizinkan melalui fungsi voting.
- Tidak ada FK dari `ballots` atau `ballot_selections` ke `election_participants`, `auth.users`, email, NIM, atau `validated_by`.

Karena ballot tidak berelasi langsung ke identitas, pencegahan suara ganda dilakukan melalui transaksi fungsi voting yang mengunci record partisipan dan memeriksa `voted_at IS NULL` sebelum menyisipkan ballot.

### 10.8 `audit_logs`

Kolom konseptual dapat mencakup `id`, `actor_auth_user_id`, `actor_role`, `election_id`, `action`, `target_type`, `target_id` (jika aman), `reason` (jika diperlukan untuk aksi khusus), dan `created_at`. Audit log tidak boleh mengandung secret, token, isi surat suara, atau pasangan identitas pemilih dan ID ballot. Login mahasiswa umum tidak dicatat sebagai timestamp di tabel aplikasi.

### 10.9 Diagram Konseptual

```mermaid
erDiagram
    ELECTIONS ||--o{ ELECTION_PARTICIPANTS : records
    ELECTIONS ||--o{ ELECTION_POSITIONS : configures
    ELECTIONS ||--o{ BALLOTS : receives
    ELECTIONS ||--o{ AUDIT_LOGS : records
    STAFF_ACCESS ||--o{ ELECTION_PARTICIPANTS : validates
    ELECTION_POSITIONS ||--o{ CANDIDATES : has
    BALLOTS ||--|{ BALLOT_SELECTIONS : contains
    ELECTION_POSITIONS ||--o{ BALLOT_SELECTIONS : selected_for
    CANDIDATES ||--o{ BALLOT_SELECTIONS : selected
```

Diagram ini konseptual. Hubungan pemilih ke ballot memang sengaja tidak dibuat.

---

## 11. Aturan Surat Suara dan Rekapitulasi

### 11.1 Satu Fungsi Database sebagai Jalur Voting

Sebuah fungsi database tepercaya (misalnya `cast_vote`) menjadi satu-satunya jalur untuk menulis surat suara. Klien tidak mengirim identitas sebagai bukti siapa pemilihnya; fungsi menggunakan identitas dari konteks autentikasi.

Urutan konseptual dalam satu transaksi:

1. Tentukan pengguna terautentikasi dari konteks server/database.
2. Ambil periode `OPEN` yang valid dan record partisipan untuk pengguna/periode itu.
3. Kunci record partisipan menggunakan mekanisme transaksi yang sesuai.
4. Periksa `validation_status = VALIDATED`.
5. Pastikan `voted_at IS NULL`.
6. Pastikan pilihan mencakup setiap posisi wajib tepat satu kandidat.
7. Pastikan setiap kandidat milik posisi dan periode yang benar.
8. Masukkan satu `ballots` anonim.
9. Masukkan seluruh `ballot_selections`.
10. Isi `voted_at` pada partisipan dan commit transaksi.

Jika ada kegagalan, seluruh transaksi dibatalkan. Retry setelah timeout harus memeriksa status partisipasi agar request yang sebenarnya sukses tidak membuat pengguna mengira suaranya gagal.

### 11.2 Keamanan Fungsi

- Direct `INSERT`, `UPDATE`, dan `DELETE` ke `ballots`/`ballot_selections` ditolak untuk klien aplikasi biasa.
- Hak `EXECUTE` fungsi voting diberikan hanya kepada role yang benar-benar memerlukannya; akses `anon` dan role lain dicabut bila tidak diperlukan.
- Jika menggunakan `SECURITY DEFINER`, fungsi wajib memakai `search_path` aman (disarankan kosong) dan nama objek schema-qualified. Fungsi juga harus memeriksa kepemilikan/hak pengguna di dalam body; grant execute saja tidak membatasi data yang dapat diakses fungsi.
- Fungsi tidak mengembalikan kandidat yang dipilih sesudah ballot tersimpan; cukup status sukses dan status partisipasi.

### 11.3 Rekapitulasi

- Rekap dihitung dari `ballot_selections`, dikelompokkan berdasarkan periode, posisi, dan kandidat.
- Saat `OPEN`, Admin hanya menerima statistik partisipasi, bukan tally per kandidat.
- Saat `CLOSED` atau `LOCKED`, fungsi rekap agregat dapat diakses Admin/Main.
- Fungsi rekap tidak menyertakan email/NIM/participant ID dan tidak mengeluarkan baris pilihan individual.
- Hasil mencakup jumlah suara tiap kandidat dan total suara pada posisi tersebut. Perlakuan suara kosong/tidak sah tidak dibutuhkan jika semua posisi diwajibkan terisi dan server menolak submission tidak lengkap.

### 11.4 Kerahasiaan dan Batas Anonimitas

Desain ini menerapkan pemisahan logis: tabel partisipasi mengetahui siapa yang telah memilih, sedangkan tabel ballot mengetahui pilihan tanpa identitas langsung. Ini bukan bukti anonimitas kriptografis yang kuat terhadap administrator infrastruktur. Timestamp `voted_at` pada tabel partisipasi tidak boleh dipasangkan ke timestamp pada ballot karena ballot tidak menyimpan timestamp individual. Tetap ada potensi korelasi melalui timing transaksi, log platform, atau akses berprivilege; risiko ini wajib dinilai sebelum pemilu dengan kebutuhan kerahasiaan tinggi.

HMAC-SHA256 bukan enkripsi yang dapat dibalik dan tidak digunakan sebagai pengganti desain anonim ballot. Isi pilihan harus tersedia untuk penghitungan sehingga model hash satu arah lama tidak digunakan sebagai penyimpanan hasil utama.

---

## 12. Keamanan, Privasi, dan Otorisasi

### 12.1 Autentikasi vs Otorisasi

Autentikasi menjawab siapa yang login; otorisasi menentukan tindakan yang boleh dilakukan. Sesi Supabase Auth yang valid tidak otomatis memberikan role Validator/Admin. Setiap operasi sensitif memeriksa role aktif di server atau fungsi database.

### 12.2 RLS dan Hak SQL

- RLS wajib diterapkan pada tabel yang dapat diakses melalui API.
- Kebijakan baca/tulis dirancang terpisah menurut tabel, role, dan `election_id`.
- Voter hanya dapat membaca data partisipasinya sendiri dan informasi kandidat yang boleh ditampilkan.
- Validator dapat membaca daftar partisipan pada periode operasional dan mengubah status validasi melalui jalur resmi; tidak boleh membaca ballot mentah.
- Admin/Main dapat mengelola konfigurasi selama `DRAFT`, mengubah lifecycle, dan meminta agregat sesuai status periode; tidak dapat membaca pilihan individual melalui UI normal.
- `anon` tidak dapat membaca data partisipasi, data staf, ballot, selection, atau audit log.
- Semua jalur langsung dan melalui RPC diuji, termasuk operasi `SELECT`, `INSERT`, `UPDATE`, dan `DELETE`.

### 12.3 Service Role dan Secret

- Secret/service-role key hanya boleh digunakan di lingkungan server tepercaya yang membutuhkannya.
- Jangan menggunakan key tersebut pada browser, bundle publik, repository, atau file `.env.example` dengan nilai nyata.
- `.env.local` dan file rahasia diabaikan oleh Git.
- Operasi yang dapat dilakukan dengan RLS biasa tidak perlu memakai service role.

### 12.4 Penguncian Konfigurasi dan Data

- Semua perubahan posisi/kandidat dibatasi pada status `DRAFT`.
- Upload/perubahan/penghapusan foto kandidat di Storage juga dibatasi pada `DRAFT`.
- Semua operasi perubahan data periode memeriksa status `elections` terkait.
- Perubahan status periode melalui fungsi terkontrol yang memeriksa transisi legal dan role Admin.
- `LOCKED` menolak mutasi normal walaupun request dilakukan dari endpoint/API lain yang bukan halaman web.

### 12.5 Validasi Input

- Email dinormalisasi dan domain dicocokkan secara tepat.
- NIM diekstrak di server dari pola email; tidak dipercaya dari client input.
- Data posisi/kandidat divalidasi dengan skema server-side.
- Semua ID yang dikirim klien dicek terhadap periode/posisi terkait.
- File foto diperiksa tipe, ukuran, dan content type, dengan bucket/policy yang sesuai.

### 12.6 Audit Log

Audit minimal mencatat keputusan validasi (pelaku dan waktu tersedia di participant record), perubahan akses staf, pembuatan/perubahan konfigurasi ketika `DRAFT`, transisi status periode, dan ekspor CSV. Audit tidak menyimpan password, token OAuth, secret, pilihan individual, atau korelasi identitas dan ballot.

### 12.7 Batasan

- Domain email membuktikan kecocokan pada kebijakan aplikasi, bukan keanggotaan KMK. Validator yang menentukan kelayakan berdasarkan prosedur KMK.
- Akses administrator database berprivilege dapat lebih luas daripada akses Admin aplikasi. Pemisahan tabel bukan jaminan anonimitas absolut terhadap pemilik infrastruktur.
- Sebelum pemilu nyata diperlukan review keamanan, pengujian serangan dasar, dan keputusan organisasi mengenai tingkat jaminan kerahasiaan yang dituntut.

---

## 13. Supabase Realtime

- Supabase PostgreSQL tetap menjadi sumber kebenaran.
- Supabase Realtime memperbarui daftar Validator saat partisipan baru tercatat atau status validasi berubah.
- Tidak ada antrean FIFO dan tidak ada status online/presence sebagai indikator kehadiran.
- Tidak ada timestamp login yang dikirim sebagai bagian data partisipan.
- Dashboard tidak dapat menerima payload yang mengandung pilihan kandidat individual.
- Tabel yang dipakai untuk Postgres Changes/Broadcast harus dikonfigurasi secara eksplisit.
- RLS/otorisasi harus diuji untuk setiap subscription; tidak semua record boleh dikirim kepada semua client.
- Saat koneksi putus, UI menunjukkan status koneksi dan menyediakan refresh/refetch saat koneksi kembali.
- Realtime tidak memberi hak validasi otomatis dan tidak dapat menggantikan pengecekan ulang pada server.
- Perubahan hak Validator harus diperhitungkan terhadap koneksi yang sudah terbuka dan masa berlaku token; jangan mengandalkan cache role tanpa batas.

---

## 14. Cron/Heartbeat dan Batas Paket Gratis

### 14.1 Tujuan

Cron/heartbeat hanya merupakan upaya untuk mengurangi risiko proyek Supabase Free dijeda karena tidak aktif. Cron tidak digunakan untuk membuka, menutup, mengunci, atau menjadwalkan pemilu.

### 14.2 Persyaratan

- Heartbeat hanya melakukan operasi kesehatan ringan yang aman dan tidak mengubah data pemilu.
- Heartbeat tidak menyentuh `elections.status`, kandidat, partisipan, validasi, atau ballot.
- Penggunaan scheduler eksternal seperti GitHub Actions dapat dievaluasi jika diperlukan.
- Heartbeat adalah best effort, bukan jaminan uptime dan tidak menjamin proyek Free tidak akan dijeda.
- Kondisi proyek, kuota Realtime, koneksi, dan status layanan harus diuji kembali sebelum periode pemilu.

### 14.3 Di Luar Cakupan

- Penjadwalan otomatis pembukaan/penutupan pemilu.
- Membuat periode secara otomatis.
- Mengunci periode secara otomatis.
- Menjamin ketersediaan tanpa intervensi.

---

## 15. Kebutuhan Nonfungsional

### 15.1 Konsistensi Data

- Operasi kritis memiliki constraint database, bukan validasi frontend saja.
- Transaksi voting bersifat atomik.
- Pemilihan antarperiode terisolasi berdasarkan `election_id`.
- Operasi concurrent diuji.

### 15.2 Kinerja

- Daftar partisipan mendukung pagination dan pencarian server-side agar tidak harus memuat seluruh record sekaligus.
- Dashboard memakai query/indeks yang sesuai untuk filter periode, status, email, dan NIM.
- Realtime hanya digunakan untuk perubahan yang diperlukan dan tidak melakukan subscription ke tabel yang tidak relevan.
- Target kapasitas dan performa konkret ditetapkan setelah estimasi jumlah anggota dan simulasi beban; tidak diasumsikan dari kuota paket Free saja.

### 15.3 Kegunaan

- UI responsif untuk laptop dan perangkat mobile.
- Status pemilih dijelaskan menggunakan bahasa sederhana.
- Tombol submit suara meminta konfirmasi sebelum pemrosesan final.
- Setelah submit sukses, UI menampilkan hasil status yang bersumber dari database.
- Pesan error tidak mengungkap secret, query SQL, token, atau detail internal.

### 15.4 Ketersediaan dan Operasional

- Realtime memiliki fallback refresh/refetch.
- Kondisi Supabase Free dapat memengaruhi ketersediaan; proses aktivasi/pemeriksaan sebelum pemilu perlu dilakukan secara manual.
- Backup dan pemulihan penuh belum menjadi fitur versi ini, tetapi harus ditinjau ulang sebelum penggunaan nyata.

### 15.5 Maintainability

- Konfigurasi jabatan/kandidat dinamis tidak memerlukan perubahan source code tiap tahun.
- Perubahan skema disimpan pada migrations.
- Aplikasi berbagi tipe/schema yang benar-benar relevan melalui package bersama bila membantu.
- Setiap aplikasi memiliki README lokal singkat atau petunjuk pengembangan.

---

## 16. Edge Cases

| ID | Kondisi | Respons yang diharapkan |
|---|---|---|
| EC-01 | Email tidak diakhiri `@student.itera.ac.id` | Tolak akses Voting; tidak membuat record partisipan. |
| EC-02 | Format NIM dalam email tidak sesuai sembilan digit | Tolak proses partisipasi dan tampilkan pesan format tidak sesuai. |
| EC-03 | Login pada `DRAFT` | Tidak membuat record partisipan. |
| EC-04 | Login pada `OPEN` pertama kali | Buat satu record partisipan dengan status `PENDING`. |
| EC-05 | Login berulang pada periode sama | Gunakan record yang sama; jangan catat login timestamp atau reset status. |
| EC-06 | Login pada `CLOSED`/`LOCKED` | Tidak ada partisipan baru atau voting; tampilan menjelaskan periode tidak menerima suara. |
| EC-07 | Validator belum menyetujui pengguna | Status tetap `PENDING`; tidak ada status `REJECTED`. |
| EC-08 | Validator menyetujui pengguna | Set `VALIDATED`, `validated_at`, `validated_by`. |
| EC-09 | User sudah `VOTED` | Tidak dapat submit lagi pada periode yang sama. |
| EC-10 | Dua submit suara bersamaan | Maksimal satu transaksi sukses. |
| EC-11 | Koneksi hilang setelah tombol submit | Ambil status database sebelum menawarkan retry. |
| EC-12 | Tidak ada periode `OPEN` | Tidak ada pembuatan partisipan baru. |
| EC-13 | Dua periode mencoba `OPEN` bersamaan | Constraint/transaction mencegah lebih dari satu periode `OPEN`. |
| EC-14 | Perubahan kandidat setelah `OPEN` | Ditolak di server/database dan Storage policy. |
| EC-15 | Perubahan data pada `LOCKED` | Ditolak pada seluruh jalur tulis normal. |
| EC-16 | Kandidat tidak termasuk posisi/periode | Fungsi voting menolak submission. |
| EC-17 | Posisi wajib tidak dipilih | Fungsi voting menolak submission. |
| EC-18 | Akun Validator dinonaktifkan | Akses operasional ditolak; koneksi aktif ditangani sesuai masa berlaku token/refetch. |
| EC-19 | Subscription Realtime tidak menerima event | Refresh/refetch database mendapatkan keadaan terbaru. |
| EC-20 | Admin meminta hasil saat `OPEN` | Hanya statistik partisipasi tersedia; tally per kandidat ditolak. |
| EC-21 | Admin mencoba ekspor pilihan individual | Fitur tersebut tidak tersedia; hanya agregat yang diekspor. |
| EC-22 | Email/akun konflik dengan constraint unik periode | Operasi ditolak aman; tidak membuat record ganda atau merge otomatis. |

---

## 17. Pengujian dan Kriteria Penerimaan

### 17.1 Pengujian Autentikasi

- Email valid dengan format sembilan digit diterima ke pemeriksaan periode.
- Email selain domain yang disyaratkan ditolak untuk Voting.
- Email dengan format NIM tidak valid tidak membuat record partisipan.
- Payload browser yang mengaku memiliki email/NIM orang lain tidak digunakan sebagai sumber identitas.
- Akun Admin/Validator tanpa allowlist aktif ditolak pada aplikasi staf.

### 17.2 Pengujian Periode

- `DRAFT` tidak membuat partisipan.
- `OPEN` membuat/menggunakan satu record per akun/periode.
- Maksimal satu periode `OPEN`.
- `CLOSED` menolak record partisipan baru dan seluruh suara baru.
- `LOCKED` menolak mutasi normal pada tabel terkait.
- Periode baru tidak membaca status validasi/voting periode sebelumnya.

### 17.3 Pengujian Validasi

- Partisipan awalnya `PENDING`.
- Hanya Validator aktif dapat menyetujui.
- Persetujuan menyimpan `validated_at` dan `validated_by`.
- Tidak ada status `REJECTED`.
- Login ulang tidak mereset validasi.
- Validasi tidak dapat dilakukan ketika periode bukan `OPEN`.

### 17.4 Pengujian Voting

- Peserta `PENDING` ditolak oleh fungsi voting.
- Peserta `VALIDATED` dapat memilih tepat satu kandidat pada setiap posisi aktif.
- Posisi wajib yang tidak dipilih membuat fungsi menolak seluruh transaksi.
- Pilihan ke kandidat dari posisi/periode salah ditolak.
- Direct insert dari client ke tabel ballot ditolak.
- Dua request parallel menghasilkan maksimal satu ballot yang sah.
- `voted_at` dan semua pilihan tersimpan bersama secara atomik.
- Kegagalan satu insert membatalkan seluruh transaksi.
- Login ulang setelah memilih tetap menghasilkan status `VOTED`.
- Tidak ada NIM/email/auth user/participant ID pada ballot dan selections.

### 17.5 Pengujian Admin/Storage

- Perubahan posisi/kandidat/foto berhasil pada `DRAFT`.
- Perubahan posisi/kandidat/foto ditolak setelah `OPEN`.
- Pembukaan kedua periode ditolak jika periode lain masih `OPEN`.
- Rekap per kandidat ditolak ketika `OPEN`.
- Rekap agregat tersedia setelah `CLOSED`.
- CSV hasil tidak mengandung identitas pemilih/ballot individual.
- Periode terkunci dapat dibaca dan diekspor oleh Admin sesuai izin, tetapi tidak dimutasi melalui operasi normal.

### 17.6 Pengujian Realtime

- Record partisipan baru terlihat pada dashboard Validator.
- Persetujuan Validator memperbarui status tanpa perlu reload normal.
- Setelah koneksi putus-pulih, refetch menampilkan status yang benar.
- Pengguna non-Validator tidak dapat menerima daftar partisipan melalui subscription.
- Event tidak mengungkap pilihan kandidat.

### 17.7 Gate Rilis

Sistem tidak dinyatakan siap untuk pemilu nyata sebelum semua pengujian kritis autentikasi, otorisasi, double voting, penguncian, dan pemisahan surat suara lulus. Keberhasilan UI saja tidak cukup.

---

## 18. Tahapan Implementasi

### Tahap 0 — Kunci Persyaratan

Keluaran: PRD disepakati; istilah status, lifecycle, aturan posisi, dan akses terdokumentasi.

### Tahap 1 — Setup Monorepo

Keluaran: repository `sora-kmk`, tiga aplikasi dasar, workspace pnpm, lint/typecheck/build awal, `.env.example` aman.

### Tahap 2 — Supabase Auth dan Bootstrap Role

Keluaran: Google OAuth berjalan, aturan domain/email/NIM ditetapkan di server, bootstrap Admin/Main aman, allowlist Validator.

### Tahap 3 — Database dan Migration

Keluaran: tabel `elections`, `staff_access`, `election_participants`, `election_positions`, `candidates`, `ballots`, `ballot_selections`, `audit_logs`; constraints, indeks dan relasi tervalidasi.

### Tahap 4 — RLS, Fungsi Database dan Penguncian

Keluaran: kebijakan akses teruji, fungsi partisipasi/validasi/voting/lifecycle/rekap, constraint satu periode `OPEN`, penguncian yang tidak bergantung pada UI.

### Tahap 5 — Web Admin/Main

Keluaran: membuat periode, mengelola jabatan dan kandidat, upload foto, daftar email Validator, tombol lifecycle manual, statistik partisipasi.

### Tahap 6 — Web Voting

Keluaran: login, ekstraksi NIM, pembuatan/upsert partisipan ketika `OPEN`, tampilan status, surat suara dinamis, konfirmasi, halaman `VOTED`.

### Tahap 7 — Web Validating

Keluaran: login allowlist, daftar partisipan, pencarian/filter, aksi verifikasi, timestamp/verifikator, Realtime dan refetch.

### Tahap 8 — Rekap dan CSV

Keluaran: agregasi hasil setelah `CLOSED`, laporan CSV terpisah, kontrol izin dan audit ekspor.

### Tahap 9 — Pengujian Integrasi/Keamanan

Keluaran: test semua edge cases, request paralel, RLS allow/deny, kebocoran data, perubahan periode, dan Storage.

### Tahap 10 — Staging dan Simulasi

Keluaran: ketiga aplikasi dideploy ke staging, OAuth/URL diuji, simulasi satu pemilu dari `DRAFT` sampai `LOCKED`, termasuk membuat periode berikutnya.

### Tahap 11 — Heartbeat Opsional dan Kesiapan Operasional

Keluaran: heartbeat best-effort diuji jika tetap memakai Supabase Free; checklist aktivasi dan pemeriksaan layanan sebelum pemilu. Backup/restore lengkap masih di luar cakupan pengembangan awal, tetapi harus ditinjau sebelum pemilu nyata.

Urutan ini dapat memiliki pekerjaan paralel setelah skema dan kontrak keamanan selesai, tetapi UI tidak boleh mendahului penetapan aturan database inti.

---

## 19. Risiko dan Hal yang Ditunda

### 19.1 Risiko yang Diketahui

1. **Tanpa DPT:** sistem tidak mempunyai daftar lengkap seluruh anggota sebagai denominator. Admin hanya bisa menghitung akun yang login/tercatat, validasi, dan suara; tidak boleh menyebut rasio itu sebagai turnout seluruh anggota KMK tanpa denominator yang benar.
2. **Kelayakan ditentukan Validator:** sistem mencatat keputusan, tetapi tidak dapat membuktikan secara otomatis apakah orang tersebut anggota KMK. SOP organisasi menentukan pemeriksaan yang dilakukan.
3. **Privasi surat suara:** tidak ada foreign key langsung antara partisipan dan ballot, tetapi administrator berprivilege dapat memiliki akses infrastruktur yang lebih luas. Risiko korelasi waktu/log masih perlu evaluasi.
4. **Supabase Free:** proyek dapat dijeda karena ketidakaktifan atau dibatasi kuota. Heartbeat hanya best-effort, bukan jaminan uptime.
5. **Tidak ada backup produk:** backup/restore belum diimplementasikan pada dashboard. Prosedur backup eksternal perlu diputuskan sebelum pemilu nyata.
6. **Metadata Auth:** Supabase Auth dapat menyimpan metadata penyedia OAuth. Nama diperbolehkan, dan aplikasi tidak menampilkan timestamp login. Kebijakan data harus menyebut perbedaan antara tabel aplikasi dan metadata internal Auth.

### 19.2 Hal yang Sengaja Ditunda

- Detail lengkap format kolom setiap ekspor CSV; kebutuhan awal hanya memisahkan agregat hasil dan data administratif.
- Backup/restore terintegrasi.
- Hardening anonimitas tingkat lanjut terhadap administrator database berprivilege.
- Monitoring eksternal yang lebih lengkap daripada heartbeat best-effort.
- Desain UI visual final dan branding detail.
- Integrasi daftar keanggotaan KMK; tidak termasuk karena keputusan kelayakan diserahkan kepada Validator.

---

## 20. Glosarium

| Istilah | Pengertian |
|---|---|
| SORA KMK | Nama produk sistem e-voting KMK ITERA. |
| `election_id` | Identitas unik satu periode pemilu. |
| DPT | Daftar Pemilih Tetap; tidak digunakan pada versi PRD ini. |
| Partisipan | Pengguna yang telah memiliki satu record pada periode aktif. |
| `PENDING` | Partisipan belum disetujui Validator. |
| `VALIDATED` | Partisipan disetujui Validator dan belum menggunakan hak pilih. |
| `VOTED` | Status tampilan yang diturunkan ketika `voted_at` sudah terisi. |
| `voted_at` | Waktu suara sukses dicatat pada record partisipasi. |
| Ballot | Wadah anonim surat suara pada database. |
| RLS | Row Level Security, pembatasan akses data di PostgreSQL. |
| Supabase Auth | Layanan autentikasi yang digunakan sistem. |
| Supabase Realtime | Layanan untuk memberitahukan perubahan database ke client yang berwenang. |
| Heartbeat | Aktivitas ringan berkala untuk mengurangi risiko proyek Free dianggap tidak aktif. |
| Admin/Main | Satu role pengelola pemilu; tidak dipisah dengan Super Admin. |

---

## 21. Referensi Teknis

Dokumentasi ini mencatat referensi untuk pelaksanaan teknis. Detail konfigurasi harus diperiksa kembali pada saat implementasi karena layanan dan SDK dapat berubah.

1. Supabase — Sign in with Google: https://supabase.com/docs/guides/auth/social-login/auth-google
2. Supabase — Before User Created Hook: https://supabase.com/docs/guides/auth/auth-hooks/before-user-created-hook
3. Supabase — Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security
4. Supabase — Database Functions: https://supabase.com/docs/guides/database/functions
5. Supabase — Subscribing to Database Changes: https://supabase.com/docs/guides/realtime/subscribing-to-database-changes
6. Supabase — Realtime Authorization: https://supabase.com/docs/guides/realtime/authorization
7. Supabase — Storage Access Control: https://supabase.com/docs/guides/storage/security/access-control
8. PostgreSQL — Constraints: https://www.postgresql.org/docs/current/ddl-constraints.html
9. PostgreSQL — Transactions: https://www.postgresql.org/docs/current/tutorial-transactions.html

---

## 22. Riwayat Perubahan

### v1.2 — 12 Oktober 2026

- Menetapkan nama produk kerja **SORA KMK**.
- Memastikan hanya ada tiga aplikasi: Voting, Validating, dan Admin/Main; aplikasi Attending tidak digunakan.
- Menggunakan Supabase Auth sebagai autentikasi utama; tidak memakai NextAuth.js.
- Memastikan tidak ada DPT atau impor DPT.
- Email terverifikasi berakhiran tepat `@student.itera.ac.id` menjadi syarat awal untuk Voting; NIM diekstrak dari sembilan digit setelah titik terakhir sebelum `@`.
- Email menjadi identitas bisnis utama; `auth_user_id` menjadi penghubung identitas autentikasi; nama tampilan boleh disimpan.
- Menghapus pencatatan timestamp login pada tabel aplikasi.
- Mengubah dashboard Validating menjadi daftar partisipan persisten, bukan antrean, dengan filter dan pencarian.
- Menghapus status `REJECTED`; status tampilan hanya `PENDING`, `VALIDATED`, dan `VOTED`. `VOTED` diturunkan dari `voted_at`.
- Menegaskan semua data independen per `election_id` dan tidak ada pengaruh riwayat pemilihan periode sebelumnya.
- Membuat konfigurasi jabatan dan kandidat dinamis; semua posisi wajib dipilih tepat satu kandidat.
- Menetapkan lifecycle manual `DRAFT → OPEN → CLOSED → LOCKED`, maksimal satu periode `OPEN`, dan tidak ada reopen melalui UI normal untuk `CLOSED`/`LOCKED`.
- Menetapkan fungsi database voting sebagai satu-satunya jalur penulisan ballot/selection dan transaksi atomik untuk mencegah suara ganda.
- Menetapkan Admin/Main dapat menambahkan atau menonaktifkan email Validator; Admin/Main pertama di-bootstrap melalui jalur terkontrol.
- Menetapkan Admin hanya melihat statistik partisipasi saat `OPEN`; rekap agregat baru tersedia setelah `CLOSED`.
- Menyediakan ekspor CSV pada tingkat konsep dengan keluaran hasil agregat terpisah dari data administratif.
- Menegaskan keterbatasan anonimitas terhadap administrator berprivilege dan risiko operasional Supabase Free.

---

## 23. Status Persetujuan Dokumen

Dokumen ini merupakan baseline kebutuhan produk untuk memulai desain database, migration SQL, RLS, fungsi database, dan implementasi tiga aplikasi. Nama kolom dan tipe SQL final dapat dirapikan saat desain database, tetapi tidak boleh bertentangan dengan keputusan produk yang dinyatakan di dokumen ini tanpa revisi PRD yang disengaja.

Sebelum sistem digunakan pada pemilu yang sebenarnya, organisasi perlu meninjau kecukupan keamanan, kerahasiaan suara, kesiapan operasional, dan prosedur pemulihan data. Keberhasilan implementasi fungsional tidak dengan sendirinya membuktikan sistem aman untuk pemilu berkonsekuensi tinggi.
