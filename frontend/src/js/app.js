import { showHomePage, handleChainEvent, startWalletWatcher } from './ui.js';
import { subscribeToChainEvents, startEventSync } from './web3/events.js';
import { notifyChainEvent } from './notifications.js';

subscribeToChainEvents(function (event) {
    notifyChainEvent(event);
    handleChainEvent(event);
});

document.addEventListener('DOMContentLoaded', function () {
    showHomePage();
    startWalletWatcher();
    startEventSync();
});
