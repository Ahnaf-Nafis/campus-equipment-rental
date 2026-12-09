# Campus Equipment Rental — Demo Runbook

**Course:** CSE 446
**Project:** Decentralized equipment rental and escrow DApp for university clubs
**Repository:** https://github.com/Ahnaf-Nafis/campus-equipment-rental
**Branch to download:** `antik-member3`
**Document version:** 1.1

---

## How to use this document

- **PDF version.** `DEMO-RUNBOOK.html` opens in any browser → `Ctrl + P` →
  *Destination: Save as PDF*. Printing this Markdown file directly also works,
  but the HTML version is already formatted.
- **Google Docs version.** `DEMO-RUNBOOK.html` is uploaded to Google Drive
  (*New* → *File upload*), then right-clicked and opened with *Google Docs*.
  Tables and headings are preserved.
- **Plain copy-paste version.** The contents of `DEMO-RUNBOOK.md` paste into any
  editor or notes app.

---

## Contents

1. ZIP download
2. Prerequisites
3. App start
4. MetaMask setup
5. Rehearsal and clean reset
6. Live demo script (11 steps)
7. Troubleshooting during the demo
8. Demo-day checklist
9. Quick reference (URLs, accounts, contract)

---

## 1. ZIP download

The repository's **default branch is Nafis's branch**, the original submission,
and it **does not contain the runnable app**. The runnable app lives on the
`antik-member3` branch.

Direct link:

```
https://github.com/Ahnaf-Nafis/campus-equipment-rental/archive/refs/heads/antik-member3.zip
```

On GitHub, the branch dropdown (which shows
`main-Branch-Ahnaf-Nafis-21101230-Member-2`) is switched to **`antik-member3`**,
then **Code → Download ZIP** produces the archive.

The ZIP is extracted to a normal folder such as `C:\Demo\antik-member3`; nothing
runs from inside the ZIP preview window.

**Quick check:** the extracted folder contains `start-demo.cmd`, `start-demo.ps1`,
`backend`, `frontend`, and `src`.

---

## 2. Prerequisites

PowerShell reports the installed versions:

```powershell
node --version
npm --version
anvil --version
forge --version
```

| Requirement | Notes |
|---|---|
| Node.js 20.19+ or 22.12+ | Vite 8 needs it; the Node.js 22 LTS from https://nodejs.org is the safe choice |
| Foundry (`anvil`, `forge`) | https://book.getfoundry.sh/getting-started/installation |
| MetaMask | Browser extension (Chrome, Edge, Brave or Firefox) |
| Pinata account and JWT | Free account at https://app.pinata.cloud → *API Keys* → *New Key* with pinning permissions |
| Internet | npm packages and the Solidity compiler on the first run, plus `api.pinata.cloud` and `gateway.pinata.cloud` for uploads and images |

The Pinata JWT is the long line that starts with `eyJ`. The API Key and API
Secret shown next to it are different values and are not used.

When Foundry is installed but `anvil` is "not recognized", the launcher also
looks in `%USERPROFILE%\.foundry\bin\anvil.exe`, so the start still works.

---

## 3. App start

In the extracted folder, `start-demo.cmd` is double-clicked.

On the first run the launcher:

1. installs the backend and frontend dependencies,
2. starts Anvil on `http://127.0.0.1:8545`,
3. compiles and deploys the smart contract,
4. generates `frontend/.env.local` with the correct contract address and the
   Pinata gateway,
5. asks for the Pinata JWT with hidden input, checks it against Pinata, and
   saves it to the git-ignored `backend/.env`,
6. starts the upload backend on port 3000 and confirms
   `/api/health` reports `"storage":"pinata"` and `"pinataAuthenticated":true`,
7. starts the frontend on port 5173,
8. opens the browser automatically.

The key prompt appears once per PC. Later runs reuse the saved key and only ask
again when Pinata rejects it. Three paste attempts are allowed; the full key is
one line and ends with a signature segment.

Three windows appear:

| Window | What it is |
|---|---|
| Anvil | The local blockchain |
| Backend | The upload server (avatars, photos, return proof, evidence) |
| Frontend | The Vite dev server |

**All three windows stay open.** Closing the Anvil window wipes the local chain.

A "Windows protected your PC" prompt is cleared with **More info → Run anyway**.
The `.ps1` file is not double-clicked; `start-demo.cmd` is the entry point.

The app opens at:

```
http://127.0.0.1:5173
```

---

## 4. MetaMask setup

The local network is added with these values:

| Field | Value |
|---|---|
| Network name | Anvil Local |
| RPC URL | `http://127.0.0.1:8545` |
| Chain ID | `31337` |
| Currency symbol | ETH |

The three demo accounts are imported through MetaMask → account menu →
**Add account → Import account**:

| Role | Private key |
|---|---|
| Owner | `0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d` |
| Borrower | `0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a` |
| Coordinator | `0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80` |

Each account starts with 10,000 test ETH. These are the public Anvil development
keys — local use only, never used on a real network.

---

## 5. Rehearsal and clean reset

The full flow runs once on the presentation PC so the whole path is known to
work. The chain is then reset for the live demonstration:

1. The **Anvil**, **backend** and **frontend** windows are closed.
2. `start-demo.cmd` is double-clicked again.
3. A fresh chain starts, the contract is redeployed, and the app opens.

The app is then empty and ready for a demonstration from scratch.

---

## 6. Live demo script

The demo starts with the **Owner** account.

### Step 1 — The running app

`http://127.0.0.1:5173` is open and the homepage is visible. The line used with
it:

> "The frontend is a Vite app using Ethers.js v6. It reads listings directly from
> the smart contract and uploads images through the backend."

The three terminal windows (Anvil, backend, frontend) are pointed out.

### Step 2 — Owner registration

1. MetaMask selects **Owner**.
2. **Register** is opened.
3. Name: `Owner Demo`.
4. Avatar: any JPG or PNG.
5. **Register Wallet** is clicked and the MetaMask transaction is confirmed.
6. "Registration confirmed" appears.

Result: **My Dashboard**.

### Step 3 — Borrower registration

1. MetaMask switches to **Borrower**; the page reloads automatically.
2. **Register** is opened.
3. Name: `Borrower Demo`.
4. A different avatar is chosen.
5. **Register Wallet** is clicked and the transaction is confirmed.

### Step 4 — Owner creates a listing

1. MetaMask switches back to **Owner**.
2. **+ List Equipment** is opened.
3. The form is filled in with:

| Field | Value |
|---|---|
| Equipment Name | `Canon DSLR Camera` |
| Category | `Electronics` |
| Description | `DSLR available for campus events` |
| Condition | `Good` |
| Rental Fee | `0.05` |
| Security Deposit | `0.3` |
| Photo | any image |

4. **Create Listing** is clicked and the MetaMask transaction is confirmed.

Result: **My Dashboard → My Listings = 1**.

### Step 5 — Borrower books it

1. MetaMask switches to **Borrower**.
2. **Browse Equipment** is opened.
3. The camera is opened, then **View Details**.
4. The pickup deadline is set about **2 hours from now** and the return deadline
   **24 hours from now**.
5. **Book Equipment** is clicked.
6. MetaMask asks for **0.35 ETH** (0.05 fee + 0.3 deposit); the request is
   confirmed.

Result: the Booking Dashboard shows the status **Booked**, with
**Confirm Pickup** and **Cancel Booking** buttons.

### Step 6 — Pickup and return

As the **Borrower**:

1. **Confirm Pickup** is clicked; the status becomes **InUse**.
2. **Report Return** is opened.
3. Any image or PDF is uploaded as proof.
4. **Submit Return Report** is clicked; the status becomes **ReturnReported**.

### Step 7 — Owner approves the return

1. MetaMask switches to **Owner**.
2. **My Dashboard → Open Booking Dashboard** is opened.
3. **Approve Return** is clicked and the MetaMask transaction is confirmed.

Result: the status becomes **Resolved**.

### Step 8 — The money movement

1. As **Owner**, **Claim Funds** is clicked. The balance shows **0.049 ETH**
   (0.05 minus the 2% protocol fee).
2. As **Borrower**, **Claim Funds** is clicked. The **0.3 ETH** deposit is
   returned.
3. Both dashboard balances return to 0.

### Step 9 — Live event synchronization

1. The **Booking Dashboard** stays open in one tab.
2. The app is opened in a second tab.
3. A transaction is made from one tab (for example, the listing is booked again
   or an approval is submitted).
4. In the first tab, a toast appears and the dashboard refreshes by itself within
   a few seconds.

> "The frontend polls contract events over HTTP, so every open dashboard stays
> synchronized without a manual refresh."

### Step 10 — Dispute and coordinator resolution

1. The listing is booked again as the Borrower.
2. Pickup is confirmed, then the return is reported.
3. **Open Dispute** is clicked, evidence is uploaded, and the form is submitted.
4. MetaMask switches to **Coordinator**.
5. **Login** is used, not Register — the coordinator is not allowed to register.
6. **My Dashboard → Open Booking Dashboard** is opened.
7. **Resolve Dispute** is clicked.
8. `0` is entered to return the full deposit to the borrower, or `0.3` to award
   it to the owner.
