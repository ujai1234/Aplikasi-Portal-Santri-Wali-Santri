# Portal Santri & Wali BQA
## Rancangan profil keluarga dan panduan Coolify

Rilis HRIS terlebih dahulu. Pastikan kunci dan volume tersedia sebelum menerima data asli. Jika kunci tidak tersedia, HRIS menolak penyimpanan profil.

## 1. Pengalaman wali

Wali membuka **Profil Keluarga** setelah TU memverifikasi relasi santri. Jika relasi belum sah, tampilkan cara menghubungi TU tanpa meminta dokumen lewat chat. Gunakan kartu putih, judul hijau tua, ikon kunci beserta teks, dan tombol fokus yang terlihat. Susun dua kolom di desktop dan satu kolom di ponsel.

| Bagian | Tampilan awal | Tindakan |
|---|---|---|
| Kontak keluarga | Telepon berakhir 1234, alamat disembunyikan | Buka profil → ubah → simpan kontak |
| Identitas | NIK dan KK tersembunyi, pekerjaan serta pendapatan tertutup | Buka data sensitif → ubah → simpan identitas |
| Foto KTP wali, KK, bukti beasiswa | Satu kartu per dokumen, status tanpa gambar | Unggah → pratinjau → konfirmasi, atau lihat, ganti, hapus |
| Privasi | Pemberitahuan tujuan unggahan | Periksa pemberitahuan sebelum menyimpan dokumen |

Kontak dan identitas disimpan terpisah. Telepon berupa teks. NIK dan KK harus 16 digit bila diubah. Profil terkunci menampilkan paling banyak empat digit terakhir telepon. Pilih Buka profil keluarga → Buka data sensitif → Unggah → Lihat → centang pemberitahuan → Simpan identitas dan dokumen. Hapus baru berlaku setelah disimpan. Saat tab disembunyikan profil dikunci kecuali saat menggunakan pemilih berkas. Simpan sebelum berpindah tab.

## 2. Tujuan dan akses

TU menetapkan kebutuhan setiap dokumen, dasar pemrosesan, masa simpan dan prosedur koreksi sebelum peluncuran. Jangan mewajibkan foto jika verifikasi nomor cukup. Jelaskan prosedur bagi wali yang memilih verifikasi langsung. Catat versi pemberitahuan dan waktu persetujuan jika persetujuan menjadi dasar pemrosesan. Tinjau pemrosesan data anak dan kewajiban UU PDP dengan penanggung jawab sekolah.

- Wali hanya dapat mengakses keluarga sendiri yang telah dihubungkan TU. Server mensyaratkan sesi berusia kurang dari lima menit. Setelah itu keluar dan masuk kembali. Ini menggunakan usia sesi login, tanpa OTP tambahan.
- Hanya ADMIN aktif yang telah diberi izin TU oleh admin lain dapat melihat detail, membaca dokumen satu per satu dan memperbaiki teks dalam sesi baru. Izin berlaku untuk seluruh keluarga. Jangan beri akses kepada petugas yang hanya berwenang pada satu unit. Perubahan gambar dilakukan oleh wali.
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

1. Buka **HRIS → Environment Variables**. Tambahkan satu rahasia runtime bernama `PRIVACY_ENCRYPTION_KEY`. Gunakan hasil `openssl rand -base64 32` yang telah Anda simpan. Jika kunci sudah ada, pertahankan nilainya. Jangan memasukkannya ke build, Portal, variabel VITE, GitHub atau log.
2. Di **HRIS → Persistent Storage**, pastikan volume database yang digunakan saat ini terpasang di `/app/data`. Jangan menimpa volume lama dengan volume kosong. Dengan konfigurasi standar, HRIS menyimpan foto di `/app/data/private-documents` di sebelah `sqlite.db`.
3. Simpan dan redeploy HRIS jika pengaturannya berubah. HRIS menggunakan port internal 3000. Pastikan pemeriksaan `/api/health` berhasil. Endpoint ini hanya menguji layanan, jadi tetap lakukan uji unggah.
4. Portal memakai port 80 dan tetap menggunakan alamat HRIS yang sudah dikonfigurasi melalui `VITE_API_URL`. Tidak ada rahasia baru di Portal.

Unggah aktif otomatis saat kunci valid dan folder dapat ditulis. Instalasi lama yang masih menetapkan `PRIVATE_DOCUMENT_UPLOAD_ENABLED=false` tetap menutup unggahan. Hapus pengaturan tersebut jika sudah siap menerima dokumen. Pertahankan jalur khusus bila sebelumnya digunakan untuk menyimpan berkas.

## 6. Izin TU dan pemeriksaan setelah rilis

Di HRIS buka **Master Data Wali & Masukan → Izin TU untuk profil keluarga**. Dalam lima menit setelah login, pilih **Beri izin** pada admin aktif lain yang ditunjuk sekolah. Satu admin tidak dapat memberikan izin kepada dirinya sendiri. Tanpa penerima izin, wali tetap dapat mengelola profil sendiri. Daftar izin lama dari environment tidak diimpor.

Pilih **Cabut izin** untuk menghentikan akses berikutnya. Perubahan peran dari admin atau penonaktifan akun juga mencabut izin. Perubahan manual dicatat dalam tabel `family_permission_log`. Data yang sudah terlihat di layar petugas dapat bertahan sampai profil dikunci atau waktu habis.

Uji dengan data sintetis. Hubungkan akun wali ke santri melalui TU, masuk kembali lalu simpan nomor telepon dan foto contoh. Pastikan wali lain tidak dapat mengaksesnya. Buka kembali setelah redeploy untuk memastikan berkas tetap tersedia. Periksa akses admin dengan dan tanpa izin.

## 7. Data lama

Tidak ada penghapusan otomatis saat deploy. Di terminal HRIS, jalankan `node build/clear-legacy-family.cjs --check` untuk menghitung kolom lama. Setelah memastikan seluruh data lama adalah data uji, gunakan `node build/clear-legacy-family.cjs --clear` lalu ulangi pemeriksaan. Perintah ini mengosongkan kolom keluarga lama tanpa menghapus akun, relasi santri atau nilai terenkripsi. Salinan cadangan dan berkas terpisah harus dikelola sendiri.

Jika ada data asli, hindari penghapusan. Cadangkan dahulu lalu periksa dengan `node build/migrate-family.cjs --check` sebelum melakukan migrasi dengan `--apply`. Simpan kunci di tempat aman terpisah dari cadangan.
