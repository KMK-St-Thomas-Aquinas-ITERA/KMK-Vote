# ROADMAP PENGERJAAN SORA KMK
## Dari Wireframe hingga Deployment

**Produk:** SORA KMK — Sistem Pemilihan Digital Keluarga Mahasiswa Katolik ITERA  
**Dokumen:** Roadmap implementasi v1.0  
**Acuan kebutuhan:** PRD SORA KMK v1.2 dan keputusan lanjutan pengguna dalam percakapan  
**Aplikasi:** Voting, Validating, Admin/Main  
**Stack utama:** Next.js App Router, TypeScript, Tailwind CSS, Supabase Auth, PostgreSQL, Supabase Realtime, Supabase Storage

---

## 1. Tujuan dan cara menggunakan roadmap

Roadmap ini memecah pengerjaan menjadi tahapan yang berurutan. Setiap tahap menghasilkan artefak yang bisa diperiksa sebelum tahap selanjutnya dimulai. Tujuannya menghindari UI dibangun di atas aturan bisnis yang belum final, mengurangi pengerjaan ulang, dan memastikan keamanan voting tidak hanya bergantung pada frontend.

**Prinsip pelaksanaan:**

1. Selesaikan tahap sesuai urutan dan jangan melewati kriteria selesai (*exit criteria*).
2. Bangun ketiga aplikasi dari satu monorepo, tetapi pertahankan konfigurasi, halaman, dan deployment masing-masing.
3. UI menampilkan status, tetapi keputusan hak akses dan pencatatan suara ditentukan oleh server/database.
4. Semua perubahan skema database dibuat melalui migration yang tersimpan di Git, bukan hanya melalui edit manual Dashboard Supabase.
5. Jangan memakai data pemilih atau suara sungguhan saat pengembangan; gunakan data simulasi.

## 2. Keputusan produk yang dianggap tetap

- Sistem terdiri dari tiga aplikasi: `voting`, `validating`, dan `admin`.
- Tidak ada DPT dan tidak ada aplikasi Attending.
- Mahasiswa login melalui Google menggunakan Supabase Auth. Email yang diterima aplikasi harus berakhiran tepat `@student.itera.ac.id`.
- Format email yang diharapkan: `nama.NIM@student.itera.ac.id`; NIM sembilan digit diambil oleh server dari email tepercaya. Jangan menerima NIM yang dikirim bebas oleh browser sebagai sumber kebenaran.
- Email merupakan identitas bisnis utama. Nama tampilan boleh disimpan/ditampilkan jika tersedia dari profil Google; tidak ada timestamp login yang dibuat di tabel aplikasi.
- Validator memutuskan apakah mahasiswa layak memilih berdasarkan prosedur organisasi. Sistem tidak membangun sistem keanggotaan KMK.
- Login berulang dalam satu periode menggunakan record partisipasi yang sama.
- Status yang ditampilkan: `PENDING`, `VALIDATED`, dan `VOTED`. Di database, `VOTED` sebaiknya diturunkan dari `voted_at`/status partisipasi agar status tidak bertentangan dengan transaksi.
- Catatan partisipasi bersifat independen per periode. Partisipasi tahun sebelumnya tidak memengaruhi periode baru.
- Status periode: `DRAFT → OPEN → CLOSED → LOCKED`. Admin/Main melakukan transisi secara manual. Untuk versi awal, `CLOSED` dan `LOCKED` tidak dapat dibuka kembali melalui UI normal.
- Saat `DRAFT`, Admin mengatur nama/jumlah posisi dan kandidat. Setiap posisi wajib dipilih tepat satu kandidat. Setelah `OPEN`, konfigurasi posisi dan kandidat dibekukan.
- Maksimal satu periode dapat berstatus `OPEN` pada satu waktu.
- Saat `OPEN`, Admin melihat statistik partisipasi, bukan jumlah suara per kandidat. Setelah `CLOSED`, Admin dapat melihat hasil agregat dan mengekspor laporan.
- Pengiriman suara hanya melalui satu fungsi database tepercaya yang melakukan seluruh pemeriksaan dan penulisan secara atomik.
- Isi surat suara tidak memiliki relasi langsung ke identitas pemilih. Sistem mengurangi keterkaitan langsung, tetapi tidak mengklaim anonimitas absolut terhadap administrator database berprivilege.
- Admin/Main pertama disiapkan melalui proses bootstrap terkontrol. Setelah itu Admin/Main dapat mengelola daftar email Validator.
- Supabase Realtime dipakai untuk memperbarui daftar partisipan/status pada dashboard Validator. Cron/heartbeat bukan mekanisme buka-tutup pemilu dan hanya akan dievaluasi sebagai upaya mengurangi risiko proyek Free dijeda.
- Backup dan pemulihan lengkap belum menjadi fitur implementasi awal, tetapi harus ditinjau sebelum pemilu sungguhan.

---

# BAGIAN A — DESAIN PENGALAMAN PENGGUNA

