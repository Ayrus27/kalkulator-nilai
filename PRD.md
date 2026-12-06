# Product Requirements Document (PRD)

**Nama Produk:** Sistem Pencatatan & Konversi Nilai Siswa Terintegrasi Excel

**Versi Dokumen:** 1.1 (Arsitektur Firebase)

**Tanggal:** 6 Desember 2026

**Target Pengguna:** Guru Mata Pelajaran, Wali Kelas, dan Operator/Admin Sekolah

## 1. Ringkasan Eksekutif

Aplikasi berbasis web ini dirancang untuk menggantikan proses pencatatan dan penghitungan manual nilai siswa di atas kertas menjadi alur kerja digital yang cepat, akurat, dan terintegrasi langsung dengan format Microsoft Excel (`.xlsx`). Menggunakan **Firebase (Cloud Firestore)** sebagai basis data *real-time* tanpa server (*serverless*), guru cukup menentukan **Skor Maksimal** suatu ujian/tugas, memasukkan **Skor Mentah** masing-masing siswa pada tabel interaktif, dan sistem akan mengonversi skor menjadi **Nilai Akhir (skala 0–100)** sekaligus menyimpannya secara instan ke cloud. Setelah seluruh data terisi, rekap nilai dapat langsung diunduh dalam bentuk file Excel yang sudah terformat rapi dan memuat rumus aktif.

## 2. Latar Belakang & Analisis Acuan Konversi Nilai

Berdasarkan lembar acuan konversi skor manual yang dilampirkan, terdapat dua pola pencatatan utama yang digunakan guru dalam mengolah hasil evaluasi siswa:

1. **Penilaian dengan Skor Maksimal 60 (Kolom Kiri Acuan):**

   * Skor mentah `32` dikonversi menjadi nilai `53`

   * Skor mentah `31` dikonversi menjadi nilai `51`

   * Skor mentah `53` dikonversi menjadi nilai `88`

   * Skor mentah `49` dikonversi menjadi nilai `81`

   * Skor mentah `55` dikonversi menjadi nilai `91`

2. **Penilaian dengan Skor Maksimal 55 (Kolom Kanan Acuan):**

   * Skor mentah `23` dikonversi menjadi nilai `41`

   * Skor mentah `37` dikonversi menjadi nilai `67`

   * Skor mentah `46` dikonversi menjadi nilai `83`

   * Skor mentah `52` dikonversi menjadi nilai `94`

   * Skor mentah `14` dikonversi menjadi nilai `25`

### Formula Matematis Acuan

Dari pemetaan data di atas, aturan konversi standar yang berlaku adalah pembagian skor diperoleh terhadap skor maksimal dikalikan 100 dengan **pembulatan ke bawah (*floor*)** ke bilangan bulat terdekat:

$$
\text{Nilai Akhir} = \left\lfloor \frac{\text{Skor Diperoleh}}{\text{Skor Maksimal}} \times 100 \right\rfloor
$$

### Masalah yang Diselesaikan

* **Risiko Kesalahan Hitung (*Human Error*):** Pada acuan manual dengan skor maksimal `55`, skor mentah `29` tercatat menjadi `55`, padahal hasil matematis yang benar adalah $\lfloor (29 / 55) \times 100 \rfloor = 52$. Otomatisasi rumus di aplikasi menghilangkan kesalahan konversi semacam ini.

* **Duplikasi Kerja:** Guru tidak perlu lagi menghitung di kertas lalu mengetik ulang ke Excel untuk pelaporan rapor atau arsip sekolah.

## 3. Tujuan & Metrik Keberhasilan (KPI)

| Sasaran Produk | Indikator Keberhasilan (KPI) | Target | 
| ----- | ----- | ----- | 
| **Akurasi Kalkulasi** | Persentase kesesuaian hasil konversi skor terhadap rumus baku | 100% akurat (0 kesalahan hitung) | 
| **Kecepatan Input Data** | Rata-rata waktu pengisian skor untuk 1 kelas (30–36 siswa) | Kurang dari 3 menit | 
| **Kemudahan Ekspor** | Waktu proses dari klik tombol *Download* hingga file `.xlsx` terunduh | Kurang dari 3 detik | 
| **Kompatibilitas File** | File hasil unduhan dapat dibuka tanpa *corrupt* atau *broken formula* | 100% kompatibel (Excel, WPS, Google Sheets) | 

