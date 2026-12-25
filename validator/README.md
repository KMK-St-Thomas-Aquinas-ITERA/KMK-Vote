# Web Validator SORA KMK

Aplikasi Validator memantau DPT per periode, status memilih, dan menambahkan
pemilih DPT susulan melalui RPC `public.add_dpt_voter`. Aplikasi ini tidak
memverifikasi semua pemilih, mengubah/menghapus baris DPT, atau menampilkan isi
surat suara.

## Menjalankan lokal

Pasang dependency dari folder aplikasi, isi `.env.local` dengan konfigurasi
Supabase yang sama dengan aplikasi dalam monorepo, lalu jalankan:

```bash
pnpm install
pnpm dev
```

Server berjalan pada `http://localhost:3020`.

Variabel yang diperlukan:

```text
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

Gunakan hanya publishable key pada aplikasi. Jangan memasukkan service-role key
atau secret ke browser, `.env.local` yang di-commit, maupun repository.

## Akses petugas

1. Aktifkan provider Google pada Supabase Auth dengan kredensial OAuth dari
   Google Cloud. Pada konfigurasi Google OAuth client, authorized redirect URI
   harus berupa callback Supabase Auth (`https://<project-ref>.supabase.co/auth/v1/callback`).
2. Email yang sama harus terdaftar aktif pada `public.staff_access` dengan role
   `VALIDATOR` atau `ADMIN`.
3. Pada Supabase Auth URL Configuration, izinkan `http://localhost:3020/auth/callback`
   dan URL deployment `/auth/callback` sebagai redirect URL aplikasi.
4. Otorisasi ditegakkan kembali di server dan oleh RLS/RPC; status login saja
   tidak memberikan akses ke dashboard.

Validator menerima email Google mana pun yang terdaftar aktif di `staff_access`;
tidak ada pembatasan domain mahasiswa. Password Google tidak diminta atau
disimpan oleh aplikasi.

## Database

Terapkan migrasi berurutan dari root repository sebelum menjalankan aplikasi.
Migrasi `20261225000002_validator_draft_election_access.sql` mengizinkan
Validator aktif membaca periode DRAFT agar dapat melakukan penambahan DPT
susulan sesuai PRD. Perubahan DPT dilakukan oleh RPC yang memvalidasi role,
status periode, NIM, duplikasi, dan catatan wajib serta menulis audit log.

## Pemeriksaan

```bash
pnpm lint
pnpm typecheck
pnpm build
```
