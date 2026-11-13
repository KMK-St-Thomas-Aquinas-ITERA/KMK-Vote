# Laporan Fase 1 — Frontend Admin/Main

## Status

Frontend lokal clickable untuk Web Admin/Main telah dibuat di `admin/`. Backend nyata, Supabase Auth, RLS, Storage, dan realtime belum termasuk fase ini.

## Yang diimplementasikan

- Route builder terpusat di `src/lib/routes.ts` dan navigasi sidebar/tab di `src/lib/navigation.ts`.
- Shell admin responsif: sidebar, topbar, breadcrumb, tab periode, loading, error, dan not-found state.
- Login/logout demo dengan cookie `sora_mock_session` dan proteksi route melalui `src/proxy.ts`.
- Mock repository singleton berbasis `globalThis`, dengan seed periode DRAFT, OPEN, CLOSED, LOCKED, validator, audit, statistik, dan hasil agregat.
- Lifecycle satu arah `DRAFT -> OPEN -> CLOSED -> LOCKED`; tidak ada reopen.
- Validasi pembukaan periode: satu periode OPEN, minimal satu jabatan, dan kandidat aktif pada setiap jabatan.
- Konfigurasi jabatan/kandidat hanya dapat diubah pada DRAFT.
- Statistik OPEN/CLOSED hanya menampilkan total peserta, PENDING, VALIDATED belum memilih, dan VOTED.
- Rekap dan ekspor dipisahkan menjadi hasil agregat serta laporan partisipasi administratif.
- Sanitasi awalan formula CSV untuk mencegah formula injection pada file hasil ekspor.
- Halaman periode, jabatan/kandidat, validator, statistik, rekap, ekspor, arsip, dan audit.

## Data dan batasan fase

Seed mock hanya untuk demonstrasi UI dan tidak merepresentasikan data produksi. Server Actions memanggil repository in-memory, sehingga data akan hilang saat proses dimulai ulang dan belum dapat menggantikan kontrak backend Supabase.

## Validasi

| Perintah | Hasil |
|---|---|
| `pnpm typecheck` | Lulus |
| `pnpm lint` | Lulus |
| `pnpm build` | Kompilasi, TypeScript, prerender, dan seluruh route lulus; proses dihentikan Next.js karena advisory keamanan pada `next@16.4.0` |

Build melaporkan bahwa `next@16.4.0` terkena vulnerability dan merekomendasikan:

```sh
next upgrade --agent=security --internal-nudge-id=f2c7d9c7-d691-4138-a43b-ccc3c1273ab4
```

Upgrade belum dijalankan agar dependency tidak berubah tanpa persetujuan.

## Keputusan implementasi

- Route dan aksi mutasi menggunakan helper terpusat agar migrasi ke Supabase tidak mengubah seluruh halaman.
- Mock repository mempertahankan bentuk domain yang diharapkan UI sehingga lapisan data dapat diganti secara bertahap.
- Token visual masih berupa token netral yang didefinisikan lokal; penyelarasan pixel-perfect dengan Figma menunggu token final dan verifikasi desain.
- Status URL yang tidak sesuai lifecycle ditangani sebagai baca-saja/redirect oleh halaman terkait; enforcement otoritatif tetap wajib dilakukan backend pada fase Supabase.

## Pekerjaan lanjutan sebelum integrasi backend

1. Putuskan dan jalankan upgrade keamanan Next.js.
2. Tetapkan kontrak Supabase Auth, tabel, RPC, RLS, Storage, dan realtime.
3. Ganti implementasi mock repository dengan adapter Supabase tanpa mengubah kontrak komponen.
4. Tambahkan test Server Actions dan test lifecycle pada repository nyata.
5. Lakukan smoke test browser lengkap untuk login sampai LOCKED setelah server backend tersedia.

