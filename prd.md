# PRODUCT REQUIREMENTS DOCUMENT (PRD)

# SORA KMK — Sistem E-Voting Keluarga Mahasiswa Katolik ITERA

**Versi dokumen:** 2.0  
**Tanggal revisi:** 24 Desember 2026  
**Status:** Baseline kebutuhan produk aktif (Skema DPT Otomatis + DPT Susulan Validator)  
**Organisasi:** Keluarga Mahasiswa Katolik (KMK), Institut Teknologi Sumatera (ITERA)  
**Nama produk:** SORA KMK  
**Arsip skema sebelumnya:** PRD v1.2 (verifikasi manual tanpa DPT) tersimpan di branch Git `archive/v1-manual-validation`

---

## Ringkasan Eksekutif

SORA KMK adalah sistem pemilihan digital yang digunakan oleh Keluarga Mahasiswa Katolik (KMK) ITERA. Sistem memiliki tiga aplikasi web dalam satu repository monorepo yang dipisahkan berdasarkan tanggung jawab:

1. **Voting (`voting/`)** — digunakan mahasiswa untuk login Google `@student.itera.ac.id`, dicocokkan otomatis dengan Daftar Pemilih Tetap (**DPT**) berdasarkan **NIM 9 digit**, memilih kandidat pada setiap jabatan aktif, dan melihat status pemilihan.
2. **Validating (`validator/`)** — digunakan panitia Validator untuk memantau daftar DPT dan status memilih secara *real-time*, serta **menambahkan NIM mahasiswa ke DPT susulan** apabila ada anggota KMK yang terlewat di DPT awal setelah pemeriksaan KTM/kelayakan sesuai prosedur organisasi.
3. **Admin/Main (`admin/`)** — digunakan pengelola untuk membuat periode pemilu, mengelola jabatan dan kandidat (beserta foto), mengimpor DPT awal, mengelola akun `VALIDATOR`, membuka/menutup/mengunci periode secara manual, memantau statistik *turnout* nyata (termasuk per angkatan/fakultas/prodi) saat `OPEN`, melihat rekapitulasi setelah `CLOSED`, serta mengekspor CSV secara terpisah.

Stack teknologi: **Next.js App Router (v16.5.3)**, **TypeScript**, **Tailwind CSS**, **Supabase PostgreSQL**, **Supabase Auth (Google OAuth)**, **Supabase Realtime**, dan **Supabase Storage**.

### Perubahan Besar dari v1.2 ke v2.0

Pada v2.0, mekanisme **antrean/verifikasi manual per pemilih (`PENDING` → `VALIDATED`) dihapus** dan diganti dengan **pencocokan DPT otomatis berbasis NIM**:

- Setiap periode memiliki daftar **`public.election_dpt`** berisi mahasiswa yang berhak memilih (contoh periode 2026/2027: **831 mahasiswa**, angkatan 2020–2026).
- Saat mahasiswa login dengan Google OAuth berakhiran tepat `@student.itera.ac.id`, server mengekstrak **9 digit NIM** dari pola email `nama.NIM@student.itera.ac.id` dan mencocokkannya dengan `(election_id, nim)` di `election_dpt`.
- Jika **NIM terdaftar & belum memilih**, akun Google (`auth_user_id`, `email_normalized`) langsung diikat ke baris DPT tersebut dan pemilih **langsung masuk ke bilik suara** tanpa menunggu persetujuan panitia.
- Jika **NIM tidak terdaftar di DPT**, sistem menolak akses ke bilik suara dan mengarahkan mahasiswa untuk melapor ke panitia/Validator agar ditambahkan sebagai **DPT susulan** (bila memenuhi syarat).
- **Kolom `Agama` tidak disimpan di database** (cukup disaring sebelum impor untuk meminimalkan data pribadi sensitif).
- **Turnout partisipasi asli kini tersedia** karena sistem memiliki denominator pasti (`total_dpt`).
- **Status pemilih disederhanakan menjadi 2:** `BELUM_MEMILIH` (`voted_at IS NULL`) dan `VOTED` / `SUDAH_MEMILIH` (`voted_at IS NOT NULL`).

