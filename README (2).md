# Campus Equipment Rental - Member 3: Web3 Integration

CSE 446 project. This folder contains the part that connects the frontend to the smart contract
using MetaMask and Ethers.js. It consists of new files only. No file from Member 1 (smart contract)
or Member 2 (frontend and IPFS) was changed.

Network: Sepolia (chain ID `11155111`)
Contract address: `0xD333f8635b5B644ACbB4e4f7D7b79f239B66dDEA`

## Files

| File | Description |
|---|---|
| `config.js` | Contract address, chain ID, RPC URL and status names |
| `wallet.js` | MetaMask connection, Sepolia network switch and error messages |
| `readFunctions.js` | Reading listings, bookings, profiles and balances from the contract |
| `writeFunctions.js` | All transactions: register, list, book, return, dispute and claim |
| `blockchain.js` | Single file that the pages import from; it exports the files above |
| `equipmentService.js` | Joins on-chain data with IPFS metadata and works out which actions a wallet can take on a booking |
| `CampusEquipmentRental.abi.json` | ABI taken from Member 1's branch |
| `package.json` | Lists `ethers` as the only dependency |

## How the pages can use it

The folder is meant to sit at `frontend/src/js/web3/`, with `ethers` installed in `frontend/`.
The pages then import from it:

```js
import * as chain from './web3/blockchain.js';
import { loadListingsFromChain, buildEquipmentItem, getBookingActions } from './web3/equipmentService.js';
```

Each place in the frontend that currently says the smart contract will be connected later has a matching function below.

### Register

The contract requires a non-empty avatar CID.

```js
await chain.connectWallet();

const result = await chain.registerUser(name, ipfsAvatarCID);
```

### Login

The contract has no passwords, so the connected wallet works as the login.

```js
const address = await chain.connectWallet();

const profile = await chain.fetchProfile(address);

// profile.isRegistered, profile.name
```

### Create listing

```js
await chain.connectWallet();

const result = await chain.createListing(fee, deposit, ipfsDetailsCID);
```

### Browse page

The list of equipment comes from the contract instead of a hardcoded array.

```js
const equipment = await loadListingsFromChain();

// each item has: listingId, owner, name, category, description, fee, deposit, status, image, listing
```

### Book equipment

Deadlines are unix timestamps in seconds. The rental fee plus the deposit is paid in the same transaction.

```js
const pickupDeadline = Math.floor(new Date(pickupInput.value).getTime() / 1000);

const returnDeadline = Math.floor(new Date(returnInput.value).getTime() / 1000);

const result = await chain.bookListing(item.listing, pickupDeadline, returnDeadline);
```

### Bookings page

`getBookingActions` returns the actions that the connected wallet is allowed to take on a booking, for example `['confirmPickup', 'cancelBooking']`.

```js
const myAddress = await chain.connectWallet();

const coordinatorAddress = await chain.fetchCoordinator();

const allBookings = await chain.fetchBookings();

const actions = getBookingActions(booking, myAddress, coordinatorAddress);
```

### Booking actions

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

Every write function opens MetaMask for confirmation and returns `{ hash, receipt }`.
`chain.friendlyError(error)` turns the contract's error messages into readable text for alerts.

## Notes

- A dispute is opened once, together with the evidence file CID. The contract has no function for adding evidence afterwards, so the "Submit Evidence" page corresponds to opening a dispute.
- The rental fee is charged once per booking, not per day.
- The coordinator wallet cannot register, list or book equipment.
- The owner and the borrower of a booking must be different wallets, so testing involves two MetaMask accounts with Sepolia ETH.
- Private keys and seed phrases are not part of the repository.
