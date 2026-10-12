# PRODUCT REQUIREMENTS DOCUMENT (PRD)

# Sistem E-Voting Pemilu Raya HMIF ITERA

**Versi dokumen:** 1.0 — Draft untuk validasi desain  
**Tanggal:** 12 Oktober 2026  
**Status:** Acuan kebutuhan produk; belum merupakan persetujuan keamanan untuk pemilu produksi  
**Organisasi:** Himpunan Mahasiswa Informatika (HMIF), Institut Teknologi Sumatera (ITERA)

---

## Ringkasan Eksekutif

Sistem E-Voting HMIF ITERA adalah ekosistem pemilu elektronik yang terdiri dari tiga aplikasi web terpisah: **Voting**, **Validating**, dan **Admin**. Ketiganya berada dalam satu repository GitHub berbentuk monorepo dan menggunakan satu proyek Supabase sebagai basis data PostgreSQL, autentikasi, dan layanan Realtime.

Sistem mempertahankan proses inti dari sistem sebelumnya—verifikasi hak pilih dan pemungutan suara untuk Ketua Himpunan (Kahim) serta Senator—tetapi menghapus aplikasi Attending/presensi sebagai tahapan tersendiri. Mahasiswa dapat login dari mana saja menggunakan Google dengan email institusi ITERA yang terverifikasi. Login membuat permintaan validasi yang terlihat oleh Validator. Validator tetap harus memeriksa identitas fisik mahasiswa sebelum memberikan persetujuan. Setelah status tervalidasi, mahasiswa me-refresh halaman Voting dan dapat memilih satu kandidat Kahim serta satu kandidat Senator.

Aplikasi dirancang untuk pemilu multi-periode. Tabel database digunakan bersama dan setiap data pemilu dihubungkan dengan `election_id`, bukan membuat tabel fisik baru setiap tahun. Admin/Main membuat periode baru, mengimpor snapshot DPT, mengelola kandidat, membuka/menutup pemilu secara manual, mengunci periode yang sudah selesai, melihat rekapitulasi, dan mengekspor hasil ke CSV. Penguncian harus ditegakkan pada tingkat database, bukan hanya dengan menyembunyikan tombol pada antarmuka.

Satu prinsip keamanan utama adalah **memisahkan status partisipasi pemilih dari isi surat suara**. Record partisipasi boleh mengetahui bahwa seseorang telah memilih, sedangkan tabel surat suara tidak boleh menyimpan NIM, email, `voter_id`, `election_voter_id`, atau `validation_id` yang secara langsung menghubungkan identitas dengan pilihan. Seluruh pengiriman suara melewati fungsi database tepercaya dan transaksi atomik untuk mencegah double voting.

> **Batasan penting:** pemisahan tabel mengurangi hubungan langsung antara identitas dan pilihan, tetapi tidak dengan sendirinya menjamin anonimitas absolut terhadap administrator database berprivilege. Risiko korelasi waktu, log, dan akses infrastruktur harus dinilai sebelum sistem digunakan untuk pemilu yang membutuhkan jaminan kerahasiaan tingkat tinggi.

---

## Daftar Isi