Prinsip keamanan voting tetap dipertahankan: tabel `ballots` dan `ballot_selections` **sepenuhnya dipisahkan** dari `election_dpt` tanpa foreign key identitas dan tanpa timestamp individual. Pengiriman suara hanya boleh melalui satu fungsi database atomik (`cast_vote`) dengan row-level locking (`FOR UPDATE`).

> **Batasan keamanan:** pemisahan tabel mengurangi hubungan langsung antara identitas dan isi suara, tetapi tidak menjamin anonimitas absolut terhadap administrator database berprivilege tinggi (korelasi waktu, log, dan akses infrastruktur tetap perlu dikelola).

---

## 1. Latar Belakang dan Tujuan

### 1.1 Tujuan Produk

- Menyediakan proses pemilihan digital yang cepat dan bebas antrean verifikasi fisik bagi anggota KMK yang sudah terdaftar di DPT.
- Memastikan hanya mahasiswa `@student.itera.ac.id` yang **NIM-nya terdaftar di DPT periode aktif** yang dapat membuka bilik suara.
- Memberikan kewenangan terkontrol kepada **Validator** untuk menambahkan NIM DPT susulan di hari-H bila ada anggota KMK yang terlewat (lengkap dengan alasan & jejak audit).
- Mendukung beragam jabatan dan kandidat dinamis tanpa *hardcode*.
- Mewajibkan pemilih memilih **tepat satu kandidat untuk setiap jabatan aktif**.
- Mencegah suara ganda di dalam satu periode, termasuk pada permintaan paralel.
- Memisahkan data identitas/DPT dari isi surat suara (`ballots` / `ballot_selections`).
- Menampilkan **persentase turnout nyata** (total, angkatan, fakultas, prodi) tanpa membocorkan perolehan suara kandidat saat periode `OPEN`.
- Menyimpan multi-periode dalam struktur tabel yang sama menggunakan `election_id` dan penguncian data historis (`LOCKED`).

### 1.2 Indikator Keberhasilan

- Email di luar domain `@student.itera.ac.id` atau NIM bukan 9 digit ditolak di server dan database.
- NIM yang tidak ada di `election_dpt` pada periode `OPEN` tidak dapat membuka bilik suara atau memanggil `cast_vote()`.
- NIM yang ada di `election_dpt` dan belum memilih langsung dapat membuka bilik suara tanpa menunggu validasi manual.
- Penambahan NIM susulan oleh `VALIDATOR` aktif saat `DRAFT`/`OPEN` tercatat lengkap dengan `source = 'VALIDATOR_ADDED'`, `added_by`, `added_at`, `notes`, dan entri `audit_logs`.
- Penambahan DPT saat `CLOSED`/`LOCKED` ditolak di level database.
- Satu NIM / satu akun Google hanya dapat menghasilkan tepat **satu surat suara** per periode, termasuk saat dua request dikirim bersamaan.
- Tidak ada akses langsung klien ke tabel `ballots` dan `ballot_selections`.
- Rekap per kandidat ditolak saat `DRAFT`/`OPEN` dan hanya tersedia bagi `ADMIN` aktif setelah `CLOSED`/`LOCKED`.
- File Excel/CSV berisi data pribadi mahasiswa (`*.xlsx`, `*.xls`, `Data Mhs Katolik*`) tidak pernah ter-commit ke repository Git.

---

## 2. Ruang Lingkup dan Keputusan Tetap

### 2.1 Termasuk dalam Versi 2.0

