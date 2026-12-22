# Laporan Fase 0 — Audit SORA KMK Admin/Main

Tanggal audit: 14 November 2026  
Scope: `admin/` dan artefak kebutuhan/desain yang dapat dibaca secara read-only.

## 1. Ringkasan pemahaman PRD

1. SORA KMK terdiri dari Voting, Validating, dan Admin/Main; Admin/Main dikerjakan pada port usulan `3030`.
2. Admin/Main memakai Supabase Auth dan hanya menerima akun dengan role `ADMIN` aktif pada `staff_access`.
3. Lifecycle periode bersifat manual: `DRAFT -> OPEN -> CLOSED -> LOCKED`; tidak ada reopen melalui UI normal.
4. Maksimal satu periode boleh berstatus `OPEN`.
5. Posisi dan kandidat dinamis; konfigurasi hanya dapat diubah saat `DRAFT`.
6. Setiap posisi wajib memiliki minimal satu kandidat sebelum dibuka, dan voter memilih tepat satu kandidat per posisi.
7. Admin mengelola foto kandidat melalui Supabase Storage; foto juga dibekukan setelah `OPEN`.
8. Saat `OPEN`, Admin hanya boleh melihat empat angka: total partisipan, `PENDING`, `VALIDATED` belum memilih, dan `VOTED`.
9. Saat `OPEN`, Admin tidak boleh melihat tally kandidat, pilihan individual, atau persentase turnout seluruh anggota.
10. Tidak ada DPT, `REJECTED`, jadwal otomatis, min/max pilihan, atau timestamp login aplikasi.
11. Setelah `CLOSED`, Admin dapat membaca rekap agregat per periode, posisi, dan kandidat.
12. Ekspor hasil agregat dan laporan partisipasi administratif harus berupa dua keluaran CSV terpisah.
13. Ballot dan selection tidak boleh memiliki relasi langsung ke identitas peserta.
14. Semua akses sensitif harus diperiksa server-side, melalui RLS dan/atau fungsi database terkontrol.
15. Realtime hanya untuk perubahan daftar/status yang diizinkan, dengan fallback refetch; audit mencatat tindakan Admin/Validator penting.

## 2. Kondisi repo saat ini

### Struktur dan scaffold

- Repo Git ada, tetapi **belum merupakan monorepo** sesuai PRD: tidak ada `apps/`, `packages/`, root `package.json`, `pnpm-workspace.yaml`, atau `pnpm-lock.yaml`.
- Tiga aplikasi berada langsung di root: `admin/`, `validator/`, dan `voting/`.
- `admin/` adalah scaffold create-next-app minimal: hanya `src/app/page.tsx`, `layout.tsx`, `globals.css`, favicon, dan aset SVG default.
- Belum ada route Admin, komponen produk, Supabase client, tipe domain, validasi, mock data, atau test.
- `packages/shared/` tidak ada.
- `README.md` dan `AGENTS.md` root tidak ada; petunjuk lokal hanya tersedia di `admin/AGENTS.md`.
- PRD aktual berada di `prd.md`, bukan `docs/PRD.md` seperti struktur yang direncanakan.

### Versi dan konfigurasi Admin

| Paket | Deklarasi di `admin/package.json` |
|---|---|
| Next.js | `16.4.0` |
| React / React DOM | `19.3.0` |
| TypeScript | `^5` |
| Tailwind CSS | `^4` |
| ESLint / eslint-config-next | `^9` / `16.4.0` |

`next.config.ts` mengaktifkan `cacheComponents`, `partialPrefetching`, React Compiler, Turbopack CSS loader, dan `agentFeedback`. `tsconfig.json` menggunakan strict mode, bundler module resolution, dan alias `@/*`.

### Environment dan secret

- Tidak ada `.env.example`, `.env.local`, atau file secret yang ditemukan.
- Root `.gitignore` mengabaikan `.env`, `.env*.local`, `*.pem`; `admin/.gitignore` mengabaikan `.env*`, `*.pem`, dan direktori build/dependency.
- Pemeriksaan `git ls-files` tidak menemukan kandidat file environment/secret yang terlacak.
- Karena `.env.example` belum ada, kontrak nama environment Supabase dan dokumentasi nilai yang aman belum tersedia.

