#!/usr/bin/env bash
# Updates the website to the latest code: database update + build + restart.
# Run as the envedine user (GitHub Actions does this on every push to main).
set -euo pipefail
BRANCH=${1:-main}
cd /opt/envedine/app
git fetch -q origin "$BRANCH"
git reset -q --hard "origin/$BRANCH"
npm ci --no-audit --no-fund
set -a; . /etc/envedine/env; set +a
node scripts/migrate.mjs
npm run build
sudo /usr/bin/systemctl restart envedine
echo "Deployed $(git rev-parse --short HEAD)"
