# SORA KMK — Sistem Online Pemira

**SORA (Sistem Online Pemira)** adalah platform pemungutan suara digital resmi milik **Keluarga Mahasiswa Katolik (KMK) St. Thomas Aquinas — Institut Teknologi Sumatera (ITERA)**, dikembangkan oleh **Divisi Implementasi Teknologi (IMTEK)**.

Sistem ini dirancang agar Pemilihan Raya (Pemira) berjalan **mudah, cepat, transparan, dan 100% rahasia** dengan prinsip **satu mahasiswa, satu suara**.

---

## Tautan Aplikasi

| Aplikasi | Pengguna | Alamat |
| --- | --- | --- |
| **Web Voting (SORA)** | Mahasiswa pemilih (`@student.itera.ac.id`) | `https://kmk.ukm.itera.ac.id/sora/` |
| **Panel Validator** | Panitia meja bantuan / pendaftaran DPT susulan | `https://kmk-vote-validator.vercel.app/` |
| **Panel Admin** | Panitia inti / pengelola periode & rekapitulasi | `https://kmk-vote-admin.vercel.app/` |

> **Ingin panduan langkah demi langkah tanpa istilah teknis?**  
> Baca **[Panduan Lengkap Pengguna Awam (`docs/PANDUAN_PENGGUNA.md`)](docs/PANDUAN_PENGGUNA.md)**.

---

## Alur Keseluruhan Sistem (Untuk Pengguna Awam)

```mermaid
flowchart TD
    A["1. Panitia (Admin) membuat periode DRAFT"] --> B["Isi jabatan, kandidat + foto, dan impor CSV DPT"]
    B --> C["2. Periode dibuka ke OPEN (manual atau jadwal otomatis WIB)"]
    C --> D["3. Mahasiswa login di kmk.ukm.itera.ac.id/sora/ pakai Google @student.itera.ac.id"]
    D --> E{"Apakah NIM ada di DPT?"}
    E -- "Ya" --> F["Masuk ke Surat Suara → pilih 1 calon per jabatan → Konfirmasi & Kirim"]
    F --> G["Suara masuk (rahasia & terpisah dari NIM) → Layar Selesai"]
    E -- "Belum terdaftar" --> H["Tampil halaman Belum di DPT → hubungi panitia / Validator"]
    H --> I["Validator menambahkan NIM susulan"]
    I --> J["Mahasiswa klik 'Muat ulang status' → langsung masuk Surat Suara"]
    G --> K["4. Admin menutup periode (CLOSED) → Rekap hasil & Ekspor CSV"]
    K --> L["5. Admin mengunci periode (LOCKED) sebagai arsip resmi"]
```

### Ringkasan Peran
1. **Mahasiswa (Pemilih):**
   - Cukup masuk menggunakan akun Google resmi **`@student.itera.ac.id`**.
   - Jika NIM sudah ada di Daftar Pemilih Tetap (DPT), langsung masuk ke surat suara, pilih 1 calon per jabatan, periksa ringkasan, lalu kirim.
   - Jika NIM belum terdaftar, hubungi panitia/Validator (`kmkvoting@gmail.com`) untuk ditambahkan, lalu klik **Muat ulang status**.
2. **Validator (Panitia Meja Bantuan):**
   - Login ke Panel Validator dengan akun Google staf yang didaftarkan Admin.
   - Membantu memeriksa status mahasiswa dan menambahkan **DPT susulan** (mahasiswa Katolik ITERA yang belum tercantum di data awal).
3. **Admin (Panitia Inti):**
   - Membuat periode Pemira (`DRAFT`), mengatur jabatan & kandidat beserta fotonya, mengimpor CSV DPT, mengatur **jadwal buka otomatis (WIB)** atau membuka secara manual (`OPEN`), memantau statistik partisipasi (turnout), menutup pemilihan (`CLOSED`), mengekspor hasil & partisipasi CSV, hingga mengunci arsip (`LOCKED`).

---

## Jaminan Kerahasiaan & Integritas

