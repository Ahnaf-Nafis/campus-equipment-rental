#!/usr/bin/env bash
#
# Saves your Pinata JWT into backend/.env (this file is git-ignored, so the key
# is never committed). Get the JWT at https://app.pinata.cloud -> API Keys ->
# New Key (enable pinning permissions) -> copy the "JWT" value.
#
# Usage:   ./set-pinata-key.sh
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

read -rsp "Paste your Pinata JWT (input is hidden), then press Enter: " JWT
echo

JWT="$(printf '%s' "$JWT" | tr -d '[:space:]')"

if [ -z "$JWT" ]; then
    echo "No key entered. Nothing changed." >&2
    exit 1
fi

printf 'PINATA_JWT=%s\nPORT=3000\n' "$JWT" > "$ROOT/backend/.env"
chmod 600 "$ROOT/backend/.env"

echo "Saved to backend/.env"
echo "If the app is already running, run ./stop-demo.sh and then ./start-demo.sh."
