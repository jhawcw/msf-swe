#!/usr/bin/env bash
set -euo pipefail

if [[ "${EUID}" -ne 0 ]]; then
  printf 'Run this on the Lightsail instance with: sudo bash bootstrap-lightsail.sh\n' >&2
  exit 1
fi

if [[ "$(uname -s)" != "Linux" ]] || ! grep -qx 'ID=ubuntu' /etc/os-release || ! grep -qx 'VERSION_ID="24.04"' /etc/os-release; then
  printf 'This script requires an Ubuntu 24.04 Lightsail instance. Do not run it on your Mac.\n' >&2
  exit 1
fi

export DEBIAN_FRONTEND=noninteractive
apt-get update --error-on=any
apt-get install -y ca-certificates curl gnupg

install -d -m 0755 /etc/apt/keyrings
key_file="$(mktemp)"
trap 'rm -f "$key_file"' EXIT
curl --fail --silent --show-error --location \
  --retry 3 --connect-timeout 10 --max-time 60 \
  https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key \
  --output "$key_file"
gpg --batch --yes --dearmor --output /etc/apt/keyrings/nodesource.gpg "$key_file"
chmod 0644 /etc/apt/keyrings/nodesource.gpg

printf 'deb [arch=%s signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_24.x nodistro main\n' \
  "$(dpkg --print-architecture)" > /etc/apt/sources.list.d/nodesource.list

apt-get update --error-on=any
apt-get install -y nodejs nginx

if [[ "$(node -p 'process.versions.node.split(".")[0]')" != "24" ]]; then
  printf 'Expected Node.js 24, but installed version is %s.\n' "$(node --version)" >&2
  exit 1
fi

nginx -t
systemctl enable --now nginx
systemctl is-active nginx
curl --fail --silent --show-error --max-time 10 http://127.0.0.1/ > /dev/null
node --version
npm --version
printf 'Bootstrap complete: Node.js 24 is installed and Nginx responds on port 80. The application and HTTPS are not configured yet.\n'