9. The MetaMask transaction is confirmed; the status becomes **Resolved**.

### Step 11 — Optional technical proof

In a PowerShell window inside the project folder:

```powershell
forge test
```

**10 tests passed** appears. This proves the contract rules are covered by tests.

---

## 7. Troubleshooting during the demo

| Problem | Fix |
|---|---|
| The `antik-member3` ZIP has no `start-demo.cmd` | The main branch was downloaded; the `antik-member3` branch ZIP is the correct one. |
| `anvil` / `forge` not recognized | Foundry is installed, or the binaries are placed in `%USERPROFILE%\.foundry\bin`. |
| The launcher window shows an error | `.demo-logs\backend.log` or `.demo-logs\frontend.log` in the extracted folder holds the details. |
| Port 5173 is in use | The launcher picks the next free port automatically and opens it. |
| Port 8545 is used by another chain | The other blockchain tool is closed, then the launcher is rerun. |
| "This wallet is not registered yet" | That account is registered first, or a registered account is selected. |
| MetaMask says the site is not authorized | MetaMask → Connected Sites → the site is disconnected → the page is reloaded → the site is reconnected. |
| Images do not appear | The backend window was closed; `start-demo.cmd` restarts it. `http://127.0.0.1:3000/api/health` also shows whether Pinata login still works. |
| The launcher reports "Pinata rejected this key" | The key is wrong, expired, or has no pinning permission; a new key is created in Pinata → *API Keys*, and `start-demo.cmd` is rerun. |
| The launcher cannot reach `api.pinata.cloud` | The network blocks Pinata; a mobile hotspot is used, or `backend/.env` is filled with a valid `PINATA_JWT` before the demo. |
| The backend window closes immediately | `backend/.env` is missing or has the placeholder value; `start-demo.cmd` is rerun and the key is pasted again. |
| Everything is empty after a restart | Anvil restarted, so the chain was reset; `start-demo.cmd` is rerun and the accounts are registered again. |
| The app opens but stays blank | The frontend window and `.demo-logs\frontend.log` hold the details. |

---

## 8. Demo-day checklist

- [ ] The `antik-member3` ZIP is extracted, not run from inside the ZIP
- [ ] `start-demo.cmd` has been tested once on that PC
- [ ] The Pinata JWT is at hand (email draft or Pinata dashboard)
- [ ] Internet reaches `api.pinata.cloud` and `gateway.pinata.cloud`
- [ ] MetaMask is unlocked
- [ ] The Anvil Local network is added
- [ ] Owner, Borrower and Coordinator accounts are imported
- [ ] Three terminal windows are open
- [ ] The browser is at `http://127.0.0.1:5173`
- [ ] The full flow has been rehearsed
- [ ] The chain has been reset for a clean live start (optional)

The safest pattern is: **the flow runs once before the presentation, the three
windows stay open, then the flow is demonstrated live**. If anything goes wrong,
all three windows are closed and `start-demo.cmd` is double-clicked again — it
rebuilds and redeploys everything automatically.

---

## 9. Quick reference

| Item | Value |
|---|---|
| App | `http://127.0.0.1:5173` |
| Anvil RPC | `http://127.0.0.1:8545` |
| Chain ID | `31337` |
| Contract | `0x5FbDB2315678afecb367f032d93F642f64180aa3` |
| Backend health check | `http://127.0.0.1:3000/api/health` |
| Upload backend port | `3000` |
| Pinata gateway | `https://gateway.pinata.cloud/ipfs/` |

| Role | Private key |
|---|---|
| Owner | `0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d` |
| Borrower | `0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a` |
| Coordinator | `0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80` |

**Demo numbers:** rental fee `0.05` ETH, security deposit `0.3` ETH, booking total
`0.35` ETH. On settlement the owner receives `0.049` ETH, the protocol keeps
`0.001` ETH (2%), and the borrower's `0.3` ETH deposit is returned.

**Useful files**

| File | Purpose |
|---|---|
| `start-demo.cmd` | Double-click entry point for the whole demo |
| `start-demo.ps1` | The launcher script itself |
| `start-demo-pinata.ps1` | Pinata key prompt, validation and saving |
| `README.md` | Project overview, architecture, team |
| `src/CampusEquipmentRental.sol` | The escrow smart contract |
| `test/` | Foundry test suite (10 tests) |
