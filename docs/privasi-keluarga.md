# Portal Santri & Wali BQA
## Rancangan profil keluarga dan panduan Coolify

**Status — implementasi lokal teruji, produksi belum diubah.** Rilis HRIS dan Portal sebagai satu pasangan. Siapkan kunci dan volume sebelum rilis. Jika kunci tidak tersedia, penulisan profil ditolak. Unggahan KTP dan KK tertutup secara default. Bagian 5 dan 6 adalah panduan operator.

## 1. Pengalaman wali

Wali membuka **Profil Keluarga** setelah TU memverifikasi relasi santri. Jika relasi belum sah, tampilkan cara menghubungi TU tanpa meminta dokumen lewat chat. Gunakan kartu putih, judul hijau tua, ikon kunci beserta teks, dan tombol fokus yang terlihat. Susun dua kolom di desktop dan satu kolom di ponsel.

| Bagian | Tampilan awal | Tindakan |
|---|---|---|
| Kontak keluarga | Telepon berakhir 1234, alamat disembunyikan | Ubah kontak → verifikasi ulang → simpan kontak |
| Identitas | NIK dan KK tersamar, pekerjaan serta pendapatan tertutup | Tampilkan → verifikasi ulang → ubah → simpan identitas |
| Foto KTP wali, KK, bukti beasiswa | Satu kartu per dokumen, status tanpa gambar | Unggah → pratinjau → konfirmasi, atau lihat, ganti, hapus |
| Privasi | Tujuan, penerima, masa simpan, kontak TU | Baca pemberitahuan dan berikan persetujuan bila diperlukan |

Kontak dan identitas disimpan terpisah. Telepon berupa teks. NIK dan KK harus 16 digit bila diubah. Profil terkunci menampilkan paling banyak empat digit terakhir telepon. Pilih Buka profil keluarga → Buka data sensitif → Unggah → Lihat → centang pemberitahuan → Simpan identitas dan dokumen. Hapus baru berlaku setelah disimpan. Saat tab disembunyikan profil dikunci kecuali saat menggunakan pemilih berkas. Simpan sebelum berpindah tab.

## 2. Tujuan dan akses

TU menetapkan kebutuhan setiap dokumen, dasar pemrosesan, masa simpan dan prosedur koreksi sebelum peluncuran. Jangan mewajibkan foto jika verifikasi nomor cukup. Jelaskan prosedur bagi wali yang memilih verifikasi langsung. Catat versi pemberitahuan dan waktu persetujuan jika persetujuan menjadi dasar pemrosesan. Tinjau pemrosesan data anak dan kewajiban UU PDP dengan penanggung jawab sekolah.

- Wali hanya dapat mengakses keluarga sendiri yang telah dihubungkan TU. Server mensyaratkan sesi berusia kurang dari lima menit. Setelah itu keluar dan masuk kembali. Ini menggunakan usia sesi login, tanpa OTP tambahan.
- Hanya ADMIN aktif dengan ID pegawai HRIS yang tercantum di PRIVATE_TU_IDS dapat melihat detail, membaca dokumen satu per satu dan memperbaiki teks dalam sesi baru. Izin berlaku untuk seluruh keluarga. Jangan beri akses kepada petugas yang hanya berwenang pada satu unit. Perubahan gambar dilakukan oleh wali.
- Daftar relasi admin tidak membawa data privat. Belum ada izin per kasus, pencatatan alasan petugas, penghapusan otomatis sesuai retensi, atau catatan persetujuan hukum. Tetapkan prosedur sekolah untuk hal ini sebelum peluncuran.

## 3. Kontrak Portal dan HRIS

Browser Portal → HTTPS → API HRIS → pemeriksaan sesi, origin dan relasi → layanan privasi → SQLite dan volume privat. HRIS menentukan keluarga dari sesi pada setiap operasi. Jangan percaya ID keluarga dari browser.

| Antarmuka | Perilaku yang dituju |
|---|---|
| GET /api/portal/family-profile/state | Akhiran telepon dan sisa waktu akses |
| GET dan PUT /api/portal/family-profile | Baca dan ubah kolom kontak |
| GET dan PUT /api/portal/family-profile/private | Identitas, status dan perubahan dokumen. Nilai null menghapus dokumen. |
| GET /api/portal/family-profile/documents/{jenis} | Satu pratinjau privat dengan otorisasi |
| GET /api/admin/parents/{id}/private | Detail TU. Parameter document mengambil satu dokumen. |

