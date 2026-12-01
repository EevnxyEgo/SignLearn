# SignLearn

Platform pembelajaran Bahasa Isyarat Indonesia (BISINDO) dengan materi bertahap, kuis,
pelacakan progres, bank kata, portal admin, dan pengenalan alfabet melalui kamera.

## Project Overview

| Informasi            | Keterangan                                                                                                      |
| -------------------- | --------------------------------------------------------------------------------------------------------------- |
| **Target pengguna**  | Teman Tuli, orang tua/pendamping anak Tuli, pelajar umum, dan pengelola materi.                                   |
| **Masalah utama**    | Materi BISINDO digital tersebar dan jarang menyatukan alur belajar, evaluasi, progres, dan latihan visual.       |
| **Tujuan**           | Pembelajaran BISINDO yang terstruktur, inklusif, terpantau, dan didukung latihan alfabet berbasis kamera.        |
| **Implementasi AI**  | MediaPipe Hands → 1.179 fitur geometri → Calibrated RBF SVM untuk alfabet A-Z, distabilkan di browser.           |

### Problem Statement

Materi BISINDO digital belum menyediakan satu alur yang menggabungkan pembelajaran terstruktur,
pengelolaan materi, pelacakan progres, dan latihan visual dengan umpan balik langsung.

### Goals

- Pembelajaran BISINDO bertahap yang progresnya dapat dipantau.
- Pemisahan portal pembelajar dan admin melalui role-based access control.
- Latihan alfabet berbasis kamera tanpa membebani backend aplikasi.
- Pipeline training dan evaluasi model yang dapat direproduksi.

### Main Features

- Registrasi dengan verifikasi email, login "ingat saya", reset kata sandi, dan profil.
- Kursus, pelajaran video, kuis adaptif, hasil, dan progres untuk pembelajar.
- Portal admin untuk pengguna, kursus, pelajaran, kuis, laporan, dan bank kata.
- Langganan Premium dengan checkout, entitlement di server, dan riwayat pembayaran.
- Kamera → teks (alfabet A-Z), teks/suara → ejaan BISINDO, dan kamus alfabet.
- Tema terang/gelap, ukuran teks, kontras tinggi, dan reduced motion.

### AI Usage and Implementation

1. Browser mengompresi frame webcam menjadi JPEG dan mengirimnya ke layanan FastAPI.
2. MediaPipe Hands mengekstrak 21 landmark per tangan (maksimal dua tangan).
3. Landmark diubah menjadi 1.179 fitur geometri yang dikoreksi rasio aspeknya.
4. Model `StandardScaler` + `SVC` mengembalikan huruf A-Z, confidence, dan margin.
5. Frontend menstabilkan prediksi (EMA, voting, filter margin) sebelum menambah huruf.

Model hanya mengenali alfabet statis A-Z. Teks/suara → BISINDO adalah ejaan jari berbasis
aturan, bukan model AI. Penjelasan lengkap ada di [docs/FITUR_AI.md](docs/FITUR_AI.md).

## Additional Information

- **Deployment URL:** https://signlearn.web.id
- **Test Account:** repository tidak menyimpan kredensial. Buat akun pembelajar lewat
  `/register`. Akun admin dibuat oleh `npm --prefix backend run seed` (password dicetak sekali
  bila `SEED_ADMIN_PASSWORD` kosong).

### Role Assignment

| Peran   | Cara mendapatkan             | Akses                                                        |
| ------- | ---------------------------- | ------------------------------------------------------------ |
| `user`  | Registrasi publik            | Dashboard, kursus, pelajaran, kuis, progres, profil          |
| `admin` | Seed awal atau diubah admin  | Pengguna, kursus, pelajaran, kuis, laporan, bank kata        |

Backend adalah sumber otorisasi; proteksi route di frontend hanya untuk navigasi.

## Arsitektur

```mermaid
flowchart LR
    user["Pengguna"] --> frontend["Frontend React<br/>:4789"]
    frontend -->|"REST /api/v1"| backend["Backend Express<br/>:4788"]
    backend --> database[("PostgreSQL / Supabase")]
    frontend -->|"JPEG /bisindo-ai/predict"| ai["AI FastAPI<br/>:8000"]
    ai --> model["MediaPipe + SVM"]
```

| Folder      | Isi                                                               |
| ----------- | ----------------------------------------------------------------- |
| `frontend/` | React 19, React Router 7, Tailwind CSS 4, Vite                    |
| `backend/`  | Express 4, PostgreSQL (`pg`), JWT + refresh token rotation        |
| `ai/`       | FastAPI, MediaPipe, scikit-learn; model, training, dan evaluasi   |
| `scripts/`  | Menjalankan ketiga layanan dan helper virtualenv lintas OS        |
| `docs/`     | Penjelasan fitur AI                                               |

## Menjalankan secara lokal