## Tahap 0 — Validasi PRD dan daftar keputusan

### Pekerjaan
- Jadikan PRD v1.2 sebagai satu sumber acuan.
- Turunkan kebutuhan menjadi user story dan acceptance criteria.
- Pastikan status pengguna, status periode, role, aturan posisi, dan ekspor telah konsisten.
- Catat hal yang belum ditetapkan sebagai keputusan terbuka, bukan menebak diam-diam.

### Artefak
- `docs/PRD.md`
- `docs/DECISIONS.md` (decision log)
- `docs/USER_STORIES.md`

### Kriteria selesai
- Tidak ada dua aturan yang saling bertentangan.
- Semua kebutuhan penting memiliki kriteria penerimaan yang dapat diuji.
- Tim memahami bahwa login tidak sama dengan validasi, dan validasi tidak sama dengan pemberian suara.

## Tahap 1 — User flow dan sitemap final

User flow tingkat tinggi sudah dibahas; pada tahap ini ubah menjadi flow lengkap tiap halaman, termasuk keadaan normal dan keadaan gagal.

### 1A. Voting
Halaman/keadaan utama:
1. Halaman awal dan login Google.
2. Akses ditolak karena email tidak sesuai format/domain.
3. Pemilu belum `OPEN`.
4. Status `PENDING` dan instruksi meminta verifikasi di TPS.
5. Status `VALIDATED` dan halaman kandidat.
6. Pemilihan setiap posisi secara dinamis.
7. Ringkasan dan konfirmasi final.
8. Status `VOTED`/terima kasih.
9. Error jaringan atau hasil submit belum pasti; aplikasi harus mengecek status server sebelum menyarankan submit ulang.

### 1B. Validating
Halaman/keadaan utama:
1. Login panitia.
2. Akses ditolak jika email tidak ada atau tidak aktif dalam daftar Validator.
3. Dashboard dan pemilih periode `OPEN`.
4. Daftar partisipan, filter Semua/Belum Diverifikasi/Tervalidasi, dan pencarian email/NIM.
5. Detail partisipan dan tindakan verifikasi.
6. Konfirmasi validasi berhasil.
7. Status koneksi Realtime terputus dan mekanisme muat ulang dari database.
8. Riwayat verifikasi dan audit.

Tidak ada status `REJECTED` dalam model produk versi ini. Orang yang belum disetujui tetap berstatus `PENDING`.

### 1C. Admin/Main
Halaman/keadaan utama:
1. Login Admin/Main.
2. Dashboard ringkasan.
3. Daftar periode dan detail periode.
4. Buat/edit periode saat `DRAFT`.
5. Editor posisi/jabatan pemilihan.
6. Editor kandidat dan unggah foto.
7. Pengelolaan email Validator.
8. Checklist kesiapan sebelum membuka pemilu.
9. Statistik partisipasi saat `OPEN`.
10. Konfirmasi menutup pemilu.
11. Rekapitulasi dan ekspor setelah `CLOSED`.
12. Konfirmasi penguncian dan arsip `LOCKED`.

### Artefak
- Diagram user flow final per aplikasi.
- Sitemap masing-masing aplikasi.
- Daftar keadaan UI (*loading, empty, error, success, forbidden*).

### Kriteria selesai
- Setiap tombol/aksi utama punya tujuan dan perilaku yang jelas.
- Setiap keadaan gagal punya pesan dan tindakan pemulihan.

## Tahap 2 — Wireframe low-fidelity untuk ketiga web

Fokus wireframe adalah struktur, navigasi, dan prioritas informasi. Jangan habiskan waktu pada warna, bayangan, atau animasi dahulu.

### Voting
- Tata letak login.
- Kartu status pemilih (`PENDING`, `VALIDATED`, `VOTED`).
- Daftar posisi dinamis dan kartu kandidat.
- Tampilan visi/misi dan foto kandidat.
- Pemilihan tepat satu kandidat per posisi.
- Ringkasan suara dan dialog konfirmasi.
- Halaman selesai memilih.

### Validating
- Sidebar/navigasi sederhana.
- Ringkasan jumlah akun tercatat, pending, dan tervalidasi.
- Tabel partisipan dengan filter, pencarian, dan pagination jika diperlukan.
- Panel/modal detail partisipan.
- Tombol verifikasi dengan dialog konfirmasi.
- Timestamp `validated_at` dan identitas Validator.

### Admin/Main
- Dashboard dan daftar periode.
- Form buat periode.
- Editor posisi pemilihan.
- Editor kandidat dan upload foto.
- Daftar email Validator.
- Checklist kesiapan periode.
- Statistik partisipasi.
- Rekapitulasi setelah `CLOSED`.
- Aksi ekspor CSV serta penguncian periode.

### Artefak
- Wireframe seluruh halaman dalam Figma atau alat desain pilihan.
- Catatan komponen yang dipakai lintas web.

