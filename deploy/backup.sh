#!/usr/bin/env bash
# Daily database backup (runs as postgres at 02:30). Keeps the last 14 days.
set -euo pipefail
DIR=/var/backups/envedine
pg_dump -Fc envedine > "$DIR/envedine-$(date +%F).dump"
find "$DIR" -name 'envedine-*.dump' -mtime +14 -delete
# Restore one:  sudo -u postgres pg_restore --clean -d envedine /var/backups/envedine/envedine-YYYY-MM-DD.dump