Jenis dokumen ktp, kk, beasiswa. Akses kedaluwarsa menghasilkan 428. Status 503 menandakan layanan penyimpanan belum siap atau pembacaan gagal. Jika terjadi 409, buka ulang profil. Setelah 429 tunggu satu menit.

## 4. Penyimpanan dan perlindungan

- Portal menerima JPG, PNG, WebP hingga 5 MiB dan mengompres menjadi JPEG. Kontrak JSON lama tetap dipakai, maksimum 1.800.000 karakter per gambar setelah kompresi. Server memeriksa format, dekode, batas 24 megapiksel dan ukuran, lalu mengenkode ulang tanpa EXIF. Jika terlalu besar, kecilkan foto dan coba lagi.
- AES-256-GCM dengan nonce acak 12 byte dan HKDF terpisah untuk bidang teks dan gambar. ID keluarga, kolom, dan versi terikat ke autentikasi data. Teks dan referensi berkas di tabel parents memakai penanda bqa:v1:. Berkas privat memakai nama acak dan ekstensi .bin. Simpan database, berkas, dan kunci sebagai satu set pemulihan dengan kunci di tempat terpisah.
- Riwayat baca detail dan pembaruan berhasil berada di family_audit. family_retired menampung berkas lama untuk dibersihkan setelah perubahan tersimpan. Jangan menghapus folder privat. Backup dan pembersihan sisa data di WAL atau berkas lama menjadi tanggung jawab operator.

## 5. Konfigurasi Coolify

### A. Pengaturan yang sudah berlaku

Buka **Projects → Baitul Quran Al-Ikhwan → production**. Pastikan nama resource sesuai repositori dan domain. Uji dahulu pada staging dengan volume dan kunci tersendiri.

| Resource dan menu | Pengaturan | Nilai |
|---|---|---|
| Portal → General | Dockerfile, port internal | /Dockerfile, 80 |
| Portal → Environment Variables | VITE_API_URL, Build Variable | https://hris.baitulquranalikhwan.cloud |
| HRIS → General | Port internal | 3000 |
| HRIS → Environment Variables | PORTAL_PUBLIC_URL, Runtime | https://portal.baitulquranalikhwan.cloud jika ini domain Portal yang aktif |
| HRIS → Environment Variables | DATABASE_URL, Runtime | /app/data/sqlite.db sesuai bawaan repositori. Pertahankan lokasi produksi jika berbeda. |

Gunakan origin HTTPS tanpa path. Simpan perubahan. Perubahan VITE_API_URL membutuhkan build ulang Portal. Semua nilai VITE_ dapat terlihat di browser.

Buka **HRIS → Persistent Storage**. Periksa volume aktif dan lokasi database terlebih dahulu. Compose HRIS memetakan hris_sqlite_data ke /app/data. Nama sebenarnya bisa memiliki awalan proyek. Jika volume sudah ada di sana, gunakan kembali. Jangan menambahkan volume kosong di atas database aktif karena data lama dapat tersembunyi.

Jika belum persisten, cadangkan SQLite secara konsisten dan uji pemulihan sebelum redeploy. Untuk instalasi baru gunakan **Add → Volume**, pilih nama unik, Destination Path /app/data. Untuk instalasi berisi data, pindahkan salinan database yang tervalidasi ke volume tujuan saat penulisan dihentikan, lalu cocokkan jumlah baris sebelum mengalihkan trafik. Jangan menyalin hanya berkas utama saat WAL aktif.

### B. Variabel runtime HRIS

Buka **HRIS → Environment Variables → Add**. Tambahkan per baris. Pilih Runtime, nonaktifkan Build dan Preview produksi. Gunakan opsi secret atau masked bila tersedia. Jangan mengganti variabel autentikasi atau payroll.

