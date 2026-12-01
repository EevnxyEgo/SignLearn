# Deploy SignLearn

Produksi berjalan di satu server Ubuntu. Nginx di host menyajikan frontend hasil build,
meneruskan API dan layanan AI, serta menangani HTTPS (Certbot). Backend, AI, dan PostgreSQL
berjalan di Docker Compose dan hanya bisa diakses dari host.

```mermaid
flowchart LR
    browser["Browser"] -->|HTTPS| nginx["Nginx (host)"]
    nginx -->|"/"| web["/var/www/signlearn/current"]
    nginx -->|"/api/*"| backend["backend 127.0.0.1:4788"]
    nginx -->|"/bisindo-ai/*"| ai["ai 127.0.0.1:8000"]
    backend --> db[("db (PostgreSQL)")]
```

Seluruh aplikasi harus berada di satu origin (`https://signlearn.web.id`): cookie refresh memakai
`Secure` + `SameSite=strict`, CORS hanya mengizinkan origin itu, dan kamera butuh HTTPS. Karena
itu Nginx mengarahkan `www` ke domain utama.

| File                          | Fungsi                                                      |
| ----------------------------- | ----------------------------------------------------------- |
| `docker-compose.yml`          | `db`, `migrate`, `backend`, `ai`; disesuaikan untuk VPS 1 GB |
| `.env.production.example`     | Template `.env` di samping file compose                     |
| `deploy/nginx/signlearn.conf` | Situs Nginx: redirect, file statis, proxy, header           |
| `deploy/release-frontend.sh`  | Merilis frontend dan menyimpan lima rilis terakhir          |
| `deploy/backup-db.sh`         | Backup PostgreSQL harian dengan retensi                     |

## Kebutuhan

- Ubuntu dengan Docker, Nginx, Certbot, dan Git LFS; port 80 dan 443 terbuka, SSH dibatasi.
- DNS: `A @` dan `CNAME www` mengarah ke server.
- Kredensial SMTP (misalnya Gmail App Password) dan Cloudinary.

## Deploy pertama

```bash
git clone https://github.com/EevnxyEgo/SignLearn.git /opt/apps/signlearn
cd /opt/apps/signlearn
git lfs pull

cp .env.production.example .env && chmod 600 .env   # isi semua nilai
docker compose up -d --build                         # db, migrasi, backend, ai
docker compose run --rm -e SEED_ALLOW_PRODUCTION=true backend npm run seed
docker compose run --rm backend npm run seed:wordbank
```

Setelah seed, hapus `SEED_ADMIN_PASSWORD` dari `.env`; seed tidak pernah menimpa admin yang
sudah ada.

Nginx dan HTTPS:

```bash
sudo cp deploy/nginx/signlearn.conf /etc/nginx/sites-available/signlearn
sudo ln -sfn /etc/nginx/sites-available/signlearn /etc/nginx/sites-enabled/signlearn
sudo certbot certonly --nginx -d signlearn.web.id -d www.signlearn.web.id
sudo nginx -t && sudo systemctl reload nginx
```

Frontend:

```bash
deploy/release-frontend.sh
```

## Update

```bash
deploy/backup-db.sh
git pull --ff-only && git lfs pull
docker compose build backend && docker compose build ai   # satu per satu di RAM 1 GB
docker compose up -d                                      # migrasi berjalan lebih dulu
deploy/release-frontend.sh
```

Build frontend di server berebut memori dengan layanan yang sedang berjalan. Untuk menghindarinya,
build di komputer lain lalu unggah arsipnya:

```bash
npm --prefix frontend run build                       # memakai frontend/.env.production
tar -czf dist.tar.gz -C frontend/dist .
scp dist.tar.gz <user>@<server>:/tmp/
ssh <user>@<server> "cd /opt/apps/signlearn && deploy/release-frontend.sh /tmp/dist.tar.gz"
```

Rollback frontend cukup dengan mengarahkan `current` ke rilis sebelumnya:

```bash
sudo ln -sfn /var/www/signlearn/releases/<rilis> /var/www/signlearn/current
```

Database tidak bisa di-rollback dengan cara itu; pulihkan dari backup.

## Backup

```bash
sudo install -d -o "$USER" -m 700 /var/backups/signlearn/postgres
crontab -e
# 15 2 * * * /opt/apps/signlearn/deploy/backup-db.sh >> /var/log/signlearn-backup.log 2>&1
```

Restore (hentikan penulisan lebih dulu):

```bash
docker compose stop backend
docker compose exec -T db pg_restore -U signlearn -d signlearn --clean --if-exists \
  --no-owner --no-acl < /var/backups/signlearn/postgres/<file>.dump
docker compose start backend
```

Salin backup ke luar server secara berkala. Jangan pernah menjalankan `docker compose down -v`:
perintah itu menghapus volume `signlearn-postgres-data`.

## Pemeriksaan

```bash
docker compose ps
curl -fsS http://127.0.0.1:4788/api/health
curl -fsS http://127.0.0.1:8000/api/health
curl -I https://www.signlearn.web.id      # harus 301 ke https://signlearn.web.id
```
