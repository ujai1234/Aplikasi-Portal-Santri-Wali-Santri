# Kamus data · Aplikasi-Portal-Santri-Wali-Santri

[Kembali ke README](../../README.md) · [Skema HRIS](https://github.com/ujai1234/HRIS-BQA/blob/06052c9/src/db/schema.ts)

13 tabel dalam cakupan dokumentasi ini. Tipe dan kewajiban nilai mengikuti deklarasi Drizzle. PK adalah identitas baris. UK adalah keunikan satu kolom. Indeks gabungan dicantumkan terpisah. Kolom yang menerima NULL masih dapat diwajibkan oleh API pada kondisi tertentu.

**Cara membaca.** PK = kunci utama, UK = unik, FK = referensi Drizzle. Tanda ? berarti boleh NULL. Lingkaran berarti nol, garis tegak berarti satu dan kaki bercabang berarti banyak. Garis putus-putus berwarna emas perlu dibaca bersama kolom Dasar. LOG adalah kaitan logis tanpa FK di model. ORM berarti referensi di Drizzle yang tidak tercantum dalam CREATE TABLE awal HRIS. DDL berarti referensi SQL awal yang tidak tertulis sebagai FK di Drizzle. Struktur aktual instalasi lama dapat berbeda.

[assignments](#assignments) · [journals](#journals) · [parent_feedbacks](#parent_feedbacks) · [parents](#parents) · [payments](#payments) · [portal_session](#portal_session) · [student_attendances](#student_attendances) · [student_contact_notes](#student_contact_notes) · [student_grades](#student_grades) · [student_parents](#student_parents) · [students](#students) · [teachers](#teachers) · [user](#user)

## assignments

[Penilaian dan tugas](nilai.svg)

| Kolom | SQLite | NULL | Kunci dan referensi |
|---|---|---|---|
| `id` | TEXT | Tidak | PK |
| `schedule_id` | TEXT | Tidak | ORM → `schedules.id` |
| `title` | TEXT | Tidak | — |
| `deadline` | TEXT | Tidak | — |
| `created_at` | INTEGER | Tidak | — |

## journals

[Kehadiran santri](kelas.svg)

| Kolom | SQLite | NULL | Kunci dan referensi |
|---|---|---|---|
| `id` | TEXT | Tidak | PK |
| `attendance_id` | TEXT | Tidak | FK → `attendances.id` |
| `schedule_id` | TEXT | Tidak | FK → `schedules.id` |
| `date` | TEXT | Tidak | — |
| `teacher_id` | TEXT | Tidak | FK → `teachers.id` |
| `topic` | TEXT | Tidak | — |
| `learning_objectives` | TEXT | Ya | — |
| `class_notes` | TEXT | Ya | — |
| `total_students` | INTEGER | Tidak | — |
| `present_count` | INTEGER | Tidak | — |
| `sick_count` | INTEGER | Tidak | — |
| `permitted_count` | INTEGER | Tidak | — |
| `absent_count` | INTEGER | Tidak | — |
| `assignment_given` | TEXT | Ya | — |
| `recorded_by_teacher_id` | TEXT | Ya | — |
| `filled_at` | INTEGER | Tidak | — |

## parent_feedbacks

[Masukan keluarga](feedback.svg)

| Kolom | SQLite | NULL | Kunci dan referensi |
|---|---|---|---|
| `id` | TEXT | Tidak | PK |
| `parent_id` | TEXT | Tidak | ORM → `parents.id` |
| `student_id` | TEXT | Ya | ORM → `students.id` |
| `category` | TEXT | Tidak | — |
| `message` | TEXT | Tidak | — |
| `status` | TEXT | Tidak | — |
| `admin_response` | TEXT | Ya | — |
| `created_at` | INTEGER | Tidak | — |

## parents

[Wali dan anak](family.svg) · [Masukan keluarga](feedback.svg) · [Sesi wali](portal.svg)

| Kolom | SQLite | NULL | Kunci dan referensi |
|---|---|---|---|
| `id` | TEXT | Tidak | PK |
| `user_id` | TEXT | Tidak | LOG → `user.id` |
| `portal_link_nis` | TEXT | Ya | — |
| `nik` | TEXT | Ya | — |
| `kk_number` | TEXT | Ya | — |
| `phone` | TEXT | Ya | — |
| `address` | TEXT | Ya | — |
| `job` | TEXT | Ya | — |
| `income` | TEXT | Ya | — |
| `vehicle` | TEXT | Ya | — |
| `home_ownership` | TEXT | Ya | — |
| `ktp_url` | TEXT | Ya | — |
| `kk_url` | TEXT | Ya | — |
| `scholarship_doc_url` | TEXT | Ya | — |
| `scholarship_type` | TEXT | Ya | — |
| `created_at` | INTEGER | Tidak | — |

## payments

[Tagihan dan bukti SPP](spp.svg)

| Kolom | SQLite | NULL | Kunci dan referensi |
|---|---|---|---|
| `id` | TEXT | Tidak | PK |
| `student_id` | TEXT | Tidak | ORM → `students.id` |
| `billing_month` | TEXT | Tidak | — |
| `amount` | INTEGER | Tidak | — |
| `status` | TEXT | Tidak | — |
| `receipt_url` | TEXT | Ya | — |
| `payment_date` | TEXT | Ya | — |
| `recorded_by` | TEXT | Ya | — |
| `created_at` | INTEGER | Tidak | — |

## portal_session

[Sesi wali](portal.svg)

| Kolom | SQLite | NULL | Kunci dan referensi |
|---|---|---|---|
| `id` | TEXT | Tidak | PK |
| `expires_at` | INTEGER | Tidak | — |
| `token` | TEXT | Tidak | UK |
| `created_at` | INTEGER | Tidak | — |
| `updated_at` | INTEGER | Tidak | — |
| `ip_address` | TEXT | Ya | — |
| `user_agent` | TEXT | Ya | — |
| `user_id` | TEXT | Tidak | FK → `user.id` |

## student_attendances

[Kehadiran santri](kelas.svg)

| Kolom | SQLite | NULL | Kunci dan referensi |
|---|---|---|---|
| `id` | TEXT | Tidak | PK |
| `student_id` | TEXT | Tidak | ORM → `students.id` |
| `journal_id` | TEXT | Tidak | ORM → `journals.id` |
| `status` | TEXT | Tidak | — |

## student_contact_notes

[Komunikasi keluarga](kontak.svg)

| Kolom | SQLite | NULL | Kunci dan referensi |
|---|---|---|---|
| `id` | TEXT | Tidak | PK |
| `student_id` | TEXT | Tidak | ORM → `students.id` |
| `teacher_id` | TEXT | Tidak | ORM → `teachers.id` |
| `type` | TEXT | Tidak | — |
| `note` | TEXT | Tidak | — |
| `visibility` | TEXT | Tidak | — |
| `created_at` | INTEGER | Tidak | — |

## student_grades

[Penilaian dan tugas](nilai.svg)

| Kolom | SQLite | NULL | Kunci dan referensi |
|---|---|---|---|
| `id` | TEXT | Tidak | PK |
| `student_id` | TEXT | Tidak | ORM → `students.id` |
| `assignment_id` | TEXT | Tidak | ORM → `assignments.id` |
| `score` | INTEGER | Tidak | — |
| `feedback` | TEXT | Ya | — |

## student_parents

[Wali dan anak](family.svg)

| Kolom | SQLite | NULL | Kunci dan referensi |
|---|---|---|---|
| `id` | TEXT | Tidak | PK |
| `student_id` | TEXT | Tidak | ORM → `students.id` |
| `parent_id` | TEXT | Tidak | ORM → `parents.id` |
| `relation` | TEXT | Tidak | — |

## students

[Wali dan anak](family.svg) · [Tagihan dan bukti SPP](spp.svg) · [Kehadiran santri](kelas.svg) · [Penilaian dan tugas](nilai.svg) · [Komunikasi keluarga](kontak.svg) · [Masukan keluarga](feedback.svg)

| Kolom | SQLite | NULL | Kunci dan referensi |
|---|---|---|---|
| `id` | TEXT | Tidak | PK |
| `nis` | TEXT | Tidak | UK |
| `nik` | TEXT | Ya | — |
| `kk_number` | TEXT | Ya | — |
| `name` | TEXT | Tidak | — |
| `gender` | TEXT | Tidak | — |
| `class_name` | TEXT | Tidak | — |
| `class_pesantren` | TEXT | Ya | — |
| `halqah` | TEXT | Ya | — |
| `tingkatan` | INTEGER | Ya | — |
| `jalur` | TEXT | Ya | — |
| `status` | TEXT | Tidak | — |
| `created_at` | INTEGER | Tidak | — |

## teachers

[Komunikasi keluarga](kontak.svg)

| Kolom | SQLite | NULL | Kunci dan referensi |
|---|---|---|---|
| `id` | TEXT | Tidak | PK |
| `nip` | TEXT | Tidak | — |
| `name` | TEXT | Tidak | — |
| `position` | TEXT | Tidak | — |
| `unit` | TEXT | Tidak | — |
| `base_salary` | INTEGER | Tidak | — |
| `hourly_rate` | INTEGER | Tidak | — |
| `daily_transport` | INTEGER | Tidak | — |
| `role` | TEXT | Tidak | — |
| `phone` | TEXT | Ya | — |
| `avatar_color` | TEXT | Ya | — |
| `avatar_url` | TEXT | Ya | — |
| `is_active` | INTEGER | Tidak | — |
| `username` | TEXT | Ya | UK |
| `password` | TEXT | Ya | — |
| `monthly_transport` | INTEGER | Ya | — |
| `monthly_meal_allowance` | INTEGER | Ya | — |

## user

[Sesi wali](portal.svg)

| Kolom | SQLite | NULL | Kunci dan referensi |
|---|---|---|---|
| `id` | TEXT | Tidak | PK |
| `name` | TEXT | Tidak | — |
| `email` | TEXT | Tidak | UK |
| `email_verified` | INTEGER | Tidak | — |
| `image` | TEXT | Ya | — |
| `created_at` | INTEGER | Tidak | — |
| `updated_at` | INTEGER | Tidak | — |
| `teacher_id` | TEXT | Ya | FK → `teachers.id` |