### Kriteria selesai
- Alur utama bisa ditelusuri dari layar ke layar tanpa kebingungan.
- Tidak ada halaman penting yang baru terpikir setelah implementasi dimulai.
- Wireframe sudah ditinjau terhadap PRD.

## Tahap 3 — UI kit dan high-fidelity prototype

### Pekerjaan
- Tentukan identitas visual SORA KMK: logo/wordmark, warna, font, grid, spacing, radius, ikon, dan keadaan interaksi.
- Buat komponen dasar: tombol, input, select, badge status, dialog konfirmasi, tabel, filter, empty state, toast, loading state, dan error state.
- Tentukan desain responsif desktop, tablet, dan mobile. Voting perlu nyaman di layar ponsel; dashboard Validator/Admin dioptimalkan untuk desktop tetapi tidak boleh rusak di layar kecil.
- Gunakan pola kontras dan fokus keyboard yang terbaca.
- Buat prototipe klik untuk ketiga web.

### Artefak
- Figma high-fidelity.
- Dokumentasi UI kit.
- Daftar aset/logo yang sah digunakan.

### Kriteria selesai
- Mahasiswa dapat menyelesaikan alur voting pada prototipe tanpa penjelasan lisan.
- Validator dapat menemukan partisipan dan melakukan verifikasi dengan cepat.
- Admin dapat membuat periode dan menyiapkan posisi/kandidat melalui urutan yang masuk akal.
- Keadaan disabled, loading, error, success, dan konfirmasi sudah dirancang.

---

# BAGIAN B — FONDASI TEKNIS

## Tahap 4 — Persiapan GitHub monorepo dan lingkungan lokal

### Struktur yang disarankan

```text
sora-kmk/
├── apps/
│   ├── voting/
│   ├── validating/
│   └── admin/
├── packages/
│   ├── ui/                 # komponen bersama jika benar-benar diperlukan
│   ├── shared/             # tipe/konstanta/validasi bersama
│   └── config/             # konfigurasi bersama opsional
├── supabase/
│   ├── migrations/
│   ├── seed.sql
│   └── tests/
├── docs/
├── .github/workflows/
├── .env.example
├── package.json
├── pnpm-workspace.yaml
└── README.md
```

### Pekerjaan
- Buat repository private `sora-kmk` (nama dapat disesuaikan).
- Siapkan workspace package manager, misalnya pnpm.
- Buat tiga aplikasi Next.js terpisah, masing-masing dengan skrip dev/build/lint/typecheck.
- Tetapkan port lokal yang berbeda, misalnya Voting `3010`, Validating `3020`, Admin `3030`.
- Siapkan TypeScript strict mode, ESLint/formatting, `.gitignore`, dan `.env.example` tanpa secret.
- Tambahkan branch protection/pull request jika dikerjakan tim.

### Artefak
- Repository hidup dengan tiga aplikasi kerangka.
- README instruksi install dan menjalankan aplikasi.

### Kriteria selesai
- Ketiga aplikasi bisa dijalankan bersamaan secara lokal.
- `git clone` baru dapat menjalankan instruksi README tanpa mengandalkan file rahasia yang tidak didokumentasikan.
- Tidak ada API key, OAuth secret, password atau service-role key yang ter-commit.

## Tahap 5 — Desain skema PostgreSQL dan migration

Kerjakan skema sebelum membangun fitur inti. Gunakan migration SQL yang dapat diulang di lingkungan baru.

### Tabel konseptual inti
1. `elections` — nama periode, tahun ajaran, status, metadata pembuat, dan timestamp administrasi yang diperlukan.
2. `staff_access` — email panitia, role (Validator/Admin), status aktif/nonaktif, dan metadata audit yang diperlukan.
3. `election_participants` — `election_id`, `auth_user_id`, email, NIM hasil ekstraksi, nama tampilan bila digunakan, `validation_status`, `validated_at`, `validated_by`, dan `voted_at`.
4. `election_positions` — posisi/jabatan pemilihan per periode, nama dan urutan tampil.
5. `candidates` — posisi, nama kandidat, nomor urut bila digunakan, path foto, visi, misi, dan informasi profil.
6. `ballots` — metadata surat suara yang tidak langsung menunjuk identitas pemilih.
7. `ballot_selections` — pilihan kandidat untuk setiap posisi dalam surat suara.
8. `audit_logs` — tindakan penting Admin/Validator dan perubahan status.

Nama dan kolom final ditentukan setelah ERD ditinjau; tabel konseptual ini bukan pengganti migration teruji.

### Constraint dan relasi yang harus dirancang
- Satu email hanya memiliki satu record partisipasi per periode: keunikan berdasarkan `(election_id, normalized_email)`.
- Satu pengguna Supabase Auth hanya memiliki satu record partisipasi per periode: keunikan `(election_id, auth_user_id)`.
- NIM diekstrak di server dari format email `nama.NIM@student.itera.ac.id`; jangan menerima NIM bebas dari browser sebagai sumber kebenaran.
- Record periode lama dan baru terpisah oleh `election_id`.
- Satu kandidat berada pada posisi dan periode yang sesuai.
- Satu surat suara hanya mempunyai satu pilihan untuk setiap posisi; setiap posisi harus dipilih tepat satu kali sebelum surat suara dikirim.
- Jangan buat foreign key langsung dari surat suara ke partisipan/pemilih.
- Maksimal satu periode `OPEN` secara global; tegakkan dengan constraint yang sesuai dan operasi perubahan status yang transaksional.
- Record historis tidak dihapus sebagai cara memulai periode baru.

