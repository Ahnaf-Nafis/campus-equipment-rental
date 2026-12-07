# Campus Equipment Rental - Member 3: Web3 Integration

CSE 446 project. This folder connects the frontend to the smart contract using MetaMask and Ethers.js.
It only has new files. Nothing from Member 1 (smart contract) or Member 2 (frontend + IPFS) was changed.

Network: Sepolia (chain ID `11155111`)
Contract: `0xD333f8635b5B644ACbB4e4f7D7b79f239B66dDEA`

## Files

| File | What it does |
|---|---|
| `config.js` | Contract address, chain ID, RPC URL, status names |
| `wallet.js` | MetaMask connection, switching to Sepolia, error messages |
| `readFunctions.js` | Reading listings, bookings, profiles and balances from the contract |
| `writeFunctions.js` | All the transactions (register, list, book, return, dispute, claim) |
| `blockchain.js` | One file the pages import from (it just exports the files above) |
| `equipmentService.js` | Joins on-chain data with IPFS metadata, works out which buttons a wallet can use |
| `CampusEquipmentRental.abi.json` | ABI from Member 1's branch |
| `package.json` | Only needs `ethers` |

## How Member 2 can use it

1. Copy this folder into `frontend/src/js/web3/`
2. In `frontend/` run `npm install ethers`
3. In `ui.js` add:

```js
import * as chain from './web3/blockchain.js';
import { loadListingsFromChain, buildEquipmentItem, getBookingActions } from './web3/equipmentService.js';
```

Then replace the "smart contract will be connected later" parts.

**Register** (the contract needs a non-empty avatar CID)
```js
await chain.connectWallet();

const result = await chain.registerUser(name, ipfsAvatarCID);
```

**Login** (the contract has no passwords, the wallet is the login)
```js
const address = await chain.connectWallet();

const profile = await chain.fetchProfile(address);

// profile.isRegistered, profile.name
```

**Create listing**
```js
await chain.connectWallet();

const result = await chain.createListing(fee, deposit, ipfsDetailsCID);
```

**Browse page** (instead of the hardcoded equipment list)
```js
const equipment = await loadListingsFromChain();

// each item has: listingId, owner, name, category, description, fee, deposit, status, image, listing
```

**Book equipment** (deadlines are unix timestamps in seconds, fee + deposit is paid automatically)
```js
const pickupDeadline = Math.floor(new Date(pickupInput.value).getTime() / 1000);

const returnDeadline = Math.floor(new Date(returnInput.value).getTime() / 1000);

const result = await chain.bookListing(item.listing, pickupDeadline, returnDeadline);
```

**Bookings page**
```js
const myAddress = await chain.connectWallet();

const coordinatorAddress = await chain.fetchCoordinator();

const allBookings = await chain.fetchBookings();

const actions = getBookingActions(booking, myAddress, coordinatorAddress);

// for example ['confirmPickup', 'cancelBooking'], only show those buttons
```

**Booking actions**
```js
chain.confirmPickup(bookingId)
chain.cancelBooking(bookingId)
chain.expireBooking(bookingId)
chain.reportReturn(bookingId, ipfsReturnCID)
chain.approveReturn(bookingId)
chain.openDispute(bookingId, ipfsEvidenceCID)
chain.resolveDispute(bookingId, ownerDepositAwardEth)
chain.claimFunds()
chain.fetchWithdrawableBalance(address)
```

Every write function opens MetaMask and returns `{ hash, receipt }`.
Put calls in `try` / `catch` and show `chain.friendlyError(error)` in the alert, it turns the
contract's error messages into normal text.

## Notes

- A dispute can only be opened once, together with the evidence file CID. The contract has no way to add evidence later, so the "Submit Evidence" page works as "Open Dispute".
- The rental fee is charged once per booking, not per day.
- The coordinator wallet cannot register, list or book equipment.
- Owner and borrower must be different wallets, so testing needs two MetaMask accounts with Sepolia ETH.
- Never put a private key or seed phrase in the repository.
