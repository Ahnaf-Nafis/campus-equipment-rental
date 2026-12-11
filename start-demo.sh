#!/usr/bin/env bash
#
# One-command Linux launcher for the Campus Equipment Rental DApp.
#
# It installs npm dependencies on first run, starts Anvil, deploys the
# contract, writes frontend/.env.local, then starts the backend and frontend.
# With no Pinata JWT configured, uploads are stored locally by the backend so
# the whole app runs offline on a fresh Linux machine.
#
# Usage:
#   ./start-demo.sh
#   KEEP_RUNNING=1 ./start-demo.sh   # leave services running after Ctrl+C
#
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

LOG_DIR="$ROOT/.demo-logs"
mkdir -p "$LOG_DIR"

ANVIL_PORT="${ANVIL_PORT:-8545}"
BACKEND_PORT="${BACKEND_PORT:-3000}"
FRONTEND_PORT="${FRONTEND_PORT:-5173}"
RPC_URL="http://127.0.0.1:${ANVIL_PORT}"
# Public Anvil development key #0 (never use on a real network).
ANVIL_KEY="0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80"

# Make userspace installs (Node in ~/.local/node, Foundry in ~/.foundry)
# available even when they were not added to the shell yet.
for dir in "$HOME/.local/node/bin" "$HOME/.foundry/bin"; do
    if [ -d "$dir" ]; then
        PATH="$dir:$PATH"
    fi
done
export PATH

info() { printf '\033[1;36m[linux-demo]\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33m[linux-demo]\033[0m %s\n' "$*"; }
fail() { printf '\033[1;31m[linux-demo]\033[0m %s\n' "$*" >&2; exit 1; }

need() {
    command -v "$1" >/dev/null 2>&1 || fail "$1 is not installed or not on PATH. See the Linux section in README.md."
}

need node
need npm
need forge
need anvil
need curl

node -e '
const [major, minor] = process.versions.node.split(".").map(Number);
if (major < 20 || (major === 20 && minor < 19)) {
    console.error(`Node.js 20.19+ or 22.12+ is required (found ${process.version}).`);
    process.exit(1);
}
' || fail "Upgrade Node.js (20.19+ or 22.12+)."

# Solidity test library (kept out of the repo; installed on first run).
if [ ! -d lib/forge-std ]; then
    info "Installing forge-std (one-time) ..."
    forge install foundry-rs/forge-std --no-git >"$LOG_DIR/forge-install.log" 2>&1 \
        || git clone --depth 1 https://github.com/foundry-rs/forge-std lib/forge-std >>"$LOG_DIR/forge-install.log" 2>&1 \
        || fail "Could not install forge-std. See $LOG_DIR/forge-install.log"
fi

PIDS=()
KEEP_RUNNING="${KEEP_RUNNING:-0}"

cleanup() {
    if [ "$KEEP_RUNNING" = "1" ]; then
        return
    fi
    for pid in "${PIDS[@]:-}"; do
        kill "$pid" 2>/dev/null || true
    done
}
trap cleanup EXIT
trap 'exit 130' INT TERM

http_ok() { curl -sf -o /dev/null --max-time 2 "$1"; }

rpc_up() {
    curl -sf --max-time 2 -X POST \
        -H 'Content-Type: application/json' \
        --data '{"jsonrpc":"2.0","id":1,"method":"eth_chainId","params":[]}' \
        "$RPC_URL" >/dev/null
}

wait_for() {
    local label="$1"
    local attempts="$2"
    local check="$3"
    local log="$4"
    local i
    for ((i = 0; i < attempts; i++)); do
        if eval "$check"; then
            return 0
        fi
        sleep 0.2
    done
    [ -f "$log" ] && tail -n 30 "$log" >&2 || true
    fail "$label did not become ready"
}

install_deps() {
    local dir="$1"
    if [ ! -d "$dir/node_modules" ]; then
        info "Installing dependencies in ${dir} ..."
        (cd "$dir" && npm ci) || fail "npm ci failed in ${dir}"
    fi
}

info "Project root: $ROOT"

install_deps backend
install_deps frontend

if [ ! -f backend/.env ]; then
    cp backend/.env.example backend/.env
    info "Created backend/.env (local storage mode; add PINATA_JWT for IPFS)."
fi

# --- Anvil -----------------------------------------------------------------
if rpc_up; then
    info "Anvil already running at $RPC_URL"
else
    info "Starting Anvil on $RPC_URL ..."
    anvil --host 127.0.0.1 --port "$ANVIL_PORT" >"$LOG_DIR/anvil.log" 2>&1 &
    PIDS+=("$!")
    wait_for "Anvil" 100 rpc_up "$LOG_DIR/anvil.log"
fi

# --- Deploy contract -------------------------------------------------------
CONTRACT_ADDRESS=""
ENV_LOCAL="$ROOT/frontend/.env.local"