### Artefak
- ERD.
- Migration untuk tabel, indeks, constraint, enum/check constraint, dan trigger yang diperlukan.
- Seed data nonrahasia untuk pengujian.

### Kriteria selesai
- Database baru dapat dibangun dari migration berurutan.
- Constraint penting diuji dengan insert yang sengaja dibuat duplikat/tidak valid.
- Migrasi tidak mengandalkan klik manual yang tidak tercatat di Git.

## Tahap 6 — Autentikasi Supabase dan role bootstrap

### Pekerjaan
- Konfigurasikan Google OAuth pada Supabase Auth dan URL callback lokal/staging/produksi.
- Setelah callback login, validasi email dari sesi server Supabase: domain harus berakhiran tepat `@student.itera.ac.id`.
- Ekstrak NIM melalui pola email yang telah disepakati. Jika format tidak sesuai, blokir akses aplikasi dan jangan buat record partisipasi.
- Email/NIM harus berasal dari identitas sesi yang tepercaya, bukan parameter yang dapat dipalsukan browser.
- Siapkan sesi server/browser secara benar untuk Next.js App Router menggunakan integrasi Supabase SSR yang sesuai.
- Siapkan bootstrap Admin/Main pertama dengan prosedur terkontrol di Supabase Dashboard/SQL; jangan membuka endpoint pendaftaran Admin publik.
- Admin/Main mengelola allowlist email Validator. Setiap akses ke Validating memeriksa allowlist aktif dari server/database.
- Nama tampilan boleh berasal dari profil OAuth bila tersedia, tetapi tidak boleh dipakai untuk otorisasi.

### Catatan domain
Pemeriksaan suffix email mengikuti keputusan produk. Ini merupakan filter domain pada aplikasi, bukan klaim bahwa email saja membuktikan keanggotaan KMK. Keputusan anggota tetap dilakukan Validator.

### Artefak
- Login Google berfungsi pada lingkungan lokal.
- Guard akses untuk mahasiswa, Validator, dan Admin/Main.
- Prosedur bootstrap Admin/Main dan pengelolaan email Validator.

### Kriteria selesai
- Email non-ITERA tidak dapat menggunakan fitur bisnis SORA KMK.
- Pengguna mahasiswa tidak bisa membuka halaman/aksi Validator atau Admin.
- Menonaktifkan email Validator mencabut akses operasi selanjutnya.
- Role tidak dapat dinaikkan dengan mengubah data dari browser.

## Tahap 7 — Security layer: RLS, fungsi SQL, dan lifecycle periode

Tahap ini harus lulus sebelum voting sungguhan diimplementasikan.

### RLS dan izin
- Aktifkan RLS pada semua tabel yang dapat diakses melalui API Supabase.
- Buat kebijakan terpisah untuk mahasiswa, Validator, dan Admin/Main.
- Mahasiswa hanya membaca status partisipasinya sendiri.
- Validator hanya melihat data partisipasi dan validasi yang diperlukan; tidak bisa membaca pilihan suara.
- Admin/Main dapat mengelola data periode dan kandidat sesuai status, tetapi tidak dapat membaca surat suara individual saat `OPEN`.
- Hindari menaruh service-role/secret key dalam variabel yang diekspos browser.

### Fungsi database transaksional
Buat fungsi/operasi terkontrol untuk:
- membuat atau mendapatkan partisipasi saat periode `OPEN`;
- memvalidasi peserta hanya oleh Validator aktif;
- membuka, menutup, dan mengunci periode;
- mengirim seluruh pilihan surat suara dalam satu transaksi;
- mengeluarkan hasil agregat hanya jika status `CLOSED` atau `LOCKED`;
- menerapkan pemeriksaan status `OPEN` pada saat transaksi benar-benar dijalankan.

### Aturan voting atomik
Fungsi pengiriman suara harus melakukan urutan logis berikut dalam satu transaksi:
1. Pastikan satu periode yang dituju berstatus `OPEN`.
2. Pastikan identitas yang terautentikasi memiliki partisipasi pada periode tersebut.
3. Pastikan `validation_status = VALIDATED`.
4. Kunci record partisipasi atau gunakan mekanisme concurrency setara dan pastikan `voted_at` masih kosong.
5. Validasi bahwa setiap posisi periode diisi tepat satu kandidat yang sah dari posisi itu.
6. Simpan ballot dan selection tanpa menyimpan referensi identitas partisipan di tabel suara.
7. Isi `voted_at` hanya dalam transaksi yang sama.
8. Jika salah satu langkah gagal, batalkan seluruh transaksi.

