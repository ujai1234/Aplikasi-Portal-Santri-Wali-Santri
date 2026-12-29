# Portal Santri dan Wali BQA

Aplikasi React dan Vite untuk wali santri. API dan pemeriksaan hak akses dijalankan oleh HRIS.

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
