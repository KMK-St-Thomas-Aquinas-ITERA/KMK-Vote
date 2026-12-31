# Panduan Lengkap Penggunaan SORA KMK

Panduan ini disusun dengan bahasa yang sederhana untuk **mahasiswa pemilih**, **Validator**, dan **Admin/panitia inti** dalam menggunakan **SORA KMK (Sistem Online Pemira)** milik **KMK St. Thomas Aquinas ITERA**.

---

## Daftar Isi
1. [Panduan untuk Mahasiswa (Pemilih)](#1-panduan-untuk-mahasiswa-pemilih)
2. [Panduan untuk Validator (Panitia Meja Bantuan)](#2-panduan-untuk-validator-panitia-meja-bantuan)
3. [Panduan untuk Admin (Panitia Inti)](#3-panduan-untuk-admin-panitia-inti)
4. [Tanya Jawab & Kendala Umum (FAQ)](#4-tanya-jawab--kendala-umum-faq)

---

## 1. Panduan untuk Mahasiswa (Pemilih)

**Alamat Web Voting:** `https://kmk.ukm.itera.ac.id/sora/`

### Langkah Memilih (Selesai dalam ±1 Menit)
1. **Buka halaman SORA KMK** di HP atau laptop, lalu klik tombol **Lanjut dengan Google ITERA**.
2. **Pilih akun Google mahasiswa ITERA milikmu** yang berakhiran **`@student.itera.ac.id`** (contoh: `nama.123140023@student.itera.ac.id`).
   - *Jangan memakai akun `@gmail.com` pribadi.*
3. **Masuk ke Surat Suara:**
   - Jika NIM kamu sudah terdaftar di Daftar Pemilih Tetap (DPT) dan pemilu sedang dibuka, kamu akan langsung diarahkan ke halaman surat suara.
   - Cek dulu nama, prodi, dan NIM yang tertulis di atas surat suara. Jika bukan akunmu, klik **Keluar Disini**.
4. **Pilih Kandidat:**
   - Kamu bisa klik **Lihat visi & misi** pada tiap kartu calon sebelum menentukan pilihan.
   - Klik kartu kandidat pilihanmu hingga bingkainya berubah gelap dan bertanda centang. *(Jika ingin membatalkan/ganti pilihan, klik ulang kartu yang sama atau langsung klik calon lain.)*
   - Klik tombol **Lanjut →** di bagian bawah jika ada lebih dari satu jabatan, lalu klik **Tinjau pilihan** pada jabatan terakhir.
5. **Konfirmasi & Kirim Suara:**
   - Periksa kembali ringkasan pilihanmu pada jendela konfirmasi.
   - Klik **Kirim suara**. Setelah dikirim, pilihan **tidak dapat diubah** dan akan langsung muncul halaman **Suaramu sudah tercatat**.

> **Apakah panitia tahu siapa yang saya pilih?**  
> **Tidak.** Sistem menyimpan pilihan kandidat secara terpisah dari data diri (NIM/nama/email). Panitia hanya bisa melihat apakah kamu *sudah memilih* atau *belum memilih*.

---

## 2. Panduan untuk Validator (Panitia Meja Bantuan)

**Alamat Web Validator:** `https://kmk-vote-validator.vercel.app/`

Tugas utama Validator adalah membantu mahasiswa Katolik ITERA yang belum tercantum pada DPT awal agar tetap bisa menggunakan hak pilihnya.

### Cara Kerja Validator
1. **Masuk ke Panel Validator** klik **Masuk dengan Google** menggunakan email staf yang sudah didaftarkan oleh Admin.
2. **Cek Data Mahasiswa:**
   - Saat ada mahasiswa melapor bahwa NIM-nya belum terdaftar, minta mahasiswa menunjukkan **KTM atau bukti keanggotaan KMK**.
   - Cari NIM atau nama mahasiswa di kolom pencarian daftar DPT untuk memastikan belum ada kesalahan ketik.
3. **Tambahkan DPT Susulan:**
   - Klik **Tambah Pemilih / DPT Susulan**.
   - Isi **NIM (9 digit)**, **Nama Lengkap**, **Fakultas**, **Program Studi**, **Jenis Kelamin (L/P)**, **Angkatan**, dan **Catatan verifikasi** (misalnya: *"KTM telah diperiksa"*).
   - Simpan data.
4. **Minta Mahasiswa Muat Ulang:**
   - Setelah tersimpan, arahkan mahasiswa untuk mengklik tombol **Muat ulang status** di HP mereka — mahasiswa akan langsung otomatis masuk ke halaman surat suara tanpa perlu login ulang.

---

## 3. Panduan untuk Admin (Panitia Inti)

**Alamat Web Admin:** `https://kmk-vote-admin.vercel.app/`

Satu periode Pemira berjalan melalui 4 tahap berurutan: **`DRAFT` → `OPEN` → `CLOSED` → `LOCKED`**.

### Tahap A — Persiapan (`DRAFT`)
1. **Login** ke Panel Admin dengan akun Google Admin aktif.
2. **Daftarkan Validator (jika belum):** buka menu **Validator** → tambahkan email Google anggota panitia yang bertugas sebagai Validator.
3. **Buat Periode Baru:** buka menu **Periode** → **Buat periode** → isi **Nama periode**, pilih **Tahun akademik**, dan *(opsional)* isi **Jadwal buka otomatis (WIB)** jika ingin pemilu terbuka otomatis pada jam tertentu.
   - *Tips:* Kosongkan dulu jadwal buka otomatis sampai seluruh kandidat, foto, dan DPT selesai diunggah agar periode tidak terbuka sebelum siap.
4. **Atur Jabatan & Kandidat:**
   - Buka menu **Jabatan & Kandidat** di dalam periode `DRAFT`.
   - Tambahkan jabatan (mis. *Ketua Umum KMK*) beserta urutannya.
   - Tambahkan kandidat beserta nomor urut, profil singkat, visi, misi, program kerja, dan **foto kandidat** (JPG/PNG/WebP maks. 5 MB).
   - *Penting:* Foto dan data kandidat hanya dapat diubah selama status masih **`DRAFT`**.
5. **Impor Daftar Pemilih Tetap (DPT):**
   - Buka menu **Kelola DPT** → klik **Impor CSV**.
   - Siapkan file CSV dengan kolom: `nim,full_name,faculty,study_program,gender,cohort_year`.
   - Cek pratinjau hasil pembacaan, lalu klik impor. Seluruh mahasiswa langsung masuk sekaligus.

### Tahap B — Pelaksanaan (`OPEN`)
1. Pastikan seluruh daftar **Kesiapan membuka pemilu** pada halaman ringkasan periode sudah hijau (minimal 1 jabatan aktif, tiap jabatan minimal 1 kandidat aktif, dan tidak ada periode lain yang masih `OPEN`).
2. Klik **Buka pemilu** (atau tunggu **Jadwal buka otomatis** berjalan tiap menit).
3. Selama `OPEN`:
   - Konfigurasi jabatan, kandidat, foto, dan impor massal DPT otomatis **dibekukan**.
   - Admin dan Validator tetap bisa menambahkan **DPT susulan** satuan.
   - Admin dapat memantau angka partisipasi (total, angkatan, fakultas, dan prodi) secara real-time di menu **Statistik** tanpa melihat perolehan suara kandidat.

### Tahap C — Penutupan & Rekapitulasi (`CLOSED`)
1. Saat waktu pemungutan suara berakhir, klik **Tutup pemilu** (`OPEN` → `CLOSED`).
2. Pemilih tidak lagi bisa mengirim suara, dan menu **Rekapitulasi** serta **Ekspor CSV** langsung terbuka:
   - Lihat hasil perolehan suara tiap kandidat di menu **Rekapitulasi**.
   - Unduh laporan resmi **CSV Hasil Agregat** dan **CSV Partisipasi DPT** di menu **Ekspor**.

### Tahap D — Penguncian Arsip (`LOCKED`) & Hapus Periode Uji Coba
- **Kunci Periode (`LOCKED`):** Setelah rekapitulasi dan ekspor selesai diperiksa, klik **Kunci periode** agar data tersimpan permanen sebagai arsip (read-only).
- **Hapus Periode (khusus uji coba / pembersihan):** Untuk periode berstatus **`DRAFT`**, **`CLOSED`**, atau **`LOCKED`**, Admin dapat menghapus periode melalui tombol **Hapus periode** dengan mengetik ulang nama periode secara persis dan mengisi alasan penghapusan. Periode **`OPEN`** tidak bisa dihapus sebelum ditutup terlebih dahulu.

---

## 4. Tanya Jawab & Kendala Umum (FAQ)

| Kondisi yang Muncul | Penyebab | Solusi |
| --- | --- | --- |
| **Gunakan email mahasiswa ITERA** (`/akses-ditolak`) | Login memakai email `@gmail.com` pribadi atau format email tidak memuat NIM 9 digit. | Klik **Masuk dengan akun lain** lalu pilih akun Google `@student.itera.ac.id`. |
| **NIM kamu belum ada di daftar pemilih** | Periode sedang `OPEN`, tetapi NIM belum masuk di tabel DPT periode tersebut. | Hubungi panitia/Validator via **[kmkvoting@gmail.com](mailto:kmkvoting@gmail.com)** atau meja bantuan, lalu klik **Muat ulang status**. |
| **Pemungutan suara belum dibuka** | Belum ada periode berstatus `OPEN` (masih `DRAFT` atau belum dibuat). | Tunggu pengumuman resmi panitia hingga pemilu dibuka. |
| **Pemungutan suara sudah selesai** | Periode terakhir sudah berstatus `CLOSED` atau `LOCKED`. | Tunggu pengumuman hasil resmi dari panitia KMK ITERA. |
| **Upload foto kandidat gagal di Admin** | Periode sudah berpindah dari `DRAFT` ke `OPEN`. | Pastikan semua foto kandidat diunggah sebelum periode dibuka ke `OPEN`. |

Jika masih mengalami kendala, hubungi panitia Pemira KMK ITERA melalui email **[kmkvoting@gmail.com](mailto:kmkvoting@gmail.com)**.
