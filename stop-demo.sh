#!/usr/bin/env bash
#
# Stop the services started by start-demo.sh (useful when it was launched
# detached with KEEP_RUNNING=1, so there is no foreground Ctrl+C to send).
#
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

FRONTEND_PORT="${FRONTEND_PORT:-5173}"
BACKEND_PORT="${BACKEND_PORT:-3000}"
ANVIL_PORT="${ANVIL_PORT:-8545}"

info() { printf '\033[1;36m[linux-demo]\033[0m %s\n' "$*"; }

pids_on_port() {
    local port="$1"
    ss -ltnp 2>/dev/null | grep -E "[:.]${port}[[:space:]]" \
        | grep -oE 'pid=[0-9]+' | cut -d= -f2 | sort -u || true
}

stop_port() {
    local port="$1"
    local pids
    pids="$(pids_on_port "$port")"

    if [ -z "$pids" ]; then
        return
    fi

    info "Stopping service on port $port (pid: $pids) ..."
    # shellcheck disable=SC2086
    kill $pids 2>/dev/null || true
}

# Ask the launcher to exit first; KEEP_RUNNING=1 makes it leave its children
# alone, so the individual ports are stopped below.
pkill -f "$ROOT/start-demo.sh" 2>/dev/null || true

stop_port "$FRONTEND_PORT"
stop_port "$BACKEND_PORT"
stop_port "$ANVIL_PORT"

sleep 1
info "Done."