## 4. Peran Pengguna & Hak Akses (User Roles)

Autentikasi dikelola menggunakan **Firebase Authentication** (Email/Password atau Google Sign-In) dengan penetapan peran melalui dokumen profil pengguna di Firestore atau *Custom Claims*:

| Peran (Role) | Deskripsi Tugas | Hak Akses Utama | 
| ----- | ----- | ----- | 
| **Admin / Operator Sekolah** | Mengelola data induk tahun ajaran, kelas, siswa, dan mata pelajaran. | CRUD Master Data di Firestore, *import* data siswa massal dari Excel, manajemen peran akun guru. | 
| **Guru Mata Pelajaran** | Membuat sesi penilaian, menginput skor siswa, dan mengunduh rekap nilai. | Membuat dokumen penilaian, mengatur skor maksimal & KKM, input/edit skor kelas ampuannya, *export/import* Excel. | 
| **Wali Kelas** | Memantau rekapitulasi nilai lintas mata pelajaran untuk kelas perwaliannya. | *Read-only* seluruh nilai di kelas perwalian, mengunduh leger rekap kelas. | 

## 5. Spesifikasi Fitur Fungsional (Functional Requirements)

### 5.1. Manajemen Data Master & Import Siswa

* **Manajemen Kelas & Siswa:** Pengelolaan koleksi data berdasarkan Tahun Ajaran, Semester, Tingkat/Rombel (misal: `X-IPA-1`), NIS/NISN, Nama Lengkap, dan Jenis Kelamin.

* **Import Daftar Siswa via Excel:** Admin atau Guru dapat mengunggah file Excel berisi daftar nama siswa yang diproses di browser lalu disimpan ke Firestore menggunakan *Write Batch* agar hemat kuota penulisan dan cepat.

### 5.2. Konfigurasi Sesi Penilaian & Parameter Konversi

Sebelum mulai menginput skor, guru membuat **Sesi Penilaian** dengan parameter berikut:

* **Identitas Penilaian:** Nama Penilaian (contoh: *Ulangan Harian 1*, *UTS Ganjil*), Mata Pelajaran, Kelas, dan Tanggal Pelaksanaan.

* **Kategori Penilaian:** Tugas, Ulangan Harian (UH), PTS/UTS, PAS/UAS, atau Praktik (untuk kebutuhan pembobotan nilai akhir semester).

* **Skor Maksimal (Dinamis):** Input angka bebas sesuai jumlah bobot soal (contoh: `60`, `55`, `40`, `75`, atau `100`).

* **Mode Pembulatan Nilai:**

  * *Pembulatan ke Bawah (`FLOOR`)* — **Default** (sesuai acuan foto).

  * *Pembulatan Standar (`ROUND`)* — pembulatan 0,5 ke atas.

  * *Pembulatan ke Atas (`CEILING`)*.

  * *Desimal (2 angka di belakang koma)*.

* **Kriteria Ketuntasan Minimal (KKM):** Batas nilai lulus (default `75`, dapat disesuaikan) untuk penandaan otomatis status **Tuntas** atau **Remedial**.

### 5.3. Antarmuka Input Nilai Cepat (*Spreadsheet-Style Grid*)

* **Navigasi Keyboard Penuh:** Guru dapat berpindah baris ke bawah menggunakan tombol `Enter` atau panah bawah (`↓`), dan berpindah kolom menggunakan `Tab`, menyerupai pengalaman mengetik di Microsoft Excel.

* **Konversi & Kalkulasi Real-Time:** Saat guru mengetik angka pada kolom **Skor Mentah** (misal `32` pada sesi dengan Skor Maksimal `60`), kolom **Nilai Akhir** langsung terisi `53` dan label status **Remedial/Tuntas** otomatis diperbarui tanpa perlu *reload* halaman.

