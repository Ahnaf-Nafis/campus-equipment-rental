import { parseEther } from 'ethers';
import { getSignerContract, sendTransaction } from './wallet.js';

export async function registerUser(name, ipfsAvatarCID) {
    const contract = await getSignerContract();

    return sendTransaction(contract.registerUser(name, ipfsAvatarCID));
}

export async function createListing(rentalFeeEth, depositEth, ipfsDetailsCID) {
    const contract = await getSignerContract();

    return sendTransaction(contract.createListing(
        parseEther(String(rentalFeeEth)),
        parseEther(String(depositEth)),
        ipfsDetailsCID
    ));
}

// deadlines are unix timestamps in seconds
export async function bookListing(listing, pickupDeadline, returnDeadline) {
    const contract = await getSignerContract();

    // msg.value must be exactly rental fee + deposit
    const payment = listing.rentalFeeWei + listing.depositWei;

    return sendTransaction(contract.bookListing(
        listing.listingId,
        pickupDeadline,
        returnDeadline,
        { value: payment }
    ));
}

export async function confirmPickup(bookingId) {
    const contract = await getSignerContract();

    return sendTransaction(contract.confirmPickup(bookingId));
}

export async function cancelBooking(bookingId) {
    const contract = await getSignerContract();

    return sendTransaction(contract.cancelBooking(bookingId));
}

export async function expireBooking(bookingId) {
    const contract = await getSignerContract();

    return sendTransaction(contract.expireBooking(bookingId));
}

export async function reportReturn(bookingId, ipfsReturnCID) {
    const contract = await getSignerContract();

    return sendTransaction(contract.reportReturn(bookingId, ipfsReturnCID));
}

export async function approveReturn(bookingId) {
    const contract = await getSignerContract();

    return sendTransaction(contract.approveReturn(bookingId));
}

export async function openDispute(bookingId, ipfsEvidenceCID) {
    const contract = await getSignerContract();

    return sendTransaction(contract.openDispute(bookingId, ipfsEvidenceCID));
}

// coordinator wallet only
export async function resolveDispute(bookingId, ownerDepositAwardEth) {
    const contract = await getSignerContract();

    return sendTransaction(contract.resolveDispute(
        bookingId,
        parseEther(String(ownerDepositAwardEth))
    ));
}

export async function claimFunds() {
    const contract = await getSignerContract();

    return sendTransaction(contract.claimFunds());
}
