# SORA KMK — Database Architecture & Security Design Specification

**Tanggal:** 20 November 2026  
**Status:** Disetujui  
**Target Proyek Supabase:** `kmk-voting` (Organisasi: `Mario Sitepu` / `cvmqttzguvudxjhgfdfh`, Region: `ap-southeast-1`)  
**Acuan:** PRD SORA KMK v1.2 (`prd.md`), Roadmap v1.0 (`roadmap.md`), Pembagian Tugas (`pembagian-tugas.md`)

---

## 1. Tujuan & Mengapa (Intent & Why)

Membangun fondasi database PostgreSQL di Supabase untuk **SORA KMK** (Sistem E-Voting Keluarga Mahasiswa Katolik ITERA) yang melayani tiga aplikasi web (`voting`, `validator`/`validating`, dan `admin`) dalam satu proyek Supabase bersama. Database harus menjadi sumber kebenaran tunggal yang menegakkan aturan pemilihan, isolasi periode multi-tahun, pemisahan identitas pemilih dari isi surat suara, dan pencegahan suara ganda secara atomik tanpa bergantung pada validasi frontend.

---

## 2. Goals, Non-Goals, dan Anti-Goals

### Goals
- Mengimplementasikan 8 tabel inti (`elections`, `staff_access`, `election_participants`, `election_positions`, `candidates`, `ballots`, `ballot_selections`, `audit_logs`) beserta helper otorisasi di schema `private`.
- Menegakkan aturan email `@student.itera.ac.id` dan ekstraksi 9 digit NIM (`\.([0-9]{9})@student\.itera\.ac\.id$`) di level fungsi database dan constraint.
- Menjamin maksimal satu periode berstatus `OPEN` pada satu waktu dengan partial unique index.
- Menegakkan siklus hidup periode satu arah `DRAFT → OPEN → CLOSED → LOCKED` secara manual oleh Admin aktif, dengan pembekuan konfigurasi setelah `OPEN` dan imutabilitas data pada `LOCKED`.
- Memisahkan sepenuhnya tabel partisipasi (`election_participants`) dari tabel surat suara (`ballots`, `ballot_selections`) tanpa foreign key identitas dan tanpa timestamp individual pada `ballots`.
- Menyediakan RPC transaksional atomik untuk registrasi partisipan saat `OPEN`, verifikasi fisik oleh Validator, pengiriman suara (`cast_vote`) dengan row-level locking (`FOR UPDATE`), statistik partisipasi, rekapitulasi hasil agregat (hanya saat `CLOSED`/`LOCKED`), dan ekspor CSV aman (dengan sanitasi formula spreadsheet).
- Menerapkan Row Level Security (RLS) pada seluruh tabel `public`, kebijakan Supabase Storage (`candidate-photos`), dan publikasi Supabase Realtime (`election_participants`).

### Non-Goals
- Sistem DPT atau impor daftar pemilih eksternal.
- Status `REJECTED` (peserta yang belum disetujui tetap `PENDING`).
- Pencatatan timestamp login (`first_login_at`, `last_login_at`, atau `created_at` pada `election_participants`).
- Pengaturan `min_selections` / `max_selections` (setiap posisi aktif selalu wajib dipilih tepat 1 kandidat).
- Penjadwalan buka/tutup otomatis berbasis cron.

### Anti-Goals (Kegagalan Meskipun Secara Teknis Jalan)
- Menyimpan `participant_id`, `auth_user_id`, `email`, `nim`, atau `created_at` pada `ballots` / `ballot_selections`.
- Mengizinkan direct `INSERT`, `UPDATE`, `DELETE`, atau `SELECT` baris individual pada `ballots` / `ballot_selections` oleh role `anon` atau `authenticated`.
- Membocorkan perolehan suara per kandidat ketika periode masih `OPEN`.
- Mengizinkan dua request paralel dari satu pemilih menghasilkan lebih dari satu surat suara.

---

