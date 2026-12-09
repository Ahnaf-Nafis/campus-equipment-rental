import { formatEther } from 'ethers';
import { shortAddress, txUrl } from './web3/wallet.js';
import { BOOKING_STATUS, LISTING_STATUS } from './web3/config.js';

let container = null;

function getContainer() {
    if (container && document.body.contains(container)) {
        return container;
    }

    container = document.createElement('div');

    container.id = 'chain-notifications';
    container.style.position = 'fixed';
    container.style.top = '18px';
    container.style.right = '18px';
    container.style.zIndex = '10000';
    container.style.display = 'flex';
    container.style.flexDirection = 'column';
    container.style.gap = '10px';
    container.style.width = 'min(360px, calc(100vw - 36px))';

    document.body.appendChild(container);

    return container;
}

export function showNotification(message, options) {
    const settings = options || {};
    const toast = document.createElement('div');
    const palette = {
        info: { background: '#0d1b34', border: '#2f6fed' },
        success: { background: '#08251a', border: '#16a34a' },
        error: { background: '#2a0b13', border: '#dc2626' }
    };
    const colors = palette[settings.type] || palette.info;

    toast.style.background = colors.background;
    toast.style.border = '1px solid ' + colors.border;
    toast.style.borderRadius = '10px';
    toast.style.padding = '12px 14px';
    toast.style.color = '#f8fafc';
    toast.style.fontSize = '14px';
    toast.style.lineHeight = '1.45';
    toast.style.boxShadow = '0 10px 30px rgba(0, 0, 0, 0.35)';
    toast.style.cursor = settings.href ? 'pointer' : 'default';
    toast.textContent = message;

    if (settings.href) {
        toast.addEventListener('click', function () {
            window.open(settings.href, '_blank', 'noopener');
        });
    }

    getContainer().appendChild(toast);

    const lifetime = settings.duration || 7000;

    setTimeout(function () {
        toast.style.transition = 'opacity 0.3s ease';
        toast.style.opacity = '0';

        setTimeout(function () {
            toast.remove();
        }, 350);
    }, lifetime);

    return toast;
}

export function notifyChainEvent(event) {
    const args = event.args || {};
    const hash = event.transactionHash || '';
    const link = txUrl(hash);
    let message = '';

    switch (event.name) {
        case 'UserRegistered':
            message = 'New user registered: ' + (args.name || shortAddress(args.user));
            break;

        case 'ListingCreated':
            message = 'Listing #' + String(args.listingId) + ' created by ' + shortAddress(args.owner);
            break;

        case 'ListingStatusChanged':
            message = 'Listing #' + String(args.listingId) + ' is now ' +
                (LISTING_STATUS[Number(args.status)] || 'updated');
            break;

        case 'BookingCreated':
            message = 'Booking #' + String(args.bookingId) + ' created for listing #' + String(args.listingId);
            break;

        case 'BookingStatusChanged':
            message = 'Booking #' + String(args.bookingId) + ' is now ' +
                (BOOKING_STATUS[Number(args.status)] || 'updated');
            break;

        case 'ReturnReported':
            message = 'Return reported for booking #' + String(args.bookingId);
            break;

        case 'DisputeOpened':
            message = 'Dispute opened for booking #' + String(args.bookingId);
            break;

        case 'DisputeResolved':
            message = 'Dispute resolved for booking #' + String(args.bookingId);
            break;

        case 'FundsCredited':
            message = formatEther(args.amount) + ' ETH credited to ' + shortAddress(args.user);
            break;

        case 'FundsWithdrawn':
            message = formatEther(args.amount) + ' ETH withdrawn by ' + shortAddress(args.user);
            break;

        default:
            return;
    }

    showNotification(message, {
        type: event.name === 'DisputeOpened' ? 'error' : 'info',
        href: link
    });
}