if [ -f "$ENV_LOCAL" ]; then
    EXISTING_ADDRESS="$(grep -E '^VITE_ANVIL_CONTRACT_ADDRESS=' "$ENV_LOCAL" | cut -d= -f2- | tr -d '\r' || true)"
    if [ -n "$EXISTING_ADDRESS" ] && [ "$(cast code "$EXISTING_ADDRESS" --rpc-url "$RPC_URL" 2>/dev/null || echo 0x)" != "0x" ]; then
        CONTRACT_ADDRESS="$EXISTING_ADDRESS"
        info "Reusing deployed contract at $CONTRACT_ADDRESS"
    fi
fi

if [ -z "$CONTRACT_ADDRESS" ]; then
    info "Deploying CampusEquipmentRental ..."
    if ! forge script script/DeployCampusEquipmentRental.s.sol \
        --rpc-url "$RPC_URL" \
        --private-key "$ANVIL_KEY" \
        --broadcast >"$LOG_DIR/deploy.log" 2>&1; then
        tail -n 30 "$LOG_DIR/deploy.log" >&2
        fail "Contract deployment failed"
    fi

    BROADCAST="$ROOT/broadcast/DeployCampusEquipmentRental.s.sol/31337/run-latest.json"
    if [ -f "$BROADCAST" ]; then
        CONTRACT_ADDRESS="$(node -e '
            const data = require(process.argv[1]);
            const tx = (data.transactions || []).find((entry) => entry.contractAddress);
            process.stdout.write(tx ? tx.contractAddress : "");
        ' "$BROADCAST")"
    fi
    # Deterministic address of the first contract deployed by Anvil account #0.
    [ -n "$CONTRACT_ADDRESS" ] || CONTRACT_ADDRESS="0x5FbDB2315678afecb367f032d93F642f64180aa3"
    info "Contract deployed at $CONTRACT_ADDRESS"
fi

cat >"$ENV_LOCAL" <<EOF
# Generated by start-demo.sh on $(date -Iseconds)
VITE_NETWORK=anvil
VITE_ANVIL_RPC_URL=$RPC_URL
VITE_ANVIL_CHAIN_ID=31337
VITE_ANVIL_CONTRACT_ADDRESS=$CONTRACT_ADDRESS
VITE_API_URL=http://localhost:$BACKEND_PORT/api
EOF

# --- Backend ---------------------------------------------------------------
if http_ok "http://localhost:$BACKEND_PORT/api/health"; then
    info "Backend already running on port $BACKEND_PORT"
else
    info "Starting upload backend on port $BACKEND_PORT ..."
    (cd backend && node server.js) >"$LOG_DIR/backend.log" 2>&1 &
    PIDS+=("$!")
    wait_for "Backend" 100 "http_ok 'http://localhost:$BACKEND_PORT/api/health'" "$LOG_DIR/backend.log"
fi

STORAGE_MODE="$(curl -sf --max-time 3 "http://localhost:$BACKEND_PORT/api/health" \
    | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{console.log(JSON.parse(s).storage||"unknown")}catch{console.log("unknown")}})' 2>/dev/null || echo unknown)"

# --- Frontend --------------------------------------------------------------
if http_ok "http://localhost:$FRONTEND_PORT/"; then
    info "Frontend already running on port $FRONTEND_PORT"
else
    info "Starting frontend on port $FRONTEND_PORT ..."
    (cd frontend && npm run dev -- --host 127.0.0.1 --port "$FRONTEND_PORT" --strictPort) \
        >"$LOG_DIR/frontend.log" 2>&1 &
    PIDS+=("$!")
    wait_for "Frontend" 150 "http_ok 'http://localhost:$FRONTEND_PORT/'" "$LOG_DIR/frontend.log"
fi

if [ "$STORAGE_MODE" != "pinata" ]; then
    warn "Uploads are NOT going to Pinata (storage mode: $STORAGE_MODE)."
    warn "Run ./stop-demo.sh, then ./set-pinata-key.sh, then ./start-demo.sh to enable Pinata."
fi

cat <<EOF

Campus Equipment Rental is running on Linux.

  Frontend : http://localhost:$FRONTEND_PORT
  Backend  : http://localhost:$BACKEND_PORT/api/health
  Anvil    : $RPC_URL  (chain ID 31337)
  Contract : $CONTRACT_ADDRESS
  Storage  : $STORAGE_MODE

MetaMask: add/select the "Anvil Local" network with RPC $RPC_URL,
chain ID 31337, currency symbol ETH.

Import a test account (public Anvil key, local only):
  0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266
  0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80

Press Ctrl+C to stop the services started by this script.
Logs: $LOG_DIR
EOF

if [ "${#PIDS[@]}" -gt 0 ]; then
    wait
fi
