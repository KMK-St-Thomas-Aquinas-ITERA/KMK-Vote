# Pembagian Tanggung Jawab Tim dan Tahap Pengerjaan SORA KMK

**Produk:** SORA KMK — Sistem Pemilihan Digital Keluarga Mahasiswa Katolik ITERA  
**Versi dokumen:** 1.0  
**Acuan:** PRD SORA KMK v1.2 dan roadmap pengerjaan SORA KMK  
**Komposisi tim:** 1 Project Manager (PM) + 3 staf pengembang  
**Arsitektur:** Satu repository monorepo, tiga aplikasi web (`voting`, `validating`, `admin`), dan satu proyek Supabase bersama.

---

## 1. Tujuan dokumen

Dokumen ini menjelaskan siapa yang bertanggung jawab atas setiap area pekerjaan dan urutan pengerjaan dari persiapan sampai deployment. Gunakan dokumen ini sebagai pembagian kerja tim, bukan sebagai pengganti PRD atau detail teknis pada roadmap.

Prinsip kerja utama:

1. **Satu orang menjadi penanggung jawab utama setiap area**, tetapi keputusan lintas aplikasi tetap ditinjau tim.
2. **Desain database dan kontrak data harus disepakati sebelum fitur utama dibuat.** Ketiga aplikasi memakai database yang sama, jadi perubahan tabel atau status dapat memengaruhi semua aplikasi.
3. Ketiga aplikasi boleh dikerjakan paralel setelah fondasi bersama stabil; jangan membuat asumsi API, kolom, atau status sendiri-sendiri.
4. Keamanan tidak boleh bergantung pada validasi di frontend. Pemeriksaan role, status periode, validasi pemilih, dan pencatatan suara harus dilakukan di sisi server/database.
5. Setiap tahap memiliki hasil kerja dan kriteria selesai (*exit criteria*). Tahap berikutnya dimulai setelah kriteria tersebut dipenuhi.

## 2. Struktur tim dan tanggung jawab utama

### 2.1 PM / Product Owner — Anda

**Fokus:** koordinasi produk, pengambilan keputusan, dan pengawasan integrasi.

Tanggung jawab:
- Menjaga PRD, ruang lingkup, prioritas, dan daftar keputusan tetap konsisten.
- Memastikan tim memahami alur pengguna dan aturan pemilihan yang disepakati.
- Menjadi **penanggung jawab desain database secara keseluruhan**: menyetujui ERD, definisi status, relasi, aturan integritas, dan kontrak akses data.
- Memimpin diskusi desain database bersama staf teknis; bukan berarti semua SQL harus ditulis sendiri oleh PM.
- Menetapkan prioritas, memantau progres, membuka hambatan, dan mengoordinasikan ketergantungan antartugas.
- Meninjau wireframe/prototipe dan Pull Request yang berdampak pada aturan produk atau lintas aplikasi.
- Memastikan pengujian skenario end-to-end, uji keamanan, simulasi pemilu, dan checklist sebelum rilis dilakukan.
- Menjadi penghubung utama untuk keputusan dari pihak KMK/panitia.

**Hasil kerja utama:** PRD dan decision log yang terjaga, ERD yang disetujui, prioritas/backlog, keputusan integrasi, dan persetujuan rilis.

### 2.2 Staf 1 — Admin/Main + Implementasi Database

**Fokus:** aplikasi Admin/Main dan fondasi database bersama.

Tanggung jawab aplikasi Admin/Main:
- Membuat dashboard serta pengelolaan periode pemilihan.
- Membuat dan mengubah posisi/jabatan serta data kandidat ketika periode masih `DRAFT`.
- Mengelola foto kandidat dan memastikan konfigurasi kandidat tidak dapat diganti ketika periode `OPEN`.
- Mengelola daftar email Validator.
- Menampilkan statistik partisipasi ketika periode `OPEN`.
- Menampilkan hasil agregat dan menyediakan ekspor hasil setelah periode `CLOSED`.
- Mengimplementasikan aksi tutup dan kunci periode sesuai aturan produk.