### Script dan validasi

Script yang tersedia di `admin/package.json`: `dev`, `build`, `start`, `lint`. Tidak ada script `typecheck`, `test`, atau `dev` dengan port `3030`.

Pemeriksaan yang dijalankan tanpa mengubah file:

| Perintah | Hasil |
|---|---|
| `npm run lint` | Gagal: executable `eslint` tidak ditemukan karena dependency belum terpasang |
| `npm run build` | Gagal: executable `next` tidak ditemukan karena dependency belum terpasang |
| `npm run typecheck` | Gagal: script tidak tersedia |
| `npm ls --depth=0` | Semua dependency deklaratif dilaporkan `UNMET DEPENDENCY` |

Tidak ada dependency yang diinstal dan tidak dilakukan instalasi pada fase ini.

### Backend/Supabase

- Direktori `supabase/` tidak ada: tidak ada `migrations/`, `seed.sql`, atau `tests/`.
- Tidak ada migration/skema/RLS/RPC/Storage bucket yang tersedia untuk Tahap 3–4.
- Dengan demikian, tabel, kolom, dan fungsi Admin berikut masih merupakan kontrak PRD yang belum diimplementasikan:
  `elections`, `staff_access`, `election_participants`, `election_positions`, `candidates`, `ballots`, `ballot_selections`, dan `audit_logs`.
- Nama RPC final **tidak ditentukan PRD** dan belum diketahui. Kebutuhan fungsi yang harus dikontrak mencakup validasi role, transisi lifecycle, statistik partisipasi, agregasi hasil, ekspor, serta mutasi konfigurasi yang dibatasi `DRAFT`.
- Tidak ada bucket/policy Storage foto kandidat dan tidak ada pengujian RLS/Storage.

## 3. Inventaris halaman PRD vs frame Figma

Metadata Figma yang berhasil dibaca bersifat struktur/layer. Rate limit Figma MCP Starter tercapai di tengah batch; frame yang tidak terbaca ditandai eksplisit, bukan diasumsikan kosong. Node `2:68416` Dashboard sebelumnya juga telah terbaca pada sesi ini.

| Halaman PRD | Frame/node | Status audit | Catatan struktur/state |
|---|---|---|---|
| Login Admin/Main | `Admin / 01 Login` `2:68391` | Ada, terbaca | Split panel identitas dan akses; tombol Google; jaminan akses. State error/loading tidak tampak pada frame ini. |
| Dashboard ringkasan | `Admin / 02 Dashboard` `2:68416` | Ada, terbaca | Sidebar, topbar, periode aktif, banner, tiga kartu statistik, ringkasan periode dan kartu checklist. Terlihat state `OPEN`. |
| Daftar/detail periode | `Admin / 03 Daftar Periode` `2:68539` | Ada, terbaca | Search, select/filter, tabel status `OPEN`/`DRAFT`/`LOCKED`, pagination, info banner. Detail tampak menjadi navigasi lanjutan, bukan frame terpisah. |
| Form membuat/mengubah periode | `2:68656` | Tidak terbaca | MCP rate limit; keberadaan/isi frame tidak dapat diverifikasi. |
| Pengelolaan jabatan/posisi | `Admin / 06 Jabatan & Kandidat` `2:68848` | Ada, terbaca | Tab periode, banner info, kartu jabatan, drag handle, tambah/edit/hapus, grid kandidat. State `DRAFT`. |
| Kandidat + upload foto | `DS / Katalog Formulir` `2:68025` | Ada sebagian/label berbeda | Bukan frame bernama kandidat; berisi katalog input, select, search, uploader, error banner, toggle aktif/nonaktif. Cocok sebagai referensi komponen form, bukan bukti halaman final kandidat. |
| Pengelolaan Validator | `Admin / 07 Validator` `2:68970` | Ada, terbaca | Search, filter, tabel email/status, toggle aktif/nonaktif, pagination, info banner. |
| Konfirmasi buka | `States / Buka` `2:70174` | Ada, terbaca | Varian default, loading/disabled, dan gagal; modal, info banner, aksi sekunder/primer. |
| Konfirmasi kunci | `States / Kunci` `2:70312` | Ada, terbaca | Varian belum dicentang/disabled, siap, loading, gagal; checkbox konfirmasi, info/error banner. |
| Statistik saat `OPEN` | `States / Data OPEN` `2:70715` | Ada, terbaca | Kartu hasil terkunci dan ekspor disabled saat `OPEN`; kartu ekspor administratif. Tidak menampilkan tally kandidat. |
| Rekapitulasi setelah `CLOSED` | `2:69359` | Tidak terbaca | MCP rate limit; tidak dapat diverifikasi. |
| Ekspor | `2:69480` | Tidak terbaca | MCP rate limit; tidak dapat diverifikasi. |
| Arsip `LOCKED` | `Admin / 12 Arsip — LOCKED` `2:69574` | Ada, terbaca | Badge `LOCKED`, tab, dua kartu rekap per jabatan dengan progress bar agregat, dua tombol unduh. |
| Riwayat audit | `Admin / 13 Audit Log` `2:69697` | Ada, terbaca | Search, dua select/filter, tabel audit lima kolom, pagination, info banner. |

