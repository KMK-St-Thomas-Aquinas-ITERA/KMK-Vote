# Dokumentasi Database & Kontrak Integrasi SORA KMK

**Acuan:** PRD SORA KMK v1.2 ([prd.md](file:///c:/Users/user/Documents/Pemira-KMK/prd.md))  
**Target Aplikasi:**
- `voting` (Port `3010` — Staf 3)
- `validator` / `validating` (Port `3020` — Staf 2)
- `admin` (Port `3030` — Staf 1)

---

## 1. Struktur File Database (`supabase/`)

| Path | Fungsi |
|---|---|
| `supabase/config.toml` | Konfigurasi proyek lokal Supabase (`kmk-voting`, PostgreSQL 17, port Auth/Storage/Realtime). |
| `supabase/migrations/20261120000001_core_schema_and_tables.sql` | Schema `private`, helper ekstraksi NIM 9 digit & sanitasi CSV, serta 8 tabel inti beserta constraint & indeks. |
| `supabase/migrations/20261120000002_lifecycle_and_freeze_triggers.sql` | Trigger penegakan siklus periode (`DRAFT → OPEN → CLOSED → LOCKED`), kesiapan pembukaan pemilu, pembekuan konfigurasi setelah `OPEN`, imutabilitas `LOCKED`, proteksi Admin terakhir, dan guard penulisan ballot. |
| `supabase/migrations/20261120000003_rls_storage_and_realtime.sql` | Helper otorisasi sesi (`private.is_active_admin`, `private.is_active_validator`), RLS pada 8 tabel, bucket & policy `candidate-photos`, serta publikasi Realtime (`election_participants`, `elections`). |
| `supabase/migrations/20261120000004_transactional_rpcs.sql` | Fungsi RPC transaksional (`SECURITY DEFINER`, `SET search_path = ''`) untuk registrasi partisipan, verifikasi fisik, pengiriman suara atomik, lifecycle periode, statistik partisipasi, rekapitulasi, dan ekspor CSV. |
| `supabase/seed.sql` | Data simulasi pengembangan (1 periode historis `2025/2026` berstatus `LOCKED` dan 1 periode `2026/2027` berstatus `DRAFT`). |
| `supabase/tests/01_sora_kmk_prd_verification.sql` | Suite pengujian otomatis seluruh kriteria penerimaan PRD v1.2 dan edge cases `EC-01` s/d `EC-22`. |

---

## 2. Kamus Data (8 Tabel Inti)

### 2.1 `public.elections`
Menyimpan metadata periode pemilihan dan status lifecycle.
- **Kolom utama:** `id (uuid)`, `name (text, unique)`, `period_key (text, unique)`, `status ('DRAFT' | 'OPEN' | 'CLOSED' | 'LOCKED')`, `created_by`, `created_at`, `opened_by`, `opened_at`, `closed_by`, `closed_at`, `locked_by`, `locked_at`.
- **Aturan database:**
  - Partial unique index `elections_single_open_idx` menjamin **maksimal 1 periode berstatus `OPEN`** secara global.
  - Trigger `trg_elections_lifecycle` menolak pembukaan (`DRAFT → OPEN`) bila belum ada minimal 1 posisi aktif atau ada posisi aktif tanpa kandidat aktif.
  - Tidak dapat dikembalikan dari `CLOSED`/`LOCKED` ke `OPEN`.

### 2.2 `public.staff_access`
Allowlist panitia yang berhak mengakses aplikasi `admin` dan `validator`.
- **Kolom utama:** `id (uuid)`, `email_normalized (text, unique)`, `role ('ADMIN' | 'VALIDATOR')`, `is_active (boolean)`, `created_by`, `created_at`, `updated_at`.
- **Aturan database:**
  - Role tidak pernah diambil dari `user_metadata` browser.
  - Trigger `trg_staff_access_integrity` mencegah penonaktifan atau penghapusan `ADMIN` aktif terakhir.

### 2.3 `public.election_participants`
Daftar akun mahasiswa ITERA yang login saat periode berstatus `OPEN`.
- **Kolom utama:** `id (uuid)`, `election_id (uuid)`, `auth_user_id (uuid)`, `email_normalized (text)`, `nim (text, 9 digit)`, `display_name (text)`, `validation_status ('PENDING' | 'VALIDATED')`, `validated_at (timestamptz)`, `validated_by (uuid)`, `voted_at (timestamptz)`.
- **Aturan database:**
  - **Tidak memiliki kolom timestamp login** (`first_login_at`, `last_login_at`, `created_at`, `updated_at`).
  - **Tidak memiliki nilai `REJECTED`**. Status tampilan pemilih (`voter_status`) diturunkan:
    - `voted_at IS NOT NULL` → `'VOTED'`
    - `voted_at IS NULL AND validation_status = 'VALIDATED'` → `'VALIDATED'`
    - Selain itu → `'PENDING'`
  - Unik per `(election_id, email_normalized)` dan `(election_id, auth_user_id)`.

### 2.4 `public.election_positions`
Daftar jabatan pemilihan dinamis untuk suatu periode.
- **Kolom utama:** `id (uuid)`, `election_id (uuid)`, `name (text)`, `display_order (integer >= 1)`, `is_active (boolean)`, `created_by`, `created_at`, `updated_at`.
- **Aturan database:** Hanya dapat ditambah/diubah/dihapus saat periode berstatus `DRAFT`. Setiap posisi aktif wajib dipilih tepat 1 kandidat oleh pemilih.

### 2.5 `public.candidates`
Daftar kandidat pada suatu posisi dan periode.
- **Kolom utama:** `id (uuid)`, `election_id (uuid)`, `position_id (uuid)`, `candidate_number (integer)`, `name (text)`, `photo_path (text)`, `profile`, `vision`, `mission`, `work_program`, `is_active (boolean)`, `created_by`, `created_at`, `updated_at`.
- **Aturan database:**
  - Composite FK `(position_id, election_id) REFERENCES election_positions(id, election_id)` menjamin kandidat tidak pernah menunjuk posisi dari periode berbeda.
  - Dibekukan sepenuhnya setelah periode meninggalkan status `DRAFT`.

### 2.6 `public.ballots` & 2.7 `public.ballot_selections`
Wadah surat suara anonim dan pilihan kandidat per posisi.
- **`public.ballots`:** Hanya memiliki kolom `id (uuid)` dan `election_id (uuid)`. **Tidak memiliki** FK ke `election_participants`/`auth.users` dan **tidak memiliki** kolom timestamp (`created_at`).
- **`public.ballot_selections`:** `id (uuid)`, `ballot_id (uuid)`, `election_id (uuid)`, `position_id (uuid)`, `candidate_id (uuid)`. Memiliki `UNIQUE (ballot_id, position_id)` dan composite FK ke `ballots(id, election_id)` serta `candidates(id, position_id, election_id)`.
- **Aturan database:** Role `anon` dan `authenticated` tidak memiliki akses `SELECT/INSERT/UPDATE/DELETE` langsung ke kedua tabel ini. Penulisan hanya dapat dilakukan oleh `public.cast_vote()`.

### 2.8 `public.audit_logs`
Jejak audit tindakan administratif dan verifikasi.
- **Kolom utama:** `id`, `actor_auth_user_id`, `actor_role ('ADMIN' | 'VALIDATOR' | 'SYSTEM')`, `election_id`, `action`, `target_type`, `target_id`, `reason`, `metadata (jsonb)`, `created_at`.
- **Aturan database:** Append-only (tidak dapat di-`UPDATE` atau di-`DELETE`) dan menolak metadata yang berisi `ballot_id` atau pilihan kandidat.

---

## 3. Kontrak RPC untuk Ketiga Aplikasi

### 3.1 Aplikasi Voting (`voting` — Staf 3)

1. **Saat mahasiswa selesai login Google OAuth (`register_or_get_participant`)**
   ```ts
   const { data, error } = await supabase.rpc('register_or_get_participant', {
     p_display_name: session.user.user_metadata?.full_name ?? null,
   });
   ```
   - Jika belum ada periode `OPEN`: mengembalikan `{ status: 'NO_OPEN_ELECTION', participant: null }`.
   - Jika email bukan `@student.itera.ac.id` atau NIM 9 digit tidak valid: menghasilkan error dengan pesan `"Gunakan akun Google mahasiswa ITERA dengan format email institusi yang benar."`.
   - Jika periode `OPEN`: membuat atau mengembalikan baris partisipan beserta `participant.voter_status` (`'PENDING' | 'VALIDATED' | 'VOTED'`).

2. **Mengecek / Refresh Status Pemilih (`get_my_voter_status`)**
   ```ts
   const { data, error } = await supabase.rpc('get_my_voter_status');
   ```

3. **Mengirim Suara (`cast_vote`)**
   ```ts
   const { data, error } = await supabase.rpc('cast_vote', {
     p_election_id: activeElectionId,
     p_selections: [
       { position_id: posKahimId, candidate_id: selectedKahimId },
       { position_id: posSenatorId, candidate_id: selectedSenatorId },
     ],
   });
   ```
   - Wajib menyertakan tepat 1 kandidat aktif untuk **setiap** posisi aktif pada periode tersebut.
   - Berjalan dalam 1 transaksi atomik dengan `FOR UPDATE` row lock pada `election_participants`.

### 3.2 Aplikasi Validating (`validator` — Staf 2)

1. **Membaca & Mencari Daftar Partisipan**
   - Query tabel `public.election_participants` dengan `.eq('election_id', activeElectionId)`:
     - Filter **Semua**: tanpa filter status tambahan
     - Filter **Pending**: `.eq('validation_status', 'PENDING').is('voted_at', null)`
     - Filter **Validated**: `.eq('validation_status', 'VALIDATED').is('voted_at', null)`
     - Filter **Voted**: `.not('voted_at', 'is', null)`
2. **Menyetujui Verifikasi Fisik (`validate_participant`)**
   ```ts
   const { data, error } = await supabase.rpc('validate_participant', {
     p_participant_id: participantId,
   });
   ```
3. **Berlangganan Perubahan Realtime**
   - Subscribe ke channel Postgres Changes untuk tabel `public.election_participants` (`filter: election_id=eq.${activeElectionId}`).

### 3.3 Aplikasi Admin/Main (`admin` — Staf 1)

1. **Bootstrap Admin Pertama (Hanya 1x via SQL Editor / Service Role)**
   ```sql
   SELECT public.bootstrap_first_admin('email.admin@student.itera.ac.id');
   ```
2. **Kelola Email Validator / Admin (`manage_staff_access`)**
   ```ts
   await supabase.rpc('manage_staff_access', {
     p_email: 'validator@student.itera.ac.id',
     p_role: 'VALIDATOR',
     p_is_active: true,
     p_reason: 'Penugasan panitia TPS',
   });
   ```
3. **Upload Foto Kandidat (Saat `DRAFT`)**
   - Bucket: `candidate-photos`
   - Path wajib diawali `<election_id>/`, contoh: `${electionId}/${candidateId}.webp`.
   - Policy Storage otomatis menolak upload/update/delete begitu status periode bukan `DRAFT`.
4. **Transisi Status Periode (`open_election`, `close_election`, `lock_election`)**
   ```ts
   await supabase.rpc('open_election', { p_election_id: electionId, p_reason: 'Pemungutan suara dibuka' });
   await supabase.rpc('close_election', { p_election_id: electionId, p_reason: 'Pemungutan suara ditutup' });
   await supabase.rpc('lock_election', { p_election_id: electionId, p_reason: 'Hasil final dikunci' });
   ```
5. **Statistik Partisipasi Saat `OPEN` (`get_election_participation_stats`)**
   ```ts
   const { data } = await supabase.rpc('get_election_participation_stats', {
     p_election_id: electionId,
   });
   ```
6. **Rekapitulasi & Ekspor CSV Setelah `CLOSED` / `LOCKED`**
   ```ts
   const { data: results } = await supabase.rpc('get_election_results', { p_election_id: electionId });
   const { data: resultsCsv } = await supabase.rpc('export_election_results_csv', { p_election_id: electionId });
   const { data: participantsCsv } = await supabase.rpc('export_participants_csv', { p_election_id: electionId });
   ```