Tanggung jawab database—**apabila kemampuan PostgreSQL staf ini memadai**:
- Menulis migration SQL berdasarkan ERD yang disetujui.
- Menerapkan constraint, indeks, foreign key, dan aturan integritas data.
- Menyiapkan RLS/policy, izin akses, fungsi database untuk operasi sensitif, serta kebijakan Storage.
- Menyediakan seed data simulasi dan dokumentasi singkat skema.
- Menulis pengujian database untuk aturan penting dan memperbaiki temuan dari hasil review.

**Catatan beban kerja:** database merupakan fondasi awal, sedangkan fitur Admin cukup besar. Pada tahap wireframe dan desain, Staf 1 boleh memprioritaskan database. Bila Staf 1 belum kuat dalam PostgreSQL/RLS/SQL security, pindahkan implementasi database kepada anggota yang paling kompeten; jangan memaksakan penugasan berdasarkan nomor staf. PM tetap menjadi penanggung jawab desain dan reviewer keputusan.

**Hasil kerja utama:** aplikasi Admin/Main, migrations, RLS/policies, fungsi database yang disepakati, serta dokumentasi skema.

### 2.3 Staf 2 — Aplikasi Validating

**Fokus:** alur petugas Validator untuk memeriksa partisipan di TPS.

Tanggung jawab:
- Membuat halaman login petugas dan menangani akses yang tidak diizinkan.
- Memastikan akses hanya diberikan kepada email Validator yang terdaftar dan masih aktif.
- Membuat daftar partisipan yang sudah login pada periode `OPEN`; daftar ini adalah daftar tetap yang diperbarui, **bukan antrean kedatangan**.
- Menerapkan pencarian berdasarkan email/NIM serta filter `Semua`, `Belum Diverifikasi`, dan `Tervalidasi`.
- Membuat tampilan detail partisipan dan tindakan validasi yang memerlukan konfirmasi.
- Menampilkan status terbaru melalui Supabase Realtime dan menyediakan cara memuat ulang data jika koneksi Realtime terputus.
- Menyimpan identitas Validator dan waktu validasi melalui mekanisme backend/database yang diizinkan.
- Menangani loading, data kosong, error, akses ditolak, dan kondisi jaringan.

**Batas ruang lingkup:** sistem tidak menentukan keanggotaan KMK secara otomatis dan tidak memiliki status `REJECTED`. Keputusan kelayakan tetap berada pada prosedur verifikasi panitia. Peserta yang belum disetujui tetap berstatus `PENDING`.

**Hasil kerja utama:** aplikasi Validating beserta skenario pencarian, filter, validasi, dan pembaruan status.

### 2.4 Staf 3 — Aplikasi Voting

**Fokus:** alur pemilih dari login sampai menerima konfirmasi suara berhasil.

Tanggung jawab:
- Membuat halaman login Google melalui Supabase Auth.
- Menangani email yang tidak memenuhi domain dan pola email yang disepakati.
- Menampilkan kondisi periode (`DRAFT`, `OPEN`, `CLOSED`, atau `LOCKED`) dan status partisipan.
- Menampilkan kandidat, foto, visi/misi/program, serta posisi pemilihan dari data database.
- Menghasilkan form pemilihan dinamis: satu kandidat wajib dipilih untuk setiap posisi yang tersedia.
- Menampilkan ringkasan pilihan dan dialog konfirmasi sebelum pengiriman suara.
- Mengirim suara hanya melalui fungsi database/RPC yang disediakan; **tidak melakukan insert langsung ke tabel surat suara dari browser**.
- Menangani hasil submit yang belum pasti karena koneksi terputus dengan memeriksa status server sebelum meminta pemilih mencoba lagi.
- Menyediakan keadaan loading, error, berhasil, sudah memilih, belum tervalidasi, dan periode tidak aktif.

**Hasil kerja utama:** aplikasi Voting dan alur pemungutan suara end-to-end yang mengikuti aturan database.

### 2.5 Tanggung jawab bersama seluruh anggota

- Mengikuti kontrak skema, tipe, status, dan fungsi yang telah disepakati.
- Menggunakan data simulasi, bukan data pemilih atau suara sungguhan, selama pengembangan.
- Menulis pengujian untuk fitur yang dibuat dan memberi tahu tim tentang perubahan yang memengaruhi aplikasi lain.
- Membuka Pull Request; tidak langsung menggabungkan pekerjaan besar ke `main`.
- Menangani temuan keamanan atau bug yang menyentuh pekerjaan masing-masing.
- Memperbarui catatan progres dan dokumentasi sesuai perubahan implementasi.