**Halaman PRD tanpa frame terverifikasi:** form periode, rekapitulasi, dan ekspor belum dapat diverifikasi karena rate limit, bukan dinyatakan tidak ada.  
**Frame yang tidak dipetakan satu-ke-satu:** `DS / Katalog Formulir` tampak sebagai katalog design-system/form, sedangkan PRD menyebut halaman kandidat dan foto secara fungsional.

## 4. Inventaris komponen dan design tokens dari Figma

### Komponen reusable yang terlihat

- Shell Admin: sidebar expanded, identitas SORA, menu navigasi, akun admin, logout, topbar, konteks halaman, periode aktif, notifikasi.
- Layout: page heading/pengantar, content container, card, tabs, banner info/error, table/header/row, pagination.
- Controls: primary/secondary/ghost button, Google button, search field, input field default/focus/error, select, toggle aktif/nonaktif, checkbox.
- Domain UI: status badge `OPEN`/`DRAFT`/`LOCKED`, statistics card, election row, position card, candidate card, upload foto, audit row, progress bar, confirmation modal.
- State presentation: loading button dengan loader, disabled button, modal gagal, error banner, locked result, empty/notice area.
- Ikon bernama: `sprout`, `layout-dashboard`, `calendar-range`, `user-check`, `scroll-text`, `panel-left-close`, `bell`, `log-out`, `plus`, `search`, `chevron-down`, `arrow-up-right`, `lock-keyhole`, `info`, `circle-alert`, `radio`, `vote`, `download`, `upload`, `image-plus`, `grip-vertical`, `trash-2`, `check`, `loader-circle`, `x`.

### Token yang dapat dipastikan dari metadata

- Frame utama: `1440x1024`.
- Shell umum: sidebar `264px`, topbar `80px`, area konten dengan margin `32px`.
- Button umum tinggi `45px`; input field `48px`; badge status `26px`; icon umum `18–20px`.
- Gap umum yang tampak: `8px`, `16px`, `24px`, dan `32px`; card padding umumnya `20–24px`.
- Grid dashboard memakai tiga kartu statistik; daftar dan form menggunakan gap horizontal sekitar `16–24px`.

### Token yang tidak diketahui

Warna, keluarga font, ukuran font final, line-height, border color, shadow, radius numerik, breakpoint responsif, dan token spacing lengkap **tidak dikembalikan metadata Figma** dan belum boleh ditebak. Screenshot/detail context tidak dapat dilanjutkan setelah rate limit Figma MCP tercapai.

## 5. Selisih Figma vs PRD dan rekomendasi

