import { BrowserProvider, JsonRpcProvider, Contract } from 'ethers';
import abi from './CampusEquipmentRental.abi.json';
import {
    CONTRACT_ADDRESS,
    CHAIN_ID,
    CHAIN_ID_HEX,
    RPC_URL,
    ETHERSCAN_TX_URL
} from './config.js';

let account = null;
let signer = null;
let readOnlyContract = null;
let listenersAdded = false;

export function hasWallet() {
    return typeof window !== 'undefined' && Boolean(window.ethereum);
}

export function getAccount() {
    return account;
}

export function shortAddress(address) {
    if (!address) {
        return '';
    }

    return address.slice(0, 6) + '...' + address.slice(-4);
}

export function sameAddress(firstAddress, secondAddress) {
    if (!firstAddress || !secondAddress) {
        return false;
    }

    return firstAddress.toLowerCase() === secondAddress.toLowerCase();
}

export function txUrl(hash) {
    return ETHERSCAN_TX_URL + hash;
}

async function switchToSepolia() {
    try {
        await window.ethereum.request({
            method: 'wallet_switchEthereumChain',
            params: [{ chainId: CHAIN_ID_HEX }]
        });
    } catch (error) {
        // 4902 means Sepolia is not added in MetaMask yet
        if (error.code === 4902) {
            await window.ethereum.request({
                method: 'wallet_addEthereumChain',
                params: [{
                    chainId: CHAIN_ID_HEX,
                    chainName: 'Sepolia',
                    nativeCurrency: { name: 'Sepolia ETH', symbol: 'ETH', decimals: 18 },
                    rpcUrls: [RPC_URL],
                    blockExplorerUrls: ['https://sepolia.etherscan.io']
                }]
            });
        } else {
            throw error;
        }
    }
}

export async function connectWallet() {
    if (!hasWallet()) {
        throw new Error('MetaMask was not found. Please install the MetaMask extension.');
    }

    await window.ethereum.request({ method: 'eth_requestAccounts' });

    await switchToSepolia();

    // provider is created after the network switch so it sees Sepolia
    const provider = new BrowserProvider(window.ethereum);

    signer = await provider.getSigner();

    account = await signer.getAddress();

    if (!listenersAdded) {
        listenersAdded = true;

        window.ethereum.on('accountsChanged', function () {
            window.location.reload();
        });

        window.ethereum.on('chainChanged', function () {
            window.location.reload();
        });
    }

    return account;
}

export async function getSignerContract() {
    if (!signer) {
        await connectWallet();
    }

    return new Contract(CONTRACT_ADDRESS, abi, signer);
}

export function getReadContract() {
    if (!readOnlyContract) {
        const provider = new JsonRpcProvider(RPC_URL, CHAIN_ID);

        readOnlyContract = new Contract(CONTRACT_ADDRESS, abi, provider);
    }

    return readOnlyContract;
}

export function friendlyError(error) {
    if (!error) {
        return 'Unknown error.';
    }

    if (error.code === 'ACTION_REJECTED' || error.code === 4001) {
        return 'You rejected the transaction in MetaMask.';
    }

    if (error.code === 'INSUFFICIENT_FUNDS') {
        return 'Your wallet does not have enough Sepolia ETH for this transaction.';
    }

    // the require(...) message from the smart contract
    if (error.reason) {
        return error.reason;
    }

    if (error.revert && error.revert.args && error.revert.args[0]) {
        return error.revert.args[0];
    }

    return error.shortMessage || error.message || 'Transaction failed.';
}

export async function sendTransaction(transactionPromise) {
    const transaction = await transactionPromise;

    const receipt = await transaction.wait();

    return {
        hash: transaction.hash,
        receipt: receipt
    };
}
