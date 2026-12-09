# Campus Equipment Rental — Deployment & Integration Guide
## Member 1: Smart Contract Handover

This document carries the deployment details Member 2 and Member 3 need from the smart-contract side.

Repository: https://github.com/Ahnaf-Nafis/campus-equipment-rental  
Member 1 branch: `moumita-member1-smart-contract`  
Branch link: https://github.com/Ahnaf-Nafis/campus-equipment-rental/tree/moumita-member1-smart-contract

---

## 1. Sepolia Deployment — Shared Team Integration

This deployment supports Member 3's MetaMask + Ethers.js integration.

- **Network:** Sepolia
- **Chain ID:** `11155111`
- **RPC URL:** `https://ethereum-sepolia-rpc.publicnode.com`
- **Contract:** `CampusEquipmentRental`
- **Contract address:** `0xD333f8635b5B644ACbB4e4f7D7b79f239B66dDEA`
- **Coordinator address:** `0xb40306e69Dfe72be1df7de8bae32f2582b186A08`
- **Deployment block:** `12277508`
- **Deployment transaction:** `0xd5eb15404164d0464f2632a377187a9d3fcf6b7343070d0337a6cfbb241343ba`

Links:
- Contract on Etherscan: https://sepolia.etherscan.io/address/0xD333f8635b5B644ACbB4e4f7D7b79f239B66dDEA
- Deployment transaction: https://sepolia.etherscan.io/tx/0xd5eb15404164d0464f2632a377187a9d3fcf6b7343070d0337a6cfbb241343ba

### ABI location
`abi/CampusEquipmentRental.json`

GitHub file link:
https://github.com/Ahnaf-Nafis/campus-equipment-rental/blob/moumita-member1-smart-contract/abi/CampusEquipmentRental.json

### Deployment record
`deployments/sepolia.json`

GitHub file link:
https://github.com/Ahnaf-Nafis/campus-equipment-rental/blob/moumita-member1-smart-contract/deployments/sepolia.json

Member 3 connects MetaMask to Sepolia (chain ID `11155111`) and instantiates the contract with the contract address and ABI above.

---

## 2. Local Anvil Deployment — Member 1's Local Development

This deployment serves local testing on the computer where Anvil runs. It is not a shared public endpoint.

- **Network:** Anvil Local
- **Chain ID:** `31337`
- **RPC URL:** `http://127.0.0.1:8545`
- **Contract address:** `0x5FbDB2315678afecb367f032d93F642f64180aa3`
- **Coordinator address:** `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266`
- **Deployment transaction:** `0x5e09a4945fdeead6a98ea5598fbaaaa346054c521e9a9d11ff594435b08dc398`

Local deployment record:
`deployments/anvil-local.json`

A local Anvil node starts in a separate terminal with:

```bash
anvil
```

Anvil stays running while the local deployment is in use.

**Note:** `127.0.0.1` and `localhost` point to the same computer. Other team members cannot reach a local Anvil instance through this address from their own computers; Sepolia is the shared team integration path.

---

## 3. Smart Contract Files

The Member 1 branch contains:

- Solidity contract: `src/CampusEquipmentRental.sol`
- ABI: `abi/CampusEquipmentRental.json`
- Deployment script: `script/DeployCampusEquipmentRental.s.sol`
- Foundry tests: `test/CampusEquipmentRental.t.sol`
- Sepolia deployment details: `deployments/sepolia.json`
- Local Anvil deployment details: `deployments/anvil-local.json`

Branch:
https://github.com/Ahnaf-Nafis/campus-equipment-rental/tree/moumita-member1-smart-contract

---

## 4. Contract Interface Summary for Member 3

### Read functions
- `coordinator()`
- `getUserProfile(address)`
- `getListing(uint256)`
- `getBooking(uint256)`
- `getAllListings()`
- `getAllBookings()`
- `getListingCount()`
- `getBookingCount()`
- `getWithdrawableBalance(address)`

### Write functions
- `registerUser(string,string)`
- `createListing(uint256,uint256,string)`
- `bookListing(uint256,uint256,uint256)` — payable; `msg.value` must be rental fee + deposit
- `confirmPickup(uint256)`
- `cancelBooking(uint256)`
- `expireBooking(uint256)`
- `reportReturn(uint256,string)`
- `approveReturn(uint256)`
- `openDispute(uint256,string)`
- `resolveDispute(uint256,uint256)` — coordinator only
- `claimFunds()`

### Events
- `UserRegistered`
- `ListingCreated`
- `ListingStatusChanged`
- `BookingCreated`
- `BookingStatusChanged`
- `ReturnReported`
- `DisputeOpened`
- `DisputeResolved`
- `FundsCredited`
- `FundsWithdrawn`

---

## 5. For Member 2 (Frontend + IPFS)

The smart-contract information used by the frontend/Web3 integration:

- Sepolia contract address above
- ABI file above
- Contract's read/write function interface
- IPFS CID string fields used by the contract

The frontend uses Member 3's Web3 integration module to call the contract. IPFS uploads and pinning are handled by the frontend/IPFS part, and the contract stores CIDs.

---

## 6. Verification Status

- Foundry build: successful
- Foundry tests: 10 passed, 0 failed
- GitHub Actions CI: passed
- Sepolia deployment: successful
- Deployed contract bytecode: verified present on Sepolia
- Coordinator getter: checked and matches the coordinator wallet

This is a student project deployed to a testnet; it is not a production deployment or independently audited contract.

---

## 7. Security Reminder

This file contains public contract/network information only. Wallet private keys, seed phrases, keystore passwords, or other secrets are never placed in this file, the repository, or group chat.