* **Validasi Input Otomatis:**

  * Menolak input berupa huruf, simbol, atau angka negatif.

  * Memblokir input jika **Skor Mentah melebihi Skor Maksimal** (misal mengetik `62` saat Skor Maksimal diset `60`) disertai pesan peringatan langsung di sel tersebut.

* **Cloud Auto-Save & Offline Persistence:** Memanfaatkan fitur *Firestore Offline Persistence* dan pembaruan dokumen berjeda (*debounced write*). Perubahan skor otomatis tersinkronisasi ke Firebase dengan indikator status *"Tersimpan di Cloud"* dan tetap aman meskipun koneksi internet sempat terputus sementara saat guru menginput nilai di kelas.

### 5.4. Integrasi Excel (Download & Upload)

Seluruh proses pembuatan dan pembacaan file Excel dijalankan langsung di sisi klien (*client-side* menggunakan pustaka seperti `ExcelJS` atau `SheetJS`) sehingga tidak memerlukan biaya server tambahan:

* **One-Click Download Rekap Penilaian (`.xlsx`):**

  * Menghasilkan file Excel dengan kop informasi (Nama Sekolah, Mata Pelajaran, Kelas, Jenis Penilaian, Tanggal, Skor Maksimal, dan KKM).

  * Kolom tabel: `No`, `NIS/NISN`, `Nama Siswa`, `Skor Mentah`, `Skor Maksimal`, `Nilai Akhir`, `Status KKM`.

  * **Formula Excel Aktif:** Kolom `Nilai Akhir` di dalam file `.xlsx` tidak hanya berisi angka statis, melainkan menyertakan rumus Excel asli (contoh: `=ROUNDDOWN((D8/$E$4)*100, 0)`) sehingga jika guru mengubah skor di Excel secara offline, nilainya tetap ikut berubah.

  * *Conditional Formatting* otomatis pada file Excel (sel berwarna merah muda untuk nilai di bawah KKM).

* **Download Leger Rekap Semester (Multi-Sheet `.xlsx`):**

  * Menggabungkan seluruh sesi penilaian (UH 1, UH 2, Tugas, UTS, UAS) ke dalam satu workbook Excel yang berisi:

    * *Sheet 1:* Rekap Nilai Akhir & Rata-rata per Siswa.

    * *Sheet 2:* Rincian Skor Mentah seluruh penilaian.

    * *Sheet 3:* Statistik Kelas (Rata-rata, Nilai Tertinggi, Nilai Terendah, Persentase Ketuntasan).

* **Import Nilai dari Excel (Offline Sync):**

  * Guru dapat mengunduh template Excel kosong, mengisinya secara offline, lalu mengunggahnya kembali ke web untuk divalidasi dan disinkronkan ke Firestore.

### 5.5. Ringkasan Statistik & Pemantauan Remedial

* Menampilkan kartu ringkasan di bagian atas halaman input nilai: **Jumlah Siswa Dinilai**, **Rata-rata Kelas**, **Nilai Tertinggi**, **Nilai Terendah**, serta filter cepat untuk menampilkan siswa yang berstatus **Remedial** (Nilai Akhir kurang dari KKM).

## 6. Alur Pengguna (User Flow)

1. **Login & Pilih Kelas:** Guru masuk menggunakan akun **Firebase Auth**, lalu memilih **Mata Pelajaran** dan **Kelas** yang diajar.

2. **Buat Sesi Penilaian:** Guru menekan tombol **"+ Tambah Penilaian"**, mengisi nama penilaian (misal: *UH 1*), memilih kategori, dan memasukkan **Skor Maksimal** (misal: `60` atau `55`).

3. **Input Skor Siswa:** Sistem memuat daftar siswa dari Firestore. Guru mengetikkan skor mentah masing-masing siswa sambil menekan `Enter` untuk turun ke siswa berikutnya.

4. **Verifikasi & Sinkronisasi Otomatis:** Sistem langsung menampilkan hasil konversi nilai (0–100), menandai siswa remedial, dan menyimpannya ke Firestore secara otomatis.

5. **Download Excel:** Setelah semua skor selesai diinput, guru menekan tombol **"Download Excel (.xlsx)"** dan file rekap nilai siap cetak/arsip langsung terunduh ke perangkat.

## 7. Struktur Basis Data NoSQL (Cloud Firestore Data Model)

