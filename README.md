# Campus Equipment Rental Escrow

CSE 446 project. A decentralized equipment rental and escrow DApp for university
clubs. An Ethereum smart contract holds rental fees and security deposits in
escrow, enforces the booking lifecycle, takes a 2% protocol fee, and releases
funds by pull-payment. Equipment photos, avatars, return proofs and dispute
evidence are pinned to IPFS through Pinata; only their CIDs are stored on-chain.

This folder is the assembled application: Member 1's smart contract, Member 2's
frontend and IPFS backend, and Member 3's Web3 integration in one runnable tree.

## Team

| Member | Name | Student ID | Role |
|---|---|---|---|
| 1 | Tasnim Rahman Moumita | 22301689 | Smart contract, Foundry tests, deploy script, ABI, deployments, CI |
| 2 | Ahnaf Nafis | 21101230 | Vite UI, Express + Pinata upload backend, `ipfsHelper.js` |
| 3 | Antik Mahmud | 22299184 | MetaMask, Ethers.js v6 wrappers, event synchronization, UI integration |

## Architecture

```
Browser (Vite UI) ──upload──► Express backend ──► Pinata ──► CID
        │                                                      │
        └──── Ethers.js v6 + MetaMask ──► CampusEquipmentRental.sol
                                              (CIDs + escrow)
        └──── HTTP event polling ────────► live chain notifications
```

- Settlement layer: `src/CampusEquipmentRental.sol` (Solidity ^0.8.20, Foundry).
- Storage layer: Pinata through a backend proxy, so the JWT never reaches the browser.
- Web3 layer: `frontend/src/js/web3/`.
- Live updates: `frontend/src/js/web3/events.js` polls contract events over HTTP
  and refreshes open dashboards plus shows toast notifications.

## Folder layout

```
.
├── src/                      CampusEquipmentRental.sol
├── test/                     Foundry tests
├── script/                   Deploy script
├── abi/                      CampusEquipmentRental.json
├── deployments/              Anvil and Sepolia deployment records
├── lib/forge-std/            Vendored Foundry test/script library
├── foundry.toml
├── .github/workflows/test.yml
├── GUIDELINE DOC/            Member 1 handover notes
├── backend/                  Express + Pinata upload API
└── frontend/
    ├── .env.example
    └── src/js/
        ├── app.js            Bootstrap + event subscription
        ├── session.js        Wallet/profile cache
        ├── notifications.js  Event toasts
        ├── ui.js             All pages wired to the contract
        ├── ipfsHelper.js
        └── web3/
            ├── config.js             Anvil default, Sepolia optional
            ├── wallet.js             MetaMask + Ethers.js helpers
            ├── readFunctions.js      Contract reads
            ├── writeFunctions.js     Contract writes
            ├── blockchain.js         Barrel export
            ├── events.js             Live event sync
            ├── equipmentService.js   On-chain + IPFS join, booking actions
            └── CampusEquipmentRental.abi.json
```

## Prerequisites

