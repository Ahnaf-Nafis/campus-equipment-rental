import { getIPFSUrl } from '../ipfsHelper.js';
import { fetchListings, fetchBookings, formatDate } from './readFunctions.js';

const metadataCache = new Map();

export function ipfsHttpUrl(value) {
    if (!value) {
        return '';
    }

    if (value.startsWith('ipfs://')) {
        return getIPFSUrl(value.slice('ipfs://'.length));
    }

    if (value.startsWith('http://') || value.startsWith('https://')) {
        return value;
    }

    return getIPFSUrl(value);
}

export async function loadMetadata(cid) {
    if (!cid) {
        return {};
    }

    if (metadataCache.has(cid)) {
        return metadataCache.get(cid);
    }

    let metadata = {};
    let loaded = false;

    try {
        const response = await fetch(getIPFSUrl(cid));

        if (!response.ok) {
            throw new Error('IPFS gateway returned ' + response.status);
        }

        const parsed = await response.json();

        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            metadata = parsed;
            loaded = true;
        }
    } catch (error) {
        console.warn('Could not load IPFS metadata for ' + cid, error);
    }

    // Do not cache failures: a gateway can be slow or briefly unavailable, and
    // caching an empty object would permanently hide the listing name/image.
    if (loaded) {
        metadataCache.set(cid, metadata);
    }

    return metadata;
}

export async function buildEquipmentItem(listing) {
    const metadata = await loadMetadata(listing.ipfsDetailsCID);

    return {
        listingId: listing.listingId,
        listing: listing,
        owner: listing.owner,
        name: metadata.name || 'Listing #' + listing.listingId,
        category: metadata.category || 'Other Equipment',
        description: metadata.description || 'No description was provided for this listing.',
        condition: metadata.condition || '',
        fee: listing.fee,
        deposit: listing.deposit,
        rentalFeeWei: listing.rentalFeeWei,
        depositWei: listing.depositWei,
        status: listing.status,
        image: ipfsHttpUrl(metadata.image),
        metadataCID: listing.ipfsDetailsCID,
        isAvailable: listing.status === 'Available'
    };
}

export async function loadListingsFromChain() {
    const listings = await fetchListings();

    return Promise.all(listings.map(buildEquipmentItem));
}

export async function loadBookingsWithDetails() {
    const [bookings, listings] = await Promise.all([
        fetchBookings(),
        fetchListings()
    ]);

    const listingById = new Map(listings.map(function (listing) {
        return [listing.listingId, listing];
    }));

    return Promise.all(bookings.map(async function (booking) {
        const listing = listingById.get(booking.listingId);
        const item = listing ? await buildEquipmentItem(listing) : null;

        return Object.assign({}, booking, {
            equipment: item ? item.name : 'Listing #' + booking.listingId,
            image: item ? item.image : '',
            listing: item
        });
    }));
}

export function sameAddress(first, second) {
    if (!first || !second) {
        return false;
    }

    return first.toLowerCase() === second.toLowerCase();
}

export function getBookingActions(booking, myAddress, coordinatorAddress) {
    const actions = [];

    if (!booking || !myAddress) {
        return actions;
    }

    const isOwner = sameAddress(booking.owner, myAddress);
    const isBorrower = sameAddress(booking.borrower, myAddress);
    const isCoordinator = sameAddress(coordinatorAddress, myAddress);

    const now = Math.floor(Date.now() / 1000);
    const pickupPassed = now >= Number(booking.pickupDeadline);
    const returnPassed = now > Number(booking.returnDeadline);

    switch (booking.status) {
        case 'Booked':
            if (isBorrower && !pickupPassed) {
                actions.push('confirmPickup', 'cancelBooking');
            }

            if ((isBorrower || isOwner) && pickupPassed) {
                actions.push('expireBooking');
            }
            break;

        case 'InUse':
            if (isBorrower) {
                actions.push('reportReturn');
            }

            if (isOwner && returnPassed) {
                actions.push('openDispute');
            }
            break;

        case 'ReturnReported':
            if (isOwner) {
                actions.push('approveReturn');
            }

            if (isOwner || isBorrower) {
                actions.push('openDispute');
            }
            break;

        case 'Disputed':
            if (isCoordinator) {
                actions.push('resolveDispute');
            }
            break;

        default:
            break;
    }

    return actions;
}

export function summarizeListings(items, address) {
    const mine = items.filter(function (item) {
        return sameAddress(item.owner, address);
    });

    return {
        total: items.length,
        mine: mine,
        mineCount: mine.length,
        availableMine: mine.filter(function (item) {
            return item.status === 'Available';
        }).length
    };
}

export function summarizeBookings(bookings, address) {
    const mine = bookings.filter(function (booking) {
        return sameAddress(booking.owner, address) || sameAddress(booking.borrower, address);
    });

    return {
        mine: mine,
        active: mine.filter(function (booking) {
            return ['Booked', 'InUse', 'ReturnReported', 'Disputed'].includes(booking.status);
        }),
        completed: mine.filter(function (booking) {
            return ['Resolved', 'Cancelled', 'Expired'].includes(booking.status);
        })
    };
}

export { formatDate };