Menggunakan struktur dokumen berbasis koleksi (*collection-document*) yang dioptimalkan untuk efisiensi pembacaan (*read*) dan penulisan (*write*) di Firestore:

| Path Koleksi / Sub-koleksi | Field Utama dalam Dokumen | Keterangan | 
| ----- | ----- | ----- | 
| `users/{uid}` | `name`, `email`, `role` (`admin` \| `teacher` \| `homeroom`), `assigned_classes` | Menyimpan profil pengguna dan hak akses terhubung dengan Firebase Auth UID. | 
| `classes/{classId}` | `name`, `academic_year`, `semester`, `homeroom_teacher_id`, `student_count` | Data rombongan belajar dan tahun ajaran. | 
| `classes/{classId}/students/{studentId}` | `nis`, `nisn`, `full_name`, `gender`, `order_no` | Sub-koleksi daftar siswa per kelas agar pemuatan satu kelas cukup 1 kali *query*. | 
| `subjects/{subjectId}` | `code`, `name`, `kkm_default` | Daftar mata pelajaran beserta KKM bawaan. | 
| `assessments/{assessmentId}` | `class_id`, `subject_id`, `teacher_id`, `title`, `category`, `max_score`, `rounding_mode`, `kkm`, `date`, `created_at` | Menyimpan konfigurasi sesi penilaian beserta parameter `max_score` dan aturan pembulatannya. | 
| `assessments/{assessmentId}/scores/{studentId}` | `student_name`, `nis`, `raw_score`, `final_score`, `status`, `updated_at` | Sub-koleksi nilai per siswa (denormalisasi ringan pada `student_name` & `nis` mempercepat pembuatan file Excel tanpa *join* berulang). | 

## 8. Kebutuhan Non-Fungsional (Non-Functional Requirements)

* **Performa & Efisiensi Kuota Firebase:** Kalkulasi konversi nilai berjalan langsung di sisi klien (*client-side*) dengan latensi di bawah 10 milidetik. Penyimpanan skor menggunakan mekanisme *debounce* (misal jeda 800ms setelah berhenti mengetik) untuk meminimalkan jumlah operasi *write* di Firestore.

* **Dukungan Offline (*Offline First*):** Mengaktifkan `enableIndexedDbPersistence` pada Firestore SDK agar guru tetap bisa menginput nilai meskipun sinyal Wi-Fi sekolah tidak stabil, dan data otomatis tersinkronisasi saat kembali online.

* **Keamanan Data (*Firestore Security Rules*):** Validasi ketat di level aturan keamanan Firebase untuk memastikan hanya pengguna terautentikasi dengan peran yang sesuai yang dapat membaca atau mengubah dokumen penilaian dan skor siswa, serta memvalidasi tipe data `raw_score <= max_score`.

* **Hosting & Deployment:** Aplikasi web di-deploy menggunakan **Firebase Hosting** untuk mendapatkan SSL otomatis dan distribusi CDN cepat.

## 9. Tahapan Pengembangan (Roadmap)

* **Fase 1 — Minimum Viable Product (MVP):**

  * Setup proyek Firebase (Authentication, Cloud Firestore, Firebase Hosting, dan Security Rules).

  * Manajemen data master (Kelas, Siswa, Mata Pelajaran) + *Import* daftar siswa Excel via *Firestore Batch Write*.

  * Pembuatan Sesi Penilaian dengan pengaturan **Skor Maksimal** & **Mode Pembulatan** (`FLOOR`, `ROUND`, `CEILING`).

  * Tabel input skor cepat berbasis keyboard dengan konversi nilai otomatis dan *cloud auto-save*.

  * Fitur **One-Click Download Excel (`.xlsx`)** per sesi penilaian lengkap dengan rumus aktif.

* **Fase 2 — Pengembangan Lanjutan:**

  * Ekspor **Leger Rekap Semester** multi-sheet dengan pembobotan otomatis (Tugas, UH, UTS, UAS).

  * Fitur *Import* skor dari file Excel offline ke dalam Firestore.

  * Mode pencatatan nilai remedial (menyimpan riwayat skor sebelum dan sesudah remedial).