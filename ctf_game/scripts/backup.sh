#!/bin/sh
# Periodic logical backup of the game database (runs in the "backup" compose service).
# Every BACKUP_INTERVAL_HOURS a gzipped dump goes to /backups; dumps older than BACKUP_KEEP_DAYS are deleted.
set -eu

: "${DB_HOST:=db}"
: "${DB_NAME:?DB_NAME is required}"
: "${BACKUP_INTERVAL_HOURS:=24}"
: "${BACKUP_KEEP_DAYS:=14}"
# MYSQL_PWD is read by the client, so the password never appears in the process list.
export MYSQL_PWD="${DB_ROOT_PASSWORD:?DB_ROOT_PASSWORD is required}"

while true; do
  file="/backups/${DB_NAME}-$(date -u +%Y%m%dT%H%M%SZ).sql.gz"
  if mariadb-dump -h "$DB_HOST" -u root --single-transaction --routines --triggers --databases "$DB_NAME" | gzip > "$file.part"; then
    mv "$file.part" "$file"
    echo "backup: wrote $file"
  else
    rm -f "$file.part"
    echo "backup: FAILED" >&2
  fi
  find /backups -name "${DB_NAME}-*.sql.gz" -mtime "+${BACKUP_KEEP_DAYS}" -delete
  sleep "$((BACKUP_INTERVAL_HOURS * 3600))"
done
