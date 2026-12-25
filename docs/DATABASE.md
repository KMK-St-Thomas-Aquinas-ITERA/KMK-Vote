# Dokumentasi Database & Kontrak Integrasi SORA KMK v2.0

**Acuan:** PRD SORA KMK v2.0 ([prd.md](file:///c:/Users/user/Documents/Pemira-KMK/prd.md))  
**Skema Aktif (`main`):** DPT Otomatis + DPT Susulan Validator (Arsip skema manual v1.2 ada di branch `archive/v1-manual-validation`)  
**Proyek Supabase Aktif:** `KMK-VOTING` (`xgcpbqmjhlxazledjxgt`, region `ap-southeast-1`)  
**Target Aplikasi:**
- `voting` (Port `3010` — Staf 3)
- `validator` (Port `3020` — Staf 2)
- `admin` (Port `3030` — Staf 1)

---

## 1. Struktur File Database (`supabase/`)

| Path | Fungsi |
|---|---|
| `supabase/config.toml` | Konfigurasi proyek lokal Supabase (`kmk-voting`, PostgreSQL 17, port Auth/Storage/Realtime). |
| `supabase/migrations/20261120000001_core_schema_and_tables.sql` | Schema `private`, helper ekstraksi NIM 9 digit & sanitasi CSV, serta tabel inti beserta constraint & indeks. |
| `supabase/migrations/20261120000002_lifecycle_and_freeze_triggers.sql` | Trigger penegakan siklus periode (`DRAFT → OPEN → CLOSED → LOCKED`), kesiapan pembukaan pemilu, pembekuan konfigurasi setelah `OPEN`, imutabilitas `LOCKED`, proteksi Admin terakhir, dan guard penulisan ballot. |
| `supabase/migrations/20261120000003_rls_storage_and_realtime.sql` | Helper otorisasi sesi (`private.is_active_admin`, `private.is_active_validator`, `private.is_active_staff`), RLS tabel inti, bucket & policy `candidate-photos`, serta publikasi Realtime. |
| `supabase/migrations/20261120000004_transactional_rpcs.sql` | RPC lifecycle periode, kelola staff, rekapitulasi, dan ekspor CSV hasil. |
| `supabase/migrations/20261224000001_dpt_schema_v2.sql` | **Migrasi v2.0:** Menambah `public.election_dpt`, trigger integritas, RLS & Realtime `election_dpt`, RPC `check_or_bind_dpt_voter`, `add_dpt_voter`, `import_dpt_batch`, serta memperbarui `get_my_voter_status`, `cast_vote`, `get_election_participation_stats`, dan `export_participants_csv`. |
| `supabase/migrations/20261225000001_dpt_admin_rpcs.sql` | **Migrasi 06 (v2.0 Admin):** Menambah `public.update_dpt_voter`, `public.delete_dpt_voter` (khusus `DRAFT`), index `study_program`, dan breakdown `by_study_program` pada `get_election_participation_stats`. |
| `supabase/migrations/20261225000002_validator_draft_election_access.sql` | Mengizinkan Validator aktif membaca daftar periode DRAFT; diperlukan agar UI Validator dapat memilih periode tempat penambahan DPT susulan diizinkan. |
| `supabase/tests/02_sora_kmk_dpt_v2_verification.sql` | Suite pengujian otomatis SORA KMK v2.0 (EC-01 s/d EC-13, isolasi RLS, DPT susulan Validator, atomisitas `cast_vote`, statistik turnout, dan sanitasi CSV). |
| `supabase/tests/04_validator_draft_election_access.sql` | Memastikan Validator aktif dapat membaca periode DRAFT melalui RLS. |

---

## 2. Tabel Utama v2.0

### 2.1 `public.election_dpt` (Daftar Pemilih Tetap)
Menyimpan daftar mahasiswa yang berhak memilih pada suatu periode. **Kolom `agama` sengaja TIDAK disimpan.**
- **Kolom utama:** `id (uuid)`, `election_id (uuid)`, `nim (text, 9 digit)`, `full_name (text)`, `faculty (text)`, `study_program (text)`, `gender ('L' | 'P')`, `cohort_year (integer)`, `auth_user_id (uuid, nullable)`, `email_normalized (text, nullable)`, `voted_at (timestamptz, nullable)`, `source ('IMPORT' | 'VALIDATOR_ADDED' | 'ADMIN_ADDED')`, `added_by (uuid)`, `added_at (timestamptz)`, `notes (text)`.
- **Constraint & Aturan database:**
  - `UNIQUE (election_id, nim)` mencegah duplikasi NIM dalam 1 periode.
  - Partial unique index pada `(election_id, auth_user_id)` dan `(election_id, email_normalized)` saat tidak `NULL`.
  - `email_normalized` wajib berakhiran `@student.itera.ac.id` dengan NIM 9 digit yang **persis sama** dengan kolom `nim`.
  - `source = 'VALIDATOR_ADDED'` mewajibkan `notes` tidak kosong.
  - Status pemilih diturunkan dari `voted_at`:
    - `voted_at IS NULL` → `'BELUM_MEMILIH'`
    - `voted_at IS NOT NULL` → `'VOTED'`
  - Setelah `voted_at` terisi, baris DPT menjadi *immutable*.
  - Perubahan DPT hanya diizinkan saat periode `DRAFT` atau `OPEN` (hapus hanya saat `DRAFT` dan belum memilih).
  - RLS: pemilih hanya boleh `SELECT` baris miliknya sendiri (`auth_user_id = auth.uid()`); staf aktif (`ADMIN`/`VALIDATOR`) boleh `SELECT` semua baris. Penulisan hanya melalui RPC `SECURITY DEFINER`.

### 2.2 Tabel Inti Lainnya
- **`public.elections`**: siklus `DRAFT → OPEN → CLOSED → LOCKED`, maksimal 1 periode `OPEN`.
- **`public.staff_access`**: allowlist `ADMIN` & `VALIDATOR` aktif.
- **`public.election_positions`**: jabatan dinamis per periode (freeze setelah `OPEN`).
- **`public.candidates`**: kandidat per jabatan & periode (freeze setelah `OPEN`, tidak memiliki kolom `tagline`; gunakan `profile`).
- **`public.ballots` & `public.ballot_selections`**: surat suara **anonim penuh** (tanpa FK identitas, tanpa timestamp, tanpa akses langsung klien).
- **`public.audit_logs`**: log append-only untuk aksi admin/validator (termasuk `ADD_DPT_VOTER` dan `IMPORT_DPT_BATCH`).

---

## 3. Kontrak RPC untuk Ketiga Aplikasi

### 3.1 Aplikasi Voting (`voting` — Staf 3)

1. **Cek & Ikat DPT Saat Login (`check_or_bind_dpt_voter`)**
   ```ts
   const { data, error } = await supabase.rpc('check_or_bind_dpt_voter', {
     p_display_name: session.user.user_metadata?.full_name ?? null,
   });
   ```
   - `status: 'NO_OPEN_ELECTION'` → tidak ada periode `OPEN`.
   - `status: 'NOT_IN_DPT'` → NIM tidak ada di `public.election_dpt`; tampilkan layar informatif + tombol muat ulang.
   - `status: 'OK'` → mengembalikan `{ election, voter }` dengan `voter.voter_status: 'BELUM_MEMILIH' | 'VOTED'`. Saat login pertama kali, `auth_user_id` dan `email_normalized` otomatis terikat.

2. **Cek Status Read-Only (`get_my_voter_status`)**
   ```ts
   const { data, error } = await supabase.rpc('get_my_voter_status', {
     p_election_id: electionId, // opsional
   });
   ```
   Mengembalikan `{ election, voter, in_dpt, is_valid_itera_email }`.

3. **Kirim Suara Atomik (`cast_vote`)**
   ```ts
   const { data, error } = await supabase.rpc('cast_vote', {
     p_election_id: activeElectionId,
     p_selections: [
       { position_id: posKahimId, candidate_id: selectedKahimId },
       { position_id: posSenatorId, candidate_id: selectedSenatorId },
     ],
   });
   ```
   Mengembalikan `{ status: 'OK', election_id, voter_id, voter_status: 'VOTED', voted_at }`. Tidak pernah mengembalikan `ballot_id` atau pilihan kandidat.

### 3.2 Aplikasi Validator (`validator` — Staf 2)

1. **Monitoring DPT Realtime**
   - Query `public.election_dpt` dengan `.eq('election_id', activeElectionId)` (filter: Semua, Belum Memilih `voted_at IS NULL`, Sudah Memilih `voted_at IS NOT NULL`, Susulan `source = 'VALIDATOR_ADDED'`).
   - Subscribe ke channel Postgres Changes untuk tabel `public.election_dpt`.
   - Validator aktif dapat membaca periode `DRAFT`, `OPEN`, `CLOSED`, dan `LOCKED`; penulisan tetap hanya melalui RPC dan aturan lifecycle database.
2. **Menambahkan DPT Susulan (`add_dpt_voter`)**
   ```ts
   const { data, error } = await supabase.rpc('add_dpt_voter', {
     p_election_id: activeElectionId,
     p_nim: '123450001',
     p_full_name: 'Nama Mahasiswa',
     p_faculty: 'FTI',            // opsional
     p_study_program: 'Informatika', // opsional
     p_gender: 'L',               // opsional ('L' | 'P')
     p_cohort_year: 2023,         // opsional
     p_notes: 'Sudah cek KTM dan surat aktif', // WAJIB untuk Validator
   });
   ```
   Hanya diizinkan saat periode `DRAFT` atau `OPEN`; otomatis mencatat `source = 'VALIDATOR_ADDED'`, `added_by`, `added_at`, dan `audit_logs`.

### 3.3 Aplikasi Admin (`admin` — Staf 1)

1. **Bootstrap Admin Pertama (1x via SQL Editor):**
   ```sql
   SELECT public.bootstrap_first_admin('email.admin@student.itera.ac.id');
   ```
2. **Impor Massal DPT Awal (`import_dpt_batch`, hanya saat `DRAFT`):**
   ```ts
   const { data, error } = await supabase.rpc('import_dpt_batch', {
     p_election_id: draftElectionId,
     p_rows: [
       {
         nim: '120140140',
         full_name: 'Contoh Mahasiswa',
         faculty: 'FTI',
         study_program: 'Teknik Informatika',
         gender: 'L',
         cohort_year: 2020,
       },
     ],
   });
   ```
   Kunci `agama` (bila ada pada payload) sengaja diabaikan dan tidak pernah disimpan.
3. **Koreksi & Hapus DPT (`update_dpt_voter`, `delete_dpt_voter`, khusus `ADMIN` aktif):**
   ```ts
   // Koreksi data DPT yang belum memilih (diizinkan saat DRAFT atau OPEN; nim terkunci)
   await supabase.rpc('update_dpt_voter', {
     p_dpt_id: dptId,
     p_full_name: 'Nama Lengkap Koreksi',
     p_faculty: 'FTI',
     p_study_program: 'Teknik Informatika',
     p_gender: 'L',
     p_cohort_year: 2023,
     p_notes: null,
     p_reason: 'Typo nama pada impor awal',
   });

   // Hapus baris DPT (hanya saat DRAFT dan belum memilih)
   await supabase.rpc('delete_dpt_voter', {
     p_dpt_id: dptId,
     p_reason: 'Baris salah impor saat DRAFT',
   });
   ```
   Keduanya otomatis mencatat jejak audit ke `public.audit_logs`.
4. **Statistik Turnout DPT (`get_election_participation_stats`):**
   Mengembalikan `total_dpt`, `voted_count`, `unvoted_count`, `turnout_percent`, `import_count`, `validator_added_count`, `admin_added_count`, `by_cohort[]`, `by_faculty[]`, dan `by_study_program[]` (`{ faculty, study_program, total_dpt, voted_count, turnout_percent }`).
5. **Kelola Staff, Lifecycle, Foto Kandidat, Rekapitulasi & CSV:**
   - `manage_staff_access`, `open_election`, `close_election`, `lock_election`
   - Bucket `candidate-photos` dengan prefix `<election_id>/` (hanya bisa diubah saat `DRAFT`)
   - `get_election_results`, `export_election_results_csv`, `export_participants_csv` (CSV DPT tanpa `agama` dan tanpa pilihan suara).
