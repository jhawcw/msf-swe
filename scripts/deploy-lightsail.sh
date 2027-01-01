#!/usr/bin/env bash
set -euo pipefail
trap 'printf "Deployment failed at line %s. Inspect the error above; an existing app may remain stopped until deployment succeeds.\n" "$LINENO" >&2' ERR

commit="${1:-}"
if [[ "$#" -ne 1 || ! "$commit" =~ ^[0-9a-f]{40}$ ]]; then
  printf 'Usage: sudo bash deploy-lightsail.sh <full-pushed-git-commit-sha>\n' >&2
  exit 1
fi
if [[ "${EUID}" -ne 0 ]]; then
  printf 'Run this on Lightsail with sudo, not on your Mac.\n' >&2
  exit 1
fi
if [[ "$(uname -s)" != "Linux" ]] || ! grep -qx 'ID=ubuntu' /etc/os-release || ! grep -qx 'VERSION_ID="24.04"' /etc/os-release; then
  printf 'This script requires Ubuntu 24.04.\n' >&2
  exit 1
fi
if [[ "$(node -p 'process.versions.node.split(".")[0]')" != "24" ]]; then
  printf 'Run bootstrap-lightsail.sh first to install Node.js 24.\n' >&2
  exit 1
fi
nginx -t

swap_status="$(swapon --show --noheadings)"
if [[ -z "$swap_status" ]]; then
  if [[ -e /swapfile-msf-swe || -L /swapfile-msf-swe ]]; then
    printf 'An inactive /swapfile-msf-swe already exists. Inspect it before retrying; it will not be overwritten.\n' >&2
    exit 1
  fi
  install -m 0600 /dev/null /swapfile-msf-swe
  dd if=/dev/zero of=/swapfile-msf-swe bs=1M count=2048 status=progress
  mkswap /swapfile-msf-swe
  swapon /swapfile-msf-swe
  printf '/swapfile-msf-swe none swap sw 0 0\n' >> /etc/fstab
fi
free -h

export DEBIAN_FRONTEND=noninteractive
export GIT_TERMINAL_PROMPT=0
apt-get update --error-on=any
apt-get install -y git

if ! id -u msf-swe > /dev/null 2>&1; then
  useradd --system --user-group --create-home --home-dir /opt/msf-swe --shell /usr/sbin/nologin msf-swe
fi
if [[ "$(id -u msf-swe)" -eq 0 || "$(id -gn msf-swe)" != "msf-swe" ]]; then
  printf 'The msf-swe account must be non-root with its own msf-swe group.\n' >&2
  exit 1
fi
install -d -o msf-swe -g msf-swe -m 0750 /opt/msf-swe

repo_url="https://github.com/jhawcw/msf-swe.git"
app_dir="/opt/msf-swe/app"
if [[ ! -e "$app_dir" ]]; then
  runuser -u msf-swe -- git -C /opt/msf-swe clone --depth 1 "$repo_url" "$app_dir"
elif [[ ! -d "$app_dir/.git" ]]; then
  printf '%s already exists but is not a Git checkout; refusing to overwrite it.\n' "$app_dir" >&2
  exit 1
fi
if [[ "$(runuser -u msf-swe -- git -C "$app_dir" remote get-url origin)" != "$repo_url" ]]; then
  printf 'The existing checkout has an unexpected origin; refusing to deploy.\n' >&2
  exit 1
fi
tracked_changes="$(runuser -u msf-swe -- git -C "$app_dir" status --porcelain --untracked-files=no)"
if [[ -n "$tracked_changes" ]]; then
  printf 'The existing checkout has tracked changes; preserve or resolve them before deploying.\n' >&2
  exit 1
fi
runuser -u msf-swe -- git -C "$app_dir" fetch --depth 1 origin "$commit"

if [[ -f /etc/systemd/system/msf-swe.service ]]; then
  systemctl stop msf-swe
fi
runuser -u msf-swe -- git -C "$app_dir" checkout --detach FETCH_HEAD
cd "$app_dir"
runuser -u msf-swe -- npm ci
runuser -u msf-swe -- npm run data:sync
runuser -u msf-swe -- env NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS=--max-old-space-size=1536 npm run build

cat > /etc/systemd/system/msf-swe.service <<'SERVICE'
[Unit]
Description=MSF Preschool Finder
After=network.target

[Service]
Type=simple
User=msf-swe
Group=msf-swe
WorkingDirectory=/opt/msf-swe/app
Environment=NODE_ENV=production
Environment=NEXT_TELEMETRY_DISABLED=1
ExecStart=/usr/bin/node /opt/msf-swe/app/node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3000
Restart=on-failure
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=full
ProtectHome=true
UMask=0027

[Install]
WantedBy=multi-user.target
SERVICE

cat > /etc/nginx/sites-available/msf-swe <<'NGINX'
server {
    listen 80 default_server;
    server_name _;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_buffering off;
    }
}
NGINX

if [[ -L /etc/nginx/sites-enabled/default ]]; then
  if [[ "$(readlink /etc/nginx/sites-enabled/default)" != "/etc/nginx/sites-available/default" ]]; then
    printf 'The default Nginx site points to an unexpected configuration; refusing to disable it.\n' >&2
    exit 1
  fi
  unlink /etc/nginx/sites-enabled/default
elif [[ -e /etc/nginx/sites-enabled/default ]]; then
  printf 'The default Nginx site is not the expected symlink; inspect it before continuing.\n' >&2
  exit 1
fi
ln -sfn /etc/nginx/sites-available/msf-swe /etc/nginx/sites-enabled/msf-swe
nginx -t
systemd-analyze verify /etc/systemd/system/msf-swe.service
systemctl daemon-reload
systemctl enable msf-swe
systemctl restart msf-swe
systemctl reload nginx

api_response="$(curl --fail --silent --show-error --retry 10 --retry-all-errors --retry-delay 2 \
  --retry-max-time 60 --max-time 10 'http://127.0.0.1/api/centres?page=1')"
printf '%s\n' "$api_response" |
  runuser -u msf-swe -- node -e '
    const data = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
    if (!Array.isArray(data.centres) || data.centres.length !== 12 || typeof data.total !== "number" || data.total < 12) {
      console.error("Search API did not return 12 centre cards and a valid total.");
      process.exit(1);
    }
    console.log(`Deployment verified through Nginx: 12 centres returned, ${data.total} total.`);
  '
printf 'HTTP deployment complete for commit %s. HTTPS is not configured yet.\n' "$commit"