1. [Latar Belakang dan Masalah](#1-latar-belakang-dan-masalah)
2. [Tujuan Produk](#2-tujuan-produk)
3. [Pengguna, Aktor, dan Hak Akses](#3-pengguna-aktor-dan-hak-akses)
4. [Arsitektur dan Teknologi](#4-arsitektur-dan-teknologi)
5. [Aturan Bersama untuk Periode Pemilu](#5-aturan-bersama-untuk-periode-pemilu)
6. [PRD Web Voting](#6-prd-web-1--voting)
7. [PRD Web Validating](#7-prd-web-2--validating)
8. [PRD Web Admin/Main](#8-prd-web-3--adminmain)
9. [Model Data Konseptual](#9-model-data-konseptual)
10. [Keamanan dan Privasi](#10-keamanan-dan-privasi)
11. [Supabase Realtime dan Antrean](#11-supabase-realtime-dan-antrean)
12. [Cron/Heartbeat untuk Proyek Free](#12-cronheartbeat-untuk-proyek-free)
13. [Kebutuhan Nonfungsional](#13-kebutuhan-nonfungsional)
14. [Pengujian dan QA](#14-pengujian-dan-qa)
15. [Rencana Implementasi Bertahap](#15-rencana-implementasi-bertahap)
16. [Risiko dan Keputusan Terbuka](#16-risiko-batasan-dan-keputusan-yang-masih-perlu-ditetapkan)
17. [Glosarium](#17-glosarium)
18. [Referensi Teknis](#18-referensi-teknis)
19. [Persetujuan Dokumen](#19-persetujuan-dokumen)

---

## 1. Latar Belakang dan Masalah

Sistem sebelumnya mendeskripsikan tiga modul web—Attending, Validating, dan Voting—yang menggunakan MongoDB/Mongoose. Pengembangan baru akan memakai Supabase PostgreSQL serta menambahkan kemampuan penggunaan lintas tahun ajaran dan penguncian data historis.

Kebutuhan utama yang hendak diselesaikan:

1. Menyediakan alur login, verifikasi identitas fisik, dan pemungutan suara digital yang terintegrasi.
2. Memastikan hanya mahasiswa yang memenuhi syarat pada Daftar Pemilih Tetap (DPT) periode tertentu yang dapat memilih.
3. Memungkinkan Validator melihat permintaan verifikasi tanpa perlu polling manual terus-menerus, dengan Supabase Realtime sebagai bantuan pembaruan antarmuka.
4. Mencegah validasi ganda dan double voting, termasuk ketika permintaan datang bersamaan.
5. Menjaga data periode lama tetap tersedia dan tidak dapat diubah melalui operasi normal setelah dikunci.
6. Menyediakan pengelolaan periode, kandidat, DPT, rekapitulasi, dan ekspor CSV melalui Admin/Main.
7. Menghindari ketergantungan pada Firebase atau database Realtime terpisah dengan memakai Supabase sebagai sumber data utama.

## 2. Tujuan Produk

### 2.1 Tujuan

- Menyediakan tiga aplikasi web terpisah: Voting, Validating, dan Admin.
- Memastikan kelayakan pemilih diverifikasi berdasarkan autentikasi Google, domain email institusi, snapshot DPT, dan persetujuan Validator.
- Membatasi setiap pemilih menjadi satu surat suara per periode, berisi satu pilihan Kahim dan satu pilihan Senator.
- Memisahkan record partisipasi dari record isi surat suara.
- Mendukung beberapa periode pemilu pada skema database yang sama.
- Menyediakan lifecycle periode yang dikendalikan Admin/Main: `DRAFT`, `OPEN`, `CLOSED`, dan `LOCKED`.
- Menyediakan rekapitulasi dan ekspor CSV tanpa mengungkap pasangan identitas-pilihan.
- Memastikan akses data diatur lewat server, grant SQL, RLS, constraint, dan fungsi database yang diperlukan.

### 2.2 Indikator keberhasilan awal

Target berikut merupakan sasaran awal yang harus dikonfirmasi melalui pengujian, bukan jaminan performa sebelum load testing.

- Tidak ada pemilih yang berhasil mencatat lebih dari satu suara sah dalam satu periode.
- Tidak ada pemilih di luar DPT periode aktif yang bisa mendapatkan akses pemungutan suara.
- Permintaan validasi yang baru muncul di dashboard Validator secara realtime pada koneksi normal; target awal p95 maksimal 5 detik setelah commit.
- Setiap pemilu menghasilkan rekapitulasi suara yang dapat dihitung ulang dari record surat suara.
- Data periode berstatus `LOCKED` tidak dapat diubah melalui jalur aplikasi normal.
- Impor DPT menampilkan ringkasan keberhasilan/kegagalan dan tidak menyisakan impor parsial ketika validasi atau transaksi gagal.
- CSV hasil hanya memuat agregat per kandidat dan tidak mengungkap pilihan individu.

### 2.3 Bukan tujuan versi awal

- Membuat aplikasi Attending/presensi terpisah.
- Membuat tabel PostgreSQL fisik baru untuk setiap tahun ajaran.
- Menggunakan Firebase Realtime Database.
- Menjadwalkan pembukaan/penutupan pemilu otomatis melalui Cron.
- Menampilkan hasil sementara kepada pemilih selama pemilihan berlangsung.
- Membuat fitur backup/restore terintegrasi dalam Admin pada tahap ini.
- Menjamin anonimitas absolut terhadap administrator infrastruktur berprivilege tanpa desain protokol khusus dan penilaian independen.
- Menyediakan aplikasi mobile native.

---

## 3. Pengguna, Aktor, dan Hak Akses

### 3.1 Voter (Mahasiswa Pemilih)

Mahasiswa dengan email Google terverifikasi yang memenuhi domain institusi dan memiliki data yang cocok pada snapshot DPT periode aktif. Voter dapat melihat status hak pilihnya, meminta validasi melalui login, melihat kandidat, dan mengirim satu surat suara jika sudah tervalidasi.

### 3.2 Validator

Panitia yang akunnya telah disiapkan secara administratif dan memiliki role `VALIDATOR` aktif. Validator dapat melihat antrean permintaan validasi yang diizinkan, memeriksa identitas fisik mahasiswa, melihat data minimum yang diperlukan untuk mencocokkan DPT, serta menyetujui atau menolak validasi. Validator tidak boleh mengelola kandidat, mengunci periode, melihat isi surat suara individual, atau mengekspor DPT penuh kecuali izin itu secara eksplisit diberikan pada versi berikutnya.

### 3.3 Admin/Main

Satu role gabungan yang menggantikan pemisahan Admin dan Super Admin. Akun role `ADMIN`/`MAIN` dibuat atau diotorisasi secara administratif—tidak melalui pendaftaran publik. Role ini dapat membuat periode, mengimpor DPT, mengelola kandidat dan akun panitia, mengubah status periode secara manual, melihat rekapitulasi agregat, serta mengekspor CSV. Admin/Main tidak memiliki fungsi untuk mencari pilihan kandidat berdasarkan identitas pemilih.

> Nama label UI dapat menggunakan “Admin/Main”; nilai role database yang disarankan adalah `ADMIN`. Hindari dua nama role berbeda yang memiliki izin sama.

### 3.4 Pengunjung tanpa login

Hanya dapat melihat halaman informasi umum atau pesan akses. Tidak dapat melihat DPT, antrean validasi, status partisipasi, surat suara, atau halaman Admin.

---

## 4. Arsitektur dan Teknologi

### 4.1 Repository dan struktur direktori

Satu monorepo GitHub bernama usulan `hmif-e-voting`.

```text
hmif-e-voting/
├── apps/
│   ├── voting/                 # Port lokal 3010
│   ├── validating/             # Port lokal 3020
│   └── admin/                  # Port lokal usulan 3030
├── packages/
│   └── shared/                 # Tipe/validasi lintas aplikasi, bila diperlukan
├── supabase/
│   ├── migrations/             # Skema dan perubahan database
│   ├── seed.sql                # Data awal nonrahasia untuk development
│   └── tests/                  # Pengujian kebijakan dan fungsi database
├── docs/
│   ├── PRD.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE.md
│   └── SECURITY.md
├── .github/workflows/
├── .env.example
├── package.json
├── pnpm-workspace.yaml
├── pnpm-lock.yaml
└── README.md
```

Setiap folder di `apps/` adalah aplikasi Next.js mandiri dengan konfigurasi build dan deployment masing-masing. Satu repository tidak berarti ketiga aplikasi harus di-deploy sebagai satu website.

### 4.2 Baseline teknologi

- Next.js App Router (baseline dari rancangan awal: Next.js 15; versi patch dan status dukungan wajib diperiksa kembali saat implementasi).
- TypeScript.
- Tailwind CSS.
- Supabase PostgreSQL sebagai database utama.
- Supabase Auth untuk autentikasi.
- Google OAuth untuk login Voter.
- Supabase Realtime (Postgres Changes atau mekanisme yang sesuai) untuk antrean validasi.
- Supabase Storage, bila diperlukan, untuk foto kandidat.
- Zod untuk validasi input server/client.
- pnpm workspaces untuk mengelola monorepo.
- GitHub Actions untuk lint, test, dan pemeriksaan build.

### 4.3 Prinsip arsitektur

1. PostgreSQL adalah sumber kebenaran; status penting tidak hanya disimpan di state browser.
2. Validasi kelayakan dan pengiriman suara dilakukan di sisi server/database.
3. Semua data pemilu memiliki identitas periode `election_id`.
4. Semua tabel yang terekspos ke API harus memiliki grant dan kebijakan RLS yang sesuai.
5. Secret/service-role key tidak boleh berada pada kode browser atau environment variable berprefix publik.
6. Realtime hanya memperbarui antarmuka; bukan pengganti validasi server atau pemeriksaan hak akses.
7. Perubahan skema harus dilakukan melalui migration yang dapat diulang dan ditinjau.

---

## 5. Aturan Bersama untuk Periode Pemilu

### 5.1 Model periode

Setiap pemilu dibuat sebagai satu record di tabel `elections` dan memiliki `election_id` unik. Kolom minimum yang disarankan:

- `id` (UUID).
- `academic_year` (misalnya `2026/2027`).
- `name` atau label periode.
- `status`: `DRAFT`, `OPEN`, `CLOSED`, `LOCKED`.
- `created_at`, `created_by`.
- `opened_at`, `opened_by` (opsional tetapi berguna untuk audit).
- `closed_at`, `closed_by`.
- `locked_at`, `locked_by`.
- `lock_reason` atau catatan finalisasi.
- Waktu mulai/akhir terencana tidak diwajibkan untuk mengendalikan pemilu, karena pembukaan dan penutupan dilakukan manual. Waktu terencana dapat ditambahkan sebagai metadata bila dibutuhkan, tetapi Cron tidak boleh mengubah status periode.

### 5.2 Transisi status

Transisi normal:

```text
DRAFT ──Admin membuka──> OPEN ──Admin menutup──> CLOSED ──Admin mengunci──> LOCKED
```

Aturan:

- `DRAFT`: konfigurasi DPT dan kandidat dapat dikelola.
- `OPEN`: pemilih yang memenuhi syarat dapat memberikan suara; perubahan DPT/kandidat dibatasi untuk mencegah perubahan hasil ketika voting berjalan.
- `CLOSED`: suara baru ditolak; Admin dapat memeriksa rekapitulasi dan menyelesaikan rekonsiliasi.
- `LOCKED`: periode final; operasi tulis normal pada data periode ditolak di tingkat database.
- Admin dapat membuka kembali periode `CLOSED` hanya melalui aksi khusus dengan konfirmasi dan alasan yang tercatat. Periode `LOCKED` tidak dapat dibuka kembali melalui UI normal.
- Tidak boleh ada lebih dari satu periode `OPEN` kecuali keputusan produk secara eksplisit mengizinkan lebih dari satu. Default versi awal: maksimal satu periode `OPEN` secara global.
- Semua perubahan status dilakukan melalui fungsi atau jalur server berprivilege yang memeriksa transisi yang sah dan menulis audit log.

### 5.3 Penguncian bukan SQL table lock

“Lock periode” berarti penguncian logis untuk seluruh record yang berhubungan dengan `election_id` tersebut. Ini berbeda dari perintah SQL `LOCK TABLE` yang hanya mengunci akses selama transaksi. Database harus mencegah `INSERT`, `UPDATE`, atau `DELETE` pada data historis periode terkunci, kecuali pencatatan audit append-only yang memang diizinkan dan tidak mengubah hasil/data pemilu.

### 5.4 Periode tahunan

Tidak dibuat tabel fisik baru setiap tahun. Admin membuat record `elections` baru dan mengimpor DPT baru. Struktur tabel yang sama digunakan kembali; `election_id` memisahkan data. Data DPT per periode merupakan snapshot, sehingga perubahan status mahasiswa di masa mendatang tidak mengubah kelayakan historis pada pemilu sebelumnya.

---

# 6. PRD WEB 1 — VOTING

**Direktori:** `apps/voting/`  
**Port lokal:** `3010`  
**Aktor utama:** Voter/mahasiswa  
**Tujuan:** Memberikan alur login, pengecekan kelayakan, pemungutan suara Kahim dan Senator, serta status partisipasi.

## 6.1 Sasaran pengguna

Mahasiswa yang terdaftar dalam DPT periode aktif dan memiliki akun Google institusi ITERA terverifikasi. Mahasiswa dapat login dari lokasi mana pun; login tidak membuktikan bahwa ia sudah datang ke TPS dan tidak langsung memberikan hak voting.

## 6.2 Fitur dan kebutuhan fungsional

### VOT-FR-01 — Login Google

- Halaman awal menampilkan tombol “Masuk dengan akun Google ITERA”.
- Autentikasi menggunakan Supabase Auth dengan provider Google OAuth.
- Sistem hanya menerima email yang telah diverifikasi dan domain tepat `student.itera.ac.id` (akhiran email yang valid adalah `@student.itera.ac.id`).
- Validasi domain dilakukan pada server dari identitas sesi terverifikasi, bukan hanya dari input email atau state browser.
- NIM tidak boleh dianggap sah hanya karena diekstrak di sisi browser dari bagian email. Sistem harus mencocokkan identitas akun dengan snapshot DPT periode yang aktif. Default yang disarankan: DPT memuat email institusi sehingga pemetaan dilakukan melalui email yang cocok; bila format data sumber tidak menyediakan email, metode pemetaan harus disepakati sebelum implementasi.
- Akun dengan domain salah, email belum terverifikasi, akun tidak cocok dengan DPT, atau sesi invalid tidak memperoleh akses voting.

**Kriteria penerimaan:** akun Google dengan email terverifikasi dan cocok DPT dapat melewati login; Gmail pribadi/domain lain, email tidak terverifikasi, dan akun tidak ada pada DPT ditolak.

### VOT-FR-02 — Pemilihan periode yang aktif

- Sistem menentukan periode berdasarkan status database, bukan variabel lokal atau konfigurasi publik `SERVER_ACTIVE`.
- Default hanya ada satu periode dengan status `OPEN`.
- Jika tidak ada periode `OPEN`, sistem menampilkan bahwa pemilu belum dibuka atau sudah ditutup.
- Seluruh query kelayakan, kandidat, validasi, partisipasi, dan voting harus menggunakan `election_id` yang sama.

### VOT-FR-03 — Gate kelayakan pemilih

Sebelum bilik suara dapat digunakan, backend wajib memeriksa:

1. Sesi Supabase Auth valid.
2. Email terverifikasi dan domain benar.
3. Identitas cocok dengan snapshot DPT pada periode `OPEN`.
4. Status kelayakan DPT adalah `ACTIVE`.
5. Permintaan validasi periode aktif sudah disetujui.
6. `has_voted` masih `false`.
7. Periode tetap `OPEN` ketika transaksi voting dijalankan.

Menyembunyikan tombol di frontend bukan kontrol keamanan yang memadai. Semua kondisi diperiksa kembali di server/database pada saat suara dikirim.

### VOT-FR-04 — Antrean validasi dari sisi pemilih

- Setelah login yang lolos pemeriksaan domain dan DPT, sistem membuat atau memastikan satu permintaan validasi untuk pemilih dan periode tersebut.
- Permintaan dibuat secara idempotent: login berulang tidak membuat antrean duplikat.
- Status awal `PENDING`.
- Status yang mungkin ditampilkan: `MENUNGGU VERIFIKASI`, `TERVALIDASI`, `VALIDASI DITOLAK`, `SUDAH MEMILIH`, atau status pemilu `DITUTUP`.
- Jika belum tervalidasi, tampilkan informasi agar mahasiswa meminta pemeriksaan fisik kepada panitia. Tombol refresh tersedia.
- Setelah Validator menyetujui, mahasiswa dapat menekan refresh untuk mengambil status terbaru. Versi awal tidak mewajibkan Realtime pada halaman pemilih.

### VOT-FR-05 — Profil pemilih

Menampilkan informasi terbatas yang diperlukan:

- Nama mahasiswa dari snapshot DPT.
- NIM.
- Email institusi.
- Avatar Google jika tersedia dan telah diizinkan.
- Status verifikasi dan status penggunaan hak suara.

Identitas di UI tidak boleh dianggap sebagai sumber kebenaran bagi endpoint voting. Data penting diambil dari sesi dan database.

### VOT-FR-06 — Informasi kandidat

- Menampilkan kandidat Kahim dan kandidat Senator untuk periode aktif.
- Informasi kandidat dapat berisi foto, nomor urut, nama, visi, misi, dan program kerja.
- Konten kandidat dibaca dari data periode aktif; tidak boleh mencampur kandidat dari periode lain.
- Tombol visi/misi memiliki label dan state yang konsisten, misalnya “Lihat Visi & Misi” dan “Sembunyikan Visi & Misi”.
- Pilihan suara hanya bisa dilakukan setelah semua gate kelayakan terpenuhi.
- Kandidat yang bukan bagian dari periode aktif tidak dapat menjadi pilihan melalui manipulasi request.

### VOT-FR-07 — Pemilihan Kahim dan Senator

- Voter harus memilih tepat satu kandidat Kahim dan tepat satu kandidat Senator.
- Tombol kandidat berubah dari “Pilih” menjadi “Dipilih” setelah dipilih.
- Voter dapat mengganti pilihan sebelum konfirmasi final.
- Submit dinonaktifkan bila salah satu pilihan belum dipilih.
- Sistem menampilkan ringkasan dua pilihan sebelum konfirmasi akhir.
- Dialog konfirmasi menyatakan bahwa pilihan akan dikirim dan tidak dapat diubah setelah berhasil dicatat.
- Setelah konfirmasi, backend memvalidasi ulang kandidat, periode, validasi, dan status `has_voted`.

### VOT-FR-08 — Penyimpanan surat suara yang memisahkan identitas

- Isi pilihan disimpan pada tabel `ballots`.
- `ballots` tidak boleh menyimpan `nim`, email, `auth_user_id`, `voter_id`, `election_voter_id`, `validation_request_id`, atau `validation_id` yang secara langsung menghubungkan pilihan ke identitas.
- Tabel `voter_participation` menyimpan status pemakaian hak suara, misalnya `has_voted`.
- Seluruh penyimpanan ballot dan perubahan status partisipasi dilakukan melalui satu transaksi database tepercaya.
- Fungsi voting harus mengunci record partisipasi pemilih, memeriksa `has_voted = false`, memvalidasi periode `OPEN`, memasukkan ballot, lalu menandai partisipasi sebagai sudah memilih. Apabila operasi gagal, seluruh transaksi dibatalkan.
- Permintaan paralel tidak boleh membuat dua ballot untuk satu pemilih pada periode yang sama.
- UUID ballot harus acak dan tidak boleh menggunakan format ID yang secara eksplisit mengodekan waktu pemungutan suara.
- Hindari timestamp individual berpresisi tinggi pada ballot jika tidak dibutuhkan. Audit, telemetri, atau log aplikasi tidak boleh mengikat identitas pemilih dengan ID ballot atau pilihan kandidat.
- Pilihan kandidat tidak dicatat ke log biasa atau audit log yang memuat identitas pemilih.

**Catatan keamanan:** desain ini memisahkan identitas dan pilihan di level aplikasi/database. Karena operasi dilakukan di database yang sama, administrator infrastruktur berprivilege mungkin masih dapat melakukan korelasi dari metadata tertentu. PRD tidak mengklaim anonimitas absolut terhadap administrator database.

### VOT-FR-09 — Status sesudah memilih

- Setelah transaksi berhasil, UI menampilkan pesan terima kasih dan status “Sudah Memilih”.
- Status dibaca ulang dari backend/database, bukan hanya dari state lokal atau localStorage.
- Membuka ulang halaman atau login kembali tidak membuka bilik suara lagi.
- Mengirim ulang request voting harus ditolak oleh fungsi database.
- Halaman setelah memilih tidak menampilkan pilihan individual yang telah dikirim sebagai data yang dapat diambil kembali.

### VOT-FR-10 — Hasil pemilu

- Voting tidak menampilkan hasil real-time atau jumlah suara selama pemilu berjalan pada versi awal.
- Pengumuman hasil dan ekspor hasil dilakukan melalui Admin setelah proses pemungutan suara ditutup, kecuali kebijakan HMIF nantinya menentukan lain.

## 6.3 Edge cases dan pesan kesalahan Voting

| Kondisi | Perilaku yang diharapkan |
|---|---|
| Email bukan `@student.itera.ac.id` | Tolak akses dan tampilkan pesan akun institusi diperlukan. |
| Email belum terverifikasi | Tolak akses sampai identitas dapat diverifikasi. |
| Email tidak cocok dengan DPT | Tampilkan bahwa akun tidak terdaftar pada DPT periode ini. |
| Status DPT bukan `ACTIVE` | Tolak voting dan tampilkan status kelayakan yang sesuai tanpa membocorkan data sensitif tambahan. |
| Belum tervalidasi | Tampilkan status menunggu dan instruksi ke meja Validator. |
| Validasi ditolak | Tampilkan bahwa verifikasi belum disetujui; minta mahasiswa menemui panitia. |
| Periode tidak `OPEN` | Tolak submit di UI dan backend. |
| Pilihan Kahim/Senator belum lengkap | Tahan submit dan tandai pilihan yang belum dipilih. |
| Dua submit bersamaan | Maksimal satu transaksi berhasil; transaksi lain menerima status sudah memilih. |
| Koneksi terputus saat submit | Jangan menampilkan sukses tanpa konfirmasi database. Saat reload, periksa status partisipasi sebelum mencoba ulang. |
| Kandidat berubah atau tidak valid | Tolak request dan minta UI memuat ulang data kandidat. |
| Pengguna membuka tab kedua | Semua tab tetap tunduk pada status database; submit kedua ditolak bila sudah memilih. |

## 6.4 Kriteria penerimaan Voting

- [ ] Google OAuth bekerja pada URL development dan production yang diizinkan.
- [ ] Domain serta status email diverifikasi di server.
- [ ] Email/NIM harus cocok dengan snapshot DPT periode aktif.
- [ ] Pengguna yang belum tervalidasi tidak dapat mengirim ballot melalui UI maupun request langsung.
- [ ] Pilihan harus tepat satu Kahim dan satu Senator.
- [ ] Ballot tidak memiliki kolom identitas langsung.
- [ ] Dua request bersamaan tidak dapat menghasilkan suara ganda.
- [ ] Setelah berhasil, status “Sudah Memilih” tetap benar setelah reload/login ulang.
- [ ] Periode tertutup/terkunci menolak submit.
- [ ] Tidak ada pilihan kandidat individual yang masuk ke log aplikasi bersama identitas pemilih.

---

# 7. PRD WEB 2 — VALIDATING

**Direktori:** `apps/validating/`  
**Port lokal:** `3020`  
**Aktor utama:** Validator  
**Tujuan:** Menyediakan antrean mahasiswa yang telah login dan memproses verifikasi identitas fisik serta kelayakan pemilih sebelum memberi akses voting.

## 7.1 Prinsip operasional

- Tidak ada aplikasi Attending pada versi ini.
- Mahasiswa boleh login dari mana saja dan kapan saja ketika sistem tersedia.
- Login hanya membuat permintaan validasi; login tidak membuktikan kehadiran fisik dan tidak langsung memberi hak memilih.
- Validator memeriksa identitas fisik, misalnya KTM atau identitas yang ditetapkan panitia, serta mencocokkan nama/NIM dengan data yang tampil.
- Hanya Validator dengan akun aktif dan role yang benar yang dapat memproses antrean.

## 7.2 Fitur dan kebutuhan fungsional

### VAL-FR-01 — Autentikasi dan otorisasi Validator

- Validator masuk menggunakan akun yang telah disiapkan Admin/Main.
- Tidak ada pendaftaran akun Validator publik.
- Sistem memeriksa sesi valid, role `VALIDATOR`, dan status akun aktif pada server.
- Panitia yang tidak aktif atau tidak memiliki role Validator ditolak meskipun memiliki sesi login yang valid.
- Sesi panitia memiliki masa berlaku dan dapat diakhiri melalui logout. Batas timeout rinci ditetapkan pada tahap implementasi.

### VAL-FR-02 — Dashboard antrean validasi real-time

- Menampilkan permintaan validasi `PENDING` dari periode yang sedang `OPEN`.
- Daftar diperbarui melalui Supabase Realtime setelah perubahan database yang diizinkan.
- Informasi minimum yang ditampilkan: nama, NIM, email institusi, status DPT, waktu permintaan, dan status antrean.
- Validator hanya boleh membaca kolom yang diperlukan untuk verifikasi.
- Data surat suara, kandidat yang dipilih, atau ballot ID tidak pernah ditampilkan.
- Jika koneksi realtime putus dan pulih, dashboard melakukan refetch dari database untuk menyinkronkan status terbaru.
- Sediakan tombol refresh manual sebagai fallback.
- Jangan menampilkan antrean dari periode lain secara tidak sengaja.

### VAL-FR-03 — Pencarian dan pemeriksaan pemilih

- Validator dapat membuka detail minimum dari permintaan yang dipilih.
- Sistem menampilkan data snapshot DPT dan status kelayakan periode tersebut.
- Hanya pemilih dengan status `ACTIVE` pada snapshot DPT yang dapat disetujui.
- Status `INACTIVE`, `GRADUATED`, tidak ada di DPT, atau data identitas yang tidak cocok menyebabkan validasi ditolak.
- Validator wajib mencocokkan mahasiswa yang hadir secara fisik dengan informasi di layar sebelum menyetujui.
- Sistem tidak boleh menganggap keberadaan request login sebagai bukti identitas fisik.

### VAL-FR-04 — Menyetujui validasi

- Validator menekan aksi “Setujui Validasi” setelah pemeriksaan fisik.
- Server memeriksa role, status periode, status DPT, request, dan bahwa permintaan belum diproses.
- Sistem mengubah status permintaan menjadi `VALIDATED`, mencatat Validator dan waktu keputusan.
- Status validasi hanya bisa ditulis oleh fungsi/endpoint yang berwenang; pemilih tidak dapat mengubah status melalui browser atau API langsung.
- Constraint database menjamin satu status validasi efektif per pemilih per periode.
- Setelah berhasil, antrean dan status ditampilkan sebagai telah tervalidasi.

### VAL-FR-05 — Menolak validasi

- Validator dapat menolak permintaan ketika identitas atau kelayakan tidak cocok.
- Penolakan memerlukan alasan terpilih atau catatan singkat agar keputusan dapat diaudit. Hindari memasukkan data sensitif yang tidak perlu.
- Status menjadi `REJECTED`; pemilih tidak bisa voting.
- Mekanisme pengajuan ulang harus mencegah spam. Rekomendasi awal: hanya Validator/Admin yang dapat mengembalikan permintaan ke `PENDING` setelah pemeriksaan dan alasan dicatat.

### VAL-FR-06 — Mencegah validasi ganda

- Login ulang tidak membuat antrean ganda untuk pemilih dan periode yang sama.
- Dua Validator yang membuka request sama tidak boleh keduanya menyelesaikan perubahan yang bertentangan tanpa deteksi konflik.
- Endpoint memeriksa status terbaru dalam transaksi sebelum menulis keputusan.
- Constraint unik pada pemilih-periode menjadi pertahanan di database, bukan hanya logika UI.

### VAL-FR-07 — Audit aktivitas Validator

Audit log mencatat tindakan administratif validasi yang relevan, seperti:

- Validator yang memproses request.
- Periode pemilu.
- Aksi `VALIDATE_VOTER` atau `REJECT_VALIDATION`.
- Waktu tindakan.
- ID request terkait.
- Alasan penolakan bila ada.

Audit log tidak boleh berisi pilihan kandidat atau ballot ID. Akses untuk membaca atau mengekspor audit log dibatasi sesuai role.

## 7.3 Edge cases dan pesan kesalahan Validating

| Kondisi | Perilaku yang diharapkan |
|---|---|
| Tidak ada permintaan baru | Tampilkan keadaan kosong dan opsi refresh. |
| Request dari periode lama | Tidak dapat disetujui untuk periode baru. |
| DPT tidak ditemukan | Tolak validasi dan catat alasan. |
| Status DPT `INACTIVE`/`GRADUATED` | Tolak validasi. |
| Mahasiswa belum hadir secara fisik | Jangan setujui hanya berdasarkan data login. |
| Request sudah divalidasi oleh Validator lain | Tampilkan status terbaru dan cegah double action. |
| Request sudah ditolak | Voting tetap terkunci; pengajuan ulang mengikuti prosedur berwenang. |
| Periode berubah menjadi `CLOSED` atau `LOCKED` | Tidak menerima keputusan validasi baru, kecuali operasi baca yang diizinkan. |
| Realtime terputus | Tampilkan indikator koneksi dan sediakan refresh/refetch. |
| Sesi panitia habis | Arahkan kembali ke login tanpa mengirim tindakan tak terautentikasi. |
| Hak akses dicabut ketika dashboard terbuka | Operasi berikutnya ditolak di server dan sesi diarahkan keluar/refresh. |

## 7.4 Kriteria penerimaan Validating

- [ ] Hanya Validator aktif yang bisa membuka dashboard dan memproses request.
- [ ] Request login muncul di antrean tanpa refresh manual pada koneksi normal.
- [ ] Request tidak duplikat akibat login berulang.
- [ ] Validator melihat data minimum yang cukup untuk mencocokkan identitas fisik.
- [ ] Status DPT yang tidak memenuhi syarat tidak bisa disetujui.
- [ ] Keputusan validasi dicatat dengan pelaku dan waktu.
- [ ] Request yang telah diproses tidak dapat disetujui dua kali.
- [ ] Sesi/Reatime terputus tidak menyebabkan data usang dianggap otoritatif.
- [ ] Tidak ada akses ke isi surat suara atau pilihan kandidat individual.

---

# 8. PRD WEB 3 — ADMIN/MAIN

**Direktori:** `apps/admin/`  
**Port lokal:** `3030` (usulan)  
**Aktor utama:** Admin/Main  
**Tujuan:** Mengelola seluruh siklus hidup periode pemilu, DPT, kandidat, akun panitia, status periode, rekapitulasi, dan ekspor CSV.

## 8.1 Autentikasi dan otorisasi Admin/Main

- Akun Admin/Main harus dibuat atau diotorisasi secara administratif.
- Tidak ada pendaftaran publik.
- Role database yang disarankan: `ADMIN`; label UI: “Admin/Main”.
- Sistem mengecek status akun dan role pada server untuk setiap operasi sensitif.
- Role admin tidak boleh ditentukan hanya dari email, query parameter, localStorage, atau state frontend.
- Seluruh tindakan Admin/Main penting harus memiliki audit log.

## 8.2 Manajemen periode

### ADM-FR-01 — Membuat periode

- Admin membuat periode baru dengan tahun ajaran/label yang unik.
- Periode baru berstatus `DRAFT`.
- Sistem mencegah dua record untuk periode akademik yang sama bila kebijakan satu record-per-tahun diterapkan.
- Periode baru memulai data DPT, kandidat, antrean validasi, partisipasi, ballot, dan hasil dari keadaan kosong.
- Data historis tidak disalin secara otomatis dari periode sebelumnya kecuali ada proses impor/penyalinan konfigurasi yang eksplisit dan ditinjau.

### ADM-FR-02 — Membuka pemilu

Sebelum membuka periode, sistem memeriksa:

- DPT telah diimpor dan valid.
- Minimal ada satu kandidat aktif Kahim dan satu kandidat aktif Senator; jumlah minimum per kategori dapat ditetapkan KPU HMIF.
- Tidak ada kesalahan konfigurasi kritis.
- Tidak ada periode lain yang sedang `OPEN`.
- Periode belum `LOCKED`.

Admin harus mengonfirmasi pembukaan. Perubahan status dan pelaku dicatat.

### ADM-FR-03 — Menutup pemilu

- Admin menutup pemilu secara manual.
- Setelah status `CLOSED`, transaksi voting baru ditolak oleh database walaupun halaman Voting masih terbuka di browser.
- Admin masih dapat membaca ringkasan dan memeriksa hasil.
- Admin boleh membuka kembali periode `CLOSED` hanya melalui aksi khusus yang meminta alasan dan dicatat di audit log.

### ADM-FR-04 — Mengunci periode

- Admin mengunci periode secara manual setelah pemungutan suara selesai dan pemeriksaan hasil dilakukan.
- Penguncian hanya dapat dilakukan dari `CLOSED`.
- Sebelum locking, sistem menampilkan konfirmasi final, jumlah partisipasi, jumlah ballot, serta hasil agregat untuk diperiksa.
- Saat lock berhasil, status menjadi `LOCKED` dan waktu/pelaku/alasan lock dicatat.
- Database menolak perubahan normal pada data periode terkunci, termasuk DPT, kandidat, request validasi, partisipasi, ballot, dan konfigurasi pemilu.
- Hasil agregat final dapat disimpan sebagai snapshot hasil pada saat locking.
- Audit log tetap dapat menerima catatan append-only yang diperlukan untuk mencatat tindakan penguncian, tetapi tidak boleh mengubah data hasil pemilu.
- Periode `LOCKED` tidak dapat dibuka kembali dari UI normal pada versi awal.

## 8.3 Manajemen DPT

### ADM-FR-05 — Impor DPT melalui CSV

- Admin dapat mengunggah CSV ke periode yang masih `DRAFT`.
- Kolom minimum yang disarankan: `nim`, `name`, `institutional_email`, `student_status`. Nama kolom final ditetapkan pada desain database dan dokumentasi impor.
- NIM harus string sembilan digit; jangan mengonversinya menjadi angka yang dapat menghilangkan nol di depan.
- Email harus valid dan menggunakan domain mahasiswa ITERA yang benar jika email menjadi kunci pemetaan login.
- `student_status` harus memakai nilai yang diizinkan, misalnya `ACTIVE`, `INACTIVE`, atau `GRADUATED`.
- Sebelum menyimpan, tampilkan pratinjau: jumlah baris, jumlah valid, jumlah error, duplikasi NIM/email, status tak dikenal, dan contoh error.
- Duplikasi di dalam file dan benturan dengan data yang ada harus dilaporkan secara jelas.
- Impor bersifat atomik: jika validasi final gagal, sistem tidak meninggalkan setengah data hasil impor.
- Import ulang membutuhkan strategi eksplisit: replace DPT periode dalam status `DRAFT`, atau upsert dengan laporan perubahan. Default yang disarankan adalah validasi/pratinjau dahulu lalu replace/commit atomik ketika dikonfirmasi.
- Setelah periode `OPEN`, DPT dikunci dari perubahan normal. Koreksi darurat membutuhkan prosedur Admin dan audit yang jelas.

### ADM-FR-06 — Tinjau data DPT

- Admin dapat mencari/filter berdasarkan NIM, nama, status, dan status partisipasi.
- Admin dapat melihat statistik total DPT, pemilih aktif, request validasi, jumlah tervalidasi, dan jumlah telah memilih.
- Tampilan administrasi tidak menampilkan pilihan kandidat individual.
- Akses data NIM/email dibatasi kepada role yang berwenang.

## 8.4 Manajemen kandidat

### ADM-FR-07 — CRUD kandidat

- Admin mengelola kandidat untuk periode tertentu.
- Setiap kandidat mempunyai kategori `KAHIM` atau `SENATOR`.
- Data minimum: ID, periode, kategori, nomor urut, nama kandidat, foto opsional, visi, misi, program kerja, dan status aktif.
- Nomor urut harus unik dalam kombinasi periode dan kategori.
- Kandidat tidak dapat dihapus/diubah melalui operasi normal ketika periode `OPEN`, `CLOSED`, atau `LOCKED` jika perubahan berpotensi memengaruhi hasil atau tampilan surat suara. Rekomendasi: data kandidat final setelah periode dibuka.
- Foto kandidat disimpan di lokasi yang sesuai, tanpa menempatkan secret atau file administratif sensitif pada bucket publik.

## 8.5 Manajemen panitia

### ADM-FR-08 — Akun Validator

- Admin dapat mengotorisasi akun pengguna sebagai Validator berdasarkan user ID Supabase Auth atau email institusi yang telah diverifikasi sesuai kebijakan organisasi.
- Tidak ada pendaftaran publik untuk Validator.
- Admin dapat mengaktifkan atau menonaktifkan status panitia.
- Penonaktifan harus segera memengaruhi permintaan berikutnya dan tindakan sensitif.
- Perubahan role dicatat di audit log.

### ADM-FR-09 — Akun Admin/Main

- Akun Admin/Main dibuat melalui proses terbatas; tidak boleh ada self-registration publik.
- Perubahan role Admin/Main harus dicatat.
- Versi awal menggunakan satu role administrasi gabungan agar pengelolaan sederhana, tetapi akses kredensial dan tindakan sensitif tetap perlu dijaga ketat.

## 8.6 Dashboard dan rekapitulasi

### ADM-FR-10 — Ringkasan operasional

Menampilkan agregat per periode:

- Total DPT.
- Jumlah mahasiswa eligible/aktif.
- Jumlah permintaan validasi pending, validated, dan rejected.
- Jumlah pemilih yang sudah menggunakan hak suara.
- Tingkat partisipasi: jumlah `has_voted` dibagi jumlah DPT eligible, dengan definisi denominator yang dinyatakan jelas.
- Status dan jumlah ballot yang berhasil dicatat.
- Rincian jumlah suara per kandidat hanya ditampilkan setelah periode `CLOSED`, bukan ketika `OPEN`.

Semua angka harus berasal dari query database yang otoritatif. UI tidak menghitung hasil voting dari data yang diambil browser secara parsial.

### ADM-FR-11 — Rekapitulasi kandidat

- Saat periode `OPEN`, dashboard Admin menampilkan metrik partisipasi dan jumlah suara yang tercatat, tetapi tidak menampilkan rincian per kandidat secara live. Ini mengurangi risiko hasil sementara memengaruhi keputusan operasional atau persepsi pemilih.
- Setelah periode `CLOSED`, Admin dapat memeriksa rekapitulasi Kahim dan Senator untuk rekonsiliasi.
- Persentase dihitung berdasarkan denominator yang jelas—default: persentase suara sah pada kategori pemilihan tersebut, bukan seluruh DPT, kecuali kebijakan resmi menentukan lain.
- Total ballot harus konsisten dengan perhitungan suara untuk dua kategori.
- Hasil tidak dihubungkan dengan identitas pemilih.
- Ketika periode `LOCKED`, sistem menyimpan snapshot hasil final agar laporan final stabil.

## 8.7 Ekspor CSV

### ADM-FR-12 — Ekspor hasil agregat

CSV hasil memuat data seperti:

- `academic_year`
- `election_name`
- `candidate_category`
- `candidate_number`
- `candidate_name`
- `votes_count`
- `vote_share_percent`
- `total_valid_ballots` atau denominator yang dipakai

CSV ini tidak memuat NIM, email, user ID, ballot ID individual, timestamp individual suara, atau pilihan pemilih.

### ADM-FR-13 — Ekspor laporan administratif

- Laporan DPT/partisipasi boleh diekspor sebagai file terpisah oleh Admin/Main yang berwenang.
- Kolom yang diperbolehkan: NIM, nama, email, status DPT, status validasi, dan `has_voted` sesuai kebutuhan.
- File tidak boleh memiliki kolom pilihan Kahim atau Senator.
- Setiap ekspor dicatat di audit log (siapa, kapan, periode, jenis ekspor, jumlah baris) tanpa menyimpan isi file sensitif di log.
- CSV harus menangani UTF-8 dan escaping dengan benar.
- Nilai teks dari sumber yang berpotensi ditafsirkan spreadsheet sebagai formula harus diamankan saat ekspor untuk mencegah CSV/formula injection.

## 8.8 Edge cases dan pesan kesalahan Admin

| Kondisi | Perilaku yang diharapkan |
|---|---|
| Label tahun ajaran duplikat | Tolak pembuatan periode atau minta Admin membuka periode yang sudah ada. |
| DPT tidak valid | Jangan commit; tampilkan error per baris. |
| Kandidat belum lengkap | Blokir pembukaan pemilu dan tampilkan kandidat/kategori yang belum siap. |
| Periode lain masih `OPEN` | Blokir pembukaan periode baru pada konfigurasi default satu periode aktif. |
| Mencoba mengubah DPT saat `OPEN` | Tolak melalui server dan database. |
| Mencoba mengunci periode saat `OPEN` | Minta tutup pemilu terlebih dahulu. |
| Mencoba mengubah data `LOCKED` | Tolak melalui constraint/guard database dan catat percobaan relevan. |
| Ekspor tidak diizinkan | Tolak request dan catat penolakan yang relevan. |
| Sesi Admin kedaluwarsa | Minta login ulang sebelum operasi sensitif. |
| Hasil kandidat tidak cocok dengan total ballot | Tampilkan peringatan rekonsiliasi; jangan izinkan locking final sampai ketidaksesuaian diselidiki. |

## 8.9 Kriteria penerimaan Admin

- [ ] Admin dapat membuat periode baru dengan status `DRAFT`.
- [ ] Admin dapat mengimpor DPT melalui pratinjau dan validasi.
- [ ] Impor yang gagal tidak meninggalkan data parsial.
- [ ] Admin dapat mengelola kandidat Kahim dan Senator untuk periode yang benar.
- [ ] Admin dapat membuka/menutup pemilu secara manual.
- [ ] Admin dapat mengunci periode hanya setelah ditutup.
- [ ] Database menolak perubahan normal pada periode `LOCKED`.
- [ ] Rekapitulasi konsisten dengan jumlah ballot.
- [ ] CSV hasil tidak mengandung identitas pemilih atau ballot-level choices.
- [ ] CSV administratif dipisahkan dari CSV hasil.
- [ ] Aktivitas sensitif Admin/Main tercatat pada audit log.

---

## 9. Model Data Konseptual

Model ini adalah baseline kebutuhan, bukan SQL final. Nama kolom, enum, tipe, index, foreign key, dan kebijakan final ditetapkan dalam dokumen desain database/migration.

### 9.1 Tabel utama yang disarankan

| Tabel | Isi / tanggung jawab | Constraint/logika penting |
|---|---|---|
| `elections` | Periode pemilu, status, pelaku/waktu lifecycle | Periode akademik unik; status ditransisikan melalui fungsi server tepercaya |
| `election_voters` | Snapshot DPT per periode: NIM, nama, email institusi, status eligibility | UNIQUE `(election_id, nim)`; UNIQUE `(election_id, institutional_email)` bila email wajib dan unik |
| `staff_profiles` | Pemetaan `auth.users` ke role dan status aktif | Role `VALIDATOR` atau `ADMIN`; tidak ada self-assignment role |
| `candidates` | Kandidat Kahim/Senator per periode | UNIQUE `(election_id, category, candidate_number)`; referensi kandidat wajib sesuai periode |
| `voter_validation_requests` | Permintaan verifikasi dan hasil keputusan Validator | Satu request efektif per `(election_id, election_voter_id)`; pelaku dan waktu keputusan |
| `voter_participation` | Status sudah menggunakan hak suara | UNIQUE `(election_id, election_voter_id)`; `has_voted` default false |
| `ballots` | Satu ballot dengan satu kandidat Kahim dan satu kandidat Senator | Tidak menyimpan identitas pemilih; ID acak; referensi kandidat harus berasal dari periode yang sama |
| `election_result_totals` | Snapshot rekap agregat saat periode difinalisasi/dikunci | Hanya agregat; tidak menyimpan identitas pemilih atau ballot ID |
| `audit_logs` | Audit aksi Admin/Main dan Validator | Append-only; tidak menyimpan pilihan individual atau menghubungkan identitas dengan ballot |

### 9.2 Catatan penting untuk relasi ballot

`ballots` boleh menyimpan `election_id`, `kahim_candidate_id`, dan `senator_candidate_id`, tetapi tidak boleh memiliki foreign key ke `election_voters`, `voter_participation`, atau `voter_validation_requests`. Relasi kandidat harus memastikan kandidat yang dipilih berasal dari periode yang sama dengan ballot, misalnya menggunakan composite foreign key/constraint yang sesuai.

Fungsi voting boleh menerima sesi pemilih sebagai konteks untuk memvalidasi hak pilih, tetapi tidak boleh menyalin identitas itu ke row ballot atau log aplikasi bersama pilihan.

### 9.3 Hubungan konseptual

```mermaid
erDiagram
    ELECTIONS ||--o{ ELECTION_VOTERS : contains
    ELECTIONS ||--o{ CANDIDATES : has
    ELECTIONS ||--o{ VOTER_VALIDATION_REQUESTS : receives
    ELECTIONS ||--o{ VOTER_PARTICIPATION : tracks
    ELECTIONS ||--o{ BALLOTS : receives
    ELECTIONS ||--o{ ELECTION_RESULT_TOTALS : snapshots
    ELECTIONS ||--o{ AUDIT_LOGS : records
    STAFF_PROFILES ||--o{ VOTER_VALIDATION_REQUESTS : processes
    ELECTION_VOTERS ||--o| VOTER_VALIDATION_REQUESTS : requests
    ELECTION_VOTERS ||--o| VOTER_PARTICIPATION : participates
    CANDIDATES ||--o{ BALLOTS : selected_as
```

Diagram adalah hubungan konseptual. `BALLOTS` sengaja tidak memiliki relasi ke `ELECTION_VOTERS` atau `VOTER_PARTICIPATION`.

---

## 10. Keamanan dan Privasi

### SEC-01 — Autentikasi bukan otorisasi

Validnya sesi hanya membuktikan pengguna berhasil login. Setiap operasi tetap memeriksa role, status akun, periode, dan hak tindakan.

### SEC-02 — Domain email dan DPT

- Gunakan identitas email hasil sesi OAuth yang sudah diverifikasi.
- Domain harus tepat `student.itera.ac.id`.
- Cocokkan email dengan snapshot DPT yang telah diimpor.
- Jangan mempercayai NIM atau email yang dikirim melalui payload browser tanpa pencocokan server-side.

### SEC-03 — RLS dan SQL grants

- Aktifkan RLS pada tabel yang terekspos ke API.
- Buat kebijakan terpisah untuk `SELECT`, `INSERT`, `UPDATE`, dan `DELETE`.
- Berikan grant SQL minimum yang diperlukan.
- Uji kebijakan allow dan deny untuk role `anon`, `authenticated`, Validator, Admin, dan mahasiswa.
- Jangan menganggap RLS saja cukup untuk integritas; gunakan constraint, fungsi database, dan guard periode.

### SEC-04 — Kunci/service role

- Supabase service-role/secret key hanya digunakan di server tepercaya.
- Jangan memasukkannya ke environment variable yang terekspos ke browser atau ke repository.
- Semua environment file rahasia masuk `.gitignore`; sediakan `.env.example` tanpa nilai rahasia.

### SEC-05 — Integritas voting

- Pengiriman suara melewati satu fungsi database dengan transaksi atomik.
- Fungsi memeriksa status periode, kelayakan, validasi, pilihan kandidat, dan status partisipasi.
- Batasi direct insert/update pada tabel partisipasi dan ballot.
- Fungsi berprivilege tinggi hanya dapat dieksekusi oleh role yang diperlukan; tetapkan `search_path` yang aman dan referensi objek secara eksplisit.
- Constraint database tetap menjadi garis pertahanan terakhir terhadap duplikasi.

### SEC-06 — Kerahasiaan pilihan

- Tidak menyimpan NIM/user ID/email/validation ID di `ballots`.
- Tidak membuat log yang menghubungkan pilihan individual dengan identitas.
- Hasil hanya tersedia sebagai agregat.
- Batasi akses mentah ke ballot, termasuk terhadap Admin aplikasi.
- Evaluasi korelasi waktu, log, backup, dan akses infrastruktur sebelum pemilu resmi.
- HMAC-SHA256 bukan enkripsi yang dapat dibalik dan bukan jaminan anonimitas; tidak digunakan sebagai pengganti desain anonimitas.

### SEC-07 — Audit log

Catat tindakan sensitif: login/admin provisioning bila relevan, impor DPT, perubahan kandidat, perubahan status periode, validasi/penolakan, penguncian, ekspor CSV, serta upaya operasi terlarang yang relevan. Audit log bersifat append-only untuk operasi normal. Jangan memasukkan password, token OAuth, secret, pilihan kandidat individual, atau isi CSV sensitif ke log.

### SEC-08 — Penguncian periode

Penguncian harus dijalankan oleh fungsi berotorisasi yang memverifikasi status `CLOSED`, melakukan rekonsiliasi, membuat snapshot hasil, mencatat pelaku/waktu/alasan, lalu mengubah status menjadi `LOCKED` dalam transaksi yang sesuai. Semua jalur tulis ke data periode harus memeriksa status tersebut. Jangan mengandalkan frontend.

---

## 11. Supabase Realtime dan Antrean

- Supabase PostgreSQL merupakan sumber kebenaran antrean validasi.
- Supabase Realtime digunakan untuk memberitahu dashboard Validator bahwa antrean berubah.
- Payload Realtime hanya berisi data yang memang boleh dilihat Validator; bila perlu, frontend menerima ID/perubahan lalu mengambil detail melalui query berotorisasi.
- RLS dan konfigurasi replication harus diperiksa serta diuji untuk setiap tabel realtime.
- Realtime bukan jaminan bahwa semua pesan akan selalu diterima; dashboard menyediakan refetch/refresh untuk sinkronisasi ulang.
- Jangan membuat antrean berdasarkan presence/online status saja. Presence koneksi bukan bukti bahwa mahasiswa berhak atau sudah hadir secara fisik.
- Kuota dan batas Realtime Free Plan harus diperiksa ulang sebelum peluncuran karena batas paket dapat berubah.

---

## 12. Cron/Heartbeat untuk Proyek Free

Tujuan heartbeat adalah mengurangi risiko proyek Supabase Free dijeda karena aktivitas rendah, bukan menjadwalkan pemilu.

Persyaratan:

1. Heartbeat tidak boleh mengubah `elections.status` atau mengeksekusi pembukaan, penutupan, atau penguncian.
2. Jadwal dapat menggunakan scheduler eksternal yang melakukan request ringan dan terotorisasi ke endpoint/operasi health-check yang aman.
3. Endpoint tidak mengembalikan data pemilih, data suara, secret, atau informasi sensitif.
4. Catat keberhasilan/kegagalan secara minimal tanpa menulis banyak data.
5. Heartbeat merupakan best effort dan tidak menjamin proyek tetap aktif atau selalu tersedia. Aktivitas rendah tetap dapat menyebabkan jeda menurut ketentuan Supabase Free.
6. Prosedur backup dan pemulihan belum termasuk cakupan implementasi versi awal, tetapi perlu ditinjau ulang sebelum pemilu sungguhan.

---

## 13. Kebutuhan Nonfungsional

### NFR-01 — Keamanan

- Semua trafik production menggunakan HTTPS.
- Tidak ada secret di client bundle/repository.
- RLS aktif dan dites pada semua tabel API-exposed.
- Operasi voting sensitif dilakukan pada server/database.
- Sesi staf kedaluwarsa sesuai kebijakan yang ditetapkan saat implementasi; logout mengakhiri sesi yang berlaku.

### NFR-02 — Integritas data

- Gunakan foreign key, unique constraint, check constraint, dan transaksi yang sesuai.
- NIM diperlakukan sebagai string sembilan digit, bukan bilangan aritmetika.
- Semua catatan periode harus memiliki `election_id`.
- Periode `LOCKED` menolak operasi tulis normal.

### NFR-03 — Performa

- Target awal: status/kelayakan dan operasi utama merespons dalam p95 < 2 detik di lingkungan uji yang merepresentasikan beban target, tidak termasuk waktu login pihak ketiga.
- Target awal: antrean Validator memperlihatkan perubahan dalam p95 < 5 detik pada koneksi normal.
- Angka tersebut harus diverifikasi melalui uji beban sebelum peluncuran; jangan menganggap kuota Free otomatis cukup untuk jumlah pengguna apa pun.

### NFR-04 — Kegunaan dan aksesibilitas

- UI responsif pada laptop/desktop dan layar ponsel.
- Status penting ditulis dengan label teks, bukan warna saja.
- Dialog konfirmasi dapat dioperasikan dengan keyboard dan memiliki label yang jelas.
- Pesan error menjelaskan tindakan berikutnya tanpa membocorkan rahasia atau data pemilih lain.

### NFR-05 — Pemeliharaan

- Perubahan database lewat migration di repository.
- Gunakan TypeScript untuk model dan fungsi aplikasi.
- Validasi request dengan skema yang eksplisit.
- Ada lint, type-check, build, dan pengujian database di CI.
- Dokumentasi menjelaskan konfigurasi environment, cara menjalankan tiga aplikasi, dan cara mengatur Supabase/OAuth tanpa menyertakan secret.

### NFR-06 — Multi-periode

- Query setiap aplikasi harus memilih `election_id` yang sah dan tidak mencampurkan data antarperiode.
- Snapshot DPT periode lama tetap tidak berubah setelah periode dikunci.
- Constraint mencegah seorang mahasiswa memiliki lebih dari satu record DPT efektif untuk periode yang sama.

---

## 14. Pengujian dan QA

### 14.1 Pengujian unit

- Validasi email/domain.
- Validasi format NIM.
- Validasi status periode dan transisi status.
- Validasi data kandidat dan kategori.
- CSV parser dan pelaporan error per baris.
- Perhitungan rekapitulasi.

### 14.2 Pengujian integrasi database

- Unique constraint DPT, antrean validasi, dan partisipasi.
- Pemilih periode A tidak memperoleh kelayakan otomatis pada periode B.
- Pemilih yang tidak tervalidasi tidak dapat memanggil fungsi voting dengan sukses.
- Dua request voting bersamaan menghasilkan maksimal satu ballot.
- Kegagalan di tengah transaksi membatalkan ballot dan perubahan status partisipasi bersama-sama.
- Periode `CLOSED` dan `LOCKED` menolak ballot baru.
- Periode `LOCKED` menolak perubahan kandidat, DPT, request validasi, dan partisipasi melalui jalur normal.
- Pengguna `anon`, mahasiswa, Validator, dan Admin masing-masing tidak dapat melakukan operasi di luar izinnya.

### 14.3 Pengujian end-to-end

- Login dengan akun Google domain sah dan tidak sah.
- Login cocok DPT, antrean dibuat, Validator menyetujui, pemilih refresh, lalu dapat memilih.
- Validator menolak pemilih dan pemilih tetap tidak dapat voting.
- Voting lengkap dan status sudah memilih bertahan setelah reload.
- Login ulang atau request POST ulang tidak membuat suara kedua.
- Admin membuat periode kedua dan data periode pertama tidak ikut berubah.
- Admin mengekspor rekap CSV dan memverifikasi tidak ada identitas-pilihan dalam file.
- Admin mengunci periode dan membuktikan data periode tidak dapat dimodifikasi lewat UI/API normal.
- Dashboard Validator pulih setelah Realtime disconnect/reconnect.

### 14.4 Checklist go-live minimum

- [ ] Google OAuth redirect URI production telah disetel.
- [ ] Domain email dan pemetaan DPT telah diuji.
- [ ] Tidak ada service-role key pada frontend.
- [ ] Security Advisor dan RLS policies telah diperiksa.
- [ ] Voting concurrency test lulus.
- [ ] Periode CLOSED/LOCKED benar-benar menolak write.
- [ ] Rekapitulasi konsisten dengan ballot.
- [ ] CSV hasil dan CSV administratif terpisah.
- [ ] Simulasi seluruh alur selesai dari login hingga hasil.
- [ ] Batas Free Plan dan risiko pause telah dipahami panitia.

---

## 15. Rencana Implementasi Bertahap

### Tahap 1 — Fondasi repository dan skema

- Membuat monorepo dan tiga aplikasi.
- Menyiapkan Supabase project, Auth, environment, migration, enum, tabel, constraints, dan indexes.
- Menyusun model periode, snapshot DPT, kandidat, validation request, partisipasi, ballot, audit, dan hasil.

### Tahap 2 — Keamanan database

- Mengaktifkan RLS dan SQL grants.
- Membuat fungsi perubahan status periode.
- Membuat fungsi impor DPT transaksional.
- Membuat fungsi validasi.
- Membuat fungsi `cast_vote()` transaksional.
- Membuat fungsi locking/finalisasi dan rekap agregat.
- Menulis pengujian untuk jalur allow/deny dan race condition.

### Tahap 3 — Admin/Main

- Login admin.
- Membuat dan mengelola periode.
- Impor dan review DPT.
- Manajemen kandidat dan panitia.
- Kontrol OPEN/CLOSED/LOCKED.
- Dashboard rekap dan ekspor CSV.

### Tahap 4 — Validating

- Login panitia.
- Antrean permintaan validasi.
- Supabase Realtime.
- Aksi approve/reject dengan audit.
- Sinkronisasi ulang saat Realtime putus.

### Tahap 5 — Voting

- Google OAuth.
- Pemetaan identitas ke DPT.
- Status kelayakan dan validasi.
- Tampilan kandidat Kahim/Senator.
- Konfirmasi serta transaksi submit.
- Tampilan sudah memilih.

### Tahap 6 — Integrasi dan simulasi

- Tes proses penuh.
- Tes concurrency, penolakan akses, locking, dan multi-periode.
- Uji ekspor CSV.
- Uji load sesuai perkiraan jumlah pemilih.
- Tinjau keamanan independen sebelum pemilu produksi.

---

## 16. Risiko, Batasan, dan Keputusan yang Masih Perlu Ditetapkan

### 16.1 Risiko Supabase Free

Proyek Free dapat dijeda ketika aktivitas pengguna database rendah dalam periode yang ditentukan Supabase. Heartbeat/scheduler hanya upaya mengurangi risiko ini dan bukan jaminan uptime. Kuota database, storage, Realtime, egress, serta koneksi perlu diverifikasi ulang menjelang penggunaan karena ketentuan layanan dapat berubah.

### 16.2 Backup dan pemulihan

Backup/restore belum termasuk fitur Admin versi awal sesuai keputusan produk. Ini bukan berarti risiko kehilangan data hilang. Sebelum pemilu sungguhan, organisasi perlu memutuskan apakah menerima risiko paket Free atau menyiapkan ekspor/backup dan uji pemulihan di luar fitur aplikasi.

### 16.3 Jaminan anonimitas

Pemisahan tabel bukan anonimitas absolut. Jika perlindungan terhadap administrator database juga menjadi syarat, dibutuhkan protokol tambahan, desain ancaman yang lebih rinci, dan penilaian keamanan independen.

### 16.4 Keputusan yang perlu dikunci saat desain database

1. Format resmi CSV DPT dan apakah email institusi tersedia langsung dari sumber data.
2. Jumlah kandidat minimum per kategori untuk mengizinkan periode dibuka.
3. Kebijakan apakah Validator dapat mengembalikan request `REJECTED` ke `PENDING`, atau hanya Admin yang boleh.
4. Definisi resmi denominator persentase suara dan kriteria finalisasi hasil.
5. Apakah lebih dari satu periode `OPEN` pernah diizinkan; default saat ini satu periode aktif.
6. Masa timeout sesi panitia.
7. Apakah foto kandidat disimpan di Supabase Storage atau sumber lain.

Keputusan ini tidak mengubah garis besar arsitektur, tetapi perlu diselesaikan sebelum migration SQL final.

---

## 17. Glosarium

| Istilah | Arti |
|---|---|
| DPT | Daftar Pemilih Tetap untuk suatu periode pemilu. |
| Election/Periode | Satu pelaksanaan pemilu dengan identitas `election_id`. |
| Snapshot DPT | Data pemilih dan kelayakannya yang disimpan khusus untuk satu periode agar riwayat tidak berubah akibat data tahun lain. |
| Voter Participation | Catatan apakah pemilih sudah menggunakan hak pilih, terpisah dari isi surat suara. |
| Ballot | Record isi surat suara yang memuat pilihan Kahim dan Senator tanpa identitas langsung. |
| RLS | Row Level Security; kebijakan database yang membatasi baris yang dapat diakses role tertentu. |
| Realtime | Mekanisme pemberitahuan perubahan data untuk menyegarkan antarmuka tanpa refresh manual. |
| HMAC-SHA256 | Kode autentikasi pesan berbasis hash dan kunci; bukan enkripsi reversibel dan bukan jaminan anonimitas surat suara. |
| Cron/Heartbeat | Tugas terjadwal untuk memeriksa/menjaga aktivitas sistem; tidak mengendalikan lifecycle pemilu. |
| LOCKED | Status periode yang menolak perubahan data normal setelah finalisasi. |

---

## 18. Referensi Teknis

Referensi berikut digunakan sebagai rujukan teknis saat penyusunan PRD. Batas paket dan dokumentasi vendor harus diperiksa lagi sebelum deployment karena dapat berubah.

1. Supabase, “Sign in with Google.” https://supabase.com/docs/guides/auth/social-login/auth-google
2. Supabase, “Row Level Security.” https://supabase.com/docs/guides/database/postgres/row-level-security
3. Supabase, “Realtime — Postgres Changes.” https://supabase.com/features/realtime-postgres-changes
4. Supabase, “Production Checklist.” https://supabase.com/docs/guides/deployment/going-into-prod
5. Supabase, “Project Pausing.” https://supabase.com/docs/guides/platform/free-project-pausing
6. Supabase, “Cron.” https://supabase.com/docs/guides/cron
7. PostgreSQL, “Constraints.” https://www.postgresql.org/docs/current/ddl-constraints.html
8. RFC 2104, “HMAC: Keyed-Hashing for Message Authentication.” https://www.rfc-editor.org/rfc/rfc2104

---

## 19. Persetujuan Dokumen

Dokumen ini adalah **PRD v1.0 — Draft untuk validasi desain**. Kebutuhan produk dan baseline arsitektur telah dirangkum dari keputusan yang dibahas, tetapi detail schema, fungsi database, kebijakan RLS, protokol anonimitas, dan target beban wajib ditinjau sebelum implementasi produksi.

| Peran | Nama | Status |
|---|---|---|
| Perwakilan HMIF/KPU | __________________ | Belum disetujui |
| Penanggung jawab teknis | __________________ | Belum disetujui |
| Reviewer keamanan | __________________ | Belum disetujui |
