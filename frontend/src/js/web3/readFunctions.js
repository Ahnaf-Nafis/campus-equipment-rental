import { formatEther } from 'ethers';
import { LISTING_STATUS, BOOKING_STATUS } from './config.js';
import { getReadContract } from './wallet.js';

function toListing(rawListing) {
    return {
        listingId: Number(rawListing.listingId),
        owner: rawListing.owner,
        rentalFeeWei: rawListing.rentalFee,
        depositWei: rawListing.deposit,
        fee: formatEther(rawListing.rentalFee),
        deposit: formatEther(rawListing.deposit),
        ipfsDetailsCID: rawListing.ipfsDetailsCID,
        status: LISTING_STATUS[Number(rawListing.status)],
        activeBookingId: Number(rawListing.activeBookingId)
    };
}

function toBooking(rawBooking) {
    return {
        bookingId: Number(rawBooking.bookingId),
        listingId: Number(rawBooking.listingId),
        owner: rawBooking.owner,
        borrower: rawBooking.borrower,
        fee: formatEther(rawBooking.rentalFee),
        deposit: formatEther(rawBooking.deposit),
        pickupDeadline: Number(rawBooking.pickupDeadline),
        returnDeadline: Number(rawBooking.returnDeadline),
        status: BOOKING_STATUS[Number(rawBooking.status)],
        returnReported: rawBooking.returnReported,
        ipfsReturnCID: rawBooking.ipfsReturnCID,
        ipfsEvidenceCID: rawBooking.ipfsEvidenceCID,
        ownerDepositAward: formatEther(rawBooking.ownerDepositAward)
    };
}

export function formatDate(unixSeconds) {
    return new Date(unixSeconds * 1000).toLocaleString();
}

export async function fetchListings() {
    const rawListings = await getReadContract().getAllListings();

    return rawListings.map(toListing);
}

export async function fetchBookings() {
    const rawBookings = await getReadContract().getAllBookings();

    return rawBookings.map(toBooking);
}

export async function fetchProfile(address) {
    const profile = await getReadContract().getUserProfile(address);

    return {
        name: profile.name,
        ipfsAvatarCID: profile.ipfsAvatarCID,
        isRegistered: profile.isRegistered
    };
}

export async function fetchCoordinator() {
    return getReadContract().coordinator();
}

export async function fetchWithdrawableBalance(address) {
    const balanceWei = await getReadContract().getWithdrawableBalance(address);

    return formatEther(balanceWei);
}