---

## 3. Pembagian kerja berdasarkan area

| Area | Penanggung jawab utama | Reviewer/pendukung | Catatan |
|---|---|---|---|
| PRD, prioritas, keputusan produk | PM | Semua anggota | PM menjaga satu sumber kebenaran kebutuhan. |
| User flow dan wireframe Voting | Staf 3 | PM | Tahap awal boleh dilakukan paralel. |
| User flow dan wireframe Validating | Staf 2 | PM | Tahap awal boleh dilakukan paralel. |
| User flow dan wireframe Admin/Main | Staf 1 | PM | Tahap awal boleh dilakukan paralel. |
| ERD dan definisi kontrak data | PM (akuntabel) | Staf 1, 2, 3 | Ketiganya meninjau kebutuhan data aplikasinya. |
| Migrations, constraint, RLS, RPC | Staf paling kompeten di PostgreSQL; rekomendasi awal Staf 1 | PM wajib review; Staf 2 dan 3 uji dari sisi aplikasi | Tidak boleh dianggap selesai tanpa pengujian. |
| Autentikasi dan role | Staf 1 memimpin fondasi | PM dan staf lain menguji integrasi | Aturan akses harus dicek di server/database. |
| Admin/Main | Staf 1 | PM | Mengatur konfigurasi pemilihan dan periode. |
| Validating | Staf 2 | PM dan Staf 1 | Menggunakan tabel/fungsi bersama. |
| Voting | Staf 3 | PM dan Staf 1 | Pengiriman suara menggunakan RPC tepercaya. |
| Integrasi dan uji end-to-end | PM mengoordinasikan | Semua anggota | Setiap pemilik aplikasi memperbaiki temuannya. |
| Deployment dan kesiapan pemilu | PM memimpin checklist | Semua anggota | Jangan rilis hanya karena build berhasil. |

## 4. Aturan database bersama yang perlu dipahami tim

Sebelum memulai fitur yang menyimpan atau membaca data, seluruh tim perlu menyepakati poin berikut:

- Satu proyek Supabase digunakan oleh tiga aplikasi.
- Email `@student.itera.ac.id` dengan pola nama dan NIM yang disepakati diverifikasi dari sesi autentikasi tepercaya. NIM diambil oleh server dari email; jangan percaya nilai NIM yang dikirim bebas dari browser.
- Email adalah identitas bisnis utama. `auth_user_id` menghubungkan data aplikasi dengan Supabase Auth. NIM adalah data turunan/pendukung.
- Partisipasi dibuat untuk periode aktif ketika mahasiswa login dan belum memiliki record untuk periode tersebut. Login ulang menggunakan record yang sama.
- Status yang tampil kepada pengguna adalah `PENDING`, `VALIDATED`, dan `VOTED`. `VOTED` sebaiknya diturunkan dari `voted_at` agar tidak ada dua sumber status yang bertentangan.
- Status periode mengikuti `DRAFT → OPEN → CLOSED → LOCKED`. Perubahan dilakukan secara manual melalui Admin/Main; hanya satu periode boleh `OPEN` dalam satu waktu.
- Posisi dan kandidat hanya dapat diubah ketika periode masih `DRAFT`; foto kandidat di Storage juga tidak boleh diganti setelah periode `OPEN`.
- Setiap posisi wajib memiliki tepat satu pilihan kandidat pada surat suara.
- Tidak ada relasi langsung dari identitas pemilih ke isi surat suara. Hindari menyatakan anonimitas absolut terhadap administrator database berprivilege.
- Fungsi database/RPC menjadi satu-satunya jalur submit suara. Validasi status periode, kelayakan pemilih, satu kali memilih, dan validitas kandidat harus dilakukan di sisi database/server secara atomik.
- RLS harus dirancang untuk setiap tabel yang terpapar. Service-role key tidak boleh masuk ke kode browser.
- Perubahan skema dibuat melalui file migration yang masuk Git; hindari perubahan manual Dashboard yang tidak tercatat.

