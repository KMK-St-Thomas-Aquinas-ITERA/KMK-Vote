# Peta Route Admin SORA KMK

Semua route berikut berada di bawah `admin/` dan menggunakan mock repository/session pada Fase 1.

| Route | Fungsi | Akses |
|---|---|---|
| `/login` | Login demo | Publik |
| `/dashboard` | Ringkasan periode dan statistik | Session admin |
| `/periode` | Daftar periode | Session admin |
| `/periode/baru` | Membuat periode DRAFT | Session admin |
| `/periode/[periodeId]` | Ringkasan dan lifecycle periode | Session admin |
| `/periode/[periodeId]/ubah` | Mengubah metadata periode | DRAFT |
| `/periode/[periodeId]/jabatan` | Daftar jabatan dan kandidat | Session admin |
| `/periode/[periodeId]/jabatan/baru` | Menambah jabatan | DRAFT |
| `/periode/[periodeId]/jabatan/[jabatanId]/ubah` | Mengubah jabatan | DRAFT |
| `/periode/[periodeId]/jabatan/[jabatanId]/kandidat/baru` | Menambah kandidat | DRAFT |
| `/periode/[periodeId]/jabatan/[jabatanId]/kandidat/[kandidatId]/ubah` | Mengubah kandidat | DRAFT |
| `/periode/[periodeId]/statistik` | Empat statistik partisipasi | OPEN/CLOSED |
| `/periode/[periodeId]/rekap` | Hasil agregat per jabatan/kandidat | CLOSED/LOCKED |
| `/periode/[periodeId]/ekspor` | Ekspor CSV terpisah | CLOSED/LOCKED |
| `/periode/[periodeId]/arsip` | Arsip periode terkunci | LOCKED |
| `/validator` | Daftar validator | Session admin |
| `/validator/baru` | Menambah validator | Session admin |
| `/audit` | Audit log | Session admin |
| `/akses-ditolak` | Halaman akses tidak diizinkan | Publik |

`/` mengarahkan ke `/dashboard`. Route admin dijaga oleh `src/proxy.ts`; implementasi Fase 1 memakai cookie demo dan belum melakukan autentikasi Supabase.

