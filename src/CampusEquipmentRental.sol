
 // SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract CampusEquipmentRental {

    // =========================================
    // 1. ENUMS
    // =========================================

    enum ListingStatus {
        Available,
        Unavailable
    }

    enum BookingStatus {
        Booked,
        InUse,
        ReturnReported,
        Disputed,
        Cancelled,
        Expired,
        Resolved
    }

    // =========================================
    // 2. USER PROFILE STRUCT
    // =========================================

    struct UserProfile {
        string name;
        string ipfsAvatarCID;
        bool isRegistered;
    }

    // =========================================
    // 3. LISTING STRUCT
    // =========================================

    struct Listing {
        uint256 listingId;
        address owner;
        uint256 rentalFee;
        uint256 deposit;
        string ipfsDetailsCID;
        ListingStatus status;
        uint256 activeBookingId;
    }

    // =========================================
    // 4. BOOKING STRUCT
    // =========================================

    struct Booking {
        uint256 bookingId;
        uint256 listingId;
        address owner;
        address borrower;
        uint256 rentalFee;
        uint256 deposit;
        uint256 pickupDeadline;
        uint256 returnDeadline;
        BookingStatus status;
        bool returnReported;
        string ipfsReturnCID;
        string ipfsEvidenceCID;
        uint256 ownerDepositAward;
    }

    // =========================================
    // 5. STATE VARIABLES
    // =========================================

    address public coordinator;

    mapping(address => UserProfile) private users;

    mapping(uint256 => Listing) private listings;

    mapping(uint256 => Booking) private bookings;

    mapping(address => uint256) public withdrawableBalances;

    uint256 public listingCount;
    uint256 public bookingCount;

    // =========================================
    // 6. CONSTRUCTOR
    // =========================================

    constructor() {
        coordinator = msg.sender;
    }

}
