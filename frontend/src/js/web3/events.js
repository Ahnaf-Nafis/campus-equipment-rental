import { getReadContract } from './wallet.js';

export const EVENT_NAMES = [
    'UserRegistered',
    'ListingCreated',
    'ListingStatusChanged',
    'BookingCreated',
    'BookingStatusChanged',
    'ReturnReported',
    'DisputeOpened',
    'DisputeResolved',
    'FundsCredited',
    'FundsWithdrawn'
];

const subscribers = new Set();
const attachedListeners = new Map();
const seenEvents = new Set();

let contract = null;
let started = false;
let starting = false;
let retryTimer = null;
let heartbeatTimer = null;
let heartbeatBusy = false;

function emit(event) {
    subscribers.forEach(function (subscriber) {
        try {
            subscriber(event);
        } catch (error) {
            console.warn('Chain event subscriber failed.', error);
        }
    });
}

function remember(key) {
    if (seenEvents.has(key)) {
        return false;
    }

    seenEvents.add(key);

    if (seenEvents.size > 1000) {
        const oldest = seenEvents.values().next().value;
        seenEvents.delete(oldest);
    }

    return true;
}

function createListener(eventName) {
    return function () {
        const values = Array.prototype.slice.call(arguments);
        const payload = values[values.length - 1];

        if (!payload || !payload.log) {
            return;
        }

        const key = eventName + ':' + payload.log.transactionHash + ':' + payload.log.index;

        if (!remember(key)) {
            return;
        }

        emit({
            name: eventName,
            args: payload.args,
            transactionHash: payload.log.transactionHash,
            blockNumber: payload.log.blockNumber,
            address: payload.log.address
        });
    };
}

export function subscribeToChainEvents(subscriber) {
    subscribers.add(subscriber);

    return function () {
        subscribers.delete(subscriber);
    };
}

async function heartbeat() {
    if (heartbeatBusy) {
        return;
    }

    heartbeatBusy = true;

    try {
        if (contract && contract.runner && contract.runner.getBlockNumber) {
            await contract.runner.getBlockNumber();
        }
    } catch (error) {
        console.warn('Contract event sync heartbeat failed. Restarting.', error);

        await stopEventSync();

        retryTimer = setTimeout(function () {
            retryTimer = null;
            startEventSync();
        }, 2000);
    } finally {
        heartbeatBusy = false;
    }
}

export async function startEventSync() {
    if (started || starting) {
        return started;
    }

    starting = true;

    try {
        if (retryTimer) {
            clearTimeout(retryTimer);
            retryTimer = null;
        }

        contract = getReadContract();

        for (const eventName of EVENT_NAMES) {
            const listener = createListener(eventName);

            await contract.on(eventName, listener);

            attachedListeners.set(eventName, listener);
        }

        started = true;
        starting = false;

        if (heartbeatTimer) {
            clearInterval(heartbeatTimer);
        }

        heartbeatTimer = setInterval(heartbeat, 20000);

        return true;
    } catch (error) {
        console.warn('Could not start contract event sync. Retrying shortly.', error);

        await stopEventSync();

        starting = false;

        if (retryTimer) {
            clearTimeout(retryTimer);
        }

        retryTimer = setTimeout(function () {
            retryTimer = null;
            startEventSync();
        }, 5000);

        return false;
    }
}

export async function stopEventSync() {
    if (retryTimer) {
        clearTimeout(retryTimer);
        retryTimer = null;
    }

    if (heartbeatTimer) {
        clearInterval(heartbeatTimer);
        heartbeatTimer = null;
    }

    if (contract) {
        for (const entry of attachedListeners.entries()) {
            try {
                await contract.off(entry[0], entry[1]);
            } catch (error) {
                console.warn('Could not remove listener for ' + entry[0], error);
            }
        }
    }

    attachedListeners.clear();
    started = false;
}

export function isEventSyncRunning() {
    return started;
}
