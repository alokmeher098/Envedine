#!/usr/bin/env bash
# One-time setup of a fresh Ubuntu 24.04 VPS for Envedine. Run as root:
#   curl -fsSL https://raw.githubusercontent.com/alokmeher098/Envedine/main/deploy/setup.sh -o setup.sh && bash setup.sh
# Safe to run again: it skips what is already done.
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Please run as root."; exit 1; }

REPO=https://github.com/alokmeher098/Envedine.git
BRANCH=${BRANCH:-main}
APP=/opt/envedine/app
ENVF=/etc/envedine/env

read -rp "Your domain (e.g. envedine.com): " DOMAIN
DOMAIN=${DOMAIN#www.}
read -rp "Your email (for HTTPS certificate notices and super-admin login): " EMAIL

echo "== 1/7 System packages"
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y ca-certificates curl git ufw nginx postgresql postgresql-contrib certbot python3-certbot-nginx fail2ban unattended-upgrades
# Blocks computers that keep guessing the server password; installs Ubuntu security updates by itself.
systemctl enable --now fail2ban unattended-upgrades >/dev/null 2>&1 || true
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" != 22 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi

echo "== 2/7 Firewall (SSH, HTTP, HTTPS only)"
ufw allow OpenSSH >/dev/null; ufw allow 'Nginx Full' >/dev/null; ufw --force enable

echo "== 3/7 App user and code"
id envedine >/dev/null 2>&1 || useradd -m -s /bin/bash envedine
mkdir -p /opt/envedine && chown envedine:envedine /opt/envedine
[ -d "$APP/.git" ] || sudo -u envedine git clone -b "$BRANCH" "$REPO" "$APP"

echo "== 4/7 Database"
mkdir -p /etc/envedine
if [ ! -f "$ENVF" ]; then
  DBPASS=$(openssl rand -hex 24)
  sudo -u postgres psql -v ON_ERROR_STOP=1 -c "create role envedine login password '$DBPASS'" || \
    sudo -u postgres psql -c "alter role envedine password '$DBPASS'"
  sudo -u postgres psql -tc "select 1 from pg_database where datname='envedine'" | grep -q 1 || \
    sudo -u postgres createdb -O envedine envedine
  sudo -u postgres psql -d envedine -c "create extension if not exists pgcrypto"
  {
    echo "# Envedine settings. Edit with: sudo nano $ENVF   then run: sudo systemctl restart envedine"
    echo "NODE_ENV=production"
    echo "DATABASE_URL=postgres://envedine:$DBPASS@127.0.0.1:5432/envedine"
    echo "APP_URL=https://$DOMAIN"
    echo "SUPERADMIN_EMAILS=$EMAIL"
    echo "SUPERADMIN_KEY=$(openssl rand -hex 24)"
    grep -E '^[A-Z_]+=' "$APP/.env.example" | grep -vE '^(DATABASE_URL|APP_URL|SUPERADMIN_EMAILS|SUPERADMIN_KEY)='
  } > "$ENVF"
fi
chown root:envedine "$ENVF"; chmod 640 "$ENVF"

echo "== 5/7 Website service"
install -m 644 "$APP/deploy/envedine.service" /etc/systemd/system/envedine.service
echo "envedine ALL=(root) NOPASSWD: /usr/bin/systemctl restart envedine" > /etc/sudoers.d/envedine
chmod 440 /etc/sudoers.d/envedine
systemctl daemon-reload; systemctl enable envedine >/dev/null
sudo -u envedine bash "$APP/deploy/deploy.sh" "$BRANCH"

echo "== 6/7 Nginx and HTTPS"
sed "s/DOMAIN/$DOMAIN/g" "$APP/deploy/nginx.conf" > /etc/nginx/sites-available/envedine
ln -sf /etc/nginx/sites-available/envedine /etc/nginx/sites-enabled/envedine
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx
if certbot --nginx -d "$DOMAIN" -d "www.$DOMAIN" -m "$EMAIL" --agree-tos -n --redirect; then
  echo "HTTPS is on."
else
  echo "!! HTTPS not set yet (is the domain pointing to this server?). Later run:"
  echo "   sudo certbot --nginx -d $DOMAIN -d www.$DOMAIN -m $EMAIL --agree-tos -n --redirect"
fi

echo "== 7/7 Daily backups and auto-deploy key"
install -m 755 "$APP/deploy/backup.sh" /usr/local/bin/envedine-backup
install -d -m 700 -o postgres -g postgres /var/backups/envedine
echo "30 2 * * * postgres /usr/local/bin/envedine-backup" > /etc/cron.d/envedine-backup
# This key can only run the deploy script, nothing else.
K=/home/envedine/.ssh/github_deploy
if [ ! -f "$K" ]; then
  sudo -u envedine mkdir -p -m 700 /home/envedine/.ssh
  sudo -u envedine ssh-keygen -q -t ed25519 -N '' -C github-actions -f "$K"
  sudo -u envedine bash -c "(printf 'restrict,command=\"bash $APP/deploy/deploy.sh main\" '; cat $K.pub) >> /home/envedine/.ssh/authorized_keys; chmod 600 /home/envedine/.ssh/authorized_keys"
fi

IP=$(curl -fsS4 https://api.ipify.org 2>/dev/null || hostname -I | awk '{print $1}')
cat <<MSG

========================================================
 Envedine is set up.  Website: https://$DOMAIN
 Server IP: $IP

 For auto-deploy, add 2 secrets in GitHub
 (repo > Settings > Secrets and variables > Actions):
   VPS_HOST    = $IP
   VPS_SSH_KEY = the key printed by this command:
                 sudo cat $K
 Settings file (company name, UPI, mail, SUPERADMIN_KEY): sudo nano $ENVF
========================================================
MSG