- Tiga aplikasi web: `voting/`, `validator/`, dan `admin/`.
- Google OAuth melalui Supabase Auth (tanpa klaim `hd` Google Workspace; menggunakan pemeriksaan suffix `@student.itera.ac.id` + ekstraksi 9 digit NIM di server dan DB).
- Tabel **`public.election_dpt`** per periode (`election_id`) dengan kolom: `nim`, `full_name`, `faculty`, `study_program`, `gender`, `cohort_year`, `auth_user_id`, `email_normalized`, `voted_at`, `source`, `added_by`, `added_at`, `notes`.
- Impor DPT awal oleh Admin (dari Excel/CSV yang sudah disaring dan dilengkapi NIM 9 digit).
- Penambahan NIM DPT susulan oleh Validator aktif atau Admin aktif (wajib disertai alasan/`notes` dan tercatat di `audit_logs`).
- Status pemilih 2 tingkat: `BELUM_MEMILIH` (`voted_at IS NULL`) dan `VOTED` (`voted_at IS NOT NULL`).
- Konfigurasi jabatan dan kandidat dinamis + upload foto kandidat di Supabase Storage (`candidate-photos`).
- Lifecycle periode manual: `DRAFT → OPEN → CLOSED → LOCKED`, maksimal 1 periode `OPEN`.
- Supabase Realtime pada `validator/` untuk memantau perubahan daftar DPT dan status memilih.
- RPC voting atomik `cast_vote()` dengan row-level locking (`FOR UPDATE`).
- Statistik turnout nyata saat `OPEN` (total & breakdown angkatan/fakultas/prodi) tanpa suara per kandidat.
- Rekap agregat & ekspor CSV terpisah (hasil agregat vs status partisipasi DPT) dengan sanitasi formula spreadsheet.

### 2.2 Tidak Termasuk dalam Versi 2.0

- Antrean verifikasi manual (`PENDING` → `VALIDATED`) untuk seluruh pemilih.
- Status `REJECTED`.
- Penyimpanan kolom **`Agama`** di database.
- Timestamp login aplikasi (`first_login_at`, `last_login_at`).
- Pengaturan `min_selections` / `max_selections` per jabatan (selalu tepat 1 kandidat per jabatan aktif).
- Scraping otomatis situs pihak ketiga (mis. PDDIKTI) dari aplikasi.
- Penjadwalan buka/tutup/kunci periode otomatis berbasis cron.
- Tampilan suara per kandidat saat periode `OPEN`.
- Penghapusan baris DPT yang sudah memilih (`voted_at IS NOT NULL`).
- Reopen periode `CLOSED` atau `LOCKED` melalui UI normal.

### 2.3 Keputusan Produk Tetap

1. **NIM 9 digit** hasil ekstraksi email Google `@student.itera.ac.id` adalah kunci pencocokan utama ke **`election_dpt`** (`UNIQUE (election_id, nim)`).
2. **Nama tidak dipakai sebagai kunci pencocokan otomatis** karena ejaan/singkatan di profil Google sering berbeda dari daftar akademik.
3. Saat mahasiswa pertama kali login pada periode `OPEN` dan NIM-nya cocok di DPT, `auth_user_id` dan `email_normalized` **langsung dikunci** ke baris DPT tersebut (1 baris DPT = 1 akun Google = 1 suara).
4. **Validator** berperan sebagai panitia **monitoring DPT & penambahan DPT susulan** (`source = 'VALIDATOR_ADDED'`), bukan gerbang verifikasi semua pemilih.
5. Konfigurasi jabatan, kandidat, dan foto dibekukan setelah `OPEN`.
6. `CLOSED` dan `LOCKED` tidak dapat dibuka kembali melalui UI normal.
7. `ADMIN` adalah satu role pengelola gabungan (tidak ada role Super Admin terpisah).

---

## 3. Aktor dan Hak Akses

### 3.1 Voter (Mahasiswa)

