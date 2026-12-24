# Pembagian Tanggung Jawab Tim SORA KMK

**Produk:** SORA KMK — Sistem Pemilihan Digital Keluarga Mahasiswa Katolik ITERA  
**Versi dokumen:** 2.0  
**Tanggal revisi:** 24 Desember 2026  
**Acuan:** PRD SORA KMK v2.0 ([prd.md](file:///c:/Users/user/Documents/Pemira-KMK/prd.md)) dan Roadmap v2.0 ([roadmap.md](file:///c:/Users/user/Documents/Pemira-KMK/roadmap.md))  
**Arsip pembagian tugas v1.2:** Branch Git `archive/v1-manual-validation`  
**Komposisi tim:** 1 Project Manager (PM) + 3 staf pengembang

---

## 1. Ringkasan Perubahan Peran (v1.2 → v2.0)

Karena mekanisme pemilihan berubah menjadi **DPT Otomatis berbasis NIM 9 digit**:
- **Staf 3 (`voting/`):** Alur menjadi lebih simpel — tidak ada lagi layar tunggu `PENDING` / *"Temui Validator"*. Jika NIM cocok di DPT, pemilih langsung memilih kandidat.
- **Staf 2 (`validator/`):** Peran berubah dari *"verifikasi manual semua pemilih"* menjadi **monitoring DPT secara real-time & penambahan NIM DPT susulan** (`add_dpt_voter`) untuk anggota KMK yang terlewat di DPT awal.
- **Staf 1 (`admin/` + database):** Menambah fitur **impor & manajemen DPT**, **turnout partisipasi nyata** (persentase + breakdown angkatan/fakultas/prodi), serta memantau DPT tambahan dari Validator di `audit_logs`.

---

## 2. Struktur Tim & Tanggung Jawab

### 2.1 PM / Product Owner
- Menjaga konsistensi `prd.md`, `roadmap.md`, dan kontrak database `docs/DATABASE.md`.
- Memimpin penyusunan & audit final **DPT awal** (memastikan NIM 9 digit valid, tidak duplikat, kolom `Agama` tidak diimpor ke DB, dan file Excel/CSV **tidak pernah di-commit ke Git**).
- Menentukan SOP hari-H untuk **DPT susulan oleh Validator** (bukti identitas apa yang wajib dicek, misalnya KTM/KRS, dan format alasan `notes`).
- Mengoordinasikan integrasi lintas 3 aplikasi, uji end-to-end, simulasi pemilu, dan checklist pra-hari-H (aktifasi proyek Supabase `KMK-VOTING`, *Publish App* Google OAuth, bootstrap Admin).
- Meninjau Pull Request yang menyentuh migration SQL, RLS, RPC, atau kontrak data.

### 2.2 Staf 1 — Aplikasi `admin/` + Implementasi Database
- **Database (`supabase/`):**
  - Menulis migration v2.0 (`public.election_dpt`, `check_or_bind_dpt_voter`, `add_dpt_voter`, pembaruan `cast_vote`, `get_my_voter_status`, `get_election_participation_stats`, `export_participants_csv`, RLS & Realtime).
  - Menjalankan pengujian SQL otomatis (`supabase/tests/`) dan push migration ke proyek **`KMK-VOTING` (`xgcpbqmjhlxazledjxgt`)**.
  - Memastikan skrip impor DPT lokal (di luar Git) bersih dan idempoten.
- **Aplikasi `admin/`:**
  - Menghapus `mock-repository.ts` & `sora_mock_session`, sambungkan ke Supabase Auth (`ADMIN` aktif di `staff_access`).
  - Mengelola periode (`DRAFT → OPEN → CLOSED → LOCKED`), jabatan dinamis, kandidat, dan upload foto (`candidate-photos`).
  - **Fitur DPT:** impor CSV DPT awal (saat `DRAFT`), lihat/cari/filter seluruh DPT beserta badge sumber (`IMPORT`, `VALIDATOR_ADDED`, `ADMIN_ADDED`), tambah susulan (`ADMIN_ADDED`), dan koreksi data DPT yang belum memilih.
  - Mengelola allowlist `staff_access` (`VALIDATOR` / `ADMIN`).
  - Menampilkan **statistik turnout nyata** saat `OPEN` (tanpa suara kandidat), rekap agregat & ekspor CSV terpisah setelah `CLOSED`/`LOCKED`, serta halaman `audit_logs`.

### 2.3 Staf 2 — Aplikasi `validator/` (Panitia DPT Susulan)
- Menghapus `demo-data.ts` & `demo-validators.ts`, sambungkan ke Supabase Auth + cek allowlist `staff_access` (`VALIDATOR` atau `ADMIN` aktif).
- Mengubah dashboard utama menjadi **daftar DPT periode aktif** (pencarian NIM/nama, filter Angkatan/Fakultas/Prodi/Sumber DPT/Status memilih).
- Membuat form **Tambah NIM DPT Susulan** yang memanggil RPC **`public.add_dpt_voter()`** dengan validasi NIM 9 digit & **alasan (`notes`) wajib diisi**.
- Menampilkan riwayat DPT susulan yang ditambahkan oleh Validator tersebut beserta status periode (tombol tambah otomatis nonaktif saat `CLOSED`/`LOCKED`).
- Mengintegrasikan **Supabase Realtime** pada `public.election_dpt` (dengan fallback tombol refresh manual saat koneksi putus).
- **Batasan:** tidak ada fitur hapus DPT, tidak bisa mengubah baris yang sudah `VOTED`, dan tidak ada akses ke suara kandidat.

### 2.4 Staf 3 — Aplikasi `voting/`
- Menyesuaikan [voting/src/lib/voting/api.ts](file:///c:/Users/user/Documents/Pemira-KMK/voting/src/lib/voting/api.ts), `types.ts`, dan `use-voter.ts` ke skema DPT v2.0:
  - Memanggil `check_or_bind_dpt_voter()` saat periode `OPEN` (sudah memakai `/auth/callback` server-side + validasi `@student.itera.ac.id` & 9 digit NIM).
  - Menghapus layar tunggu `PENDING` / *"Temui Validator"*.
  - Menambahkan tampilan jelas untuk kondisi **NIM tidak terdaftar di DPT** (lengkap dengan tombol *Muat ulang status* agar mahasiswa langsung bisa masuk setelah didaftarkan Validator).
  - Memastikan pemilih terdaftar & belum memilih langsung diarahkan/membuka `/surat-suara`.
  - Memastikan `cast_vote()` dan pemeriksaan timeout (`get_my_voter_status`) berjalan mulus serta langsung menampilkan `/selesai` (`VOTED`).
- Menguji end-to-end dengan akun `@student.itera.ac.id` asli (termasuk skenario NIM tidak terdaftar → ditambahkan Validator → refresh → memilih → login ulang tetap `VOTED`).

---

## 3. Matriks Pembagian Area

| Area | Penanggung jawab | Reviewer / Pendukung | Catatan |
|---|---|---|---|
| PRD, SOP DPT susulan, audit data DPT | PM | Semua anggota | File Excel/CSV DPT wajib di luar Git. |
| Migration v2.0, RLS, RPC, pengujian DB | Staf 1 | PM + Staf 2 & 3 uji dari sisi app | Diterapkan ke proyek `KMK-VOTING` (`xgcpbqmjhlxazledjxgt`). |
| Aplikasi `admin/` | Staf 1 | PM | Ganti mock ke Supabase + tambah halaman DPT & turnout nyata. |
| Aplikasi `validator/` | Staf 2 | PM + Staf 1 | Daftar DPT, tambah NIM susulan (`add_dpt_voter`), Realtime. |
| Aplikasi `voting/` | Staf 3 | PM + Staf 1 | Sudah pakai Supabase asli; sesuaikan ke `check_or_bind_dpt_voter`. |
| Pengujian E2E & kesiapan hari-H | PM | Semua anggota | Simulasi penuh `DRAFT → OPEN → CLOSED → LOCKED`. |

---

## 4. Aturan Kolaborasi Git & Keamanan

- **Branch `main`:** basis aktif untuk skema v2.0 (DPT otomatis + DPT susulan Validator).
- **Branch `archive/v1-manual-validation`:** arsip *read-only* skema v1.2 lama.
- **Branch fitur:** `feat/db-dpt`, `feat/admin-*`, `feat/validator-*`, `feat/voting-*`, `fix/*`.
- **Dilarang keras di-commit ke Git:**
  - `.env` / `.env*.local`
  - `service_role` / secret key Supabase atau Google OAuth Client Secret
  - File data pribadi mahasiswa (`*.xlsx`, `*.xls`, `Data Mhs Katolik*`, CSV DPT asli)
  - `supabase/.temp/`
- **Checklist sebelum merge PR:**
  1. `npx tsc --noEmit`, `npm run lint`, dan `npm run build` lulus di aplikasi yang diubah.
  2. Perubahan skema SQL, RLS, atau RPC wajib disertai pembaruan `docs/DATABASE.md` dan ditinjau PM.
  3. Tidak ada akses langsung klien ke `ballots` / `ballot_selections`.
  4. Semua aksi sensitif (impor DPT, tambah NIM susulan, transisi periode, ubah staf) tercatat di `audit_logs`.