## 3. Pendekatan Arsitektur (Approaches)

1. **Pendekatan A (Dipilih): Hardened Relational Schema + Private Helper Schema + Atomic Security Definer RPCs**
   - Seluruh tabel bisnis berada di `public` dengan RLS ketat dan composite foreign keys (`(position_id, election_id)` dan `(candidate_id, position_id, election_id)`).
   - Fungsi pengecek role (`private.is_active_admin()`, `private.is_active_validator()`, `private.extract_itera_nim()`) ditempatkan di schema `private` yang tidak terekspos ke Data API.
   - Mutasi kritis (`cast_vote`, `register_or_get_participant`, `validate_participant`, transisi status periode, rekapitulasi hasil) dieksekusi melalui fungsi RPC `SECURITY DEFINER` dengan `SET search_path = ''` dan pemeriksaan `auth.uid()` / email sesi secara eksplisit.
   - *Kelebihan:* Menutup celah bypass RLS, menjamin atomisitas voting + `voted_at`, mencegah cross-period candidate injection di level constraint FK, dan lolos Supabase Security & Performance Advisors.
2. **Pendekatan B: Client-Side Direct Table Writes dengan RLS Murni**
   - Mengandalkan client melakukan `INSERT` ke `ballots` dan `UPDATE` ke `election_participants`.
   - *Alasan ditolak:* Melanggar PRD (`VOT-FR-08`) karena tidak dapat menjamin transaksi lintas tabel secara atomik tanpa mengekspos relasi pemilih ke ballot.

---

## 4. Spesifikasi Skema & Kontrak Database

### 4.1 Schema & Enum / Check Constraints
- Schema `private` untuk fungsi internal otorisasi dan trigger helper.
- Status periode (`elections.status`): `'DRAFT' | 'OPEN' | 'CLOSED' | 'LOCKED'`.
- Role staf (`staff_access.role`): `'ADMIN' | 'VALIDATOR'`.
- Status validasi (`election_participants.validation_status`): `'PENDING' | 'VALIDATED'`. Status tampilan `VOTED` diturunkan melalui kolom/ekspresi ketika `voted_at IS NOT NULL`.

### 4.2 Definisi 8 Tabel Inti
1. **`public.elections`**
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - `name text NOT NULL` (unik, trimmed, non-empty)
   - `period_key text NOT NULL UNIQUE` (mis. `'2026/2027'`)
   - `status text NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'OPEN', 'CLOSED', 'LOCKED'))`
   - `created_by uuid REFERENCES auth.users(id)`
   - `created_at timestamptz NOT NULL DEFAULT now()`
   - `opened_by uuid REFERENCES auth.users(id)`, `opened_at timestamptz`
   - `closed_by uuid REFERENCES auth.users(id)`, `closed_at timestamptz`
   - `locked_by uuid REFERENCES auth.users(id)`, `locked_at timestamptz`
   - Partial unique index: `CREATE UNIQUE INDEX elections_single_open_idx ON public.elections ((status)) WHERE status = 'OPEN';`

2. **`public.staff_access`**
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - `email_normalized text NOT NULL UNIQUE` (lowercase, trimmed, format email valid)
   - `role text NOT NULL CHECK (role IN ('ADMIN', 'VALIDATOR'))`
   - `is_active boolean NOT NULL DEFAULT true`
   - `created_by uuid REFERENCES auth.users(id)`
   - `created_at timestamptz NOT NULL DEFAULT now()`
   - `updated_at timestamptz NOT NULL DEFAULT now()`