- Login Google OAuth di `voting/` dengan email berakhiran tepat `@student.itera.ac.id` dan format 9 digit NIM.
- Melihat status periode dan status dirinya di DPT (`BELUM_MEMILIH` / `VOTED`).
- Jika NIM terdaftar di DPT periode `OPEN` dan belum memilih, dapat membuka bilik suara dan mengirim 1 surat suara.
- **Tidak dapat:** melihat daftar DPT orang lain, menambahkan NIM sendiri, membaca `ballots`/`ballot_selections`, atau melihat data Admin/Validator.

### 3.2 Validator (Panitia DPT Susulan)

- Login menggunakan Supabase Auth dan email harus terdaftar aktif sebagai `VALIDATOR` di `staff_access`.
- Melihat daftar DPT pada periode aktif/terpilih beserta status sudah/belum memilih, sumber data (`IMPORT` / `VALIDATOR_ADDED` / `ADMIN_ADDED`), dan statistik turnout ringkas.
- Mencari DPT berdasarkan NIM atau nama; memfilter berdasarkan angkatan, fakultas, prodi, sumber data, dan status memilih.
- **Menambahkan NIM DPT susulan** (`add_dpt_voter`) saat periode `DRAFT` atau `OPEN` setelah memeriksa identitas fisik/KTM, **wajib mengisi alasan (`notes`)**.
- **Tidak dapat:** menghapus baris DPT, mengubah baris DPT yang sudah memilih (`voted_at IS NOT NULL`), mengubah periode/jabatan/kandidat/foto, membuka/menutup/mengunci periode, mengelola `staff_access`, atau melihat suara kandidat.

### 3.3 Admin/Main

- Akun Admin pertama di-bootstrap secara terkontrol melalui `public.bootstrap_first_admin('<email>')` di SQL Editor / service role.
- Membuat periode `DRAFT`, mengatur jabatan, kandidat, dan foto kandidat (`candidate-photos`).
- Mengimpor DPT awal (`source = 'IMPORT'`) dan menambah/mengoreksi DPT susulan (`source = 'ADMIN_ADDED'`) yang belum memilih.
- Mengelola allowlist `staff_access` (`ADMIN` / `VALIDATOR`).
- Membuka, menutup, dan mengunci periode secara manual (`DRAFT → OPEN → CLOSED → LOCKED`).
- Memantau statistik turnout nyata saat `OPEN` (tanpa suara per kandidat).
- Melihat rekap agregat & mengekspor CSV hasil/DPT setelah `CLOSED`/`LOCKED`.
- Membaca arsip `LOCKED` secara *read-only*.

---

## 4. Arsitektur dan Teknologi

### 4.1 Struktur Monorepo Saat Ini

```text
Pemira-KMK/
├── voting/                     # Web mahasiswa (port lokal usulan 3010)
├── validator/                  # Web Validator DPT susulan (port lokal usulan 3020)
├── admin/                      # Web Admin/Main (port lokal 3030)
├── supabase/
│   ├── config.toml             # Konfigurasi proyek KMK-VOTING (xgcpbqmjhlxazledjxgt)
│   ├── migrations/             # Migration SQL berurutan (Git-tracked)
│   ├── seed.sql                # Data simulasi nonrahasia
│   └── tests/                  # Pengujian fungsi, constraint & RLS
├── docs/
│   └── DATABASE.md             # Kontrak skema & RPC untuk ketiga aplikasi
├── .env.example                # Template variabel lingkungan tanpa secret
├── .gitignore                  # Mengabaikan .env*.local, supabase/.temp/, *.xlsx
├── prd.md
├── roadmap.md
└── pembagian-tugas.md
```

### 4.2 Proyek Supabase Aktif

- **Nama proyek:** `KMK-VOTING`
- **Project Ref:** `xgcpbqmjhlxazledjxgt`
- **Region:** `ap-southeast-1` (Singapore)
- **Keamanan env:** Hanya `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` yang boleh dipasang di browser/`.env.local` aplikasi. `service_role` / secret key dilarang masuk ke kode frontend maupun repository.

---

