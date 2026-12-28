#!/bin/bash
# Dijalankan worker setiap hari, dan dengan tangan sebelum migrasi
set -euo pipefail

name="magangjelas-$(date -u +%Y%m%dT%H%M%SZ).dump.enc"
file=$(mktemp)
trap 'rm -f "$file"' EXIT

# Ditulis ke berkas dulu, supaya cadangan yang terpotong tidak pernah terkirim
pg_dump --format=custom | openssl enc -aes-256-cbc -pbkdf2 -pass env:BACKUP_ENCRYPTION_KEY -out "$file"
rclone copyto "$file" "R2:$R2_BUCKET/$name"
rclone delete "R2:$R2_BUCKET" --min-age 30d --include 'magangjelas-*.dump.enc'
echo "Cadangan terkirim: $name, $(stat -c %s "$file") byte"