Fungsi dengan hak istimewa perlu menggunakan `search_path` aman, validasi input dan izin `EXECUTE` yang terbatas. Jangan membiarkan aplikasi melakukan insert langsung ke tabel ballot.

### Lifecycle manual
- `DRAFT → OPEN → CLOSED → LOCKED`.
- `DRAFT`: konfigurasi boleh diedit dan login tidak membuat partisipasi.
- `OPEN`: konfigurasi dibekukan; login boleh membuat/menggunakan record; validasi dan voting mengikuti aturan.
- `CLOSED`: tidak menerima partisipan/suara baru; Admin dapat melihat hasil agregat dan ekspor.
- `LOCKED`: arsip read-only melalui akses yang sah; perubahan normal ditolak.
- Tidak ada tombol pembukaan kembali untuk `CLOSED` atau `LOCKED` pada versi awal.

### Kriteria selesai
- Test membuktikan user tidak dapat melewati validasi dengan request langsung.
- Dua permintaan voting bersamaan tidak bisa membuat dua suara untuk satu partisipan pada periode yang sama.
- Status `CLOSED`/`LOCKED` menolak perubahan yang dilarang.
- Admin tidak dapat melihat jumlah suara kandidat saat status `OPEN`.

---

# BAGIAN C — IMPLEMENTASI KETIGA APLIKASI

## Tahap 8 — Bangun Admin/Main terlebih dahulu

Admin/Main menjadi sumber konfigurasi yang dibutuhkan Validating dan Voting, sehingga implementasi operasionalnya dimulai dari sini.

### Urutan fitur
1. Login dan role guard.
2. Dashboard dan daftar periode.
3. Form buat periode `DRAFT`.
4. Edit detail periode saat `DRAFT`.
5. Editor posisi: tambah/edit/hapus posisi; atur nama serta urutan tampil.
6. Editor kandidat untuk setiap posisi.
7. Upload foto kandidat ke Supabase Storage dan simpan path-nya di database.
8. Editor profil/visi/misi kandidat.
9. Pengelolaan allowlist email Validator: tambah, nonaktifkan, tampilkan status.
10. Checklist kesiapan periode sebelum dibuka.
11. Aksi buka, tutup, dan kunci dengan dialog konfirmasi.
12. Dashboard statistik partisipasi saat `OPEN`.
13. Hasil agregat setelah `CLOSED`.
14. Ekspor CSV konseptual: hasil agregat dan laporan partisipasi dipisahkan.
15. Audit perubahan Admin/Main.

### Penguncian konfigurasi
- Semua posisi harus memiliki setidaknya satu kandidat yang sah sebelum pembukaan, kecuali aturan organisasi di kemudian hari menentukan hal lain.
- Semua posisi yang dikonfigurasi wajib dipilih tepat satu kandidat.
- Saat periode `OPEN`, perubahan konfigurasi posisi/kandidat/foto/visi-misi ditolak melalui UI dan database/Storage.
- Pastikan satu periode saja bisa `OPEN`.

### Kriteria selesai
- Admin dapat menyiapkan satu periode lengkap tanpa mengedit database manual untuk alur normal.
- Sistem menolak pembukaan jika konfigurasi tidak valid.
- Admin melihat statistik partisipasi ketika `OPEN`, tidak melihat hasil kandidat.
- Admin dapat menutup periode dan melihat hasil agregat setelahnya.
- Periode lama dapat dikunci lalu dibaca tanpa perubahan normal.

## Tahap 9 — Bangun Validating

### Urutan fitur
1. Login dengan Supabase Auth.
2. Role guard berdasarkan allowlist email Validator yang aktif.
3. Pilih/lihat periode `OPEN`.
4. Daftar seluruh partisipan yang sudah tercatat pada periode itu.
5. Filter: Semua, Belum Diverifikasi, Tervalidasi.
6. Pencarian email/NIM; pagination jika jumlah data membutuhkannya.
7. Detail partisipan menampilkan nama bila tersedia, email, NIM, status dan informasi yang diperlukan untuk pencocokan fisik.
8. Tombol verifikasi hanya aktif untuk partisipan `PENDING` dan periode `OPEN`.
9. Saat menyetujui, fungsi database mengisi `validation_status`, `validated_at`, dan `validated_by`.
10. Riwayat validasi menampilkan waktu dan Validator.
11. Supabase Realtime memperbarui daftar dan status.
12. Tangani disconnect: indikator status koneksi dan fetch ulang dari database saat reconnect.

### Aturan
- Tidak ada antrean FIFO; ini adalah daftar partisipan per periode.
- Tidak ada status `REJECTED` pada versi ini. Jika belum disetujui, status tetap `PENDING`.
- Login ulang tidak membuat record ganda atau mereset validasi.
- Validator tidak boleh melihat isi suara.
- Validasi hanya dapat dilakukan selama periode `OPEN`.

