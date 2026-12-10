# Campus Equipment Rental Escrow

CSE 446 project. A decentralized equipment rental and escrow DApp for university
clubs. An Ethereum smart contract holds rental fees and security deposits in
escrow, enforces the booking lifecycle, takes a 2% protocol fee, and releases
funds through pull-payment. Equipment photos, avatars, return proofs and dispute
evidence pass through the upload backend, and only their content IDs are stored
on-chain.

The `ahnaf-linux` branch carries the assembled, runnable application: Member 1's
smart contract, Member 2's frontend and upload backend, and Member 3's Web3
integration.

## Branches

The repository keeps the member branches plus the assembled Linux submission:

| Branch | Contents |
|---|---|
| `main-Branch-Ahnaf-Nafis-21101230-Member-2` (default) | Member 2's original frontend/backend work, unchanged |
| `moumita-member1-smart-contract` | Member 1's original smart contract work, unchanged |
| `antik-member3` | Complete assembled app with the missing integration, fixes and run scripts |
| `ahnaf-linux` | `antik-member3` plus the native Linux launcher, offline storage fallback, guard/custom-error hardening and the full end-to-end test suite |

The full project runs from `ahnaf-linux` (or its ZIP). The member branches
preserve the original submissions exactly as they were handed in.

## Team

| Member | Name | Student ID | Role |
|---|---|---|---|
| 1 | Tasnim Rahman Moumita | 22301689 | Smart contract, Foundry tests, deploy script, ABI, deployments, CI |
| 2 | Ahnaf Nafis | 21101230 | Vite UI, Express upload backend, `ipfsHelper.js` |
| 3 | Antik Mahmud | 22299184 | MetaMask, Ethers.js v6 wrappers, event synchronization, UI integration |

## Architecture

```
Browser (Vite UI) ──upload──► Express backend ──► Pinata ──► CID
        │                                            │
        └──── Ethers.js v6 + MetaMask ──► CampusEquipmentRental.sol
                                              (CIDs + escrow)
        └──── HTTP event polling ────────► live chain notifications
```

- The settlement layer is `src/CampusEquipmentRental.sol` (Solidity ^0.8.20,
  Foundry).
- The storage layer is the Express backend. Uploads are pinned to Pinata when a
  JWT is configured, otherwise stored on local disk; only the returned content
  ID is stored on-chain, and the browser loads the file through the gateway or
  the backend.
- The Web3 layer lives in `frontend/src/js/web3/`.
- Live updates come from `frontend/src/js/web3/events.js`, which polls contract
  events over HTTP, refreshes open dashboards, and raises toast notifications.

## Running the app on Linux

This branch (`ahnaf-linux`) adds a native Linux launcher and an offline storage
fallback, so no PowerShell or `.cmd` files are needed.

### One-command start

```bash
./start-demo.sh
```

On first run the script:

- checks for Node.js and Foundry (and prints install hints if they are missing),
- runs `npm ci` in `backend/` and `frontend/` when `node_modules` is absent,
- starts Anvil on `http://127.0.0.1:8545`,
- deploys the contract and writes `frontend/.env.local`,
- creates `backend/.env` and starts the backend on port 3000,
- starts Vite on `http://localhost:5173`.

Press Ctrl+C to stop the services the script started. `KEEP_RUNNING=1
./start-demo.sh` leaves them running (for that case, stop them later with
`./stop-demo.sh`). Logs are written to `.demo-logs/`.

### Tooling without sudo (Ubuntu, x86_64 or arm64)

```bash
# Node.js 22 LTS (use the linux-arm64 build on ARM laptops)
curl -fsSL -o /tmp/node.tar.xz https://nodejs.org/dist/v22.24.0/node-v22.24.0-linux-x64.tar.xz
mkdir -p ~/.local/node && tar -xJf /tmp/node.tar.xz -C ~/.local/node --strip-components=1
export PATH="$HOME/.local/node/bin:$PATH"

# Foundry
curl -fsSL https://foundry.paradigm.xyz | bash
export PATH="$HOME/.foundry/bin:$PATH"
foundryup
```