3. **`public.election_participants`**
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - `election_id uuid NOT NULL REFERENCES public.elections(id) ON DELETE RESTRICT`
   - `auth_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT`
   - `email_normalized text NOT NULL` (wajib cocok `\.([0-9]{9})@student\.itera\.ac\.id$`)
   - `nim text NOT NULL` (wajib 9 digit angka dan sama dengan hasil ekstraksi dari `email_normalized`)
   - `display_name text`
   - `validation_status text NOT NULL DEFAULT 'PENDING' CHECK (validation_status IN ('PENDING', 'VALIDATED'))`
   - `validated_at timestamptz`
   - `validated_by uuid REFERENCES auth.users(id)`
   - `voted_at timestamptz`
   - **Tanpa** `created_at`, `updated_at`, `first_login_at`, `last_login_at`.
   - Constraints:
     - `UNIQUE (election_id, email_normalized)`
     - `UNIQUE (election_id, auth_user_id)`
     - `CHECK ((validation_status = 'PENDING' AND validated_at IS NULL AND validated_by IS NULL AND voted_at IS NULL) OR (validation_status = 'VALIDATED' AND validated_at IS NOT NULL))`
     - `CHECK (voted_at IS NULL OR (validation_status = 'VALIDATED' AND validated_at IS NOT NULL AND voted_at >= validated_at))`

4. **`public.election_positions`**
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - `election_id uuid NOT NULL REFERENCES public.elections(id) ON DELETE CASCADE`
   - `name text NOT NULL`
   - `display_order integer NOT NULL CHECK (display_order >= 1)`
   - `is_active boolean NOT NULL DEFAULT true`
   - `created_by uuid REFERENCES auth.users(id)`
   - `created_at timestamptz NOT NULL DEFAULT now()`
   - `updated_at timestamptz NOT NULL DEFAULT now()`
   - Constraints:
     - `UNIQUE (election_id, name)`
     - `UNIQUE (election_id, display_order)`
     - `UNIQUE (id, election_id)` (target composite FK)

5. **`public.candidates`**
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - `election_id uuid NOT NULL`
   - `position_id uuid NOT NULL`
   - `candidate_number integer CHECK (candidate_number IS NULL OR candidate_number >= 1)`
   - `name text NOT NULL`
   - `photo_path text`
   - `profile text`
   - `vision text`
   - `mission text`
   - `work_program text`
   - `is_active boolean NOT NULL DEFAULT true`
   - `created_by uuid REFERENCES auth.users(id)`
   - `created_at timestamptz NOT NULL DEFAULT now()`
   - `updated_at timestamptz NOT NULL DEFAULT now()`
   - Constraints:
     - `FOREIGN KEY (position_id, election_id) REFERENCES public.election_positions(id, election_id) ON DELETE CASCADE`
     - `UNIQUE (position_id, candidate_number)`
     - `UNIQUE (id, position_id, election_id)` (target composite FK dari `ballot_selections`)

6. **`public.ballots`**
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - `election_id uuid NOT NULL REFERENCES public.elections(id) ON DELETE RESTRICT`
   - `UNIQUE (id, election_id)`
   - **Tanpa** kolom identitas pemilih dan **tanpa** timestamp.

7. **`public.ballot_selections`**
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - `ballot_id uuid NOT NULL`
   - `election_id uuid NOT NULL`
   - `position_id uuid NOT NULL`
   - `candidate_id uuid NOT NULL`
   - Constraints:
     - `UNIQUE (ballot_id, position_id)`
     - `FOREIGN KEY (ballot_id, election_id) REFERENCES public.ballots(id, election_id) ON DELETE CASCADE`
     - `FOREIGN KEY (position_id, election_id) REFERENCES public.election_positions(id, election_id) ON DELETE RESTRICT`
     - `FOREIGN KEY (candidate_id, position_id, election_id) REFERENCES public.candidates(id, position_id, election_id) ON DELETE RESTRICT`

8. **`public.audit_logs`**
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - `actor_auth_user_id uuid REFERENCES auth.users(id)`
   - `actor_role text NOT NULL CHECK (actor_role IN ('ADMIN', 'VALIDATOR', 'SYSTEM'))`
   - `election_id uuid REFERENCES public.elections(id) ON DELETE SET NULL`
   - `action text NOT NULL`
   - `target_type text NOT NULL`
   - `target_id text`
   - `reason text`
   - `metadata jsonb NOT NULL DEFAULT '{}'::jsonb`
   - `created_at timestamptz NOT NULL DEFAULT now()`