## 5. Aturan Identitas, Login, dan Pencocokan DPT

### 5.1 Format Email & Ekstraksi NIM

Format email institusi:

```text
nama.NIM@student.itera.ac.id
```

Regex ketat yang digunakan seragam di server callback (`/auth/callback`), frontend `identity.ts`, dan fungsi database `private.extract_itera_nim()`:

```regex
^[^@\s]+\.([0-9]{9})@student\.itera\.ac\.id$
```

- Email dinormalisasi dengan `lower(btrim(email))`.
- NIM 9 digit selalu diekstrak di server dari email sesi Supabase Auth yang tepercaya, **bukan** dari input browser.
- Validasi tidak menggunakan parameter/klaim `hd` Google Workspace.

### 5.2 Aturan Pengikatan Akun ke Baris DPT

Saat mahasiswa login pada periode `OPEN`:

1. Jika `(election_id, nim)` **tidak ditemukan** di `election_dpt` → tolak akses dengan pesan: *"NIM kamu tidak terdaftar sebagai pemilih tetap pada periode ini. Jika kamu anggota KMK, silakan hubungi panitia/Validator."*
2. Jika `(election_id, nim)` ditemukan dan `auth_user_id IS NULL` → ikat `auth_user_id = auth.uid()` dan `email_normalized = email` secara atomik (hanya jika `auth_user_id` tersebut belum terikat ke baris DPT lain di periode yang sama).
3. Jika sudah terikat ke `auth_user_id` yang **sama** dan `email_normalized` yang **sama** → kembalikan baris DPT yang sama (idempoten).
4. Jika sudah terikat ke `auth_user_id` atau `email_normalized` yang **berbeda** → hentikan dengan error konflik identitas (`23505`) untuk diperiksa Admin.

---

## 6. Lifecycle dan Isolasi Periode

Transisi manual satu arah oleh Admin:

```text
DRAFT -> OPEN -> CLOSED -> LOCKED
```

| Status | Konfigurasi Jabatan/Kandidat/Foto | DPT (`election_dpt`) | Voting (`cast_vote`) | Rekap Suara Kandidat |
|---|---|---|---|---|
| `DRAFT` | Boleh diubah | Impor awal & tambah susulan boleh | Ditolak | Ditolak |
| `OPEN` | **Beku** (termasuk Storage) | Tambah susulan oleh Validator/Admin boleh (tercatat audit log) | **Aktif** bagi NIM terdaftar & `voted_at IS NULL` | **Ditolak** (hanya turnout) |
| `CLOSED` | **Beku** | **Beku** (tidak ada tambah/ubah) | Ditolak | **Tersedia** untuk Admin |
| `LOCKED` | **Read-only** | **Read-only** | Ditolak | **Tersedia** (read-only) |

- Maksimal **1 periode** boleh berstatus `OPEN` secara global (dijamin partial unique index `elections_single_open_idx`).
- Sebelum `OPEN`, wajib ada minimal 1 posisi aktif dan setiap posisi aktif memiliki minimal 1 kandidat aktif (serta disarankan DPT awal sudah diimpor).
- Data antarperiode terisolasi penuh oleh `election_id`. Status `VOTED` di periode lama tidak memengaruhi periode baru.

---

## 7. Kebutuhan Fungsional per Aplikasi

### 7.1 Web 1 — Voting (`voting/`)

