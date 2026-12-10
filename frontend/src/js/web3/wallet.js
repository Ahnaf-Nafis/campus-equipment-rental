import { BrowserProvider, JsonRpcProvider, Contract, Interface, formatEther } from 'ethers';
import abi from './CampusEquipmentRental.abi.json';
import { clearSession } from '../session.js';
import {
    CONTRACT_ADDRESS,
    CHAIN_ID,
    CHAIN_ID_HEX,
    RPC_URL,
    NETWORK,
    NETWORK_NAME,
    ETHERSCAN_TX_URL,
    EXPLORER_URL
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
    if (!ETHERSCAN_TX_URL || !hash) {
        return '';
    }

    return ETHERSCAN_TX_URL + hash;
}

export function explorerAddressUrl(address) {
    if (!EXPLORER_URL || !address) {
        return '';
    }

    return EXPLORER_URL + '/address/' + address;
}

function networkParams() {
    const params = {
        chainId: CHAIN_ID_HEX,
        chainName: NETWORK_NAME,
        nativeCurrency: NETWORK.nativeCurrency,
        rpcUrls: [RPC_URL]
    };

    if (EXPLORER_URL) {
        params.blockExplorerUrls = [EXPLORER_URL];
    }

    return params;
}

async function switchToConfiguredNetwork() {
    try {
        await window.ethereum.request({
            method: 'wallet_switchEthereumChain',
            params: [{ chainId: CHAIN_ID_HEX }]
        });
    } catch (error) {
        if (error.code === 4902) {
            await window.ethereum.request({
                method: 'wallet_addEthereumChain',
                params: [networkParams()]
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

    const requestedAccounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
    const requestedAccount = Array.isArray(requestedAccounts) ? requestedAccounts[0] : null;

    await switchToConfiguredNetwork();

    const provider = new BrowserProvider(window.ethereum);

    // Pass the account MetaMask just returned explicitly. Calling getSigner()
    // with no argument resolves to eth_accounts[0], which can stay pinned to
    // the first authorized account after the user switches in MetaMask.
    signer = await provider.getSigner(requestedAccount || undefined);

    account = await signer.getAddress();

    if (!listenersAdded) {
        listenersAdded = true;

        window.ethereum.on('accountsChanged', function (accounts) {
            const nextAccount = Array.isArray(accounts) ? accounts[0] : null;

            // A different MetaMask account is now selected: drop the cached
            // profile so the UI does not keep showing the previous account.
            if (!nextAccount || !sameAddress(nextAccount, account)) {
                account = null;
                signer = null;
                clearSession();
            }

            window.location.reload();
        });

        window.ethereum.on('chainChanged', function () {
            window.location.reload();
        });
    }

    return account;
}

// Actually disconnect from the dapp. Clearing the app session alone leaves the
// site authorized in MetaMask, so the next eth_requestAccounts call returns the
// originally connected account even after the user selects a different one.
export async function disconnectWallet() {
    if (!hasWallet()) {
        return;
    }

    try {
        await window.ethereum.request({
            method: 'wallet_revokePermissions',
            params: [{ eth_accounts: {} }]
        });
    } catch (error) {
        // Older MetaMask versions do not implement wallet_revokePermissions.
        console.warn('MetaMask permission revoke is not supported:', error);
    }

    account = null;
    signer = null;
}

export async function getSignerContract() {
    if (!hasWallet()) {
        throw new Error('MetaMask was not found. Please install the MetaMask extension.');
    }

    await switchToConfiguredNetwork();

    const provider = new BrowserProvider(window.ethereum);

    try {
        signer = await provider.getSigner(account || undefined);
        account = await signer.getAddress();
    } catch (error) {
        // The cached account is no longer authorized (for example after the
        // user revoked the site permission). Reconnect to the current account.
        await connectWallet();

        signer = await provider.getSigner(account);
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

const CUSTOM_ERROR_MESSAGES = {
    NotCoordinator: function () {
        return 'Only the coordinator can perform this action.';
    },
    CoordinatorCannotBeUser: function () {
        return 'The coordinator wallet cannot register, list or book equipment.';
    },
    AlreadyRegistered: function () {
        return 'This wallet is already registered.';
    },
    NotRegisteredUser: function () {
        return 'This wallet is not registered yet.';
    },
    IncorrectPayment: function (expected, received) {
        return 'Payment must be exactly ' + formatEther(expected) + ' ETH, but ' +
            formatEther(received) + ' ETH was sent.';
    }
};

function describeCustomError(name, args) {
    const build = CUSTOM_ERROR_MESSAGES[name];

    if (!build) {
        return null;
    }

    try {
        return build.apply(null, args || []);
    } catch (error) {
        return null;
    }
}

export function friendlyError(error) {
    if (!error) {
        return 'Unknown error.';
    }

    if (error.code === 'ACTION_REJECTED' || error.code === 4001) {
        return 'You rejected the transaction in MetaMask.';
    }

    if (error.code === 'INSUFFICIENT_FUNDS') {
        return 'Your wallet does not have enough ETH for this transaction.';
    }

    if (error.code === 4902) {
        return 'The ' + NETWORK_NAME + ' network is not available in MetaMask.';
    }

    const nestedCode = (error.info && error.info.error && error.info.error.code) ||
        (error.error && error.error.code);

    if (error.code === 4100 || nestedCode === 4100 ||
        String(error.message || '').toLowerCase().includes('not been authorized')) {
        return 'MetaMask has not authorized this site/account. Open MetaMask > Connected sites, disconnect localhost:5173, reload, then reconnect with Account 1.';
    }

    // Ethers v6 exposes decoded custom errors under error.revert.
    if (error.revert && error.revert.name && error.revert.name !== 'Error') {
        const message = describeCustomError(error.revert.name, error.revert.args);

        if (message) {
            return message;
        }
    }

    if (error.reason) {
        return error.reason;
    }

    if (error.revert && error.revert.args && error.revert.args[0]) {
        return error.revert.args[0];
    }

    const revertData = error.data || (error.info && error.info.error && error.info.error.data);

    if (typeof revertData === 'string' && revertData !== '0x') {
        try {
            const parsed = new Interface(abi).parseError(revertData);

            if (parsed && parsed.name && parsed.name !== 'Error') {
                const message = describeCustomError(parsed.name, parsed.args);

                if (message) {
                    return message;
                }
            }

            if (parsed && parsed.args && parsed.args[0]) {
                return parsed.args[0];
            }
        } catch (decodeError) {
        }
    }

    const nested = (error.info && error.info.error) || error.error;

    if (nested && nested.message) {
        return nested.message;
    }

    if (error.message === 'could not coalesce error') {
        return 'Transaction failed. Check that MetaMask is on Anvil Local and that the selected account is not the coordinator.';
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
