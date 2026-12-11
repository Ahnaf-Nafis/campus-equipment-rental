import { BrowserProvider, JsonRpcProvider, Contract, Interface, formatEther } from 'ethers';
import abi from './CampusEquipmentRental.abi.json';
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

// ---------------------------------------------------------------------------
// Wallet change notifications
//
// MetaMask fires accountsChanged / chainChanged when the user switches account
// or network. Instead of reloading the page, we update the cached account and
// tell the UI (through onWalletChange) so it can re-detect the role and
// re-render without a manual refresh.
// ---------------------------------------------------------------------------
const walletChangeHandlers = new Set();

export function onWalletChange(handler) {
    walletChangeHandlers.add(handler);

    return function () {
        walletChangeHandlers.delete(handler);
    };
}

function notifyWalletChange(change) {
    walletChangeHandlers.forEach(function (handler) {
        try {
            handler(change);
        } catch (error) {
            console.warn('Wallet change handler failed.', error);
        }
    });
}

function installWalletListeners() {
    if (listenersAdded || !hasWallet() || typeof window.ethereum.on !== 'function') {
        return;
    }

    listenersAdded = true;

    window.ethereum.on('accountsChanged', function (accounts) {
        const nextAccount = Array.isArray(accounts) && accounts.length > 0 ? accounts[0] : null;

        account = nextAccount;
        signer = null;

        notifyWalletChange({ type: 'account', account: nextAccount });
    });

    window.ethereum.on('chainChanged', function (chainIdHex) {
        signer = null;

        notifyWalletChange({
            type: 'chain',
            chainId: parseInt(chainIdHex, 16),
            isCorrectChain: parseInt(chainIdHex, 16) === CHAIN_ID
        });
    });
}

// Listeners are installed as soon as the module loads, so account switches are
// detected even before the first login click.
installWalletListeners();

// connectWallet() is what the Login button calls.
//
// Normal path (no pop-up): once the site has been connected to your test
// accounts, MetaMask answers eth_accounts with the permitted accounts and puts
// the account that is selected RIGHT NOW first. So Login simply reads the
// current MetaMask account, whichever one it is. The connect pop-up only
// appears the very first time (tick all your test accounts there), or when
// pickAccounts is requested because the selected account was never connected.
export async function connectWallet(options) {
    if (!hasWallet()) {
        throw new Error('MetaMask was not found. Please install the MetaMask extension.');
    }

    installWalletListeners();

    const pickAccounts = Boolean(options && options.pickAccounts);

    let accounts = [];

    if (pickAccounts) {
        // Opens MetaMask's account picker. Accounts already connected stay
        // ticked, so nothing is lost.
        await window.ethereum.request({
            method: 'wallet_requestPermissions',
            params: [{ eth_accounts: {} }]
        });
    }

    accounts = await window.ethereum.request({ method: 'eth_accounts' });

    if (!Array.isArray(accounts) || accounts.length === 0) {
        // First connection ever for this site: the one-time connect pop-up.
        accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
    }

    // MetaMask lists the selected account first. When MetaMask also exposes
    // the selected address, double-check it: if the selected account was never
    // connected to this site, open the account picker once instead of silently
    // logging in as a different account.
    const selected = window.ethereum.selectedAddress;

    if (!pickAccounts && selected && !accounts.some(function (item) {
        return sameAddress(item, selected);
    })) {
        await window.ethereum.request({
            method: 'wallet_requestPermissions',
            params: [{ eth_accounts: {} }]
        });

        accounts = await window.ethereum.request({ method: 'eth_accounts' });
    }

    const chosen = (selected && accounts.find(function (item) {
        return sameAddress(item, selected);
    })) || accounts[0];

    await switchToConfiguredNetwork();

    const provider = new BrowserProvider(window.ethereum);

    signer = await provider.getSigner(chosen || undefined);

    account = await signer.getAddress();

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
