#!/usr/bin/env bash
# Dumps the production database and deletes dumps older than KEEP_DAYS.
# Daily at 02:15 via `crontab -e`:
#   15 2 * * * /opt/apps/signlearn/deploy/backup-db.sh >> /var/log/signlearn-backup.log 2>&1
set -euo pipefail
cd "$(dirname "$0")/.."

BACKUP_DIR=${BACKUP_DIR:-/var/backups/signlearn/postgres}
KEEP_DAYS=${KEEP_DAYS:-14}

umask 077
mkdir -p "$BACKUP_DIR"
target="$BACKUP_DIR/signlearn-$(date +%F-%H%M%S).dump"

docker compose exec -T db pg_dump -U signlearn -d signlearn -Fc > "$target.partial"
mv "$target.partial" "$target"
find "$BACKUP_DIR" -name 'signlearn-*.dump' -mtime +"$KEEP_DAYS" -delete

echo "$(date -Is) backup written: $target ($(du -h "$target" | cut -f1))"
