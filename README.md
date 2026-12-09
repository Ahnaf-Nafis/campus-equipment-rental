
# Campus Equipment Rental Escrow

CSE 446 project. A decentralized equipment rental and escrow DApp for university clubs. An Ethereum smart contract holds rental fees and security deposits in escrow, enforces the booking lifecycle, takes a 2% protocol fee, and releases funds by pull-payment. Heavy files (avatars, equipment photos and details, return proofs, dispute evidence) are pinned to IPFS through Pinata; only their CIDs are stored on-chain.

## Team

| Member | Name | Student ID | Role | Contribution |
|---|---|---|---|---|
| 1 | Tasnim Rahman Moumita | 22301689 | Smart Contract Builder | Solidity contract, Foundry tests, deploy script, ABI, deployment records, CI, integration guide |
| 2 | Ahnaf Nafis | 21101230 | Frontend & IPFS Developer | Vite UI (register, login, browse with filter/sort, listing, dashboards, return and dispute pages), Express + Pinata upload backend, `ipfsHelper.js` |
| 3 | `Antik Mahmud` | `22299184` | Web3 & Event Integrator | MetaMask connection, Ethers.js v6 read/write wrappers, error handling (`web3/` files on the `antik-member3-web3-integration` branch) |

## Architecture

```
Browser (Vite UI) ──upload──► Express backend ──► Pinata ──► CID
        │                                                      │
        └──── Ethers.js v6 + MetaMask ──► CampusEquipmentRental.sol (CIDs + escrow)
```

- **Settlement layer:** `CampusEquipmentRental.sol` (Solidity ^0.8.20, Foundry).
- **Storage layer:** Pinata via a backend proxy, so the Pinata JWT never reaches the browser. Images render through `https://gateway.pinata.cloud/ipfs/<CID>`.

## Branches

| Branch | Owner | Contents |
|---|---|---|
| `moumita-member1-smart-contract` | Member 1 | `src/`, `test/`, `script/`, `abi/`, `deployments/`, `foundry.toml`, `.github/workflows/test.yml`, `GUIDELINE DOC/` |
| `main-Branch-Ahnaf-Nafis-21101230-Member-2` (default) | Member 2 | `frontend/`, `backend/` |
| `antik-member3-web3-integration` | Member 3 | Same `frontend/` and `backend/`, plus root-level `config.js`, `wallet.js`, `readFunctions.js`, `writeFunctions.js`, `blockchain.js`, `CampusEquipmentRental.abi.json`, `package.json` |

## Smart Contract

**Roles**
- **Coordinator:** the deployer. Resolves disputes and collects fees. Cannot register, list or book.
- **Owner:** registered user who lists equipment and receives net rental fees.
- **Borrower:** registered user who books equipment and locks ETH. An owner cannot book their own listing.

**State machine**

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

**Rules**
- `bookListing` requires `msg.value == rentalFee + deposit` exactly, `pickupDeadline > now`, `returnDeadline > pickupDeadline`, and an `Available` listing.
- `confirmPickup` / `cancelBooking`: borrower only, while `Booked` and before `pickupDeadline`. `expireBooking`: owner or borrower, at or after `pickupDeadline`. Cancel and expiry credit `rentalFee + deposit` to the borrower and reset the listing to `Available`.
- `reportReturn`: borrower only, while `InUse` (late returns allowed until a dispute is opened).
- `openDispute`: either party while `ReturnReported`; owner only while `InUse` after `returnDeadline`.
- `resolveDispute(bookingId, ownerDepositAward)`: coordinator only. If a return was reported, `0 <= award <= deposit`; if not, `award == deposit`. The listing resets to `Available` only if a return was reported.
- `claimFunds()`: pull-payment. Balance is zeroed before the ETH transfer.

**Fee math** (`fee = rentalFee * 2 / 100`)

| | Coordinator | Owner | Borrower |
|---|---|---|---|
| Approve return | `fee` | `rentalFee - fee` | `deposit` |
| Resolve dispute | `fee` | `rentalFee - fee + award` | `deposit - award` |