Add those two `export PATH` lines to `~/.bashrc` to keep them across terminals.

### Storage without Pinata

If `PINATA_JWT` is empty or still the placeholder, the backend stores uploads in
`backend/storage/` (git-ignored) and serves them from `/api/file/<cid>`. Those
content IDs are prefixed with `local-`, and the frontend resolves them
automatically. Add a real `PINATA_JWT` to `backend/.env` to switch back to
Pinata/IPFS.

## Running the app on a new PC (Windows)

> The printable walkthrough lives in `DEMO-RUNBOOK.html` (open in a browser and
> print to PDF) and `DEMO-RUNBOOK.md`. `DEMO-RUNBOOK.pdf` is the ready-made PDF.

### Prerequisites

- Node.js 20.19+ or 22.12+ (`node` and `npm` on PATH); the Node.js 22 LTS is
  recommended
- [Foundry](https://book.getfoundry.sh/getting-started/installation) (`forge` and
  `anvil` on PATH, or installed in `%USERPROFILE%\.foundry\bin`)
- MetaMask browser extension
- A free [Pinata](https://app.pinata.cloud) account and its JWT for the API
  (Pinata → *API Keys* → *New Key*, with the `pinFileToIPFS` and
  `pinJSONToIPFS` permissions)
- Internet access to `api.pinata.cloud` and `gateway.pinata.cloud`

The JWT is the long line that starts with `eyJ`. The API Key and API Secret are
different values and are not used by the app.

### One-command start

1. The `antik-member3` branch is downloaded or cloned, and the folder is opened.
2. `start-demo.cmd` is double-clicked.
3. On the first run the launcher asks for the Pinata JWT. The paste is hidden,
   the key is checked against Pinata, and it is saved only in the local
   `backend/.env` file, which is git-ignored.

The launcher:

- checks Node.js and Foundry, and stops with a clear message when either is
  missing or too old,
- runs `npm ci` in `backend/` and `frontend/` on the first run,
- starts Anvil on `http://127.0.0.1:8545` when it is not already running,
- deploys the contract on a fresh chain (or reuses the running one),
- writes `frontend/.env.local` with the correct contract address and the Pinata
  gateway,
- validates or collects the Pinata key, then starts the backend on port 3000,
- confirms `/api/health` reports `"storage":"pinata"` and a working Pinata login,
- starts the frontend on port 5173 and opens it.

A saved and valid key is reused silently on later runs. An expired or rejected
key is prompted for again.

The launcher is safe to run more than once: an existing Anvil node, backend and
frontend are reused. The Anvil, backend and frontend windows stay open during the
presentation.

### Manual start

The same stack runs from four terminals:

```bash
# Terminal 1
anvil

# Terminal 2 (from the project root)
forge script script/DeployCampusEquipmentRental.s.sol \
  --rpc-url http://127.0.0.1:8545 \
  --private-key 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80 \
  --broadcast

# Terminal 3
cd backend
npm ci
# backend/.env holds PINATA_JWT=eyJ... and is created from .env.example
node server.js

# Terminal 4
cd frontend
npm ci
npm run dev
```

The app is served at `http://localhost:5173`. On a fresh Anvil chain the contract
deploys to:

```
0x5FbDB2315678afecb367f032d93F642f64180aa3
```

An address that differs is written to `frontend/.env.local` as
`VITE_ANVIL_CONTRACT_ADDRESS=...` (the launcher does this automatically).

## MetaMask setup

The local network uses these values:

| Field | Value |
|---|---|
| Network name | Anvil Local |
| RPC URL | `http://127.0.0.1:8545` |
| Chain ID | `31337` |
| Currency symbol | `ETH` |

The app can also add and switch the network automatically through MetaMask.

The public Anvil test accounts below are imported for local development only and
are never used on a real network:

| Role | Address | Private key |
|---|---|---|
| Coordinator | `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266` | `0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80` |
| Owner | `0x70997970C51812dc3A010C7d01b50e0d17dc79C8` | `0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d` |
| Borrower | `0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC` | `0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a` |

Each account starts with 10,000 test ETH.

## Demo walkthrough

1. **Owner registration.** The Owner account is selected in MetaMask, **Register**
   is opened, a name and an avatar image (JPG/PNG/WEBP) are entered, and the
   MetaMask transaction is confirmed.
2. **Borrower registration.** MetaMask switches to the Borrower account (the page
   reloads automatically), and a different name/avatar is registered.
3. **Listing creation.** As Owner, **+ List Equipment** is opened, the equipment
   details are filled in with a rental fee of `0.05` ETH and a deposit of `0.3`
   ETH, a photo is chosen, and the transaction is confirmed.
4. **Booking.** As Borrower, **Browse Equipment → View Details** is opened, a
   pickup deadline a few hours ahead and a later return deadline are chosen,
   **Book Equipment** is clicked, and `0.35` ETH is approved in MetaMask.
5. **Lifecycle.** As Borrower, **Confirm Pickup** is followed by **Report Return**
   with a proof image or PDF. As Owner, **My Dashboard → Open Booking Dashboard →
   Approve Return** resolves the booking.
6. **Funds.** The Owner withdrawable balance is `0.049` ETH (0.05 minus the 2%
   protocol fee), and the Borrower receives the `0.3` ETH deposit back. **Claim
   Funds** is used from each wallet.
7. **Live events.** A dashboard stays open in one tab while a transaction is
   submitted from another account. A toast appears and the dashboard reloads
   without a browser refresh.
8. **Dispute path (optional).** The listing is booked again, pickup is confirmed
   and a return is reported, then **Open Dispute** is clicked with evidence
   attached. MetaMask switches to the Coordinator account, **Login** is used (the
   coordinator needs no registration), the booking dashboard is opened, and
   **Resolve Dispute** is clicked.

## Configuration

`frontend/src/js/web3/config.js` selects the network from `VITE_NETWORK` (default
`anvil`) and reads overrides from `frontend/.env` or `frontend/.env.local`.

| Variable | Default |
|---|---|
| `VITE_NETWORK` | `anvil` |
| `VITE_ANVIL_RPC_URL` | `http://127.0.0.1:8545` |
| `VITE_ANVIL_CHAIN_ID` | `31337` |
| `VITE_ANVIL_CONTRACT_ADDRESS` | `0x5FbDB2315678afecb367f032d93F642f64180aa3` |
| `VITE_API_URL` | `http://localhost:3000/api` |
| `VITE_IPFS_GATEWAY` | `https://gateway.pinata.cloud/ipfs/` |
| `VITE_SEPOLIA_RPC_URL` | `https://ethereum-sepolia-rpc.publicnode.com` |
| `VITE_SEPOLIA_CHAIN_ID` | `11155111` |
| `VITE_SEPOLIA_CONTRACT_ADDRESS` | `0xD333f8635b5B644ACbB4e4f7D7b79f239B66dDEA` |
| `VITE_CONTRACT_ADDRESS` | overrides the selected network |
| `VITE_CHAIN_ID` | overrides the selected network |
| `VITE_RPC_URL` | overrides the selected network |

### Pinata storage (optional)

With a real `PINATA_JWT` in `backend/.env` (copied from
`backend/.env.example`), all uploads are pinned to Pinata. On Windows,
`start-demo.cmd` writes this file after validating the pasted key.

When the key is missing or still the placeholder, the backend starts in local
storage mode instead: uploads are written to `backend/storage/` (git-ignored)
and served from `/api/file/<cid>` with `local-` CIDs. This lets the app run
fully offline on Linux.

`GET /api/health` confirms the storage mode:

```json
{ "success": true, "storage": "pinata", "pinataAuthenticated": true }
```

```json
{ "success": true, "storage": "local", "pinataAuthenticated": false }
```

The CID returned by Pinata is what the contract stores, and the browser loads it
from `https://gateway.pinata.cloud/ipfs/<cid>`. Nothing is written to local disk.

## Smart contract rules

- Coordinator: deployer, resolves disputes, collects fees. The coordinator cannot
  register, list or book.
- Owner: registered user who lists equipment and receives net rental fees.
- Borrower: registered user who books equipment and locks ETH. An owner cannot
  book their own listing.

```
Listing:  Available ⇄ Unavailable

Booking:  Booked ──confirmPickup──► InUse ──reportReturn──► ReturnReported ──approveReturn──► Resolved
            │                         │                          │
            ├─cancelBooking─► Cancelled        (owner, after returnDeadline)   openDispute (either party)
            └─expireBooking─► Expired                   └──────► Disputed ◄──────────┘
                                                                     │ resolveDispute (coordinator)
                                                                     ▼
                                                                  Resolved
```

- `bookListing` requires `msg.value == rentalFee + deposit` exactly.
- The rental fee is charged once per booking, not per day.
- A dispute is opened once, together with an evidence CID. The contract has no
  later "add evidence" call.
- `claimFunds()` is pull-payment: balances are credited first and claimed
  manually.
- Guards combine two modifiers (`onlyCoordinator`, `onlyRegisteredUser`) with
  custom errors (`NotCoordinator`, `CoordinatorCannotBeUser`, `AlreadyRegistered`,
  `NotRegisteredUser`, `IncorrectPayment`) and descriptive revert strings. The
  frontend decodes both forms into readable messages.

## Tests

`forge-std` is vendored under `lib/forge-std`, so no submodule setup is needed.

```bash
forge build --sizes
forge test -vvv
```

All 19 contract tests pass: the 10 lifecycle/settlement paths plus 9 guard tests
that prove the exact-payment revert and the unauthorized-call rejections
(wrong payment amount, owner booking own listing, double booking, and non-owner /
non-borrower / non-coordinator actions).

## Troubleshooting

- **Port 8545 in use by a non-Anvil chain.** The other chain is stopped, or the
  RPC port is changed and `frontend/.env.local` is updated.
- **Port 5173 in use.** Vite picks 5174; the backend accepts any localhost port,
  and the URL printed by Vite is used.
- **"This wallet is not registered yet."** That MetaMask account is registered
  first. The Coordinator is the only wallet that skips registration.
- **"MetaMask has not authorized this site."** MetaMask → Connected Sites →
  `localhost:5173` is disconnected, then the page is reloaded and reconnected.
- **Images do not load.** The backend runs and
  `http://localhost:3000/api/health` shows `"storage":"pinata"` and
  `"pinataAuthenticated":true`. The same check fails when the key is wrong, has
  no pinning permission, or the PC cannot reach `api.pinata.cloud`.
- **Uploads land in `backend/storage/` instead of Pinata.** `PINATA_JWT` is
  empty or still the placeholder; this is the expected offline mode. Add a real
  key to `backend/.env` to use Pinata/IPFS.
- **"Pinata rejected this key" in the launcher.** The key is wrong, expired, or
  lacks the pinning permissions; a new key is created in Pinata → *API Keys*.
- **The launcher cannot reach Pinata.** The lab network blocks
  `api.pinata.cloud`; a mobile hotspot or the campus proxy settings are used, or
  a key is prefilled into `backend/.env` before the demo.
- **An Anvil restart leaves everything empty.** A restart wipes local chain
  state. `start-demo.cmd` is rerun, the contract is redeployed, and the wallets
  are registered again.
- **A fresh PC cannot find `forge`/`anvil`.** Foundry is installed from
  https://book.getfoundry.sh/getting-started/installation and the terminal is
  reopened, or the binaries are placed in `%USERPROFILE%\.foundry\bin`.

No private keys, seed phrases or Pinata JWTs are committed. The Anvil keys above
are public local test keys.
