# Kontribusi

Panduan menyiapkan lingkungan ada di [README](README.md#menjalankan-secara-lokal). Dokumen ini
mengatur alur kerja tim.

## Alur kerja

1. Ambil `main` terbaru, lalu buat branch: `feat/<topik>`, `fix/<topik>`, `docs/<topik>`.
2. Commit kecil dengan format [Conventional Commits](https://www.conventionalcommits.org):
   `feat(frontend): tambah kuis ejaan`, `fix(backend): ...`.
3. Buka pull request ke `main`. CI (format, lint, tes, build, image Docker) harus hijau dan
   minimal satu anggota tim meninjau sebelum merge.
4. Deploy ke produksi hanya dilakukan maintainer setelah merge (lihat
   [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)).

Sebelum push, jalankan yang juga dijalankan CI:

```bash
npm run format
npm --prefix backend run lint && npm --prefix backend test
npm run lint:frontend && npm --prefix frontend test && npm run build:frontend
npm run ai:test
```

## Standar kode

- Fungsi kecil dengan satu tanggung jawab; logika bisnis di `services/`, SQL di `repositories/`,
  validasi di `validators/` (pakai aturan bersama di `validators/rules.js`).
- Komentar hanya untuk alasan yang tidak terlihat dari kode, bukan narasi atau riwayat perubahan.
- Nilai default konfigurasi hanya ada di kode (`backend/src/config/env.js`, `ai/app/config.py`,
  `frontend/src/features/bisindo/detectionConfig.js`), tidak disalin ke `.env.example`.
- Logika yang bisa diuji tanpa browser atau database ditaruh di modul biasa dan diberi `*.test.js`.

## Database

Perubahan skema ditulis dua kali:

- `backend/src/database/migrate.sql`: idempoten (`IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`);
  dijalankan otomatis saat deploy, jadi tidak boleh menghapus data.
- `backend/src/database/schema.sql`: definisi lengkap untuk database kosong.

## Rahasia

- Jangan pernah commit file `.env`; semuanya sudah di-ignore.
- Development tidak butuh kredensial: tanpa SMTP, email dicetak di terminal backend.
- Bila tim ingin berbagi SMTP atau Cloudinary untuk development, pakai akun khusus development
  dan bagikan lewat password manager, bukan chat. Kredensial produksi hanya ada di server.