---

## 5. Tahap pengerjaan dari awal sampai rilis

### Tahap 0 — Kickoff dan penyamaan pemahaman

**Penanggung jawab:** PM  
**Dikerjakan bersama:** semua anggota

Pekerjaan:
- Membaca PRD SORA KMK v1.2 dan roadmap.
- Meninjau ulang alur mahasiswa, Validator, dan Admin/Main.
- Menegaskan aturan status periode, status partisipan, posisi/kandidat, dan pengiriman suara.
- Mencatat keputusan yang belum ditetapkan di `docs/DECISIONS.md`.
- Membuat backlog berisi tugas yang cukup kecil untuk dikerjakan dan diperiksa.

**Hasil:** backlog awal, keputusan produk, dan kriteria penerimaan fitur.  
**Kriteria selesai:** seluruh anggota memahami batas ruang lingkup dan tidak memiliki interpretasi yang saling bertentangan.

### Tahap 1 — User flow, sitemap, dan wireframe awal

**Penanggung jawab:** masing-masing staf pada aplikasi masing-masing; PM meninjau.

- Staf 1 menyusun flow dan wireframe Admin/Main.
- Staf 2 menyusun flow dan wireframe Validating.
- Staf 3 menyusun flow dan wireframe Voting.
- PM memeriksa konsistensi istilah, urutan tindakan, keadaan gagal, dan kecocokan dengan PRD.
- Sediakan layar untuk loading, error, kosong, akses ditolak, periode tidak aktif, dan submit yang belum pasti—not only happy path.

**Hasil:** wireframe ketiga aplikasi dan daftar keadaan UI.  
**Kriteria selesai:** semua alur utama dapat ditelusuri dan halaman penting tidak tertinggal.

> Pekerjaan wireframe dapat paralel. Pekerjaan database tidak perlu menunggu desain visual high-fidelity selesai, tetapi harus menunggu aturan data dan alur bisnis cukup jelas.

### Tahap 2 — Desain database dan kontrak integrasi

**Penanggung jawab desain:** PM  
**Penanggung jawab implementasi teknis:** anggota paling kompeten PostgreSQL; rekomendasi awal Staf 1 bila kompeten.  
**Reviewer:** seluruh tim.

Pekerjaan:
- Membuat ERD dan mendefinisikan tabel, kolom, relasi, constraint, indeks, dan status.
- Menentukan mana data identitas/partisipasi dan mana data surat suara, dengan pemisahan identitas dari pilihan.
- Menetapkan kontrak fungsi database/RPC untuk verifikasi, perubahan status periode, dan submit suara.
- Menentukan aturan akses per role dan data apa yang boleh dibaca/diubah setiap aplikasi.
- Mendokumentasikan kontrak data agar setiap pengembang tidak menebak nama kolom, tipe, atau status sendiri.

**Hasil:** ERD, kamus data ringkas, kontrak RPC, dan rancangan akses.  
**Kriteria selesai:** PM dan ketiga pengembang menyetujui struktur yang diperlukan oleh aplikasi mereka.

**Gerbang wajib:** fitur yang membaca/menulis data utama tidak dimulai sebelum desain data terkait disepakati. Jangan menunggu semua detail tampilan selesai jika data contract sudah cukup stabil.

### Tahap 3 — Repository, monorepo, dan lingkungan pengembangan

**Penanggung jawab:** Staf 1 memimpin setup; semua anggota memverifikasi aplikasi masing-masing.

Pekerjaan:
- Menyiapkan satu repository monorepo berisi `apps/voting`, `apps/validating`, `apps/admin`, `packages/` jika dibutuhkan, `supabase/migrations`, `supabase/tests`, dan `docs/`.
- Membuat kerangka tiga aplikasi Next.js App Router dengan TypeScript dan Tailwind CSS.
- Menetapkan package manager, struktur konfigurasi, perintah `dev`, `lint`, `typecheck`, dan `build`.
- Menyediakan `.env.example` tanpa secret dan instruksi setup lokal.
- Menetapkan aturan branch, Pull Request, review, serta penamaan commit.

