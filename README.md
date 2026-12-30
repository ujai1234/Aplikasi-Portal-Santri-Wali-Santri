![Portal Santri BQA — Informasi belajar dan layanan keluarga](docs/cover.svg)

# Portal Santri BQA

Wali santri dapat mengikuti kehadiran, nilai dan perkembangan hafalan anak, mengirim bukti pembayaran SPP, serta memperbarui profil keluarga dalam satu portal.

[ERD](#09-model-data-erd) · [Kamus data](docs/erd/README.md) · [Arsitektur](#08-arsitektur-sistem) · [Produk](#produk) · [Pengalaman pengguna](#pengalaman-pengguna) · [Pengembangan](#panduan-teknis) · [Privasi keluarga](docs/privasi-keluarga.md)

## Produk

### 01. Kebutuhan produk (PRD)

Setiap informasi belajar harus terkait dengan santri yang dipilih dan akun wali yang berwenang. Profil keluarga memisahkan kontak sehari-hari dari identitas dan dokumen sensitif.

#### Hak akses per anak

Satu keluarga dapat memiliki beberapa anak. Setiap perpindahan anak harus mengubah konteks laporan, sedangkan profil kontak tetap berada pada tingkat keluarga.

**Skenario penerimaan** · Gunakan contoh berikut pada data uji. Hasil yang diharapkan menjadi acuan pemeriksaan, bukan laporan pengujian produksi.

| Kasus | Kondisi | Hasil yang diperiksa |
|---|---|---|
| Beranda | Pilih anak kedua setelah membuka laporan pertama | Nama, grafik dan laporan mengacu ke anak yang sama |
| Tahfidz | Layanan tidak memberi ringkasan | Tampilkan status tidak tersedia tanpa mengganti capaian dengan nol |
| Profil | Perbarui nomor kontak saja | Tidak perlu mengunduh foto KTP atau KK |
| Pembayaran | Unggah bukti SPP | Bedakan bukti terkirim dari pembayaran lunas |

### 02. Persona pengguna

| Pengguna | Tugas utama | Hasil yang diharapkan |
| --- | --- | --- |
| Wali santri | Periksa laporan anak dan kirim bukti SPP | Perkembangan dan status pembayaran dapat ditelusuri |
| Petugas TU melalui HRIS | Tinjau profil sesuai izin | Dokumen hanya dibuka saat diperlukan |
| Petugas keuangan melalui aplikasi Keuangan | Verifikasi pembayaran | Status tagihan diperbarui |

### 03. Alur pengguna

```mermaid
flowchart TD
  A[Masuk sebagai wali] --> B[Pilih santri]
  B --> C[Lihat tagihan SPP]
  C --> D[Unggah bukti]
  D --> E[Menunggu verifikasi]
  E -->|Disetujui petugas| F[Lunas]
```

Wali memilih anak yang terhubung. HRIS memeriksa relasi untuk permintaan data anak. Saat membuka Profil Keluarga, kontak dimuat lebih dahulu. Identitas dan gambar diminta pada tindakan terpisah. Jika unggahan dijeda, simpan kontak yang diperlukan dan hubungi TU melalui kanal resmi.

### 04. Arsitektur informasi

- **Beranda** · Ringkasan anak, kehadiran, hasil belajar, Tahfidz dan informasi pembayaran.
- **Profil Keluarga** · Kontak, alamat, identitas dan dokumen pendukung.
- **Layanan terkait** · Verifikasi SPP dilakukan petugas Keuangan. Hak petugas atas dokumen keluarga dikelola di HRIS.

## Pengalaman pengguna

### 05. Wireframe

Sketsa konseptual dengan data simulasi.

```text
Profil Keluarga
─────────────────────────────────────────
Kontak          Nomor telepon dan alamat
                [ Simpan kontak ]
Identitas       Disembunyikan [ Tampilkan ]
Dokumen         KTP  ·  KK  ·  Beasiswa
```

**Layar kerja terkait** · Usulan susunan untuk lebar ponsel.

```text
Beranda        [ Anak 01 ▾ ]
Kehadiran      [ Lihat rincian ]
Tahfidz        12 / 30 juz
SPP            Menunggu verifikasi
               [ Lihat tagihan ]
```

### 06. Sistem desain

[Tipografi portal](src/index.css) memakai Plus Jakarta Sans untuk judul dan Nunito Sans untuk isi. Pada [ringkasan Tahfidz](src/components/TahfidzOverview.tsx), garis evaluasi dan tasmi’ membedakan aktivitas pekanan dari progres juz.

#### Acuan BQA Design System v1.0.0

Pedoman berikut merupakan target desain bersama. Font dan warna yang sudah dipakai dapat berbeda antarhalaman.

| Elemen | Spesifikasi | Pemakaian |
|---|---|---|
| Navigasi dan salam | Hijau tua `#065f46`, hijau `#047857` | Nama aplikasi, peran dan tanggal. Motif geometris tipis di latar. |
| Aksen | Emas `#d97706` dan `#fbbf24` | Garis aktif 4 px, tindakan utama dan penanda pilihan |
| Permukaan | Krem `#faf9f6`, putih `#ffffff`, gelap `#121e19` | Panel dengan batas lembut dan ruang antarbagian |
| Tipografi | Plus Jakarta Sans dan Amiri untuk Arab | Judul 24 px, subjudul 18 px, isi 14 px, angka utama 30 px pada skala dasar |
| Status | Hijau, amber, merah | Sertakan teks status agar makna tetap terbaca tanpa warna |

Tempatkan pemilih anak di atas seluruh ringkasan. Pada seluler gunakan satu kolom dan tampilkan status dokumen sebelum membuka gambar. Pisahkan Simpan kontak dari Simpan identitas.

### 07. Desain UI dan UX

Wali dapat mengubah kontak tanpa membuka identitas. Ketika unggahan dokumen dijeda, ikuti petunjuk di portal. Hindari mengirim foto identitas melalui percakapan atau email.

**Uji usability yang disarankan** · Pada lebar 360 px, cek agar aksi utama dapat dijangkau dan tabel dapat digulir tanpa menggeser seluruh halaman. Pada desktop, uji urutan Tab dan pengembalian fokus saat dialog ditutup. Bedakan memuat, hasil kosong dan gagal. Periksa kontras label tombol, terutama pada emas, dan hormati preferensi pengurangan gerak.

## Teknologi

### 08. Arsitektur sistem

```mermaid
flowchart LR
  A[Portal React] -->|HTTPS| B[API HRIS]
  B --> C[SQLite HRIS]
  B --> D[Dokumen privat]
  B --> E[API Tahfidz]
```

#### Tanggung jawab komponen

| Komponen | Peran dan batas data |
|---|---|
| React dan Vite | Alamat API berasal dari VITE_API_URL saat build. Variabel ini dapat terlihat di browser. |
| Sesi wali | Klien sesi menggunakan API HRIS. Server memeriksa akun dan relasi anak sebelum menyajikan data. |
| Profil dan dokumen | HRIS menangani data keluarga dan berkas privat. Akses petugas TU diatur terpisah dari akses wali. |
| Layanan Tahfidz | Permintaan progres melewati HRIS. NIS, nama dan gender dipakai untuk mencocokkan identitas di layanan tujuan. |

#### Urutan permintaan

```mermaid
sequenceDiagram
  actor W as Wali
  participant P as Portal
  participant H as API HRIS
  participant D as Penyimpanan privat
  W->>P: Buka profil
  P->>H: GET kontak
  H-->>P: Data kontak
  W->>P: Tampilkan identitas
  P->>H: GET bagian private
  H-->>P: Identitas dan status unggahan
  opt Buka satu dokumen
    P->>H: Minta dokumen terpilih
    H->>D: Ambil dokumen yang diizinkan
    H-->>P: Gambar
  end
```

**Ketika layanan gagal.** Uji sesi wali, relasi dan ketersediaan HRIS sebelum memeriksa layanan Tahfidz. Tanpa kecocokan identitas, minta petugas mencocokkan data induk. Hindari menyalin data privat ke laporan gangguan.

### 09. Model data (ERD)

[Kamus 13 tabel dan 120 kolom](docs/erd/README.md) · Diagram menampilkan kolom pilihan. Setiap tabel di bawah gambar menjelaskan arah relasi dalam kedua arah.

**Cara membaca.** PK = kunci utama, UK = unik, FK = referensi Drizzle. Tanda ? berarti boleh NULL. Lingkaran berarti nol, garis tegak berarti satu dan kaki bercabang berarti banyak. Garis putus-putus berwarna emas perlu dibaca bersama kolom Dasar. LOG adalah kaitan logis tanpa FK di model. ORM berarti referensi di Drizzle yang tidak tercantum dalam CREATE TABLE awal HRIS. DDL berarti referensi SQL awal yang tidak tertulis sebagai FK di Drizzle. Struktur aktual instalasi lama dapat berbeda.

Seluruh diagram berikut merujuk ke tabel HRIS yang relevan bagi aplikasi ini. Browser menerima hasil API sesuai izin, tanpa koneksi langsung ke SQLite.

#### Wali dan anak

Hubungan banyak ke banyak memungkinkan satu wali terhubung ke beberapa anak dan satu anak ke beberapa wali. Gunakan pasangan parent_id dan student_id saat memeriksa hak akses.

![ERD Wali dan anak](docs/erd/family.svg)

| Kolom anak | Kunci induk | Induk per anak | Anak per induk | Dasar |
|---|---|---|---|---|
| `student_parents.student_id` | `students.id` | 1 | 0..N | ORM |
| `student_parents.parent_id` | `parents.id` | 1 | 0..N | ORM |

#### Tagihan dan bukti SPP

Setiap tagihan mengacu ke santri dan bulan tagihan. payment_date adalah waktu pembayaran. Gunakan status untuk membedakan tagihan terbit, bukti masuk dan pembayaran terverifikasi.

![ERD Tagihan dan bukti SPP](docs/erd/spp.svg)

| Kolom anak | Kunci induk | Induk per anak | Anak per induk | Dasar |
|---|---|---|---|---|
| `payments.student_id` | `students.id` | 1 | 0..N | ORM |

<details>
<summary><strong>Kehadiran santri</strong> · students / journals / student_attendances</summary>

#### Kehadiran santri

Satu catatan kehadiran santri merujuk satu jurnal dan satu santri. Kehadiran guru disimpan terpisah di attendances. Jangan menghitung jumlah guru dari baris santri.

![ERD Kehadiran santri](docs/erd/kelas.svg)

| Kolom anak | Kunci induk | Induk per anak | Anak per induk | Dasar |
|---|---|---|---|---|
| `student_attendances.student_id` | `students.id` | 1 | 0..N | ORM |
| `student_attendances.journal_id` | `journals.id` | 1 | 0..N | ORM |

</details>

<details>
<summary><strong>Penilaian dan tugas</strong> · students / assignments / student_grades</summary>

#### Penilaian dan tugas

Tugas memiliki banyak hasil individual. Nilai dibaca dari score dan komentar dari feedback. Ketiadaan baris nilai tidak berarti nilai nol.

![ERD Penilaian dan tugas](docs/erd/nilai.svg)

| Kolom anak | Kunci induk | Induk per anak | Anak per induk | Dasar |
|---|---|---|---|---|
| `student_grades.student_id` | `students.id` | 1 | 0..N | ORM |
| `student_grades.assignment_id` | `assignments.id` | 1 | 0..N | ORM |

</details>

<details>
<summary><strong>Komunikasi keluarga</strong> · students / teachers / student_contact_notes</summary>

#### Komunikasi keluarga

Catatan membawa identitas penulis dan visibility. Catatan internal tidak boleh ikut dalam respons yang dibaca wali.

![ERD Komunikasi keluarga](docs/erd/kontak.svg)

| Kolom anak | Kunci induk | Induk per anak | Anak per induk | Dasar |
|---|---|---|---|---|
| `student_contact_notes.student_id` | `students.id` | 1 | 0..N | ORM |
| `student_contact_notes.teacher_id` | `teachers.id` | 1 | 0..N | ORM |

</details>

<details>
<summary><strong>Masukan keluarga</strong> · parents / students / parent_feedbacks</summary>

#### Masukan keluarga

Pisahkan pengirim, anak yang dibahas dan tanggapan admin. Kolom status menunjukkan tahapan penanganan.

![ERD Masukan keluarga](docs/erd/feedback.svg)

| Kolom anak | Kunci induk | Induk per anak | Anak per induk | Dasar |
|---|---|---|---|---|
| `parent_feedbacks.parent_id` | `parents.id` | 1 | 0..N | ORM |
| `parent_feedbacks.student_id` | `students.id` | 0..1 | 0..N | ORM |

</details>

<details>
<summary><strong>Sesi wali</strong> · user / portal_session / parents</summary>

#### Sesi wali

portal_session terpisah dari session staf. Periksa relasi wali dengan anak setelah identitas sesi ditentukan.

![ERD Sesi wali](docs/erd/portal.svg)

| Kolom anak | Kunci induk | Induk per anak | Anak per induk | Dasar |
|---|---|---|---|---|
| `portal_session.user_id` | `user.id` | 1 | 0..N | FK |
| `parents.user_id` | `user.id` | 1 | 0..N | LOG |

</details>

### 10. API dan keamanan

Data keluarga dan akademik berada di HRIS. Untuk `GET /api/students/:studentId/attendances`, server memeriksa sesi wali dan relasi dengan santri. Portal mengambil progres melalui `/api/tahfidz/student-progress/:id`.

Gunakan [konfigurasi privasi](docs/privasi-keluarga.md) untuk penyimpanan dokumen. Folder `public/` hanya untuk aset publik. Jangan memasukkan kunci enkripsi ke variabel Vite.

| Permintaan | Data yang dibutuhkan layar |
|---|---|
| `GET /api/portal/family-profile` | Kontak keluarga |
| `GET /api/portal/family-profile/private` | Identitas dan status ketersediaan unggahan |
| `GET /api/portal/family-profile/documents/:kind` | Satu dokumen yang dipilih wali |
| `GET /api/tahfidz/evaluations/:studentId` | Evaluasi anak yang terhubung |

Lihat [formulir keluarga](src/components/FamilyProfile.tsx) dan [klien sesi](src/lib/portal-session.ts). Uji dengan dua akun simulasi. Saat berpindah keluarga, pastikan isi dokumen lama tidak lagi terlihat. Jangan menyertakan gambar, NIK atau nomor KK dalam log.

## Panduan teknis

<details>
<summary><strong>Struktur repositori, pengembangan lokal dan operasional</strong></summary>

API dan pemeriksaan hak akses dijalankan oleh HRIS.

- `src/App.tsx` mengatur halaman dan navigasi.
- `src/components/` berisi fitur keluarga, laporan dan pembayaran.
- `src/lib/` mengelola sesi dan permintaan API.
- `config/` memvalidasi alamat API.
- `tests/` menguji privasi sesi dan konfigurasi.
- `public/` hanya untuk aset yang boleh dilihat semua orang.

## Pengembangan

Gunakan Node.js 22. Salin `.env.example` ke `.env.local` lalu jalankan perintah berikut.

```sh
npm ci --legacy-peer-deps
npm run dev
```

## Rilis

Jalankan `npm run lint`, `node --experimental-strip-types --test tests/*.test.mjs` dan `npm run build`.
Di Coolify, tetapkan argumen build `VITE_API_URL` ke origin HTTPS HRIS tanpa path atau kredensial.
Semua variabel berawalan `VITE_` yang dipakai aplikasi dapat dibaca pengguna.
Jangan simpan bukti transfer, dokumen keluarga, atau ekspor data di repositori.

## Rancangan privasi

[Profil keluarga, dokumen privat dan konfigurasi Coolify](docs/privasi-keluarga.md) — panduan rilis dan migrasi.

</details>