### Kriteria selesai
- Partisipan yang dibuat saat `OPEN` muncul di daftar Validator.
- Filter/pencarian cocok dengan data database.
- Status validasi berubah tanpa harus reload penuh ketika Realtime berjalan; refresh manual tetap dapat digunakan.
- Setelah koneksi pulih, daftar disinkronkan kembali dari sumber database.
- Validator tidak bisa memvalidasi akun yang tidak ada dalam periode atau saat periode ditutup.

## Tahap 10 — Bangun Voting

### Urutan fitur
1. Halaman login Google.
2. Domain gate dan ekstraksi NIM di server.
3. Resolver periode: cari satu-satunya periode `OPEN`.
4. Jika tidak ada periode `OPEN`, tampilkan status pemilu belum dibuka/ditutup.
5. Saat `OPEN`, buat atau gunakan kembali record partisipasi berdasarkan email dan akun untuk periode itu.
6. Tampilkan profil sederhana serta status `PENDING`, `VALIDATED`, atau `VOTED`.
7. Jika `PENDING`, tampilkan instruksi menuju Validator dan tombol “Refresh Status”.
8. Jika `VALIDATED`, render daftar posisi dinamis dan kandidat dari periode aktif.
9. Setiap posisi wajib memiliki tepat satu pilihan. Jangan izinkan submit jika ada posisi yang belum dipilih.
10. Tampilkan ringkasan seluruh pilihan sebelum konfirmasi final.
11. Kirim pilihan hanya melalui fungsi database voting.
12. Setelah berhasil, tampilkan halaman “Terima kasih, kamu sudah memilih”.
13. Saat login kembali, baca status server; jangan mengandalkan local storage/browser untuk status `VOTED`.
14. Jika hasil submit tidak diketahui karena jaringan putus, periksa status server sebelum mengarahkan user mencoba lagi.

### Aturan penting
- Pilihan kandidat tidak dikirim sebagai data yang dapat ditulis langsung ke tabel `ballots` oleh browser.
- Tidak ada nama, email, NIM, `auth_user_id`, atau `participant_id` pada record ballot yang menghubungkan pilihan ke identitas.
- Tidak ada tampilan pilihan individual di Admin/Validator.
- Jangan menyatakan anonimitas absolut tanpa audit protokol lebih lanjut; arsitektur ini membatasi hubungan langsung, tetapi korelasi lewat akses administrator/log/waktu transaksi masih merupakan risiko.

### Kriteria selesai
- Pengguna non-domain tidak bisa mengakses fitur voting.
- Partisipan `PENDING` tidak bisa submit suara.
- Partisipan `VALIDATED` bisa memilih satu kandidat per posisi.
- Pilihan wajib lengkap untuk seluruh posisi sebelum submit.
- Suara yang berhasil dikirim membuat `voted_at` terisi dalam transaksi yang sama.
- Login ulang menampilkan `VOTED` dan tidak mengizinkan voting kedua.
- Satu pemilih tidak bisa membuat dua suara melalui request simultan.

## Tahap 11 — Integrasi lintas aplikasi dan Realtime

### Pekerjaan
- Pastikan tiga aplikasi membaca data periode dan status dari sumber yang sama.
- Validating berlangganan perubahan partisipasi/verifikasi sesuai izin yang diberikan.
- Voting mengambil ulang status dari database saat mahasiswa menekan “Refresh Status”.
- Admin melihat angka partisipasi dari query agregat yang tidak mengekspos ballot individual.
- Pastikan tidak ada data sensitif yang dibroadcast tanpa kebutuhan.
- Tetapkan refresh/polling manual atau fetch ulang sebagai fallback jika Realtime gagal.
- Uji akses subscription di bawah RLS, bukan hanya pada akun pemilik proyek.

### Kriteria selesai
- Perubahan validasi tampil di dashboard Validator dan status terbaru dapat dilihat pemilih setelah refresh.
- Perubahan status periode berdampak konsisten pada tiga aplikasi.
- Koneksi realtime yang terputus tidak membuat aplikasi mengarang status sukses.

---

# BAGIAN D — TESTING DAN KUALITAS

## Tahap 12 — Pengujian berlapis

### A. Unit test
- Parser domain email dan NIM.
- Resolver status partisipasi.
- Validasi konfigurasi posisi/kandidat.
- Validasi hasil CSV.

### B. Test database dan RLS
- User biasa tidak bisa menjadi Validator/Admin.
- Validator nonaktif ditolak.
- User hanya membaca partisipasi miliknya sendiri pada Voting.
- Validator tidak dapat membaca ballot individual.
- Admin tidak dapat melihat rekap kandidat saat `OPEN`.
- Login saat `DRAFT` tidak membuat record.
- Login saat `OPEN` membuat satu record; login ulang menggunakan record yang sama.
- Login saat `CLOSED`/`LOCKED` tidak membuat partisipan baru.
- Constraint unik mencegah record ganda per periode.
- Status `LOCKED` menolak mutasi normal.