Kebutuhan: Node.js 22+, Python 3.12 (untuk MediaPipe), Docker (untuk database dev), dan
[Git LFS](https://git-lfs.com) (model AI dan gambar disimpan di LFS; tanpanya AI gagal memuat model).

```bash
git lfs install
git clone https://github.com/EevnxyEgo/SignLearn.git && cd SignLearn

npm install
npm --prefix backend install
npm --prefix frontend install

python -m venv ai/.venv            # Windows: py -3.12 -m venv ai/.venv
ai/.venv/bin/pip install -r ai/requirements.txt   # Windows: ai\.venv\Scripts\pip ...

cp backend/.env.example backend/.env
npm --prefix backend run gen:secret   # tempel hasilnya ke JWT_ACCESS_SECRET di backend/.env
```

Hanya backend yang butuh `.env`, dan untuk development tidak ada kredensial rahasia yang wajib:

- **Tanpa SMTP**, email tidak dikirim melainkan dicetak di terminal backend, termasuk kode
  verifikasi dan kode reset password.
- **Tanpa Cloudinary**, unggah gambar dinonaktifkan; fitur lain tetap berjalan.
- **Akun admin** dibuat oleh `seed`; password-nya ditampilkan sekali di terminal.

`.env` produksi hanya ada di server dan tidak pernah dibagikan. Lalu siapkan database:

```bash
npm run db:dev                          # PostgreSQL dev di 127.0.0.1:15432 (Docker)
npm --prefix backend run db:migrate     # skema idempoten
npm --prefix backend run seed           # admin dan kursus contoh
npm --prefix backend run seed:wordbank  # bank kata
npm run dev                             # backend + AI + frontend
```

| Layanan        | URL                                |
| -------------- | ---------------------------------- |
| Frontend       | http://localhost:4789              |
| Backend health | http://localhost:4788/api/health   |
| AI health      | http://localhost:8000/api/health   |

Setiap layanan juga bisa dijalankan sendiri: `npm run dev:frontend`, `dev:backend`, `dev:ai`.

## Quality checks

| Perintah                                       | Fungsi                                 |
| ---------------------------------------------- | -------------------------------------- |
| `npm run format` / `npm run format:check`      | Prettier untuk seluruh repository      |
| `npm --prefix backend test`                    | Unit test backend                      |
| `npm --prefix backend run lint`                | oxlint backend                         |
| `npm --prefix frontend test`                   | Unit test frontend                     |
| `npm run lint:frontend` / `build:frontend`     | oxlint dan build produksi frontend     |
| `npm run ai:test`                              | Tes model AI                           |
| `npm --prefix backend run smoke:all`           | Smoke test HTTP (butuh server + DB uji) |

Smoke test membuat akun dan data uji. Jalankan pada database uji, lalu bersihkan dengan
`npm --prefix backend run clean:test-data`.

## Training model

```bash
npm run ai:download && npm run ai:download:mendeley && npm run ai:download:talkee
npm run ai:train      # menulis ai/models/bisindo_geometry_v6.pkl dan ai/reports/production_v6.json
npm run ai:evaluate   # skor per huruf untuk model yang dikirim
```

`ai:train` menimpa model produksi. Untuk eksperimen, jalankan
`python -m ai.training.train_production --output <path> --report <path>`.

## Deploy

Live di https://signlearn.web.id. Nginx di host menyajikan frontend dan meneruskan `/api` serta
`/bisindo-ai`; backend, AI, dan PostgreSQL berjalan di Docker Compose:

```bash
cp .env.production.example .env   # isi secret, SMTP, Cloudinary
docker compose up -d --build
deploy/release-frontend.sh
```

Langkah lengkap, kebutuhan server, update, dan backup ada di [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).
Setiap pull request diperiksa oleh GitHub Actions (format, lint, tes, build, dan image Docker).

## Troubleshooting

- **`npm run db:dev` gagal dengan "Ports are not available ... forbidden":** Windows
  mencadangkan port itu untuk Hyper-V/WSL. Isi `DEV_DB_PORT=25432` (atau port lain) di `.env`
  root, samakan port di `DATABASE_URL` pada `backend/.env`, lalu ulangi. Cek port yang
  dicadangkan dengan `netsh interface ipv4 show excludedportrange protocol=tcp`.
- **Backend langsung berhenti:** `DATABASE_URL` salah atau database tidak terjangkau.
- **Login gagal seperti masalah jaringan:** pastikan `VITE_API_BASE_URL` memuat port `PORT`
  backend dan prefix `/api/v1`.
- **Kamera tidak bekerja:** buka lewat `localhost`/HTTPS, beri izin kamera, cek AI health.
- **Smoke test mendapat `429`:** jalankan backend dengan `NODE_ENV=test`.

## Dokumentasi lanjutan

[Alur kontribusi](CONTRIBUTING.md) · [Backend](backend/README.md) · [Frontend](frontend/README.md) · [AI](ai/README.md) ·
[Postman](backend/postman/README.md) · [Dataset](ai/data/DATASET.md) ·
[Model](ai/models/README.md) · [Deploy](docs/DEPLOYMENT.md)

## Lisensi

Belum ada lisensi tingkat root. Lisensi dataset dan model tercatat di
[ai/data/DATASET.md](ai/data/DATASET.md) dan [ai/models/SOURCE_LICENSE.txt](ai/models/SOURCE_LICENSE.txt).
