# SORA KMK Database Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and verify the complete Supabase PostgreSQL database foundation for SORA KMK (schema, constraints, triggers, RLS, Storage policies, Realtime publication, atomic RPCs, simulation seed data, test suite, and documentation) in accordance with PRD v1.2.

**Architecture:** All 8 business tables reside in `public` with strict Row Level Security (RLS), composite foreign keys preventing cross-period/cross-position manipulation, and triggers enforcing `DRAFT → OPEN → CLOSED → LOCKED` lifecycle and configuration freeze. Internal authorization and NIM-extraction helpers live in the unexposed `private` schema, while critical mutations (`register_or_get_participant`, `validate_participant`, `cast_vote`, lifecycle transitions, staff management, aggregate results, and CSV exports) are exposed as hardened `SECURITY DEFINER` RPCs with `SET search_path = ''`.

**Tech Stack:** PostgreSQL 17, Supabase Auth (`auth.users`, `auth.uid()`, `auth.jwt()`), Supabase Storage (`storage.buckets`, `storage.objects`), Supabase Realtime (`supabase_realtime` publication), SQL/pgTAP-style verification assertions.

**Spec:** `docs/superpowers/specs/2026-11-20-sora-kmk-database-design.md` (and `prd.md`)

## Global Constraints

- Domain email pemilih wajib berakhiran tepat `@student.itera.ac.id` dengan pola `\.([0-9]{9})@student\.itera\.ac\.id$` untuk ekstraksi 9 digit NIM.
- Tidak ada DPT, tidak ada status `REJECTED` (hanya `PENDING`, `VALIDATED`, dan status turunan `VOTED`), dan tidak ada kolom timestamp login (`first_login_at`, `last_login_at`, `created_at`) pada `public.election_participants`.
- Maksimal satu periode berstatus `OPEN` pada satu waktu (`DRAFT -> OPEN -> CLOSED -> LOCKED` satu arah, tidak dapat dibuka kembali melalui operasi normal).
- Setiap posisi aktif wajib dipilih tepat satu kandidat aktif pada pengiriman suara (`cast_vote`).
- Tabel `public.ballots` dan `public.ballot_selections` tidak boleh memiliki FK atau kolom identitas pemilih (`auth_user_id`, `participant_id`, `email`, `nim`) maupun timestamp individual (`created_at`), serta tidak dapat di-`INSERT`/`UPDATE`/`DELETE`/`SELECT` langsung oleh `anon` atau `authenticated`.
- Rekapitulasi suara per kandidat (`get_election_results`, `export_election_results_csv`) ditolak selama periode `DRAFT` atau `OPEN` dan hanya tersedia bagi `ADMIN` aktif setelah `CLOSED` atau `LOCKED`.

## Review Focus

1. **Duplicate / Malformed Ballot Selections Payload (`p_selections`):** Mengirim array JSON dengan dua pilihan untuk posisi yang sama, posisi kurang dari jumlah posisi aktif, atau `p_selections` bukan JSON array harus ditolak secara atomik oleh `public.cast_vote`.
2. **Email dengan Subdomain / Prefix Palsu atau NIM Bukan 9 Digit:** Email seperti `user@fake.student.itera.ac.id`, `mario.12345@student.itera.ac.id`, atau `mario.1234567890@student.itera.ac.id` harus ditolak oleh `private.extract_itera_nim` dan constraint `election_participants`.
3. **Menonaktifkan Admin Aktif Terakhir:** `public.manage_staff_access` dan trigger `staff_access` harus menolak penonaktifan atau penurunan role `ADMIN` jika pengguna tersebut adalah satu-satunya `ADMIN` aktif yang tersisa.
4. **Mutasi Konfigurasi atau Storage Saat Periode `OPEN`/`CLOSED`/`LOCKED`:** Perubahan pada `election_positions`, `candidates`, atau file di bucket `candidate-photos` untuk periode yang bukan `DRAFT` harus ditolak di level trigger/RLS database.
5. **Formula Injection pada Ekspor CSV:** Nama tampilan, nama kandidat, atau label posisi yang diawali `=`, `+`, `-`, `@`, `\t`, atau `\r` harus disanitasi oleh `private.csv_safe_cell` pada output `export_election_results_csv` dan `export_participants_csv`.

---

### Task 1: Core Schema, Tables, Composite Constraints, and Indexes

**Files:**
- Create: `supabase/config.toml`
- Create: `supabase/migrations/20261120000001_core_schema_and_tables.sql`

**Interfaces:**
- Produces:
  - Schema `private`
  - Functions:
    - `private.normalize_email(p_email text) -> text`
    - `private.extract_itera_nim(p_email text) -> text`
  - Tables:
    - `public.elections`
    - `public.staff_access`
    - `public.election_participants`
    - `public.election_positions`
    - `public.candidates`
    - `public.ballots`
    - `public.ballot_selections`
    - `public.audit_logs`

- [ ] **Step 1: Create `supabase/config.toml` and `20261120000001_core_schema_and_tables.sql` with all 8 tables, constraints, and indexes**
- [ ] **Step 2: Apply migration to PostgreSQL test instance and verify all 8 tables, unique constraints, and FK indexes exist**

---

### Task 2: Lifecycle, Freeze, and Immutability Triggers

**Files:**
- Create: `supabase/migrations/20261120000002_lifecycle_and_freeze_triggers.sql`

