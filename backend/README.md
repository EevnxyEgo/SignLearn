# SignLearn Backend

REST API Express untuk autentikasi, konten belajar, kuis, progres, laporan, bank kata, dan
langganan Premium. Data disimpan di PostgreSQL (Supabase).

## Struktur

```text
src/
├── config/        # env, koneksi database, cookie
├── routes/        # definisi endpoint + middleware per route
├── controllers/   # HTTP in/out, tanpa logika bisnis
├── services/      # aturan bisnis
├── repositories/  # query SQL dan pemetaan baris → DTO
├── validators/    # validasi request (rules.js berisi aturan bersama)
├── middleware/    # auth, RBAC, premium, rate limit, upload, error
├── database/      # schema.sql, migrate.sql, seed
└── utils/         # ApiError, envelope respons, kripto, paginasi
```

Alur request: `route → validate → controller → service → repository`.

## Menjalankan

```bash
npm install
cp .env.example .env        # isi JWT_ACCESS_SECRET
npm run gen:secret          # membuat JWT secret acak
npm run db:migrate          # skema idempoten (aman untuk data yang ada)
npm run seed                # peran, admin, kursus contoh
npm run seed:wordbank       # bank kata BISINDO
npm run dev                 # http://localhost:4788
```

`npm run db:schema` menghapus dan membuat ulang semua tabel; pakai hanya pada database kosong.
Server berhenti saat start bila database tidak dapat dijangkau.

## Sesi dan keamanan

- Access token JWT berumur pendek dikirim lewat header `Authorization: Bearer`.
- Refresh token opaque disimpan di cookie `HttpOnly` dan dirotasi setiap dipakai; pemakaian ulang
  token lama mencabut seluruh rantai sesi.
- Password di-hash dengan bcrypt; login gagal berulang mengunci akun sementara.
- Rate limit global dan khusus untuk login, registrasi, lupa kata sandi, dan refresh
  (dinonaktifkan saat `NODE_ENV=test`).
- Unggahan gambar dicek berdasarkan magic bytes, bukan `Content-Type`.

## Format respons

```json
{ "success": true, "message": "...", "data": {} }
{ "success": false, "status": 422, "code": "VALIDATION_FAILED", "message": "...", "errors": [{ "field": "email", "message": "..." }] }
```

## Endpoint

Semua path di bawah `/api/v1`, kecuali `GET /api/health`.

| Grup            | Endpoint                                                                                       | Akses              |
| --------------- | ---------------------------------------------------------------------------------------------- | ------------------ |
| Auth            | `POST /auth/register`, `/verify-email`, `/verify-email/resend`, `/login`, `/refresh`, `/logout`, `/forgot-password`, `/reset-password` | Publik |
| Auth            | `GET /auth/me`, `GET /auth/sessions`, `POST /auth/logout-all`, `POST /auth/change-password`    | Login              |
| Profil          | `GET/PUT /users/profile`, `POST /users/profile/avatar`                                         | Login              |
| Pengguna        | `GET /users`, `GET/PUT/DELETE /users/:id`                                                      | Admin              |
| Kursus          | `GET /courses`, `/courses/categories`, `/courses/:id`                                          | Publik             |
| Kursus          | `POST /courses`, `PUT/DELETE /courses/:id`, `POST /courses/:id/thumbnail`                      | Admin              |
| Pelajaran       | `GET /courses/:courseId/lessons[/:lessonId]`, `GET /lessons/:id`                               | Publik             |
| Pelajaran       | `POST/PUT/DELETE /courses/:courseId/lessons[/:lessonId]`, `PATCH .../lessons/reorder`, `POST/PUT/DELETE /lessons[/:id]` | Admin |
| Kuis            | `GET /courses/:courseId/quizzes[/:quizId]`                                                     | Publik             |
| Kuis            | `POST .../quizzes/:quizId/start`, `POST .../quizzes/:quizId/submit`                            | Premium            |
| Kuis            | CRUD `.../quizzes[/:quizId]` dan `.../questions[/:questionId]`, `PATCH .../questions/reorder`   | Admin              |
| Progres         | `GET /progress`, `/progress/quiz-history`, `/progress/quiz-results/:resultId`, `/progress/courses/:courseId`, `PUT /progress/lessons/:lessonId` | Pembelajar |
| Dashboard       | `GET /dashboard/me`                                                                            | Login              |
| Dashboard       | `GET /dashboard/admin`, `/dashboard/admin/reports`, `/admin/stats`, `/admin/activities`, `/admin/quiz-results` | Admin |
| Langganan       | `GET /subscription/me`, `POST /subscription/checkout`, `GET /subscription/payment-history`, `GET /subscription/payments/:orderId`, `POST .../confirm` | Pembelajar |
| Pembayaran      | `POST /payments/midtrans/webhook`; `GET /admin/subscriptions`, `/admin/payments` (admin)       | Gateway / Admin    |
| Bank kata       | `GET /translations`, `/translations/lookup`, `/translations/categories`, `/translations/:id`    | Publik             |
| Bank kata       | `POST /translations`, `PUT/DELETE /translations/:id`, `POST /translations/:id/image`           | Admin              |
| AI (placeholder)| `POST /admin/ai/subtitles/:lessonId`, `POST /admin/ai/quiz/:lessonId` → `501`                   | Admin              |

Contoh request lengkap ada di [koleksi Postman](postman/README.md).

## Pengujian

```bash
npm test             # unit test (tanpa database)
npm run lint         # oxlint
npm run smoke:all    # smoke test HTTP; butuh server + database uji
npm run clean:test-data
```

Smoke test membuat akun dan data uji; jangan jalankan pada database produksi. Jalankan server
dengan `NODE_ENV=test` agar rate limiter tidak mengganggu.

## Environment

[.env.example](.env.example) hanya memuat yang perlu diisi untuk development: `DATABASE_URL`,
`JWT_ACCESS_SECRET`, serta SMTP dan Cloudinary (opsional). Seluruh variabel lain beserta nilai
bawaannya ada di [src/config/env.js](src/config/env.js). Produksi memakai `.env` di root
repository (lihat [docs/DEPLOYMENT.md](../docs/DEPLOYMENT.md)).