### C. Test voting kritis
- `PENDING` tidak bisa memilih.
- Posisi yang belum dipilih menggagalkan submit.
- Kandidat dari posisi/periode lain ditolak.
- Submit suara dan set `voted_at` terjadi atomik.
- Permintaan paralel untuk pemilih yang sama tidak menghasilkan lebih dari satu ballot.
- Jika insert selection gagal, tidak boleh ada ballot parsial dan partisipasi tidak boleh ditandai `VOTED`.
- Setelah `CLOSED`, suara baru ditolak walaupun halaman masih terbuka.

### D. Test end-to-end
1. Admin membuat periode.
2. Admin menambah posisi dan kandidat.
3. Admin membuka periode.
4. Mahasiswa login dan masuk daftar.
5. Validator menemukan dan memvalidasi mahasiswa.
6. Mahasiswa refresh dan memilih semua posisi.
7. Mahasiswa login ulang dan melihat `VOTED`.
8. Admin menutup periode, melihat hasil agregat, mengekspor CSV dan mengunci periode.
9. Admin membuat periode baru dan memastikan data/status periode lama tidak terbawa.

### E. Test keamanan tambahan
- Manipulasi request browser untuk mengganti email/NIM/role/election ID.
- Percobaan direct insert/update ke tabel sensitif.
- Pengujian storage foto kandidat saat periode `OPEN`.
- Pemeriksaan log agar tidak merekam pilihan bersama identitas pemilih.
- Audit izin fungsi SQL berprivilege tinggi.

### Kriteria selesai
- Test keamanan inti lulus.
- Tidak ada bug kritis pada duplikasi suara, akses role, atau penguncian periode.
- Hasil uji tercatat dan bug yang belum terselesaikan didokumentasikan.

## Tahap 13 — Uji usability dan simulasi pemilu

### Pekerjaan
- Uji prototipe dan build staging dengan pengguna yang mewakili mahasiswa, Validator, serta Admin.
- Simulasikan alur pada layar ponsel, laptop, dan komputer meja verifikasi.
- Ukur apakah Validator dapat menemukan akun dengan pencarian dan filter.
- Simulasikan pemilih login sebelum datang ke TPS dan setelah tiba.
- Simulasikan refresh, logout/login ulang, koneksi putus, dan submit yang hasilnya tidak pasti.
- Lakukan simulasi satu periode dari setup sampai `LOCKED`.

### Kriteria selesai
- Pengguna memahami status `PENDING`, `VALIDATED`, dan `VOTED`.
- Validator tidak keliru menganggap login sebagai bukti kehadiran fisik.
- Admin dapat menyiapkan periode tanpa melakukan SQL manual.
- Semua skenario penting tercatat hasilnya.

---

# BAGIAN E — STAGING DAN PRODUCTION

## Tahap 14 — Deployment staging

### Pekerjaan
- Siapkan proyek Supabase staging terpisah dari production.
- Terapkan seluruh migration ke staging.
- Konfigurasi Google OAuth untuk URL staging dan callback yang benar.
- Deploy `apps/voting`, `apps/validating`, dan `apps/admin` sebagai tiga aplikasi terpisah dari monorepo.
- Gunakan URL/subdomain staging yang berbeda.
- Atur environment variables satu per aplikasi.
- Pastikan migration/CI dijalankan sebelum deploy aplikasi yang bergantung pada skema baru.
- Isi staging dengan data simulasi, bukan data sensitif nyata.

### Konfigurasi per aplikasi
- Root directory/build command/output mengikuti framework dan monorepo tool yang dipilih.
- Environment variable untuk Supabase URL dan key publik dapat digunakan di client sesuai pedoman Supabase.
- Secret server-side hanya disimpan pada environment backend/server; jangan menggunakan prefix publik untuk service-role/secret key.
- Callback OAuth, allowed redirect URL, dan origin harus sesuai URL staging.

### Kriteria selesai
- Tiga URL staging dapat diakses.
- OAuth, RLS, Realtime, upload foto, voting, report/export, dan lifecycle periode diuji di hosting sebenarnya.
- Tidak ada secret di bundle browser atau repository.

## Tahap 15 — Deployment production

### Sebelum rilis
- Buat proyek production dan terapkan migration yang telah diuji.
- Konfigurasikan domain resmi dan callback OAuth production.
- Siapkan Admin/Main pertama melalui proses bootstrap aman.
- Masukkan email Validator yang benar melalui Admin.
- Uji satu periode simulasi di staging sebelum konfigurasi produksi digunakan.
- Pastikan periode awal berstatus `DRAFT` dan data kandidat/partisipasi tidak tercampur dengan staging.
- Pastikan satu periode saja yang dapat berstatus `OPEN`.

### Saat rilis
- Deploy ketiga aplikasi.
- Jalankan smoke test login, akses Admin/Validator, dan status periode.
- Pastikan konfigurasi belum membuka pemilu secara tidak sengaja.
- Pastikan RLS dan izin database aktif.
- Pastikan file foto kandidat dapat dibaca pemilih tetapi tidak dapat diganti oleh role yang tidak berwenang.

