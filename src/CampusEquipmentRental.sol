// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract CampusEquipmentRental {
    // =============================================================
    // ENUMS
    // =============================================================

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

    // =============================================================
    // STRUCTS
    // =============================================================

    struct UserProfile {
        string name;
        string ipfsAvatarCID;
        bool isRegistered;
    }

    struct Listing {
        uint256 listingId;
        address owner;
        uint256 rentalFee;
        uint256 deposit;
        string ipfsDetailsCID;
        ListingStatus status;
        uint256 activeBookingId;
    }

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

    // =============================================================
    // STATE VARIABLES
    // =============================================================

    address public coordinator;

    mapping(address => UserProfile) users;
    mapping(uint256 => Listing) private listings;
    mapping(uint256 => Booking) private bookings;

    mapping(address => uint256) private withdrawableBalances;

    uint256 private listingCount;
    uint256 private bookingCount;

    // =============================================================
    // EVENTS
    // =============================================================

    event UserRegistered(
        address indexed user,
        string name,
        string ipfsAvatarCID
    );

    event ListingCreated(
        uint256 indexed listingId,
        address indexed owner,
        uint256 rentalFee,
        uint256 deposit,
        string ipfsDetailsCID
    );

    event ListingStatusChanged(
        uint256 indexed listingId,
        ListingStatus status
    );

    // =============================================================
    // CONSTRUCTOR
    // =============================================================

    constructor() {
        coordinator = msg.sender;
    }

    // =============================================================
    // USER REGISTRATION
    // =============================================================

    function registerUser(
        string memory name,
        string memory ipfsAvatarCID
    ) external {
        require(
            msg.sender != coordinator,
            "Coordinator cannot register"
        );

        require(
            !users[msg.sender].isRegistered,
            "User already registered"
        );

        require(
            bytes(name).length > 0,
            "Name cannot be empty"
        );

        require(
            bytes(ipfsAvatarCID).length > 0,
            "Avatar CID cannot be empty"
        );

        users[msg.sender] = UserProfile({
            name: name,
            ipfsAvatarCID: ipfsAvatarCID,
            isRegistered: true
        });

        emit UserRegistered(
            msg.sender,
            name,
            ipfsAvatarCID
        );
    }

    // =============================================================
    // EQUIPMENT LISTING CREATION
    // =============================================================

    function createListing(
        uint256 rentalFee,
        uint256 deposit,
        string memory ipfsDetailsCID
    ) external {
        require(
            users[msg.sender].isRegistered,
            "User must be registered"
        );

        require(
            rentalFee > 0,
            "Rental fee must be greater than zero"
        );

        require(
            deposit > 0,
            "Deposit must be greater than zero"
        );

        require(
            bytes(ipfsDetailsCID).length > 0,
            "Details CID cannot be empty"
        );

        listingCount++;

        uint256 newListingId = listingCount;

        listings[newListingId] = Listing({
            listingId: newListingId,
            owner: msg.sender,
            rentalFee: rentalFee,
            deposit: deposit,
            ipfsDetailsCID: ipfsDetailsCID,
            status: ListingStatus.Available,
            activeBookingId: 0
        });

        emit ListingCreated(
            newListingId,
            msg.sender,
            rentalFee,
            deposit,
            ipfsDetailsCID
        );
    }

    // =============================================================
    // VIEW FUNCTIONS
    // =============================================================

    // Get a user's profile
    function getUserProfile(
        address user
    ) external view returns (UserProfile memory) {
        return users[user];
    }

    // Get a single equipment listing
    function getListing(
        uint256 listingId
    ) external view returns (Listing memory) {
        require(
            listingId > 0 && listingId <= listingCount,
            "Invalid listing ID"
        );

        return listings[listingId];
    }

    // Get a single booking
    function getBooking(
        uint256 bookingId
    ) external view returns (Booking memory) {
        require(
            bookingId > 0 && bookingId <= bookingCount,
            "Invalid booking ID"
        );

        return bookings[bookingId];
    }

    // Get all equipment listings
    function getAllListings()
        external
        view
        returns (Listing[] memory)
    {
        Listing[] memory allListings =
            new Listing[](listingCount);

        for (uint256 i = 1; i <= listingCount; i++) {
            allListings[i - 1] = listings[i];
        }

        return allListings;
    }

    // Get all bookings
    function getAllBookings()
        external
        view
        returns (Booking[] memory)
    {
        Booking[] memory allBookings =
            new Booking[](bookingCount);

        for (uint256 i = 1; i <= bookingCount; i++) {
            allBookings[i - 1] = bookings[i];
        }

        return allBookings;
    }

    // Get total listing count
    function getListingCount()
        external
        view
        returns (uint256)
    {
        return listingCount;
    }

    // Get total booking count
    function getBookingCount()
        external
        view
        returns (uint256)
    {
        return bookingCount;
    }

    // Get a user's withdrawable balance
    function getWithdrawableBalance(
        address user
    ) external view returns (uint256) {
        return withdrawableBalances[user];
    }
}