- **VOT-FR-01:** Login Google OAuth via Supabase Auth; callback server `/auth/callback` memvalidasi suffix `@student.itera.ac.id` & 9 digit NIM (langsung `signOut()` jika invalid).
- **VOT-FR-02:** Memanggil RPC `check_or_bind_dpt_voter()` saat periode `OPEN`. Jika NIM tidak ada di DPT, tampilkan halaman/kartu **"NIM belum terdaftar di DPT"** dengan tombol *Muat ulang status* (untuk kasus baru saja ditambahkan Validator) dan *Keluar*.
- **VOT-FR-03:** Jika NIM terdaftar dan `voted_at IS NULL`, tampilkan data profil DPT + tombol **"Buka surat suara"** (status `BELUM_MEMILIH`). Tidak ada status `PENDING`.
- **VOT-FR-04:** Jika `voted_at IS NOT NULL`, langsung tampilkan status **`VOTED`** (`/selesai`) tanpa membuka surat suara lagi.
- **VOT-FR-05:** Surat suara dinamis membaca `election_positions` & `candidates` aktif (`profile`, `vision`, `mission`, `work_program`, `photo_path` dari `candidate-photos`). Wajib pilih tepat 1 kandidat untuk setiap jabatan aktif.
- **VOT-FR-06:** Ringkasan pilihan & dialog konfirmasi sebelum kirim. Submit hanya via `public.cast_vote(p_election_id, p_selections)`.
- **VOT-FR-07:** Jika terjadi timeout jaringan saat submit, UI wajib memeriksa status read-only (`get_my_voter_status`) sebelum menawarkan kirim ulang.
- **VOT-FR-08:** Tidak menampilkan suara per kandidat selama `OPEN` maupun pilihan individual setelah submit.

### 7.2 Web 2 — Validating (`validator/`)

- **VAL-FR-01:** Login Supabase Auth; akses dibatasi hanya untuk email aktif ber-role `VALIDATOR` (atau `ADMIN`) di `staff_access`.
- **VAL-FR-02:** Dashboard menampilkan daftar DPT pada periode aktif/terpilih: `nim`, `full_name`, `faculty`, `study_program`, `cohort_year`, `source`, status (`BELUM_MEMILIH` / `VOTED`), serta waktu ditambahkan bila susulan (`added_at`, `notes`).
- **VAL-FR-03:** Pencarian berdasarkan `nim` atau `full_name`; filter berdasarkan **Angkatan**, **Fakultas**, **Prodi**, **Sumber DPT** (`IMPORT` / `VALIDATOR_ADDED` / `ADMIN_ADDED`), dan **Status** (`Semua`, `Belum Memilih`, `Sudah Memilih`).
- **VAL-FR-04:** Form **Tambah NIM DPT Susulan** memanggil RPC `public.add_dpt_voter(p_election_id, p_nim, p_full_name, p_faculty, p_study_program, p_gender, p_cohort_year, p_notes)`:
  - Validasi NIM tepat 9 digit dan belum terdaftar di periode tersebut.
  - Alasan/catatan (`p_notes`) **wajib diisi** (min. keterangan pemeriksaan identitas).
  - Hanya berhasil saat periode `DRAFT` atau `OPEN`.
  - Otomatis mencatat `source = 'VALIDATOR_ADDED'`, `added_by`, `added_at`, dan `audit_logs`.
- **VAL-FR-05:** Supabase Realtime menyegarkan daftar DPT dan status memilih; tetap sediakan tombol refresh manual sebagai fallback.
- **VAL-FR-06:** Validator **tidak** memiliki tombol hapus DPT, tidak bisa mengubah baris yang sudah `VOTED`, dan tidak dapat melihat isi surat suara.

### 7.3 Web 3 — Admin/Main (`admin/`)

