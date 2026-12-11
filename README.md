# Campus Equipment Rental Escrow

CSE 446 project. A decentralized equipment rental and escrow DApp for university clubs. A Solidity contract holds rental fees and security deposits in escrow, enforces the booking lifecycle, takes a 2% protocol fee and pays out by pull-payment (`claimFunds`). Avatars, equipment details/photos, return proofs and dispute evidence are pinned to IPFS through Pinata; only the CIDs are stored on-chain.

## Team

| Member | Name | Student ID | Contribution |
|---|---|---|---|
| 1 | Tasnim Rahman Moumita | 22301689 | Solidity contract, Foundry tests, deploy script, ABI, deployment records |
| 2 | Ahnaf Nafis | 21101230 | Vite UI pages, Express + Pinata upload backend, `ipfsHelper.js` |
| 3 | Antik Mahmud | 22299184 | MetaMask wiring (account/chain detection), Ethers.js v6 reads/writes, error handling, Claim Funds UI, live event sync, Linux launcher, integration testing, README |

## Architecture

```
Browser (Vite UI) --upload--> Express backend --> Pinata --> CID
      |                                                      |
      +-- Ethers v6 + MetaMask --> CampusEquipmentRental.sol (CIDs + escrow)
```

The Pinata JWT lives only in `backend/.env` (git-ignored); the browser never sees it.

## Run on Ubuntu (tested flow)

Requirements: Node.js 22, Foundry (`forge`, `anvil`, `cast`), git, curl, MetaMask in a browser.

```bash
sudo apt update && sudo apt install -y git curl build-essential
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt install -y nodejs
curl -L https://foundry.paradigm.xyz | bash && source ~/.bashrc && foundryup

chmod +x start-demo.sh stop-demo.sh set-pinata-key.sh
./set-pinata-key.sh      # paste your Pinata JWT once (saved to backend/.env, never committed)
./start-demo.sh          # starts Anvil, deploys, starts backend + frontend
```

Open **http://localhost:5173** (use `localhost`, not `127.0.0.1`). Stop with Ctrl+C, or `./stop-demo.sh`.

Manual equivalent of what `start-demo.sh` does:

```bash
anvil                                                    # terminal 1
forge install foundry-rs/forge-std --no-git              # once
forge script script/DeployCampusEquipmentRental.s.sol \
  --rpc-url http://127.0.0.1:8545 \
  --private-key 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80 \
  --broadcast                                            # terminal 2
cd backend  && npm ci && node server.js                  # terminal 3
cd frontend && npm ci && npm run dev                     # terminal 4
```

Run the contract tests with `forge test`.

## Pinata setup

1. https://app.pinata.cloud -> API Keys -> New Key (allow pinning) -> copy the **JWT**.
2. `./set-pinata-key.sh` and paste it (or create `backend/.env` from `backend/.env.example`).
3. Restart (`./stop-demo.sh`, `./start-demo.sh`). The launcher prints a warning if uploads are not going to Pinata.

## MetaMask setup (chain 31337)

- Network: name `Anvil Local`, RPC `http://127.0.0.1:8545`, chain ID `31337`, symbol `ETH` (the app also offers to add it).
- Import three Anvil test accounts with their public dev keys (local only, never use on a real network):
  - Account 1 (**Coordinator**, deployer): `0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80`
  - Account 2: `0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d`
  - Account 3: `0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdd1d0cd`
- If you restart Anvil, MetaMask may complain about nonces: Settings -> Advanced -> Clear activity tab data.

## Using the app / account switching

- **First time only:** click **Login -> Connect MetaMask**. MetaMask shows its connect pop-up once. Tick **all three accounts** (Account 1, 2, 3) and approve.
- **After that there are no more pop-ups.** Select any account in MetaMask, click **Login -> Connect MetaMask**, and the app reads the account that is selected right now and shows whether it is the Coordinator, a registered user, or needs to register. Logging out only clears the app session; the MetaMask connection stays.
- If you are already logged in, switching accounts in MetaMask updates the page live (role, buttons, balance) with no click and no refresh.
- If MetaMask is on an account that was never connected to this site, click **Choose accounts in MetaMask** on the login page and tick it.
- Role isolation: the Coordinator cannot register, list or book; it resolves disputes and collects the 2% fee.

## Contract summary

Roles: Coordinator (deployer), Owner (lists), Borrower (books). Booking: `msg.value == rentalFee + deposit` exactly. Pickup/cancel before `pickupDeadline`; expire at or after it. Return -> owner approves -> Coordinator gets 2% of fee, owner gets the rest, borrower gets the deposit. Disputes: either party after a return report; owner only after `returnDeadline` if never returned (then the full deposit goes to the owner). All payouts go to `withdrawableBalances` and are claimed with `claimFunds()`.

## Environment files

`backend/.env.example` (Pinata JWT, port) and `frontend/.env.example` (network overrides). Real secrets go only in `backend/.env`. `start-demo.sh` writes `frontend/.env.local` (git-ignored) with the deployed address.
