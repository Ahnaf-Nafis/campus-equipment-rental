// contract and network details from Member 1's deployment guide

export const CONTRACT_ADDRESS = '0xD333f8635b5B644ACbB4e4f7D7b79f239B66dDEA';

export const CHAIN_ID = 11155111;

export const CHAIN_ID_HEX = '0xaa36a7';

export const RPC_URL = 'https://ethereum-sepolia-rpc.publicnode.com';

export const ETHERSCAN_TX_URL = 'https://sepolia.etherscan.io/tx/';

export const IPFS_GATEWAY = 'https://gateway.pinata.cloud/ipfs/';

// the order here must match the enums in the solidity contract
export const LISTING_STATUS = ['Available', 'Unavailable'];

export const BOOKING_STATUS = [
    'Booked',
    'InUse',
    'ReturnReported',
    'Disputed',
    'Cancelled',
    'Expired',
    'Resolved'
];
