#!/usr/bin/env bash
# One-time Ubuntu setup for Campus Equipment Rental Escrow.
# Run from the project folder:  bash setup-ubuntu.sh
set -e

echo "==> [1/4] Installing basic tools (asks for your Ubuntu password)"
sudo apt update
sudo apt install -y git curl build-essential unzip

echo "==> [2/4] Installing Node.js 22 (if needed)"
NODE_MAJOR=0
if command -v node >/dev/null 2>&1; then
    NODE_MAJOR="$(node -v | cut -d. -f1 | tr -d v)"
fi
if [ "$NODE_MAJOR" -lt 22 ]; then
    curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
    sudo apt install -y nodejs
else
    echo "Node.js $(node -v) is already installed."
fi

echo "==> [3/4] Installing Foundry (forge, anvil, cast) (if needed)"
export PATH="$PATH:$HOME/.foundry/bin"
if ! command -v forge >/dev/null 2>&1 || ! command -v anvil >/dev/null 2>&1; then
    curl -L https://foundry.paradigm.xyz | bash
    export PATH="$PATH:$HOME/.foundry/bin"
    foundryup
else
    echo "Foundry is already installed."
fi

echo "==> [4/4] Making the project scripts runnable"
chmod +x start-demo.sh stop-demo.sh set-pinata-key.sh 2>/dev/null || true

echo
echo "==> Installed versions:"
echo "node:  $(node -v)"
echo "npm:   $(npm -v)"
echo "git:   $(git --version)"
echo "forge: $(forge --version | head -n 1)"
echo "anvil: $(anvil --version | head -n 1)"
echo
echo "DONE. Close this terminal and open a NEW one, then run:"
echo "  cd ~/campus-equipment-rental"
echo "  ./set-pinata-key.sh"
echo "  ./start-demo.sh"
