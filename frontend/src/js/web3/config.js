const env = import.meta.env || {};

const anvilDefaults = {
    key: 'anvil',
    name: 'Anvil Local',
    chainId: 31337,
    rpcUrl: 'http://127.0.0.1:8545',
    contractAddress: '0x5FbDB2315678afecb367f032d93F642f64180aa3',
    explorerUrl: '',
    txUrl: '',
    nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }
};

const sepoliaDefaults = {
    key: 'sepolia',
    name: 'Sepolia',
    chainId: 11155111,
    rpcUrl: 'https://ethereum-sepolia-rpc.publicnode.com',
    contractAddress: '0xD333f8635b5B644ACbB4e4f7D7b79f239B66dDEA',
    explorerUrl: 'https://sepolia.etherscan.io',
    txUrl: 'https://sepolia.etherscan.io/tx/',
    nativeCurrency: { name: 'Sepolia ETH', symbol: 'ETH', decimals: 18 }
};

function withEnvOverrides(defaults, prefix) {
    const chainId = Number(env[prefix + '_CHAIN_ID'] || defaults.chainId);

    return Object.assign({}, defaults, {
        chainId: chainId,
        chainIdHex: '0x' + chainId.toString(16),
        rpcUrl: env[prefix + '_RPC_URL'] || defaults.rpcUrl,
        contractAddress: env[prefix + '_CONTRACT_ADDRESS'] || defaults.contractAddress
    });
}

export const NETWORKS = {
    anvil: withEnvOverrides(anvilDefaults, 'VITE_ANVIL'),
    sepolia: withEnvOverrides(sepoliaDefaults, 'VITE_SEPOLIA')
};

const requestedNetwork = String(env.VITE_NETWORK || 'anvil').toLowerCase();

export const NETWORK = NETWORKS[requestedNetwork] || NETWORKS.anvil;

export const CONTRACT_ADDRESS = env.VITE_CONTRACT_ADDRESS || NETWORK.contractAddress;

export const CHAIN_ID = Number(env.VITE_CHAIN_ID || NETWORK.chainId);

export const CHAIN_ID_HEX = env.VITE_CHAIN_ID_HEX || ('0x' + Number(CHAIN_ID).toString(16));

export const RPC_URL = env.VITE_RPC_URL || NETWORK.rpcUrl;

export const NETWORK_NAME = NETWORK.name;

export const ETHERSCAN_TX_URL = NETWORK.txUrl;

export const EXPLORER_URL = NETWORK.explorerUrl;

// Local Anvil runs use the upload backend as the content gateway. Pinata is
// only needed when a real Pinata JWT is configured for the backend.
const defaultIpfsGateway = requestedNetwork === 'anvil'
    ? 'http://localhost:3000/uploads/'
    : 'https://gateway.pinata.cloud/ipfs/';

export const IPFS_GATEWAY = env.VITE_IPFS_GATEWAY || defaultIpfsGateway;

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