- Node.js 18+
- [Foundry](https://book.getfoundry.sh/) (`forge`, `anvil`, `cast`)
- MetaMask
- A Pinata account and JWT

## Quick start (Anvil, default)

### 1. Build and test the contract

`forge-std` is vendored under `lib/forge-std`, so no extra dependency step is
required.

```bash
forge build --sizes
forge test -vvv
```

### 2. Start Anvil

```bash
anvil
```

Keep it running. Default RPC: `http://127.0.0.1:8545`, chain ID `31337`.

### 3. Deploy the contract

Anvil account #0 becomes the coordinator. Its well-known local test key is used
only for local development:

```bash
export PRIVATE_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80

forge script script/DeployCampusEquipmentRental.s.sol \
  --rpc-url http://127.0.0.1:8545 \
  --private-key $PRIVATE_KEY \
  --broadcast
```

On a fresh Anvil node this deploys to the deterministic address:

```
0x5FbDB2315678afecb367f032d93F642f64180aa3
```

If your address differs, set `VITE_ANVIL_CONTRACT_ADDRESS` in `frontend/.env`.

### 4. Import Anvil accounts into MetaMask

Add a MetaMask network:

| Field | Value |
|---|---|
| Network name | Anvil Local |
| RPC URL | `http://127.0.0.1:8545` |
| Chain ID | `31337` |
| Currency symbol | `ETH` |

Import at least three Anvil accounts:

| Role | Address | Private key (local only) |
|---|---|---|
| Coordinator | `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266` | `0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80` |
| Owner | `0x70997970C51812dc3A010C7d01b50e0d17dc79C8` | `0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d` |
| Borrower | `0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC` | `0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a` |

These are public Anvil test keys. Never use them on a real network.

### 5. Start the Pinata backend

```bash
cd backend
cp .env.example .env        # set PINATA_JWT
npm install
node server.js              # http://localhost:3000
```

### 6. Start the frontend

```bash
cd frontend
cp .env.example .env        # optional; Anvil values are already the defaults
npm install
npm run dev                 # http://localhost:5173
```

Open `http://localhost:5173`, connect MetaMask, and register with a name and an
avatar image.

## Configuration

`frontend/src/js/web3/config.js` selects the network from `VITE_NETWORK`
(default `anvil`) and reads overrides from `frontend/.env`.

| Variable | Default |
|---|---|
| `VITE_NETWORK` | `anvil` |
| `VITE_ANVIL_RPC_URL` | `http://127.0.0.1:8545` |
| `VITE_ANVIL_CHAIN_ID` | `31337` |
| `VITE_ANVIL_CONTRACT_ADDRESS` | `0x5FbDB2315678afecb367f032d93F642f64180aa3` |
| `VITE_SEPOLIA_RPC_URL` | `https://ethereum-sepolia-rpc.publicnode.com` |
| `VITE_SEPOLIA_CHAIN_ID` | `11155111` |
| `VITE_SEPOLIA_CONTRACT_ADDRESS` | `0xD333f8635b5B644ACbB4e4f7D7b79f239B66dDEA` |
| `VITE_CONTRACT_ADDRESS` | overrides the selected network |
| `VITE_CHAIN_ID` | overrides the selected network |
| `VITE_RPC_URL` | overrides the selected network |

### Optional: Sepolia

```env
VITE_NETWORK=sepolia
```

The committed Sepolia deployment is:

| Network | Chain ID | Contract | Coordinator |
|---|---|---|---|
| Sepolia | `11155111` | `0xD333f8635b5B644ACbB4e4f7D7b79f239B66dDEA` | `0xb40306e69Dfe72be1df7De8baE32f2582b186A08` |

## Smart contract rules

- Coordinator: deployer, resolves disputes, collects fees. Cannot register, list or book.
- Owner: registered user who lists equipment and receives net rental fees.
- Borrower: registered user who books equipment and locks ETH. An owner cannot book their own listing.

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
- `claimFunds()` is pull-payment: balances are credited first and claimed manually.

## End-to-end verification checklist

Use the Owner and Borrower wallets (not the coordinator):

1. Register both wallets with a name and avatar.
2. As Owner, create a listing with a photo, rental fee and deposit.
3. As Borrower, open the listing, choose pickup and return deadlines, and book.
4. As Borrower, confirm pickup before the pickup deadline.
5. As Borrower, report the return with a proof file.
6. As Owner, approve the return.
7. Open the dashboard and claim the credited balance with each wallet.
8. Dispute path: create another booking, confirm pickup, and as Owner open a
   dispute after the return deadline, or as either party after a return is reported.
   Resolve it with the coordinator wallet.
9. Live event check: keep one browser tab on the dashboard and send a transaction
   from another MetaMask account. The dashboard should refresh and a toast should
   appear without a manual page reload.

## Notes and troubleshooting

- `forge`/`anvil` are not bundled; install Foundry before running contract tests.
- `lib/forge-std` is vendored, so `forge build` and `forge test` work without
  initializing a submodule.
- If MetaMask cannot switch to Anvil, add the network manually with the values
  above. The app will also try `wallet_addEthereumChain`.
- If the contract address differs after redeploying, update
  `VITE_ANVIL_CONTRACT_ADDRESS`.
- IPFS metadata failures are non-fatal: listings still show on-chain fee,
  deposit and status, using a fallback name.
- Event synchronization uses HTTP polling (about every 4 seconds by ethers.js).
- The backend only allows `http://localhost:5173` by CORS. Change `server.js` if
  you use a different dev port.
- No private keys, seed phrases or Pinata JWTs are committed. The Anvil keys
  above are public local test keys.