- **Rahasia & Terpisah dari Identitas:** Pilihan kandidat disimpan di tabel `ballots` & `ballot_selections` **tanpa menyimpan NIM, nama, maupun email**. Tabel `election_dpt` hanya mencatat apakah seorang pemilih sudah menggunakan hak pilih (`voted_at`), bukan siapa kandidat pilihannya.
- **Satu Mahasiswa, Satu Suara:** Pengiriman suara dilakukan secara atomik lewat fungsi database (`cast_vote`). Setelah suara masuk, pemilih tidak dapat memilih ulang atau mengubah pilihannya.
- **Anti Manipulasi Saat Pemilu Berjalan:** Begitu periode dibuka ke `OPEN`, daftar jabatan, kandidat, foto kandidat, dan impor massal DPT awal otomatis dibekukan di level database (trigger & RLS).
- **Jejak Audit Permanen:** Seluruh tindakan staf (membuka/menutup/mengunci/menghapus periode, impor & tambah DPT, ubah akses staf, hingga ekspor CSV) tercatat di `audit_logs`.

---

## Struktur Repository

```text
Pemira-KMK/
├── voting/                   # Web Pemilih (Next.js 16, static export ke cPanel /sora/)
├── validator/                # Web Validator (Next.js 16, deploy di Vercel)
├── admin/                    # Web Admin (Next.js 16, deploy di Vercel)
├── supabase/
│   ├── migrations/           # Seluruh schema, trigger, RLS, RPC, & pg_cron
│   └── tests/                # Suite pengujian integritas SQL
├── docs/
│   ├── PANDUAN_PENGGUNA.md   # Panduan lengkap bahasa awam (Pemilih, Validator, Admin)
│   └── DATABASE.md           # Dokumentasi kontrak tabel & RPC database
├── prd.md                    # Product Requirements Document (PRD v2.0)
├── roadmap.md                # Roadmap pengembangan
└── pembagian-tugas.md        # Pembagian tugas tim
```

---

## Menjalankan Secara Lokal (Developer)

### Prasyarat
- **Node.js 20+** dan **npm**
- Proyek **Supabase** dengan seluruh migration di `supabase/migrations/` sudah diterapkan (`npx supabase db push --remote`)

### 1. Siapkan Environment Variable
Di masing-masing folder (`voting/`, `validator/`, `admin/`), buat file `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<supabase-publishable-key>
```

### 2. Jalankan Aplikasi

```bash
# Web Voting → http://localhost:3000/sora/
# (Mode audit desain lokal tanpa login: http://localhost:3000/sora/preview/)
cd voting && npm install && npm run dev

# Web Validator → http://localhost:3020
cd validator && npm install && npm run dev

# Web Admin → http://localhost:3030
cd admin && npm install && npm run dev
```

---

## Konfigurasi Supabase Auth & Deployment

### Supabase Auth (`Authentication → URL Configuration`)
- **Site URL:** `https://kmk.ukm.itera.ac.id/sora/`
- **Redirect URLs:**
  - `https://kmk.ukm.itera.ac.id/sora/**`
  - `https://kmk-vote-admin.vercel.app/auth/callback`
  - `https://kmk-vote-validator.vercel.app/auth/callback`
  - `https://kmk-vote.vercel.app/sora/**` *(backup Vercel)*
  - `http://localhost:3000/sora/**`, `http://localhost:3020/auth/callback`, `http://localhost:3030/auth/callback` *(lokal)*

### Build & Deploy Web Voting ke cPanel (`/sora/`)
```bash
cd voting
npm run build:static
```
Hasil build statis berada di `voting/out/`. Unggah seluruh isi folder `out/` ke `public_html/sora/` di cPanel File Manager *(jika menggunakan ZIP dari Windows, pastikan arsip dibuat dengan path separator `/` POSIX, bukan `\` PowerShell `Compress-Archive`)*.

### Deploy Admin & Validator (Vercel)
Hubungkan repository GitHub ke 2 proyek terpisah di Vercel dengan **Root Directory** masing-masing `admin` dan `validator` serta environment variable Supabase yang sama.

---

## Kontak & Lisensi

- **Bantuan Pemira & Teknis:** [kmkvoting@gmail.com](mailto:kmkvoting@gmail.com)
- **Website Resmi KMK ITERA:** [https://kmk.ukm.itera.ac.id/](https://kmk.ukm.itera.ac.id/)
- **Lisensi:** Lihat [LICENSE](LICENSE)