**Hasil:** semua anggota dapat menjalankan aplikasi sesuai tugas secara lokal.  
**Kriteria selesai:** ketiga aplikasi berjalan dari monorepo dan pemeriksaan dasar lolos.

### Tahap 4 — Implementasi database, autentikasi, dan keamanan dasar

**Penanggung jawab:** pemilik database  
**Pengawas/reviewer:** PM  
**Pendukung pengujian:** Staf 2 dan Staf 3

Pekerjaan:
- Menulis dan menjalankan migration berdasarkan ERD yang disetujui.
- Menambahkan constraint, indeks, seed data simulasi, dan versi skema yang dapat direproduksi.
- Mengonfigurasi Supabase Auth Google OAuth dan pemeriksaan email di sisi server.
- Menyiapkan bootstrap Admin/Main melalui prosedur terkontrol serta allowlist Validator.
- Menerapkan RLS/policy untuk tabel-tabel yang relevan.
- Membuat dan menguji fungsi database/RPC untuk operasi sensitif, khususnya submit suara atomik.
- Mengatur perlindungan Supabase Storage untuk foto kandidat.
- Menyiapkan audit log untuk perubahan sensitif yang telah disepakati.

**Hasil:** fondasi database dan autentikasi yang dapat dipakai ketiga aplikasi.  
**Kriteria selesai:** pengujian membuktikan role dan RLS membatasi akses sesuai aturan, RPC menolak kondisi tidak sah, dan migration dapat diterapkan ulang pada lingkungan bersih.

**Gerbang wajib:** jangan membuka pemungutan suara sungguhan sebelum pemeriksaan keamanan database dan transaksi submit suara lulus.

### Tahap 5 — Implementasi fitur ketiga aplikasi

Setelah kontrak database stabil, fitur aplikasi dapat dikembangkan paralel dengan pembagian berikut.

#### 5A. Admin/Main — Staf 1

Urutan pengerjaan yang disarankan:
1. Login dan pembatasan akses Admin.
2. Daftar serta pembuatan periode.
3. Form posisi/jabatan pemilihan.
4. Form kandidat, visi/misi/program, foto, dan urutan kandidat.
5. Pengelolaan email Validator.
6. Checklist kesiapan sebelum periode dibuka.
7. Statistik partisipasi saat `OPEN`.
8. Menutup periode, melihat hasil agregat setelah `CLOSED`, dan ekspor hasil.
9. Mengunci periode dan menampilkan riwayat periode.

#### 5B. Validating — Staf 2

Urutan pengerjaan yang disarankan:
1. Login dan pemeriksaan allowlist Validator.
2. Dashboard dan pemilihan periode yang `OPEN`.
3. Daftar partisipan, pencarian email/NIM, dan filter status.
4. Detail partisipan dan konfirmasi tindakan validasi.
5. Refresh status dan integrasi Realtime.
6. Penanganan koneksi terputus, akses ditolak, dan perubahan status yang gagal.

#### 5C. Voting — Staf 3

Urutan pengerjaan yang disarankan:
1. Login Google dan pemeriksaan format/domain email.
2. Tampilan periode dan status partisipan.
3. Halaman kandidat dan posisi yang dinamis.
4. Validasi satu pilihan per posisi.
5. Ringkasan pilihan dan konfirmasi sebelum submit.
6. Integrasi ke fungsi submit suara/RPC.
7. Halaman sukses, status sudah memilih, serta penanganan timeout/jaringan.

**Hasil:** fitur inti ketiga aplikasi terimplementasi dan memakai kontrak database yang sama.  
**Kriteria selesai:** tiap aplikasi lolos acceptance criteria masing-masing dengan data simulasi; tidak ada akses data sensitif yang hanya dilindungi oleh frontend.

### Tahap 6 — Integrasi lintas aplikasi

**Koordinator:** PM  
**Pelaksana:** seluruh anggota

Pekerjaan:
- Memastikan Admin dapat mengonfigurasi periode, posisi, dan kandidat yang tampil di Voting.
- Memastikan login mahasiswa membuat atau menggunakan ulang record partisipasi yang tepat untuk periode `OPEN`.
- Memastikan daftar partisipan di Validating berubah setelah login dan status berubah sesudah divalidasi.
- Memastikan pemilih `PENDING` tidak dapat mengirim suara.
- Memastikan suara berhasil hanya satu kali dan status pemilih menjadi `VOTED` setelah transaksi berhasil.
- Memastikan perubahan status periode langsung dihormati seluruh aplikasi.
- Memeriksa data dan pesan error konsisten di ketiga aplikasi.

