# ROADMAP PENGERJAAN SORA KMK

**Produk:** SORA KMK — Sistem Pemilihan Digital Keluarga Mahasiswa Katolik ITERA  
**Versi roadmap:** 2.0  
**Tanggal revisi:** 24 Desember 2026  
**Acuan kebutuhan:** PRD SORA KMK v2.0 ([prd.md](file:///c:/Users/user/Documents/Pemira-KMK/prd.md))  
**Arsip skema v1.2:** Branch Git `archive/v1-manual-validation`  
**Aplikasi:** `voting/`, `validator/`, `admin/`  
**Stack:** Next.js App Router (`16.5.3`), TypeScript, Tailwind CSS, Supabase PostgreSQL (`KMK-VOTING` / `xgcpbqmjhlxazledjxgt`), Supabase Auth, Supabase Realtime, Supabase Storage

---

## 1. Status Terkini Proyek (Per 24 Desember 2026)

| Area | Status | Keterangan |
|---|---|---|
| Fondasi monorepo & Next.js `16.5.3` | **Selesai** | Ketiga app (`voting/`, `validator/`, `admin/`) sudah memakai `16.5.3` + helper Supabase SSR + `.env.local` proyek `KMK-VOTING`. |
| Arsip skema lama (v1.2) | **Selesai** | Tersimpan aman di branch `archive/v1-manual-validation`. |
| Skema DB v1.2 di `KMK-VOTING` | **Selesai (akan diperbarui ke v2.0)** | 4 migration awal sudah aktif; berikutnya ditambah migration DPT v2.0 (`election_dpt` + update RPC). |
| UI `voting/` | **Perlu penyesuaian ke DPT** | Sudah terhubung Supabase asli; tinggal hapus layar tunggu `PENDING` dan arahkan ke `check_or_bind_dpt_voter()` + state *"NIM belum terdaftar di DPT"*. |
| UI `admin/` | **Mock selesai, belum integrasi Supabase** | Sudah ter-merge ke `main`; perlu ditambah menu DPT (impor, cari/filter, tambah susulan, turnout nyata) + integrasi Supabase asli. |
| UI `validator/` | **Mock selesai (v1.2), perlu penyesuaian v2.0** | Sudah ter-merge ke `main`; perlu diubah dari tombol "Verifikasi" ke **daftar DPT + form Tambah NIM Susulan** + integrasi Supabase Realtime. |
| File data DPT awal (831 mahasiswa) | **Siap (perlu `Ctrl+S` kolom NIM)** | `Data Mhs Katolik.xlsx` sudah masuk `.gitignore`; kolom `Agama` tidak akan diimpor ke DB. |

---

## 2. Tahapan Eksekusi Menuju Rilis (Skema v2.0)

### Tahap 1 — Dokumentasi & Arsip (Selesai)
- Arsipkan skema lama v1.2 ke branch `archive/v1-manual-validation`.
- Tambahkan `*.xlsx`, `*.xls`, `Data Mhs Katolik*` ke `.gitignore`.
- Perbarui `prd.md`, `roadmap.md`, dan `pembagian-tugas.md` ke v2.0.

### Tahap 2 — Migration Database DPT v2.0 & Verifikasi Otomatis
- Buat migration SQL baru (`supabase/migrations/*_dpt_schema_v2.sql`):
  - Tabel `public.election_dpt` (`UNIQUE (election_id, nim)`, partial unique `auth_user_id` & `email_normalized`, `source`, `added_by`, `added_at`, `notes`, **tanpa `agama`** dan **tanpa timestamp login**).
  - RPC `check_or_bind_dpt_voter(p_display_name text)`
  - RPC `add_dpt_voter(...)` (khusus `VALIDATOR` / `ADMIN` aktif saat `DRAFT` / `OPEN`, wajib alasan `notes`, catat `audit_logs`)
  - Update `get_my_voter_status()`
  - Update `cast_vote()` agar memeriksa `election_dpt` + `FOR UPDATE` row lock (tanpa syarat `VALIDATED` manual)
  - Update `get_election_participation_stats()` (turnout nyata + breakdown angkatan/fakultas/prodi + jumlah DPT awal vs susulan)
  - Update `export_participants_csv()` (status DPT terpisah dari CSV hasil suara)
  - RLS ketat pada `election_dpt` & daftarkan ke `supabase_realtime`
- Jalankan uji otomatis SQL (PostgreSQL 17) mencakup seluruh edge case `EC-01` s/d `EC-13`.
- Push migration ke proyek Supabase **`KMK-VOTING` (`xgcpbqmjhlxazledjxgt`)**.
- Perbarui `docs/DATABASE.md` sebagai kontrak resmi tim.

### Tahap 3 — Audit & Impor Data DPT Awal (831 Mahasiswa)
- Pastikan `Data Mhs Katolik.xlsx` sudah disimpan (`Ctrl+S`) dengan kolom G (`NIM`).
- Jalankan audit otomatis: cek 0 NIM kosong, 0 NIM bukan 9 digit, 0 duplikat NIM, dan kesesuaian prefix angkatan (`120`–`126`).
- Buat skrip impor lokal (di luar Git / tidak menyimpan data pribadi di repo) untuk memasukkan DPT ke periode `DRAFT` **tanpa kolom `Agama`**.
- Verifikasi total baris `election_dpt` di Supabase = jumlah baris valid hasil audit.

### Tahap 4 — Konfigurasi Auth & Bootstrap Admin (`KMK-VOTING`)
- Aktifkan Google OAuth di **Authentication → Sign In / Providers → Google** proyek `KMK-VOTING`.
- Pastikan *Authorized redirect URI* di Google Cloud Console = `https://xgcpbqmjhlxazledjxgt.supabase.co/auth/v1/callback`.
- Daftarkan Redirect URLs aplikasi (`3000`, `3010`, `3020`, `3030` + domain produksi saat deploy).
- Jalankan `SELECT public.bootstrap_first_admin('<email-admin>');` di SQL Editor.
- Rotate Google OAuth Client Secret sebelum hari-H.

### Tahap 5 — Penyesuaian & Integrasi Aplikasi `voting/`
- Update `api.ts`, `types.ts`, dan `use-voter.ts` ke `check_or_bind_dpt_voter()`, `get_my_voter_status()`, dan `cast_vote()` berbasis `election_dpt`.
- Hapus alur tunggu `PENDING` / *"Temui Validator"*.
- Tambahkan tampilan jelas untuk kondisi **NIM tidak terdaftar di DPT** (dengan tombol *Muat ulang status* agar pemilih langsung bisa masuk setelah ditambahkan Validator).
- Pulihkan `.env.example` bila diperlukan dan pastikan seluruh build/lint/typecheck lulus.

### Tahap 6 — Penyesuaian & Integrasi Aplikasi `validator/`
- Ganti `demo-data.ts` & `demo-validators.ts` dengan koneksi Supabase Auth + cek allowlist `staff_access` (`VALIDATOR` / `ADMIN` aktif).
- Ubah tabel utama menjadi **daftar DPT periode aktif** (pencarian NIM/nama, filter Angkatan/Fakultas/Prodi/Sumber/Status memilih).
- Ganti tombol *"Verifikasi"* dengan modal/form **Tambah NIM DPT Susulan** (`add_dpt_voter`) yang mewajibkan alasan (`notes`).
- Sambungkan Supabase Realtime pada `election_dpt` (dengan fallback tombol refresh manual).
- Tampilkan riwayat penambahan DPT susulan yang dilakukan oleh Validator tersebut.

### Tahap 7 — Integrasi Aplikasi `admin/`
- Ganti `mock-repository.ts` & `sora_mock_session` dengan Supabase Auth (`ADMIN` aktif di `staff_access`).
- Sambungkan CRUD periode, jabatan, kandidat, upload foto (`candidate-photos`), kelola allowlist `Validator`, dan transisi manual `DRAFT → OPEN → CLOSED → LOCKED`.
- Tambahkan halaman **DPT**: lihat/cari/filter semua DPT, badge sumber (`IMPORT` / `VALIDATOR_ADDED` / `ADMIN_ADDED`), impor massal CSV (hanya `DRAFT`), dan tambah susulan (`ADMIN_ADDED`).
- Sambungkan statistik **turnout nyata** saat `OPEN` (persentase + breakdown angkatan/fakultas/prodi), rekap agregat (`get_election_results`), ekspor CSV terpisah setelah `CLOSED`/`LOCKED`, dan halaman `audit_logs`.

### Tahap 8 — Pengujian End-to-End & Simulasi Pemilu
- Uji penuh dengan data simulasi dari `DRAFT` → impor DPT → `OPEN`:
  1. Email non-`@student.itera.ac.id` ditolak di `/auth/callback`.
  2. Email valid tapi NIM **tidak ada** di DPT ditolak di `voting/`.
  3. Validator menambahkan NIM tersebut di `validator/` dengan alasan → tercatat di `audit_logs` & `source = 'VALIDATOR_ADDED'`.
  4. Mahasiswa refresh di `voting/` → langsung bisa membuka surat suara & memilih 1 kandidat per jabatan.
  5. Reload/login ulang langsung tampil `VOTED` dan tidak bisa memilih dua kali (termasuk request paralel).
  6. Admin melihat turnout nyata (bukan suara kandidat) saat `OPEN`.
  7. Admin menutup periode (`CLOSED`) → Validator tidak bisa menambah DPT lagi → Admin melihat rekap agregat & ekspor CSV → kunci (`LOCKED`).

### Tahap 9 — Deployment Production & Checklist Hari-H
- Deploy `voting/`, `validator/`, dan `admin/` ke URL resmi masing-masing (mis. subdomain terpisah) dengan env vars proyek `KMK-VOTING`.
- Tambahkan domain resmi ke *Redirect URLs* Supabase Auth & ubah status Google OAuth Consent Screen ke **`Publish App`**.
- Pastikan proyek Supabase `KMK-VOTING` berstatus **`ACTIVE_HEALTHY`** (tidak ter-pause) pada H-1 dan H-0.
- Pastikan DPT awal sudah terimpor, seluruh kandidat & foto final sudah benar, dan periode baru dibuka manual tepat saat hari-H.

---

## 3. Definisi Selesai (Release Gate)

Rilis dianggap siap digunakan untuk pemilu nyata apabila:
- Seluruh 3 aplikasi terhubung ke Supabase `KMK-VOTING` tanpa sisa data mock.
- Tidak ada email non-ITERA atau NIM di luar DPT yang bisa mengirim suara.
- DPT susulan oleh Validator berfungsi hanya saat `DRAFT`/`OPEN`, wajib alasan, dan tercatat di `audit_logs`.
- Tidak mungkin terjadi suara ganda (1 baris DPT = maksimal 1 surat suara per periode).
- Isi surat suara tidak memiliki relasi langsung ke `election_dpt`.
- Rekap kandidat hanya terbuka setelah `CLOSED`/`LOCKED`.
- Simulasi penuh `DRAFT → OPEN → CLOSED → LOCKED` lulus tanpa bug kritis.
