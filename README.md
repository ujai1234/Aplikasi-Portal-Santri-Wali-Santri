![Portal Santri BQA — Informasi belajar dan layanan keluarga](docs/cover.svg)

# Portal Santri BQA

Wali santri dapat mengikuti kehadiran, nilai dan perkembangan hafalan anak, mengirim bukti pembayaran SPP, serta memperbarui profil keluarga dalam satu portal.

[Produk](#produk) · [Pengalaman pengguna](#pengalaman-pengguna) · [Teknologi](#teknologi) · [Pengembangan](#panduan-teknis) · [Privasi keluarga](docs/privasi-keluarga.md)

## Produk

### 01. Kebutuhan produk (PRD)

Setiap informasi belajar harus terkait dengan santri yang dipilih dan akun wali yang berwenang. Profil keluarga memisahkan kontak sehari-hari dari identitas dan dokumen sensitif.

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

### 06. Sistem desain

[Tipografi portal](src/index.css) memakai Plus Jakarta Sans untuk judul dan Nunito Sans untuk isi. Pada [ringkasan Tahfidz](src/components/TahfidzOverview.tsx), garis evaluasi dan tasmi’ membedakan aktivitas pekanan dari progres juz.

### 07. Desain UI dan UX

Wali dapat mengubah kontak tanpa membuka identitas. Ketika unggahan dokumen dijeda, ikuti petunjuk di portal. Hindari mengirim foto identitas melalui percakapan atau email.

## Teknologi

### 08. Arsitektur sistem

```mermaid
flowchart LR
  A[Portal React] -->|HTTPS| B[API HRIS]
  B --> C[SQLite HRIS]
  B --> D[Dokumen privat]
  B --> E[API Tahfidz]
```

### 09. Model data (ERD)

```mermaid
erDiagram
  parents ||--o{ student_parents : terkait
  students ||--o{ student_parents : terkait
  students ||--o{ student_grades : menerima
  students ||--o{ student_attendances : memiliki
```

### 10. API dan keamanan

Data keluarga dan akademik berada di HRIS. Untuk `GET /api/students/:studentId/attendances`, server memeriksa sesi wali dan relasi dengan santri. Portal mengambil progres melalui `/api/tahfidz/student-progress/:id`.

Gunakan [konfigurasi privasi](docs/privasi-keluarga.md) untuk penyimpanan dokumen. Folder `public/` hanya untuk aset publik. Jangan memasukkan kunci enkripsi ke variabel Vite.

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