**Hasil:** satu skenario pemilu simulasi berhasil dari Admin → login peserta → validasi → voting → penutupan → hasil agregat.  
**Kriteria selesai:** seluruh alur end-to-end lulus dan tiap bug integrasi memiliki pemilik serta status penyelesaian.

### Tahap 7 — Pengujian fungsional, keamanan, dan ketahanan

**Koordinator:** PM  
**Pengujian aplikasi:** tiap staf  
**Review database/keamanan:** pemilik database bersama PM

Minimal uji skenario berikut:
- Email di luar domain atau format yang disepakati ditolak.
- Pengunjung yang belum login tidak dapat membaca atau mengubah data privat.
- Mahasiswa tidak dapat membuka halaman atau fungsi Validator/Admin.
- Validator yang tidak aktif tidak dapat melakukan verifikasi.
- Peserta `PENDING` tidak dapat mengirim suara.
- Submit suara ketika periode bukan `OPEN` ditolak.
- Posisi tanpa pilihan atau posisi dengan lebih dari satu pilihan ditolak.
- Kandidat yang bukan bagian dari posisi/periode tersebut ditolak.
- Dua request submit serentak tidak menghasilkan dua suara.
- Kegagalan jaringan setelah submit tidak membuat UI meminta submit ulang secara membabi buta; aplikasi memeriksa status server terlebih dahulu.
- Perubahan kandidat/foto/posisi saat periode `OPEN` ditolak.
- `CLOSED` tidak menerima partisipan atau suara baru; `LOCKED` bersifat baca-saja untuk akses yang berwenang.
- Hasil agregat tidak membocorkan pemilih mana yang memilih kandidat tertentu.
- Realtime yang terputus dapat pulih melalui refresh/fetch ulang.
- CSV setelah `CLOSED` sesuai hitungan hasil agregat.

**Hasil:** checklist test, catatan bug, hasil uji regresi, dan persetujuan internal.  
**Kriteria selesai:** tidak ada bug kritis/tinggi yang belum diselesaikan dan semua aturan integritas suara dibuktikan melalui pengujian.

### Tahap 8 — Uji usability dan simulasi pemilu

**Penanggung jawab:** PM  
**Peserta:** seluruh anggota dan beberapa pengguna uji yang disetujui

Pekerjaan:
- Menjalankan simulasi dengan akun serta kandidat dummy.
- Meminta pengguna mencoba tanpa dibimbing untuk mengidentifikasi kebingungan.
- Mengukur secara praktis apakah Validator dapat menemukan partisipan dengan cepat dan apakah pemilih memahami status serta konfirmasi suara.
- Memeriksa tampilan desktop/mobile dan aksesibilitas dasar.
- Mengulang pengujian untuk bug yang diperbaiki.

**Hasil:** catatan usability, keputusan perbaikan, dan hasil simulasi akhir.  
**Kriteria selesai:** alur utama dapat dilakukan dengan jelas dan tidak ada kebingungan yang berpotensi menyebabkan kesalahan memilih atau memvalidasi.

### Tahap 9 — Staging dan deployment production

**Penanggung jawab rilis:** PM  
**Pelaksana:** semua anggota sesuai area masing-masing

Pekerjaan staging:
- Deploy tiga aplikasi ke lingkungan uji.
- Memasang environment variables melalui pengaturan hosting, bukan hardcode atau commit ke Git.
- Mengatur URL callback OAuth sesuai domain masing-masing.
- Menguji database, upload foto, Realtime, ekspor CSV, dan alur end-to-end pada lingkungan staging.
- Melakukan smoke test setelah setiap deployment.