| Temuan | Penilaian | Rekomendasi |
|---|---|---|
| Dashboard/`Data OPEN` menyediakan kartu “hasil terkunci” dan ekspor disabled | Selaras | Pertahankan guard berdasarkan status; saat `OPEN` tampilkan hanya empat statistik partisipasi. |
| Arsip menampilkan progress bar proporsi suara kandidat | Selaras hanya pada `LOCKED`/setelah `CLOSED` | Pastikan komponen tidak dipakai pada `OPEN`; denominator harus total suara pada posisi, bukan seluruh anggota. |
| Frame `DS / Katalog Formulir` memiliki toggle aktif/nonaktif | Perlu batas domain | Toggle kandidat/posisi hanya tersedia dan writable pada `DRAFT`; Storage juga harus menolak perubahan setelah `OPEN`. |
| Frame daftar menampilkan `OPEN`, `DRAFT`, `LOCKED` | Selaras | Status `CLOSED` perlu dipastikan pada data/state lain karena belum terlihat di frame terbaca. |
| UI memakai “Periode aktif” dan daftar periode | Selaras | Jangan menambahkan jadwal otomatis atau tombol reopen tanpa revisi PRD. |
| Detail/form/rekap/ekspor belum tervalidasi penuh | Tidak diketahui | Baca ulang setelah rate limit tersedia sebelum implementasi halaman terkait. |
| Persentase tidak tampak dari metadata yang terbaca | Selaras | Jika ditambahkan, label denominator harus eksplisit; jangan sebut turnout anggota KMK. |
| Tidak ada indikasi pilihan individual/timestamp login pada frame terbaca | Selaras | Pertahankan batas data tersebut di API, CSV, dan UI. |

PRD menjadi sumber kebenaran apabila desain visual menampilkan kontrol atau data yang bertentangan.

## 6. Kontrak backend

| Area | Kontrak PRD | Status nyata |
|---|---|---|
| Periode/lifecycle | `elections`, status legal, satu `OPEN`, transisi manual | Belum ada migration, RPC, atau policy |
| Akses staf | `staff_access`, role `ADMIN`/`VALIDATOR`, `is_active` | Belum ada |
| Partisipasi | `election_participants`, status turunan `PENDING`/`VALIDATED`/`VOTED` | Belum ada |
| Konfigurasi | `election_positions`, `candidates`, relasi periode/posisi | Belum ada |
| Suara anonim | `ballots`, `ballot_selections`, tanpa FK identitas | Belum ada |
| Audit | `audit_logs`, tanpa token/secret/pilihan individual | Belum ada |
| Statistik `OPEN` | total peserta, `PENDING`, validated-belum-voted, `VOTED` | Belum ada query/RPC |
| Rekap | agregat per periode/posisi/kandidat setelah `CLOSED` | Belum ada query/RPC |
| Ekspor | CSV hasil dan CSV administratif terpisah, audit ekspor | Belum ada endpoint/RPC/format |
| Storage | bucket foto, validasi file, policy hanya `DRAFT` | Belum ada bucket/policy |
| RLS dan Realtime | akses berbasis role/election, event terbatas, refetch fallback | Belum ada konfigurasi/test |

Nama fungsi/RPC final tidak ditetapkan PRD, sehingga harus disepakati sebelum UI bergantung padanya. Kontrak minimal yang perlu ditulis pada fase backend adalah: pemeriksaan akses Admin, create/update periode `DRAFT`, transisi lifecycle, mutasi posisi/kandidat, statistik partisipasi, rekap agregat, dan pembuatan dua jenis ekspor.

## 7. Rencana Fase 1

