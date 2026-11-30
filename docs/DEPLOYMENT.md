# Deploy SignLearn

Seluruh aplikasi berjalan dengan Docker Compose di satu server. Caddy menjadi satu-satunya pintu
masuk: menyajikan frontend, meneruskan `/api` ke backend dan `/bisindo-ai` ke layanan AI, serta
mengurus HTTPS otomatis.

```mermaid
flowchart LR
    browser["Browser"] -->|HTTPS| caddy["web (Caddy)"]
    caddy -->|"/api/*"| backend["backend :4788"]
    caddy -->|"/bisindo-ai/*"| ai["ai :8000"]
    backend --> db[("db (PostgreSQL)")]
```

Frontend dan API harus satu origin: cookie refresh memakai `Secure` + `SameSite=strict`, dan
kamera hanya bisa dibuka lewat HTTPS.

## Yang dibutuhkan

- Server Linux dengan Docker dan Git LFS, RAM minimal 2 GB.
- Domain yang A record-nya mengarah ke IP server; port 80 dan 443 terbuka.
- Akun SMTP (misalnya Gmail dengan App Password) untuk kode verifikasi dan reset kata sandi.
- Akun Cloudinary untuk unggahan gambar.
- (Opsional) Akun Midtrans untuk pembayaran sungguhan; tanpanya checkout memakai mode demo.

## Deploy pertama

```bash
git clone https://github.com/EevnxyEgo/SignLearn.git
cd SignLearn
git lfs pull                          # model AI dan aset gambar

cp .env.production.example .env       # isi semua nilai
docker compose up -d --build
docker compose run --rm -e SEED_ALLOW_PRODUCTION=true backend npm run seed  # admin + kursus
docker compose run --rm backend npm run seed:wordbank                             # bank kata
```

Buka `https://<domain>`. Migrasi database berjalan otomatis setiap kali stack dinyalakan.

## Update

```bash
git pull && git lfs pull
docker compose up -d --build
```

## Operasional

| Kebutuhan       | Perintah                                                                 |
| --------------- | ------------------------------------------------------------------------ |
| Status layanan  | `docker compose ps`                                                       |
| Log             | `docker compose logs -f backend`                                          |
| Backup database | `docker compose exec db pg_dump -U signlearn signlearn > backup.sql`      |
| Restore         | `docker compose exec -T db psql -U signlearn signlearn < backup.sql`      |

## Database terkelola

Untuk memakai Supabase, Neon, atau layanan sejenis, isi `DATABASE_URL` dan `DB_SSL=true` di
`.env`. Container `db` bawaan tetap berjalan tetapi tidak dipakai.

## Uji coba lokal

Isi `.env` dengan `SITE_ADDRESS=:80`, `SITE_URL=http://localhost:8080`, `HTTP_PORT=8080`, dan
`EMAIL_VERIFICATION_ENABLED=false` (tanpa SMTP); Cloudinary boleh berisi nilai sembarang selama
unggahan gambar tidak diuji. Lalu jalankan perintah deploy di atas dan buka
http://localhost:8080.