Pekerjaan sebelum production:
- Menentukan domain/URL final dan memastikan konfigurasi OAuth benar.
- Memastikan role admin awal telah di-bootstrap dengan aman.
- Memeriksa akses RLS, log, dan akses ke secret.
- Menyetujui prosedur perubahan konfigurasi dan penanganan insiden.
- Membahas rencana backup/pemulihan sebelum pemilu sungguhan, walaupun backup otomatis belum menjadi fitur awal.
- Memastikan satu periode dummy dapat dibuat, dibuka, ditutup, dan dikunci sesuai prosedur.

**Hasil:** aplikasi production yang siap untuk dipakai setelah memperoleh persetujuan panitia.  
**Kriteria selesai:** smoke test dan checklist pra-pemilu ditandatangani PM serta penanggung jawab teknis. Build sukses saja tidak cukup untuk menyatakan sistem siap.

### Tahap 10 — Operasi saat dan setelah pemilu

**Penanggung jawab operasional:** PM dan petugas yang ditunjuk  
**Dukungan teknis:** semua anggota

Pekerjaan:
- Sebelum periode dibuka, periksa konfigurasi kandidat/posisi, akun admin/validator, konektivitas, dan kesiapan petugas.
- Buka periode secara manual dari Admin/Main sesuai jadwal yang ditetapkan panitia.
- Pantau error aplikasi dan database tanpa membuka akses yang tidak diperlukan.
- Tutup periode secara manual dan cek hasil agregat setelah pemungutan suara selesai.
- Ekspor dan simpan laporan sesuai kebijakan internal KMK.
- Kunci periode setelah proses pemeriksaan hasil selesai.
- Catat insiden dan tindak lanjut; jangan mengedit database secara manual tanpa prosedur yang terdokumentasi.

**Catatan:** heartbeat/cron bila digunakan hanya untuk mengurangi risiko proyek layanan gratis dijeda; bukan untuk menjadwalkan pembukaan atau penutupan pemilu. Ketentuan dan batas layanan hosting/database harus diperiksa menjelang pelaksanaan.

---

## 6. Alur GitHub dan aturan kolaborasi

### Branch yang disarankan

- `main` — kode yang lolos review dan layak untuk rilis.
- `feature/admin-*` — pekerjaan aplikasi Admin/Main.
- `feature/validating-*` — pekerjaan aplikasi Validating.
- `feature/voting-*` — pekerjaan aplikasi Voting.
- `feature/db-*` — migration/fondasi database, dikelola pemilik database.
- `fix/*` — perbaikan bug.

Nama branch dapat disederhanakan, tetapi satu branch sebaiknya mengerjakan satu tujuan yang jelas.

### Aturan Pull Request

1. Jangan menggabungkan fitur besar langsung ke `main`.
2. PR menjelaskan tujuan, perubahan, cara menguji, serta dampak pada database atau aplikasi lain.
3. Perubahan migration, RLS, role, dan RPC wajib ditinjau pemilik database dan PM.
4. Perubahan kontrak data harus diumumkan kepada seluruh anggota sebelum digabung.
5. Hindari dua orang mengedit migration yang sama secara bersamaan.
6. Pastikan lint, typecheck, pengujian yang relevan, dan build berhasil sebelum merge.
7. Jangan memasukkan `.env`, secret, service-role key, token, data pemilih asli, atau surat suara sungguhan ke repository.

### Format pembaruan progres

Setiap anggota memperbarui status tugas dengan format ringkas:

- **Selesai:** apa yang sudah dibuat dan PR/commit terkait.
- **Sedang dikerjakan:** target berikutnya.
- **Terhambat:** masalah dan bantuan/keputusan yang dibutuhkan.
- **Dampak lintas aplikasi:** perubahan pada skema, status, API, atau komponen bersama.

---

## 7. Definition of Done (DoD)

Sebuah fitur baru dinyatakan selesai jika:

- Sesuai acceptance criteria dan desain yang disepakati.
- Memiliki keadaan loading, kosong, gagal, berhasil, dan akses ditolak sesuai kebutuhan.
- Validasi penting dilakukan di sisi server/database, bukan hanya frontend.
- Tidak menambah kebocoran data atau akses lintas role.
- Sudah diuji dengan data simulasi.
- Lint, typecheck, dan build relevan berhasil.
- Sudah melalui Pull Request dan review.
- Dokumentasi atau decision log diperbarui jika perilaku atau kontrak berubah.