- **ADM-FR-01:** Login Supabase Auth + allowlist `ADMIN` aktif di `staff_access`.
- **ADM-FR-02:** Manajemen periode (`DRAFT → OPEN → CLOSED → LOCKED`), jabatan dinamis, kandidat, dan upload foto ke `candidate-photos` (dibekukan setelah `OPEN`).
- **ADM-FR-03:** **Manajemen DPT:** impor massal CSV/Excel DPT awal (hanya `DRAFT`, kolom `Agama` disaring & tidak disimpan), lihat/cari/filter DPT termasuk badge sumber (`IMPORT` vs `VALIDATOR_ADDED` vs `ADMIN_ADDED`), tambah susulan (`ADMIN_ADDED`), dan koreksi data DPT yang belum memilih (tercatat `audit_logs`).
- **ADM-FR-04:** Manajemen email `VALIDATOR` / `ADMIN` di `staff_access` (tercatat `audit_logs`; proteksi `ADMIN` aktif terakhir).
- **ADM-FR-05:** **Statistik Turnout Nyata saat `OPEN`:** total DPT, jumlah `SUDAH_MEMILIH`, jumlah `BELUM_MEMILIH`, persentase partisipasi (`voted_count / total_dpt`), jumlah DPT awal vs susulan, serta breakdown turnout per **Angkatan**, **Fakultas**, dan **Prodi** — **tanpa** perolehan suara kandidat.
- **ADM-FR-06:** Rekapitulasi suara agregat (`get_election_results`) dan ekspor CSV terpisah (`export_election_results_csv` vs `export_participants_csv`) hanya setelah `CLOSED`/`LOCKED` dengan sanitasi formula spreadsheet.
- **ADM-FR-07:** Riwayat `audit_logs` mencakup impor DPT, penambahan NIM susulan oleh Validator/Admin, perubahan staf, transisi lifecycle periode, dan ekspor CSV.

---

## 8. Model Data Baru (Baseline v2.0)

### 8.1 Tabel Inti

| Tabel | Tanggung jawab | Aturan penting |
|---|---|---|
| `elections` | Metadata periode & status lifecycle | Maksimal 1 `OPEN` secara global (`elections_single_open_idx`). |
| `staff_access` | Allowlist email `ADMIN` / `VALIDATOR` | Email dinormalisasi; proteksi Admin aktif terakhir. |
| `election_dpt` | **Daftar Pemilih Tetap per periode** | `UNIQUE (election_id, nim)`, `UNIQUE (election_id, auth_user_id)`, `UNIQUE (election_id, email_normalized)`. **Tanpa kolom `agama` & tanpa timestamp login.** |
| `election_positions` | Jabatan pemilihan dinamis | Beku setelah `DRAFT`. Wajib dipilih tepat 1 kandidat. |
| `candidates` | Kandidat per posisi & periode | Composite FK ke `(position_id, election_id)`. Beku setelah `DRAFT`. |
| `ballots` | Wadah surat suara anonim | Hanya `id` dan `election_id`. **Tanpa FK identitas & tanpa timestamp.** |
| `ballot_selections` | Pilihan kandidat per posisi | Composite FK ke `ballots`, `election_positions`, `candidates`. `UNIQUE (ballot_id, position_id)`. |
| `audit_logs` | Jejak audit sensitif | Append-only; dilarang berisi `ballot_id` atau pilihan kandidat. |

### 8.2 Kolom `public.election_dpt`