### Kriteria selesai
- Aplikasi production tersedia pada URL resmi.
- Admin/Main dapat login dan mengelola periode.
- Aplikasi belum menerima suara sampai Admin secara sadar membuka periode.
- Tidak ada konfigurasi staging yang tertinggal pada production.

## Tahap 16 — Checklist pra-pemilu dan heartbeat Supabase Free

Tahap ini dilakukan menjelang pemakaian nyata; backup penuh tetap di luar cakupan awal tetapi harus ditinjau ulang sebelum pemilu sebenarnya.

### Checklist pra-pemilu
- Pastikan proyek Supabase aktif dan tidak sedang dijeda.
- Uji Google OAuth dan semua callback.
- Periksa email Validator aktif.
- Periksa nama periode, posisi, kandidat, foto, dan urutan kandidat.
- Uji satu akun `PENDING`, satu akun `VALIDATED`, dan satu akun `VOTED` di lingkungan simulasi.
- Uji menutup dan mengunci periode percobaan.
- Periksa kuota, koneksi Realtime, dan log kesalahan.
- Pastikan semua operator paham bahwa `OPEN/CLOSED/LOCKED` dilakukan manual oleh Admin/Main.

### Heartbeat
- Jangan gunakan Cron untuk membuka atau menutup pemilu.
- Heartbeat hanya ditujukan untuk mengurangi risiko jeda proyek Free karena tidak aktif.
- Uji pendekatan heartbeat secara terpisah dan pantau status proyek; jangan menganggapnya jaminan uptime.
- Jangan memasukkan secret ke workflow publik atau log CI.

### Hal yang sengaja belum selesai pada rilis awal
- Backup otomatis dan prosedur pemulihan penuh.
- Protokol kriptografi yang melindungi anonimitas dari administrator database berprivilege.
- Integrasi sumber data keanggotaan KMK/DPT.
- Fitur reopening periode `CLOSED`/`LOCKED` dari UI.

Kekurangan ini harus dipertimbangkan sebelum pemilu yang menuntut tingkat jaminan lebih tinggi.

---

# 3. Urutan kerja yang direkomendasikan

Gunakan urutan ini dan jangan lompat langsung ke coding fitur voting:

1. **Tahap 0:** kunci PRD dan decision log.
2. **Tahap 1:** finalkan user flow dan sitemap.
3. **Tahap 2:** selesaikan wireframe untuk tiga aplikasi.
4. **Tahap 3:** buat high-fidelity prototype dan UI kit.
5. **Tahap 4:** siapkan monorepo dan lingkungan lokal.
6. **Tahap 5:** finalkan ERD dan migration SQL.
7. **Tahap 6:** pasang Supabase Auth, domain gate, dan role bootstrap.
8. **Tahap 7:** implementasikan RLS, fungsi voting atomik, dan lifecycle periode.
9. **Tahap 8:** implementasikan Admin/Main.
10. **Tahap 9:** implementasikan Validating dan Realtime.
11. **Tahap 10:** implementasikan Voting.
12. **Tahap 11:** integrasikan seluruh aplikasi.
13. **Tahap 12:** jalankan automated test dan security test.
14. **Tahap 13:** usability test serta simulasi lengkap.
15. **Tahap 14:** deploy staging dan verifikasi konfigurasi.
16. **Tahap 15:** deploy production.
17. **Tahap 16:** checklist pra-pemilu dan evaluasi heartbeat.

## 4. Definisi selesai proyek

SORA KMK belum dianggap siap hanya karena tiga website berhasil dibuka. Rilis awal baru layak dipakai untuk simulasi pemilu jika:

- Ketiga aplikasi memakai Supabase Auth dan database yang sama dengan role yang benar.
- Tidak ada pengguna yang dapat memberi suara tanpa status `VALIDATED`.
- Tidak mungkin menghasilkan dua surat suara untuk partisipan yang sama dalam satu periode melalui request paralel.
- Pilihan kandidat tidak dapat dibaca melalui UI/API partisipan atau Validator dan tidak digabungkan dengan identitas dalam log aplikasi.
- Konfigurasi kandidat tidak dapat diubah setelah periode `OPEN`.
- `CLOSED` menolak suara baru; `LOCKED` menolak mutasi normal.
- Rekapitulasi hanya dapat diperoleh sesuai status dan hak akses.
- Periode baru tidak mewarisi catatan partisipasi atau validasi periode lama.
- Test end-to-end dan test keamanan inti sudah lulus.
- Deployment production tidak membuka pemilu tanpa tindakan manual Admin/Main.

> **Catatan:** Roadmap ini adalah rencana implementasi. Ia tidak menyatakan bahwa keamanan, anonimitas, ketersediaan, atau kesiapan operasional telah tercapai sebelum implementasi dan pengujian dilakukan.