| Key | Value | Fungsi |
|---|---|---|
| PRIVACY_ENCRYPTION_KEY | Rahasia Base64 dari 32 byte acak | Kunci khusus privasi |
| PRIVATE_DOCUMENT_PATH | /app/data/private-documents | Subfolder privat di volume HRIS |
| PRIVATE_DOCUMENT_MAX_MB | 5 | Batas per gambar dalam MiB |
| PRIVATE_DOCUMENT_UPLOAD_ENABLED | false | Sakelar untuk menutup unggahan KTP dan KK selama migrasi |
| PRIVATE_TU_IDS | Kosong atau daftar ID pegawai ADMIN dipisahkan koma | Izin petugas TU. Gunakan teachers.id, bukan NIP atau email. |

Buat kunci sekali pada terminal lokal tepercaya. Jangan menjalankannya di log deployment.

```sh
openssl rand -base64 32
```

Salin satu baris hasil ke nilai secret HRIS dan simpan salinan pemulihan dalam pengelola rahasia terpisah dari backup. Jangan tempel ke chat. Jangan membuat ulang saat restart. Jika kunci hilang, data yang sudah terenkripsi mungkin tidak bisa dipulihkan. Rotasi harus mempertahankan kunci lama sampai migrasi dan uji pemulihan selesai.

### C. Pilih cara deploy HRIS

**Dockerfile** — gunakan environment runtime Coolify dan volume aktif. Jangan mount direktori privat pada Portal atau Nginx.

**Docker Compose** — penerusan variabel sudah disertakan pada layanan HRIS di docker-compose.yml. Isi nilainya melalui Coolify, cek sumber branch dan simpan. Pertahankan volume lama. Gunakan database staging terpisah untuk pengujian.

**Urutan rilis** — setelah backup dan uji pemulihan, deploy HRIS dengan kunci, volume, dan sakelar false. Pastikan /api/health berhasil dan data lama tersedia. Jalankan simulasi di bagian 6. Jika direktori baru belum ada, simulasi membuatnya. Jalankan pemeriksaan di bawah sebelum migrasi. Portal lama tidak mendukung alur sesi baru, jadi gunakan jendela pemeliharaan.

### D. Verifikasi tanpa mencetak rahasia

Sesudah deploy HRIS, buka **HRIS → Terminal**. Perintah berikut hanya memeriksa format kunci, izin direktori dan konfigurasi. Hasil OK belum membuktikan enkripsi atau persistensi.

```sh
node -e 'const fs=require("node:fs"),e=process.env,k=e.PRIVACY_ENCRYPTION_KEY||"",d=e.PRIVATE_DOCUMENT_PATH;const b=Buffer.from(k,"base64");if(b.length!==32||b.toString("base64")!==k||!d||e.PRIVATE_DOCUMENT_MAX_MB!=="5")process.exit(1);fs.accessSync(d,fs.constants.R_OK|fs.constants.W_OK|fs.constants.X_OK);console.log("OK")'
```

## 6. Migrasi dan penerimaan

Di Terminal HRIS pada direktori /app, saat penulisan dihentikan, jalankan simulasi. Perintah ini tidak mengubah baris database.

```sh
node build/migrate-family.cjs --check
```

Periksa processed, skipped dan failed. Jika failed lebih dari nol, hentikan dan periksa kunci, gambar serta volume. Setelah backup tervalidasi, simulasi berhasil, dan ada persetujuan untuk migrasi, jalankan terpisah.

```sh
node build/migrate-family.cjs --apply
```

Migrasi mengganti kolom lama per keluarga dalam transaksi. Kegagalan satu profil tidak membatalkan profil lain. Jalankan --check kembali. Target akhir processed=0 dan failed=0. Jangan menghapus data lama secara manual. Untuk gambar lama, periksa keterbacaan karena gambar dienkode ulang.

Deploy Portal. Uji dua wali berbeda, akses TU, penyimpanan kontak, penolakan akses silang dan persistensi setelah redeploy. Aktifkan PRIVATE_DOCUMENT_UPLOAD_ENABLED=true di HRIS setelah uji staging berhasil. Redeploy HRIS dan uji dengan dokumen sintetis. Jika gagal, ubah kembali ke false. Sakelar menghentikan unggah dan ganti KTP serta KK, namun tidak menghentikan penghapusan atau penulisan kontak. Jangan rollback ke aplikasi yang tidak mengenali ciphertext setelah migrasi. Pulihkan database dan folder yang konsisten hanya dalam prosedur pemulihan terkontrol.