- `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `election_id uuid NOT NULL REFERENCES public.elections(id) ON DELETE RESTRICT`
- `nim text NOT NULL` (`CHECK (nim ~ '^[0-9]{9}$')`)
- `full_name text NOT NULL`
- `faculty text`
- `study_program text`
- `gender text` (`CHECK (gender IS NULL OR gender IN ('L', 'P'))`)
- `cohort_year integer` (`Angkatan`, mis. `2020`–`2026`)
- `auth_user_id uuid REFERENCES auth.users(id) ON DELETE RESTRICT` *(nullable sampai login pertama)*
- `email_normalized text` *(nullable sampai login pertama; wajib cocok pola ITERA & `nim` yang sama)*
- `voted_at timestamptz` *(nullable; diisi atomik oleh `cast_vote()`)*
- `source text NOT NULL DEFAULT 'IMPORT'` (`CHECK (source IN ('IMPORT', 'VALIDATOR_ADDED', 'ADMIN_ADDED'))`)
- `added_by uuid REFERENCES auth.users(id) ON DELETE SET NULL`
- `added_at timestamptz NOT NULL DEFAULT now()` *(waktu masuk ke DPT, bukan waktu login)*
- `notes text` *(wajib non-empty saat `source = 'VALIDATOR_ADDED'`)*

Constraint kunci:
- `UNIQUE (election_id, nim)`
- `UNIQUE (election_id, auth_user_id)` (partial: `WHERE auth_user_id IS NOT NULL`)
- `UNIQUE (election_id, email_normalized)` (partial: `WHERE email_normalized IS NOT NULL`)
- `CHECK (email_normalized IS NULL OR nim = extract_itera_nim(email_normalized))`
- `CHECK (voted_at IS NULL OR (auth_user_id IS NOT NULL AND email_normalized IS NOT NULL))`

---

## 9. Edge Cases Utama

| ID | Kondisi | Respons yang Diharapkan |
|---|---|---|
| EC-01 | Email di luar `@student.itera.ac.id` atau NIM ≠ 9 digit | Ditolak di `/auth/callback` & RPC; `signOut()` otomatis. |
| EC-02 | Tidak ada periode `OPEN` | Tidak ada pengikatan akun atau suara baru; tampil status belum dibuka/ditutup. |
| EC-03 | Email valid, tetapi NIM tidak ada di `election_dpt` | Ditolak masuk bilik suara dengan instruksi menghubungi panitia/Validator. |
| EC-04 | NIM ada di DPT & belum memilih | Ikat `auth_user_id`/`email_normalized`, langsung buka akses `/surat-suara`. |
| EC-05 | Validator menambahkan NIM susulan saat `OPEN` | Tercatat `source = 'VALIDATOR_ADDED'`, `added_by`, `added_at`, `notes`, dan `audit_logs`; pemilih langsung bisa refresh & memilih. |
| EC-06 | Validator menambahkan NIM yang sudah ada di DPT periode sama | Ditolak oleh `UNIQUE (election_id, nim)` dengan pesan aman. |
| EC-07 | Validator menambahkan NIM tanpa alasan (`notes` kosong) | Ditolak di RPC. |
| EC-08 | Validator mencoba menambah NIM saat `CLOSED` atau `LOCKED` | Ditolak di database. |
| EC-09 | Dua request `cast_vote()` paralel dari pemilih sama | Row lock `FOR UPDATE` di `election_dpt` menjamin maksimal 1 ballot sukses. |
| EC-10 | Pilihan tidak lengkap / duplikat posisi / kandidat lintas periode | `cast_vote()` membatalkan seluruh transaksi secara atomik. |
| EC-11 | Admin meminta hasil suara kandidat saat `OPEN` | Ditolak; hanya statistik turnout DPT yang tersedia. |
| EC-12 | File DPT `.xlsx` di folder lokal | Diabaikan oleh `.gitignore`, tidak pernah di-commit ke Git. |
| EC-13 | Periode baru dibuka tahun berikutnya | Baris `election_dpt` independen per `election_id`; status `VOTED` tahun lalu tidak terbawa. |

---

## 10. Riwayat Perubahan

- **v2.0 — 24 Desember 2026:**
  - Mengganti skema verifikasi manual per pemilih (`PENDING` → `VALIDATED`) menjadi **skema DPT otomatis berbasis NIM 9 digit** (`public.election_dpt`).
  - Mengubah peran `validator/` menjadi panitia **monitoring DPT & penambahan NIM DPT susulan** (`add_dpt_voter` dengan alasan wajib & audit log).
  - Menetapkan kolom `Agama` **tidak disimpan** di database.
  - Mengaktifkan **statistik turnout nyata** (`voted_count / total_dpt` + breakdown angkatan/fakultas/prodi) saat periode `OPEN`.
  - Mengarsipkan desain v1.2 di branch Git `archive/v1-manual-validation`.
- **v1.2 — 12 Oktober 2026:** Baseline awal tanpa DPT (diarsipkan di branch `archive/v1-manual-validation`).
