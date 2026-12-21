# Putting Envedine on your Hostinger VPS

About 30 minutes. You only do this once.

## 1. Buy
- Hostinger **KVM 2**, location **India**, operating system **Ubuntu 24.04** (plain, no control panel).
- A domain, e.g. `envedine.com`.

## 2. Point the domain to the VPS
In the domain's DNS settings, add (or change) two **A records** to your VPS IP
(shown in Hostinger → VPS → Overview):

| Type | Name | Points to |
|---|---|---|
| A | `@` | your VPS IP |
| A | `www` | your VPS IP |

Delete any other A/AAAA records for `@` and `www`. Wait ~15 minutes.

## 3. Run the setup
Hostinger → VPS → **Browser terminal** (logs you in as root). Paste:

```
curl -fsSL https://raw.githubusercontent.com/alokmeher098/Envedine/main/deploy/setup.sh -o setup.sh && bash setup.sh
```

Type your domain and email when asked. It installs everything (Node.js 22, PostgreSQL,
Nginx, free HTTPS, firewall, daily backups) and starts the website.

## 4. Turn on auto-deploy
At the end it shows your server IP. In GitHub → Envedine → **Settings → Secrets and variables →
Actions → New repository secret**, add:
- `VPS_HOST` = the server IP
- `VPS_SSH_KEY` = the output of `sudo cat /home/envedine/.ssh/github_deploy` (copy all lines)

From then on, every update to `main` goes live by itself.

## 5. Fill in your business details
`sudo nano /etc/envedine/env` → fill company name, address, UPI ID, mail settings, grievance officer.
Save (Ctrl+O, Enter, Ctrl+X), then `sudo systemctl restart envedine`.
Your super-admin key (`SUPERADMIN_KEY`) is in the same file. Never share it in chat.

## Handy commands
- Website status: `sudo systemctl status envedine`
- Website logs: `sudo journalctl -u envedine -n 100`
- Update by hand: `sudo -u envedine bash /opt/envedine/app/deploy/deploy.sh`
- Backups (last 14 days): `/var/backups/envedine/`