### 4.3 RPC / Fungsi Database Resmi
1. `public.register_or_get_participant(p_display_name text DEFAULT NULL)`
   - Mengekstrak email dari sesi terautentikasi (`auth.jwt() ->> 'email'` / `auth.users`), memvalidasi suffix `@student.itera.ac.id` dan 9 digit NIM, mencari periode `OPEN`, melakukan upsert aman tanpa mereset status/timestamp, dan mengembalikan profil partisipan beserta status turunan (`PENDING | VALIDATED | VOTED`).
2. `public.get_my_voter_status(p_election_id uuid DEFAULT NULL)`
   - Mengembalikan status periode aktif dan status partisipan pemilih saat ini (`PENDING`, `VALIDATED`, `VOTED`).
3. `public.validate_participant(p_participant_id uuid)`
   - Hanya untuk `VALIDATOR` aktif saat periode `OPEN`. Mengubah `PENDING → VALIDATED`, mencatat `validated_at = now()`, `validated_by = auth.uid()`, dan menulis `audit_logs`. Idempoten/menolak jika sudah `VALIDATED` atau `VOTED`.
4. `public.cast_vote(p_election_id uuid, p_selections jsonb)`
   - Format `p_selections`: `[{"position_id": "...", "candidate_id": "..."}, ...]`.
   - Mengunci baris `election_participants` milik `auth.uid()` dengan `FOR UPDATE`, memverifikasi periode `OPEN`, `validation_status = 'VALIDATED'`, `voted_at IS NULL`, memverifikasi jumlah pilihan sama persis dengan seluruh posisi aktif pada periode tersebut (1 kandidat aktif per posisi aktif), menyisipkan `ballots` dan `ballot_selections`, mengisi `voted_at = now()`, dan mengembalikan status sukses tanpa mengembalikan pilihan kandidat.
5. `public.transition_election_status(p_election_id uuid, p_target_status text, p_reason text DEFAULT NULL)` (serta wrapper `open_election`, `close_election`, `lock_election`)
   - Hanya untuk `ADMIN` aktif. Memeriksa kesiapan periode sebelum `OPEN` (minimal 1 posisi aktif, setiap posisi aktif minimal 1 kandidat aktif, tidak ada periode lain yang `OPEN`), membekukan konfigurasi, dan mencatat `audit_logs`.
6. `public.get_election_participation_stats(p_election_id uuid)`
   - Untuk `ADMIN` (dan ringkasan `VALIDATOR`): total partisipan tercatat, jumlah `PENDING`, jumlah `VALIDATED` (belum memilih), dan jumlah `VOTED`. Tidak memuat suara kandidat.
7. `public.get_election_results(p_election_id uuid)`
   - Hanya untuk `ADMIN` aktif dan hanya ketika status periode `CLOSED` atau `LOCKED`. Mengembalikan agregat perolehan suara per posisi dan per kandidat. Menolak panggilan saat `OPEN` atau `DRAFT`.
8. `public.export_election_results_csv(p_election_id uuid)` & `public.export_participants_csv(p_election_id uuid)`
   - Hanya untuk `ADMIN` aktif setelah `CLOSED`/`LOCKED` (atau data partisipan untuk Admin). Memisahkan CSV hasil agregat dari CSV partisipasi, melakukan sanitasi formula spreadsheet (`=`, `+`, `-`, `@`, `\t`, `\r`), dan mencatat aksi ekspor ke `audit_logs`.
9. `public.manage_staff_access(p_email text, p_role text, p_is_active boolean, p_reason text DEFAULT NULL)`
   - Hanya untuk `ADMIN` aktif. Menambah/mengubah/menonaktifkan akses `VALIDATOR` atau `ADMIN`, mencegah penonaktifan Admin aktif terakhir, dan mencatat `audit_logs`.