1. Sepakati apakah struktur root akan dimigrasikan menjadi `apps/admin` monorepo atau audit ini diterapkan pada folder `admin/` yang ada.
2. Tambahkan kontrak environment aman dan konfigurasi port `3030` setelah struktur monorepo diputuskan.
3. Tetapkan tipe domain Admin dari skema backend: periode, status, posisi, kandidat, staff access, statistik, rekap, dan audit.
4. Buat lapisan data dengan interface yang sama untuk mock dan Supabase; mock dipakai hanya sampai migration/RPC tersedia.
5. Siapkan route App Router untuk login, dashboard, periode, periode detail, jabatan/kandidat, validator, statistik, rekap/ekspor, arsip, dan audit.
6. Buat shell reusable: sidebar, topbar, page heading, badge status, card, table, filter, pagination, banner, modal.
7. Buat form/control reusable dengan state default, focus, error, disabled, dan loading.
8. Implementasikan guard UI berdasarkan lifecycle, tetapi tetap perlakukan server/RLS sebagai sumber otorisasi.
9. Tambahkan test focused untuk guard status `OPEN`, empat statistik, lock/reopen rule, pemisahan ekspor, dan disabled tally saat `OPEN`.
10. Jalankan lint, typecheck, build, dan test setelah dependency serta kontrak backend tersedia.

## 8. Risiko dan ambiguitas

- Nama repository/struktur PRD belum diwujudkan; implementasi langsung di `admin/` dapat menyimpang dari target `apps/admin`.
- Dependency belum terpasang, sehingga baseline lint/build belum dapat dinilai.
- Tidak ada `.env.example`; onboarding dan pemisahan key server/browser belum terdokumentasi.
- Backend belum ada sama sekali; UI berisiko mengunci nama kolom/RPC yang belum disepakati.
- PRD menyebut “Storage foto yang diperlukan dapat dibaca Voting”, tetapi detail bucket, path, visibility, dan policy belum ditetapkan.
- PRD menyebut CSV administratif tidak memasangkan identitas dengan pilihan, tetapi format kolom administratif masih belum diputuskan.
- Figma MCP rate limit menghalangi verifikasi tiga frame; token visual juga belum tersedia.
- Frame kandidat yang terbaca adalah katalog design-system, bukan halaman final bernama kandidat.
- PRD menempatkan `CLOSED` sebagai tahap rekap, tetapi frame yang terbaca lebih banyak menunjukkan `OPEN` dan `LOCKED`; state `CLOSED` perlu desain/kontrak eksplisit.
- Pagination dan pencarian terlihat di desain, tetapi ukuran page, ordering, dan filter server-side belum ditetapkan.
- PRD mengizinkan `is_active` pada kandidat/posisi, sementara penghapusan posisi/kandidat dibatasi relasi suara; aturan soft-delete final perlu disepakati.
- Nama dan tipe kolom final memang dinyatakan dapat disesuaikan PRD, tetapi perubahan tidak boleh menghapus invariant keamanan/anonimitas.

## 9. Pertanyaan untuk pemilik produk

1. **Struktur mana yang menjadi target fase berikutnya?** Default: migrasikan ke struktur PRD `apps/admin` dalam monorepo, tanpa menyentuh `validator`/`voting` sebelum keputusan eksplisit.
2. **Apakah `CLOSED` akan memiliki frame UI tersendiri sebelum implementasi rekap?** Default: ya, karena rekap hanya boleh tersedia mulai `CLOSED`.
3. **Apa nama dan signature RPC/endpoint backend yang akan disediakan?** Default: backend menetapkan kontrak tertulis sebelum lapisan Supabase diintegrasikan; UI memakai interface/adaptor mock sementara.
4. **Bagaimana format CSV administratif dan field yang boleh diekspor?** Default: tetapkan daftar kolom eksplisit dan pastikan tidak ada pilihan individual atau pasangan identitas-ballot.
5. **Bucket foto kandidat public atau private, dan bagaimana Voting memperoleh URL?** Default: private bucket dengan URL/policy terkontrol, sesuai prinsip least privilege.
6. **Apakah frame `DS / Katalog Formulir` memang sumber final untuk form kandidat/periode?** Default: anggap hanya design-system reference sampai frame final dapat diverifikasi.
7. **Apakah perlu mempertahankan tiga proyek Next.js terpisah sementara root monorepo disiapkan?** Default: jangan menambah fitur sebelum struktur target diputuskan.

