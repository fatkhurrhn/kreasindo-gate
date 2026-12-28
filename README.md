<div align="center">

# Kreasindo Gate

**Sistem Authentication & Absensi Internal**

Aplikasi internal untuk tim kecil: autentikasi (register, login, session management), manajemen pengguna oleh admin, pemantauan sesi aktif, audit log, serta modul absensi dengan verifikasi foto live + lokasi, aturan jam kerja, potongan saldo, dan kontrol waktu sistem oleh admin.

<br />

![Go](https://img.shields.io/badge/Go-1.22+-00ADD8?style=for-the-badge&logo=go&logoColor=white) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white) ![React](https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB) ![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white) ![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?style=for-the-badge&logo=typescript&logoColor=white) ![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white) ![Docker](https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white)

<br />


[Tangkapan Layar](#-tangkapan-layar) • [Fitur](#-fitur) • [Cara Menjalankan](#-cara-menjalankan) • [Daftar Endpoint](#-daftar-endpoint) • [Keputusan Teknis](#-keputusan-teknis) • [Catatan Implementasi](#-catatan-implementasi)

</div>

---

## Tangkapan Layar

<!-- > Ganti file di `docs/screenshots/` dengan hasil tangkapan layar Anda. -->

| Login | Dashboard Admin |
| :---: | :---: |
| ![Login](docs/screenshots/login.png) | ![Dashboard Admin](docs/screenshots/dashboard-admin.png) |

| Absensi (Kamera Live) | Pantau Absensi |
| :---: | :---: |
| ![Absensi](docs/screenshots/absensi.png) | ![Pantau Absensi](docs/screenshots/pantau-absensi.png) |

| Sesi Aktif | Audit Log |
| :---: | :---: |
| ![Sesi](docs/screenshots/sessions.png) | ![Audit Log](docs/screenshots/audit-log.png) |

---

## Fitur

### Autentikasi & Sesi

* Register dengan email, nama lengkap, dan password.
* Login menggunakan email + password, logout dengan konfirmasi.
* Maksimal **2 sesi aktif** per akun. Login ketiga mengakhiri sesi paling lama dan memberi tahu pengguna yang terpengaruh melalui toast.
* **Idle timeout 30 menit** — sesi otomatis berakhir jika tidak ada aktivitas.
* "Ingat saya" memperpanjang TTL sesi menjadi **30 hari** (default **7 hari**).
* Ganti nama lengkap, biodata, foto profil, dan password sendiri. Setelah ganti password, semua sesi di perangkat lain dicabut; sesi saat ini tetap aktif.
* Alasan pencabutan sesi disimpan dan ditampilkan sebagai toast di halaman login (`SESSION_LIMIT`, `FORCE_LOGOUT`, `IDLE_TIMEOUT`, `PASSWORD_CHANGED`, `ADMIN_RESET`).

### Admin

* Melihat daftar pengguna (search, filter role, pagination) lengkap dengan avatar.
* Reset password pengguna ke `password`, hapus akun (tidak bisa menghapus diri sendiri).
* Memantau seluruh sesi aktif: kode sesi, perangkat (*user agent*), waktu login, aktivitas terakhir. Bisa *force logout* per perangkat.
* Audit log (search, filter aksi, pagination, export CSV).
* Pantau absensi seluruh pengguna (filter tanggal opsional, default semua tanggal; search; pagination), lengkap dengan foto masuk/pulang, lokasi, dan catatan.
* Kontrol penuh **waktu sistem** (override tanggal + jam, berlaku global) dan **jam/hari absensi** melalui popup pengaturan.
* Overview: total pengguna, sesi aktif, login hari ini.

### Absensi (user)

* Status: **Hadir**, **Izin**, **Sakit**. Semua wajib foto live dari kamera (`getUserMedia`, tidak ada upload galeri) dan lokasi (geolocation).
* **Izin** & **Sakit** wajib catatan alasan; tidak ada absen pulang untuk status ini.
* **Hadir**:
  * Absen masuk `07:30–08:30` → `hadir`. Lewat `08:30` sampai batas `late_end` → `telat`, dengan potongan **Rp100.000 per jam** keterlambatan (dibulatkan ke atas, dihitung dari batas hadir).
  * Absen pulang `17:00–23:59` → wajib catatan rekap kegiatan harian. Tidak ada denda untuk absen pulang.
* Absensi tutup di hari yang tidak termasuk hari kerja (default Senin–Jumat).
* User bisa melihat rekap absensi (foto masuk/pulang, status, lokasi) dan riwayat saldo/potongan.
* Admin bisa mengatur jam masuk, batas hadir, batas absen masuk, jam pulang, batas absen pulang, dan hari kerja.

### Saldo & Potongan

* Setiap pengguna memiliki saldo (default `0`) yang dapat diatur admin lewat halaman **Kelola Saldo** (input dengan format ribuan `id-ID`). Admin tidak dapat mengubah saldonya sendiri.
* Potongan otomatis diterapkan saat absen masuk tercatat `telat`: **Rp100.000 per jam** keterlambatan, dibulatkan ke atas dari batas hadir (`checkin_end`).
* Setiap perubahan saldo tercatat di tabel `balance_transactions` dengan nominal bertanda (negatif untuk potongan, positif untuk top up/penyesuaian admin), alasan, dan detail.
* Pengguna dapat melihat saldo terkini dan riwayat transaksi di halaman **Saldo**, termasuk alasan potongan.

### Umum

* Sidebar + header layout, menu berbeda per role.
* Dark mode toggle (tersimpan di `localStorage`).
* Jam sistem realtime di header (sinkron dengan halaman Pengaturan Sistem), update tiap detik.
* Toast global (`info`, `success`, `error`, `warning`).
* Halaman 404 custom.
* Semua tabel admin mendukung search, filter, dan pagination.

---

## Cara Menjalankan

Prasyarat: **Docker** & **Docker Compose**.

```bash
git clone <tautan-repositori-anda>
cd kreasindo-gate
cp .env.example .env
docker compose up -d --build
```

Setelah selesai, layanan dapat diakses di:

* **Frontend:** `http://localhost:3000`
* **Backend:** `http://localhost:8080`

Migrasi database berjalan otomatis lewat `/docker-entrypoint-initdb.d` (file `db/migrations/001_init.sql`). Akun admin pertama otomatis dibuat dari *environment variable*:

| Kredensial | Nilai Default |
| :--- | :--- |
| **Email** | `admin@example.com` |
| **Password** | `admin123` |
| **Nama** | `Administrator` |

> Nilai di atas berasal dari `.env.example`. Untuk mengubah, edit `.env` sebelum menjalankan `docker compose up`.

---

## Daftar Endpoint

### Publik / Auth

| Method | Path | Deskripsi |
| :---: | :--- | :--- |
| `GET` | `/api/health` | Health check |
| `POST` | `/api/register` | Register (`email`, `full_name`, `password`) |
| `POST` | `/api/login` | Login (`email`, `password`, `remember`) |
| `POST` | `/api/logout` | Logout sesi saat ini |
| `GET` | `/api/me` | Data user yang sedang login |
| `PATCH` | `/api/me/profile` | Update nama, gender, tanggal lahir, domisili, bio |
| `PATCH` | `/api/me/password` | Ganti password (mencabut sesi lain) |
| `POST` | `/api/me/avatar` | Upload foto profil (multipart `avatar`) |
| `GET` | `/api/me/activity` | Audit log milik sendiri (pagination) |
| `GET` | `/api/me/sessions` | Sesi aktif milik sendiri |
| `DELETE` | `/api/me/sessions/{id}` | Logout perangkat tertentu milik sendiri |
| `POST` | `/api/me/sessions/logout-others` | Logout semua perangkat lain |
| `GET` | `/api/me/balance` | Saldo sendiri |
| `GET` | `/api/me/balance/transactions` | Riwayat transaksi saldo |

### Absensi (User)

| Method | Path | Deskripsi |
| :---: | :--- | :--- |
| `GET` | `/api/system/time` | Waktu sistem efektif + status hari kerja |
| `GET` | `/api/attendance/settings` | Jam & hari absensi (untuk ditampilkan) |
| `POST` | `/api/attendance/check-in` | Absen masuk (multipart: `status`, `note`, `photo`, `lat`, `lng`) |
| `POST` | `/api/attendance/check-out` | Absen pulang (multipart: `note`, `photo`, `lat`, `lng`) |
| `GET` | `/api/attendance/today` | Absensi hari ini |
| `GET` | `/api/attendance/history` | Rekap absensi sendiri (pagination) |

### Admin

| Method | Path | Deskripsi |
| :---: | :--- | :--- |
| `GET` | `/api/users` | Daftar pengguna (search, role, pagination) |
| `DELETE` | `/api/users/{id}` | Hapus pengguna |
| `DELETE` | `/api/users/{id}/sessions` | Force logout semua sesi pengguna |
| `POST` | `/api/users/{id}/reset-password` | Reset password ke `password` |
| `GET` | `/api/admin/sessions` | Semua sesi aktif (search, pagination) |
| `DELETE` | `/api/admin/sessions/{id}` | Force logout satu perangkat |
| `GET` | `/api/admin/audit-logs` | Audit log (search, action, pagination) |
| `PATCH` | `/api/admin/set-balance?id={id}` | Set saldo pengguna |
| `GET` | `/api/admin/balance/transactions` | Semua transaksi saldo |
| `GET` | `/api/admin/attendance` | Pantau absensi (`date` opsional, search, pagination) |
| `GET` | `/api/admin/attendance-settings` | Ambil pengaturan jam & hari |
| `PATCH` | `/api/admin/attendance-settings` | Update pengaturan jam & hari |
| `PATCH` | `/api/admin/system/time` | Set/reset waktu sistem (`current_time` RFC3339 atau `reset: true`) |

### Static

| Method | Path | Deskripsi |
| :---: | :--- | :--- |
| `GET` | `/uploads/{file}` | File avatar & foto absensi |

---

## Keputusan Teknis

* **Backend tanpa framework:** Memakai `net/http` + `http.ServeMux` Go 1.22+ (pattern method & path). Cukup untuk skala aplikasi internal dan mengurangi dependensi.
* **PostgreSQL via `pgxpool`:** Query langsung tanpa ORM agar kontrol penuh dan mudah dibaca.
* **Password:** `bcrypt` dengan default cost.
* **Token sesi:** Token acak 32 byte (hex), disimpan hash SHA-256-nya di tabel `sessions`. Token asli hanya dikirim ke client sekali. Dengan begitu, kebocoran database tidak langsung membocorkan token aktif.
* **Session revocation:** Setiap pencabutan sesi (login ketiga, force logout, idle, ganti password, reset admin) mencatat alasan di `session_revocations`. Saat token yang sudah dicabut dipakai lagi, backend mengembalikan kode alasan sehingga frontend menampilkan toast yang tepat.
* **Idle timeout 30 menit:** Ditegakkan di backend (`authUser`) dan di frontend (timer aktivitas). Backend adalah sumber kebenaran; frontend hanya mempercepat UX.
* **Batas 2 sesi:** Ditegakkan di `loginCreateSession` dalam transaksi database — sesi tertua dihapus ketika user login untuk ketiga kalinya.
* **Waktu sistem:** Satu baris singleton di tabel `system_time`. Jika `override_time` bernilai `NULL`, sistem memakai waktu realtime; jika diisi, semua validasi absensi memakai nilai tersebut. Konversi ke zona `Asia/Jakarta` dilakukan di backend (`getSystemNow`).
* **Frontend sinkron waktu:** Hook `useSystemTime` menyimpan `baseMs` (waktu sistem saat fetch) dan `fetchedAt` (jam browser saat fetch), lalu menghitung `baseMs + (now - fetchedAt)` setiap detik. Polling tiap 5 detik memperbarui `baseMs` tanpa membuat detik melompat.
* **Foto absensi live:** Kamera dibuka lewat `getUserMedia`, hasil jepret diubah ke `Blob` lewat `<canvas>` dan dikirim sebagai multipart. Tidak ada jalur upload dari galeri di UI.
* **File upload:** Disimpan di volume Docker `uploads` (mount ke `/app/uploads`), disajikan lewat `handleStaticUploads`. Avatar memakai nama tetap `avatar-<user_id>.<ext>`; foto absensi memakai `attendance-<attendance_id>-in/out.jpg`.
* **Saldo:** Kolom `users.balance` (`BIGINT`) + tabel `balance_transactions`. Potongan dihitung di backend saat check-in telat dan dicatat sebagai transaksi; perubahan saldo oleh admin juga dicatat, termasuk penyesuaian.
* **Format ribuan input saldo:** Input teks dengan pemisah ribuan `id-ID` saat mengetik, di-parse ke angka saat submit.
* **Search/pagination:** Dilakukan di SQL (`ILIKE`, `LIMIT`/`OFFSET`) dengan parameter terikat, bukan filter di memori.
* **Docker:** Multi-stage build untuk backend (Go → alpine) dan frontend (node build → serve). Volume `pgdata` dan `uploads` dipisahkan.

---

## Penggunaan AI

Selama pengerjaan, asisten AI (DeepSeek) digunakan untuk:

* Menyusun kerangka kode awal backend (handler HTTP, skema SQL) dan frontend (komponen React, konfigurasi Tailwind).
* Membantu menelusuri bug (misalnya scan `DATE` Postgres ke tipe Go, bentrok keyword `current_time`, sinkronisasi detik jam sistem).
* Menyusun draf `README.md`.

Semua kode ditinjau, dijalankan, dan diuji langsung di lingkungan lokal sebelum dikumpulkan (push-github).

---

## Catatan Implementasi

### 1. Bagaimana kata sandi disimpan, dan mengapa?

Password di-hash dengan `bcrypt` (cost default) di `hashPassword`/`bcrypt.GenerateFromPassword` pada `backend/auth.go` dan `backend/users.go`, lalu disimpan di kolom `users.password_hash`. Saat login, `bcrypt.CompareHashAndPassword` membandingkan tanpa pernah menyimpan atau mengembalikan password asli. `bcrypt` dipilih karena lambat secara sengaja (tahan brute force), menangani salt otomatis, dan merupakan standar umum di ekosistem Go.

### 2. Bagaimana sistem mendefinisikan "sesi", dan di mana batas 2 sesi ditegakkan?

Satu sesi = satu baris di tabel `sessions`: `(id, user_id, token_hash, user_agent, last_activity_at, created_at, expires_at)`. Sesi dibuat di `loginCreateSession` (`backend/sessions.go`) yang menerima token acak, menyimpan hash SHA-256-nya, dan mencatat `user_agent`. Sebelum insert, fungsi yang sama mengambil semua sesi aktif user (urut `created_at`), membersihkan yang kedaluwarsa/idle, lalu jika jumlah sesi aktif sudah ≥ 2, menghapus sesi paling lama dan mencatat alasannya (`SESSION_LIMIT`) di `session_revocations` — semuanya dalam satu transaksi database. Validasi setiap request ada di `authUser` (`backend/auth.go`) yang mengecek sesi ada, belum kedaluwarsa, dan belum idle.

### 3. Jika token atau sesi dicuri, apa yang terjadi dan apa yang dapat dilakukan admin?

Penyerang yang memegang token bisa memakai API sampai sesi berakhir (idle 30 menit, TTL, atau dicabut). Karena token disimpan sebagai hash, pencurian database tidak sama dengan pencurian token. Pemilik sah dapat segera mengakhiri sesi penyerang lewat halaman **Sesi Saya** (logout perangkat tertentu atau semua perangkat lain) atau dengan mengganti password — sesi lain otomatis dicabut dan alasan `PASSWORD_CHANGED` dikirim ke perangkat yang terpengaruh. Admin dapat memantau semua sesi aktif di halaman **Sessions** (kode sesi, perangkat, aktivitas terakhir), melakukan force logout per perangkat (`DELETE /api/admin/sessions/{id}`) atau force logout semua sesi seorang user, serta reset password user tersebut. Semua tindakan tercatat di audit log.

### 4. Sebutkan dua kekurangan atau celah yang masih ada.

* **(a) Belum ada rate limiting** pada `/api/login` maupun endpoint publik lain, sehingga percobaan brute force password masih mungkin dilakukan (mitigasi saat ini hanya `bcrypt` yang lambat).
* **(b) Validasi tipe file upload** hanya berdasarkan ekstensi (`.jpg`/`.jpeg`/`.png`/`.webp`/`.gif`) tanpa memeriksa *magic bytes* atau melakukan re-encode gambar, sehingga file dengan ekstensi gambar tetapi isi berbeda berpotensi lolos; selain itu foto disimpan di volume lokal tanpa enkripsi *at-rest*.

*Kekurangan lain:* waktu sistem berupa satu nilai global sehingga tidak ada audit per-request terhadap perubahan waktu, dan belum ada unit test otomatis.

### 5. Jika diminta menambahkan fitur "pengguna dapat keluar dari semua perangkat sekaligus", bagian kode mana yang diubah?

Backend sudah memiliki fondasi `revokeAllUserSessions(userID, reason)` di `backend/sessions.go` yang mencabut semua sesi seorang user dan mencatat alasannya. Yang perlu ditambahkan:

* **Backend:** Endpoint baru (misalnya `POST /api/me/sessions/logout-all`) yang memanggil `authUser` untuk memastikan identitas, lalu memanggil `revokeAllUserSessions(u.ID, ReasonForceLogout)` — dengan catatan bila ingin sesi saat ini juga ikut berakhir; bila tidak, pakai pola yang sama seperti `handleMyLogoutOthers` yang mengecualikan `token_hash` sesi saat ini.
* **Frontend:** Tambahkan tombol di `frontend/src/pages/MySessions.tsx` yang memanggil endpoint tersebut lalu memanggil `logout()` lokal dan redirect ke `/login`. Audit log otomatis tercatat lewat `logAudit`.


---

<div align="center">

### Alhamdulillah 

Terima kasih telah membaca dan melihat dokumentasi **Kreasindo Gate**.  
Salam hangat,  
[fatkhurrhn.dev](https://www.fatkhurrhn.dev/)

</div>