**Interfaces:**
- Consumes: Tables and helpers from Task 1.
- Produces:
  - `private.enforce_election_status_transition()` trigger on `public.elections`
  - `private.enforce_draft_only_config_mutation()` trigger on `public.election_positions` and `public.candidates`
  - `private.enforce_locked_election_immutability()` trigger on `public.election_participants`, `public.ballots`, `public.ballot_selections`
  - `private.enforce_participant_integrity()` trigger on `public.election_participants`
  - `private.protect_last_active_admin()` trigger on `public.staff_access`
  - `private.prevent_audit_log_mutation()` trigger on `public.audit_logs`

- [ ] **Step 1: Implement all lifecycle, freeze, and immutability triggers in `20261120000002_lifecycle_and_freeze_triggers.sql`**
- [ ] **Step 2: Apply migration and verify trigger rejections on invalid status transitions, post-DRAFT config edits, and LOCKED period mutations**

---

### Task 3: Row Level Security (RLS), Grants, Storage Bucket, and Realtime Publication

**Files:**
- Create: `supabase/migrations/20261120000003_rls_storage_and_realtime.sql`

**Interfaces:**
- Consumes: Tables from Task 1, triggers from Task 2.
- Produces:
  - Auth helper functions in `private`:
    - `private.current_user_email() -> text`
    - `private.is_active_admin() -> boolean`
    - `private.is_active_validator() -> boolean`
    - `private.is_active_staff() -> boolean`
    - `private.can_mutate_candidate_photo(p_object_name text) -> boolean`
  - RLS enabled + forced on all 8 `public` tables with explicit policies for `ADMIN`, `VALIDATOR`, and `Voter` (`authenticated`).
  - Table privileges: revoke direct write/read on `ballots` and `ballot_selections` from `anon` and `authenticated`.
  - Storage bucket `candidate-photos` (`public = true`, file size limit 5MB, allowed image MIME types) and `storage.objects` RLS policies (public read, Admin write only while target election in object path `<election_id>/<filename>` is `DRAFT`).
  - Realtime publication: add `public.election_participants` and `public.elections` (and never `ballots` / `ballot_selections`) to `supabase_realtime`.

- [ ] **Step 1: Implement auth helpers, table grants, RLS policies, Storage bucket policies, and Realtime config in `20261120000003_rls_storage_and_realtime.sql`**
- [ ] **Step 2: Apply migration and verify RLS isolation per role and zero direct access to `ballots` / `ballot_selections`**

---

### Task 4: Transactional Security Definer RPCs (Auth, Validation, Voting, Lifecycle, Recap, CSV)

**Files:**
- Create: `supabase/migrations/20261120000004_transactional_rpcs.sql`

**Interfaces:**
- Consumes: Tables, triggers, and `private` helpers from Tasks 1–3.
- Produces:
  - `public.bootstrap_first_admin(p_email text) -> jsonb` (only callable by service_role/postgres or when no admin exists yet, controlled bootstrap)
  - `public.manage_staff_access(p_email text, p_role text, p_is_active boolean, p_reason text DEFAULT NULL) -> jsonb`
  - `public.transition_election_status(p_election_id uuid, p_target_status text, p_reason text DEFAULT NULL) -> jsonb`
  - `public.open_election(p_election_id uuid, p_reason text DEFAULT NULL) -> jsonb`
  - `public.close_election(p_election_id uuid, p_reason text DEFAULT NULL) -> jsonb`
  - `public.lock_election(p_election_id uuid, p_reason text DEFAULT NULL) -> jsonb`
  - `public.register_or_get_participant(p_display_name text DEFAULT NULL) -> jsonb`
  - `public.get_my_voter_status(p_election_id uuid DEFAULT NULL) -> jsonb`
  - `public.validate_participant(p_participant_id uuid) -> jsonb`
  - `public.cast_vote(p_election_id uuid, p_selections jsonb) -> jsonb`
  - `public.get_election_participation_stats(p_election_id uuid) -> jsonb`
  - `public.get_election_results(p_election_id uuid) -> jsonb`
  - `public.export_election_results_csv(p_election_id uuid) -> text`
  - `public.export_participants_csv(p_election_id uuid) -> text`

- [ ] **Step 1: Implement all RPC functions with `SECURITY DEFINER`, `SET search_path = ''`, explicit role checks, and `REVOKE EXECUTE FROM PUBLIC, anon` in `20261120000004_transactional_rpcs.sql`**
- [ ] **Step 2: Apply migration and verify function signatures and execute permissions**

---

### Task 5: Simulation Seed Data, Automated Verification Test Suite, and Database Contract Documentation

**Files:**
- Create: `supabase/seed.sql`
- Create: `supabase/tests/01_sora_kmk_prd_verification.sql`
- Create: `docs/DATABASE.md`

**Interfaces:**
- Consumes: All migrations from Tasks 1–4.
- Produces:
  - Simulation dataset (`supabase/seed.sql`) with simulated Auth users (Admin, active/inactive Validator, valid/invalid ITERA voters), archived `LOCKED` period (`2025/2026`), and current `DRAFT` period (`2026/2027`) with dynamic positions (`Ketua Umum KMK`, `Senator KMK`) and candidates.
  - Exhaustive automated SQL test suite (`supabase/tests/01_sora_kmk_prd_verification.sql`) testing all PRD sections, acceptance criteria, and edge cases `EC-01` through `EC-22`.
  - Complete technical reference (`docs/DATABASE.md`) for Staff 1 (Admin), Staff 2 (Validating), and Staff 3 (Voting).

- [ ] **Step 1: Write `supabase/seed.sql`, `supabase/tests/01_sora_kmk_prd_verification.sql`, and `docs/DATABASE.md`**
- [ ] **Step 2: Run full migration + seed + verification test suite against PostgreSQL 17 and verify 100% pass rate**