Untuk fitur voting, DoD tambahan wajib mencakup uji satu kali memilih, validasi satu kandidat per posisi, status periode, submit atomik, dan pemisahan data pemilih dari isi surat suara.

## 8. Gerbang keputusan sebelum berpindah tahap

| Gerbang | Syarat minimal | Yang menyetujui |
|---|---|---|
| Wireframe → desain database | Alur bisnis dan status utama jelas | PM + seluruh anggota |
| Desain database → implementasi | ERD, kontrak data, status, dan izin akses disepakati | PM + pemilik database + seluruh anggota |
| Fondasi database → fitur utama | Migration, Auth, RLS, dan fungsi sensitif tersedia serta telah diuji | Pemilik database + PM |
| Fitur terpisah → integrasi | Tiga aplikasi bisa berjalan dan memakai kontrak yang sama | PM + masing-masing pemilik aplikasi |
| Integrasi → staging | Alur end-to-end dan uji keamanan utama lulus | PM + pemilik database |
| Staging → production | Smoke test, simulasi, dan checklist pra-pemilu lulus | PM + penanggung jawab teknis/panitia |

## 9. Risiko yang perlu dijaga

| Risiko | Dampak | Cara mengurangi |
|---|---|---|
| Struktur database dibuat tanpa masukan ketiga aplikasi | Perubahan berulang dan integrasi sulit | Semua staf memberi kebutuhan data; PM menyetujui ERD sebelum implementasi fitur utama. |
| Staf 1 terlalu terbebani Admin dan database | Fondasi terlambat atau fitur Admin terbengkalai | Prioritaskan database pada tahap fondasi; pindahkan pemilik implementasi SQL jika keterampilan atau beban tidak sesuai. |
| Setiap aplikasi menafsirkan status sendiri | Data/status tidak konsisten | Definisikan status dalam kontrak bersama dan gunakan sumber kebenaran dari database. |
| Keamanan hanya dibuat di frontend | Pengguna dapat melewati pemeriksaan melalui request langsung | RLS, pemeriksaan server, grants ketat, dan RPC tepercaya disertai pengujian. |
| Submit suara gagal/diulang saat koneksi bermasalah | Risiko suara ganda atau status salah | Transaksi atomik, constraint/locking, dan pemeriksaan status server sebelum retry. |
| Konfigurasi kandidat berubah setelah voting dibuka | Hasil menjadi tidak dapat dipercaya | Bekukan konfigurasi di database dan lindungi foto di Storage saat `OPEN`. |
| Deploy tanpa simulasi atau rencana pemulihan | Gangguan pada pemilu nyata | Wajib staging, simulasi penuh, checklist pra-pemilu, serta tinjauan backup/pemulihan. |

## 10. Ringkasan urutan kerja

1. **PM + tim:** samakan pemahaman PRD, ruang lingkup, dan aturan produk.
2. **Staf 1, 2, dan 3 secara paralel:** buat user flow serta wireframe untuk Admin/Main, Validating, dan Voting.
3. **PM memimpin desain database:** kumpulkan kebutuhan ketiga aplikasi dan finalisasi ERD/kontrak data bersama tim.
4. **Pemilik database + PM review:** implementasikan migration, Auth, role, RLS, kebijakan Storage, dan RPC sensitif.
5. **Tim:** implementasikan tiga aplikasi sesuai pembagian setelah kontrak stabil.
6. **PM mengoordinasikan:** integrasi lintas aplikasi dan pengujian end-to-end.
7. **Semua anggota:** uji keamanan, usability, dan simulasi pemilu.
8. **PM + tim teknis:** deploy staging, lulus checklist pra-pemilu, lalu deploy production.
9. **Tim operasional:** pantau pelaksanaan, tutup periode, ekspor hasil agregat, dan kunci periode sesuai prosedur.

**Rekomendasi utama:** tetapkan satu pemilik database yang jelas, tetapi jangan biarkan orang tersebut mendesain skema tanpa masukan pengembang lain. PM bertanggung jawab atas keputusan arsitektur; implementasi SQL dapat dikerjakan anggota yang paling kompeten; seluruh anggota menguji database dari kebutuhan aplikasi masing-masing.