Example: `rentalFee = 0.02 ETH`, `deposit = 0.08 ETH` → Coordinator 0.0004, Owner 0.0196, Borrower 0.08 ETH.

**Interface**
- Write: `registerUser`, `createListing`, `bookListing` (payable), `confirmPickup`, `cancelBooking`, `expireBooking`, `reportReturn`, `approveReturn`, `openDispute`, `resolveDispute`, `claimFunds`
- Read: `coordinator`, `getUserProfile`, `getListing`, `getBooking`, `getAllListings`, `getAllBookings`, `getListingCount`, `getBookingCount`, `getWithdrawableBalance`
- Events: `UserRegistered`, `ListingCreated`, `ListingStatusChanged`, `BookingCreated`, `BookingStatusChanged`, `ReturnReported`, `DisputeOpened`, `DisputeResolved`, `FundsCredited`, `FundsWithdrawn`

## Setup

**Prerequisites:** [Foundry](https://book.getfoundry.sh/), Node.js 18+, MetaMask, a Pinata account (JWT).

### 1. Contract (branch `moumita-member1-smart-contract`)

```bash
git checkout moumita-member1-smart-contract
git submodule update --init --recursive   # installs lib/forge-std
forge build --sizes
forge test -vvv                            # 10 tests
```

Run a local node in a separate terminal:

```bash
anvil                                      # http://127.0.0.1:8545, Chain ID 31337
```

Deploy (Anvil account #0 becomes the Coordinator):

```bash
export PRIVATE_KEY=<anvil-account-0-private-key>
forge script script/DeployCampusEquipmentRental.s.sol \
  --rpc-url http://127.0.0.1:8545 --private-key $PRIVATE_KEY --broadcast
```

The ABI is at `abi/CampusEquipmentRental.json`.

### 2. MetaMask (local network)

| Field | Value |
|---|---|
| Network name | Anvil Local |
| RPC URL | `http://127.0.0.1:8545` |
| Chain ID | `31337` |
| Currency symbol | `ETH` |

Import at least 3 Anvil accounts: #0 = Coordinator, #1 = Owner, #2 = Borrower.

### 3. Pinata backend (`backend/`)

```bash
cd backend
cp .env.example .env        # set PINATA_JWT (PORT defaults to 3000)
npm install
node server.js              # http://localhost:3000
```

Endpoints: `GET /api/health`, `POST /api/upload` (file field `file`; JPG, PNG, WEBP, PDF; max 10 MB), `POST /api/upload-json`. Each returns `{ success, cid }`. CORS allows `http://localhost:5173` only.

### 4. Frontend (`frontend/`)

```bash
cd frontend
npm install
npm install ethers          # needed once the web3 module is wired in
npm run dev                 # http://localhost:5173
```

### 5. Web3 module (Member 3 branch)

Copy the root-level web3 files into `frontend/src/js/web3/` and import from `blockchain.js`:

```js
import * as chain from './web3/blockchain.js';
await chain.connectWallet();
await chain.registerUser(name, avatarCID);
```

Edit `config.js` for the target network: `CONTRACT_ADDRESS`, `CHAIN_ID`, `CHAIN_ID_HEX`, `RPC_URL`. The committed values target Sepolia.

## Deployments

| Network | Chain ID | Contract address | Coordinator |
|---|---|---|---|
| Anvil Local | 31337 | `0x5FbDB2315678afecb367f032d93F642f64180aa3` | `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266` |
| Sepolia | 11155111 | `0xD333f8635b5B644ACbB4e4f7D7b79f239B66dDEA` | `0xb40306e69Dfe72be1df7De8baE32f2582b186A08` |

Records: `deployments/anvil-local.json`, `deployments/sepolia.json`. Anvil addresses are only valid for a fresh node on the same machine.

## Environment Variables

`backend/.env` (never committed; `.env` is git-ignored):

```
PINATA_JWT=your_pinata_jwt_here
PORT=3000
```


## Security Notes

- No private keys, seed phrases or JWTs are committed; use `.env.example` only.
- Student project, not independently audited.
