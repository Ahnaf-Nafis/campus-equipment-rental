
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

    event BookingCreated(
        uint256 indexed bookingId,
        uint256 indexed listingId,
        address indexed owner,
        address borrower,
        uint256 rentalFee,
        uint256 deposit,
        uint256 pickupDeadline,
        uint256 returnDeadline
    );

    event BookingStatusChanged(
        uint256 indexed bookingId,
        BookingStatus status
    );

    event ReturnReported(
        uint256 indexed bookingId,
        address indexed borrower,
        string ipfsReturnCID
    );

    event DisputeOpened(
        uint256 indexed bookingId,
        address indexed openedBy,
        string ipfsEvidenceCID
    );

    event DisputeResolved(
        uint256 indexed bookingId,
        uint256 ownerDepositAward
    );

    event FundsCredited(
        address indexed user,
        uint256 indexed bookingId,
        uint256 amount
    );

    event FundsWithdrawn(
        address indexed user,
        uint256 amount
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
        string calldata name,
        string calldata ipfsAvatarCID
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
    // CREATE EQUIPMENT LISTING
    // =============================================================

    function createListing(
        uint256 rentalFee,
        uint256 deposit,
        string calldata ipfsDetailsCID
    ) external {

        require(
            msg.sender != coordinator,
            "Coordinator cannot create listings"
        );

        require(
            users[msg.sender].isRegistered,
            "User is not registered"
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

        listings[listingCount] = Listing({
            listingId: listingCount,
            owner: msg.sender,
            rentalFee: rentalFee,
            deposit: deposit,
            ipfsDetailsCID: ipfsDetailsCID,
            status: ListingStatus.Available,
            activeBookingId: 0
        });

        emit ListingCreated(
            listingCount,
            msg.sender,
            rentalFee,
            deposit,
            ipfsDetailsCID
        );

        emit ListingStatusChanged(
            listingCount,
            ListingStatus.Available
        );
    }

    // =============================================================
    // BOOK EQUIPMENT AND LOCK ESCROW PAYMENT
    // =============================================================

    function bookListing(
        uint256 listingId,
        uint256 pickupDeadline,
        uint256 returnDeadline
    ) external payable {

        require(
            msg.sender != coordinator,
            "Coordinator cannot book equipment"
        );

        require(
            users[msg.sender].isRegistered,
            "User is not registered"
        );

        require(
            listingId > 0 && listingId <= listingCount,
            "Invalid listing ID"
        );

        Listing storage listing = listings[listingId];

        require(
            listing.status == ListingStatus.Available,
            "Listing is not available"
        );

        require(
            listing.owner != msg.sender,
            "Owner cannot book own listing"
        );

        require(
            pickupDeadline > block.timestamp,
            "Invalid pickup deadline"
        );

        require(
            returnDeadline > pickupDeadline,
            "Return deadline must be after pickup deadline"
        );

        uint256 requiredPayment =
            listing.rentalFee + listing.deposit;

        require(
            msg.value == requiredPayment,
            "Incorrect payment amount"
        );

        bookingCount++;

        bookings[bookingCount] = Booking({
            bookingId: bookingCount,
            listingId: listingId,
            owner: listing.owner,
            borrower: msg.sender,
            rentalFee: listing.rentalFee,
            deposit: listing.deposit,
            pickupDeadline: pickupDeadline,
            returnDeadline: returnDeadline,
            status: BookingStatus.Booked,
            returnReported: false,
            ipfsReturnCID: "",
            ipfsEvidenceCID: "",
            ownerDepositAward: 0
        });

        listing.status = ListingStatus.Unavailable;
        listing.activeBookingId = bookingCount;

        emit BookingCreated(
            bookingCount,
            listingId,
            listing.owner,
            msg.sender,
            listing.rentalFee,
            listing.deposit,
            pickupDeadline,
            returnDeadline
        );

        emit ListingStatusChanged(
            listingId,
            ListingStatus.Unavailable
        );

        emit BookingStatusChanged(
            bookingCount,
            BookingStatus.Booked
        );
    }

    // =============================================================
    // CONFIRM EQUIPMENT PICKUP
    // =============================================================

    function confirmPickup(
        uint256 bookingId
    ) external {

        require(
            bookingId > 0 && bookingId <= bookingCount,
            "Invalid booking ID"
        );

        Booking storage booking = bookings[bookingId];

        require(
            msg.sender == booking.borrower,
            "Only borrower can confirm pickup"
        );

        require(
            booking.status == BookingStatus.Booked,
            "Booking is not in Booked status"
        );

        require(
            block.timestamp < booking.pickupDeadline,
            "Pickup deadline has passed"
        );

        booking.status = BookingStatus.InUse;

        emit BookingStatusChanged(
            bookingId,
            BookingStatus.InUse
        );
    }

    // =============================================================
    // CANCEL BOOKING
    // =============================================================

    function cancelBooking(
        uint256 bookingId
    ) external {

        require(
            bookingId > 0 && bookingId <= bookingCount,
            "Invalid booking ID"
        );

        Booking storage booking = bookings[bookingId];

        require(
            msg.sender == booking.borrower,
            "Only borrower can cancel"
        );

        require(
            booking.status == BookingStatus.Booked,
            "Booking cannot be cancelled"
        );

        require(
            block.timestamp < booking.pickupDeadline,
            "Pickup deadline has passed"
        );

        booking.status = BookingStatus.Cancelled;

        Listing storage listing = listings[booking.listingId];

        listing.status = ListingStatus.Available;
        listing.activeBookingId = 0;

        uint256 refundAmount =
            booking.rentalFee + booking.deposit;

        withdrawableBalances[booking.borrower] += refundAmount;

        emit BookingStatusChanged(
            bookingId,
            BookingStatus.Cancelled
        );

        emit ListingStatusChanged(
            booking.listingId,
            ListingStatus.Available
        );

        emit FundsCredited(
            booking.borrower,
            bookingId,
            refundAmount
        );
    }

    // =============================================================
    // EXPIRE BOOKING AFTER PICKUP DEADLINE
    // =============================================================

    function expireBooking(
        uint256 bookingId
    ) external {

        require(
            bookingId > 0 && bookingId <= bookingCount,
            "Invalid booking ID"
        );

        Booking storage booking = bookings[bookingId];

        require(
            msg.sender == booking.borrower ||
            msg.sender == booking.owner,
            "Only booking participants can expire"
        );

        require(
            booking.status == BookingStatus.Booked,
            "Booking cannot be expired"
        );

        require(
            block.timestamp >= booking.pickupDeadline,
            "Pickup deadline has not passed"
        );

        booking.status = BookingStatus.Expired;

        Listing storage listing = listings[booking.listingId];

        listing.status = ListingStatus.Available;
        listing.activeBookingId = 0;

        uint256 refundAmount =
            booking.rentalFee + booking.deposit;

        withdrawableBalances[booking.borrower] += refundAmount;

        emit BookingStatusChanged(
            bookingId,
            BookingStatus.Expired
        );

        emit ListingStatusChanged(
            booking.listingId,
            ListingStatus.Available
        );

        emit FundsCredited(
            booking.borrower,
            bookingId,
            refundAmount
        );
    }

    // =============================================================
    // REPORT EQUIPMENT RETURN
    // =============================================================

    function reportReturn(
        uint256 bookingId,
        string calldata ipfsReturnCID
    ) external {

        require(
            bookingId > 0 && bookingId <= bookingCount,
            "Invalid booking ID"
        );

        Booking storage booking = bookings[bookingId];

        require(
            msg.sender == booking.borrower,
            "Only borrower can report return"
        );

        require(
            booking.status == BookingStatus.InUse,
            "Booking is not in InUse status"
        );

        require(
            bytes(ipfsReturnCID).length > 0,
            "Return CID cannot be empty"
        );

        booking.returnReported = true;
        booking.ipfsReturnCID = ipfsReturnCID;
        booking.status = BookingStatus.ReturnReported;

        emit ReturnReported(
            bookingId,
            msg.sender,
            ipfsReturnCID
        );

        emit BookingStatusChanged(
            bookingId,
            BookingStatus.ReturnReported
        );
    }

    // =============================================================
    // APPROVE RETURN AND RELEASE ESCROW
    // =============================================================

    function approveReturn(
        uint256 bookingId
    ) external {

        require(
            bookingId > 0 && bookingId <= bookingCount,
            "Invalid booking ID"
        );

        Booking storage booking = bookings[bookingId];

        require(
            msg.sender == booking.owner,
            "Only owner can approve return"
        );

        require(
            booking.status == BookingStatus.ReturnReported,
            "Return has not been reported"
        );

        uint256 coordinatorFee =
            (booking.rentalFee * 2) / 100;

        uint256 ownerPayment =
            booking.rentalFee - coordinatorFee;

        // Credit coordinator's 2% fee.
        withdrawableBalances[coordinator] += coordinatorFee;

        emit FundsCredited(
            coordinator,
            bookingId,
            coordinatorFee
        );

        // Credit equipment owner's rental payment.
        withdrawableBalances[booking.owner] += ownerPayment;

        emit FundsCredited(
            booking.owner,
            bookingId,
            ownerPayment
        );

        // Return deposit to borrower.
        withdrawableBalances[booking.borrower] += booking.deposit;

        emit FundsCredited(
            booking.borrower,
            bookingId,
            booking.deposit
        );

        booking.status = BookingStatus.Resolved;

        Listing storage listing = listings[booking.listingId];

        listing.status = ListingStatus.Available;
        listing.activeBookingId = 0;

        emit BookingStatusChanged(
            bookingId,
            BookingStatus.Resolved
        );

        emit ListingStatusChanged(
            booking.listingId,
            ListingStatus.Available
        );
    }

    // =============================================================
    // OPEN DISPUTE
    // =============================================================

    function openDispute(
        uint256 bookingId,
        string calldata ipfsEvidenceCID
    ) external {

        require(
            bookingId > 0 && bookingId <= bookingCount,
            "Invalid booking ID"
        );

        Booking storage booking = bookings[bookingId];

        require(
            msg.sender == booking.owner ||
            msg.sender == booking.borrower,
            "Only booking participants can dispute"
        );

        require(
            bytes(ipfsEvidenceCID).length > 0,
            "Evidence CID cannot be empty"
        );

        bool validDisputeStatus =
            booking.status == BookingStatus.ReturnReported;

        bool ownerDisputingLateReturn =
            booking.status == BookingStatus.InUse &&
            msg.sender == booking.owner &&
            block.timestamp > booking.returnDeadline;

        require(
            validDisputeStatus || ownerDisputingLateReturn,
            "Dispute cannot be opened"
        );

        booking.ipfsEvidenceCID = ipfsEvidenceCID;
        booking.status = BookingStatus.Disputed;

        emit DisputeOpened(
            bookingId,
            msg.sender,
            ipfsEvidenceCID
        );

        emit BookingStatusChanged(
            bookingId,
            BookingStatus.Disputed
        );
    }

    // =============================================================
    // RESOLVE DISPUTE
    // =============================================================

    function resolveDispute(
        uint256 bookingId,
        uint256 ownerDepositAward
    ) external {

        require(
            msg.sender == coordinator,
            "Only coordinator can resolve disputes"
        );

        require(
            bookingId > 0 && bookingId <= bookingCount,
            "Invalid booking ID"
        );

        Booking storage booking = bookings[bookingId];

        require(
            booking.status == BookingStatus.Disputed,
            "Booking is not disputed"
        );

        if (booking.returnReported) {

            require(
                ownerDepositAward <= booking.deposit,
                "Award exceeds deposit"
            );

        } else {

            require(
                ownerDepositAward == booking.deposit,
                "Full deposit must be awarded to owner"
            );
        }

        uint256 coordinatorFee =
            (booking.rentalFee * 2) / 100;

        uint256 ownerRentalPayment =
            booking.rentalFee - coordinatorFee;

        uint256 ownerTotalPayment =
            ownerRentalPayment + ownerDepositAward;

        uint256 borrowerRefund =
            booking.deposit - ownerDepositAward;

        booking.ownerDepositAward = ownerDepositAward;
        booking.status = BookingStatus.Resolved;

        // Credit coordinator's 2% rental fee.
        withdrawableBalances[coordinator] += coordinatorFee;

        emit FundsCredited(
            coordinator,
            bookingId,
            coordinatorFee
        );

        // Credit owner with rental payment and deposit award.
        withdrawableBalances[booking.owner] += ownerTotalPayment;

        emit FundsCredited(
            booking.owner,
            bookingId,
            ownerTotalPayment
        );

        // Credit remaining deposit to borrower.
        withdrawableBalances[booking.borrower] += borrowerRefund;

        emit FundsCredited(
            booking.borrower,
            bookingId,
            borrowerRefund
        );

        Listing storage listing = listings[booking.listingId];

        // If return was reported, equipment can be listed again.
        if (booking.returnReported) {

            listing.status = ListingStatus.Available;
            listing.activeBookingId = 0;

            emit ListingStatusChanged(
                booking.listingId,
                ListingStatus.Available
            );

        } else {

            // If return was not reported, keep the listing unavailable.
            listing.status = ListingStatus.Unavailable;
        }

        emit DisputeResolved(
            bookingId,
            ownerDepositAward
        );

        emit BookingStatusChanged(
            bookingId,
            BookingStatus.Resolved
        );
    }

    // =============================================================
    // WITHDRAW CREDITS
    // =============================================================

    
function claimFunds() external {
    uint256 amount = withdrawableBalances[msg.sender];

    require(
        amount > 0,
        "No funds available"
    );

    // Effects: reset balance before external interaction.
    withdrawableBalances[msg.sender] = 0;

    // Emit before external interaction.
    emit FundsWithdrawn(
        msg.sender,
        amount
    );

    // Interaction: transfer ETH to the caller.
    (bool success, ) = payable(msg.sender).call{
        value: amount
    }("");

    require(
        success,
        "Fund withdrawal failed"
    );
}


    // =============================================================
    // VIEW FUNCTIONS
    // =============================================================

    function getUserProfile(
        address user
    ) external view returns (UserProfile memory) {

        return users[user];
    }

    function getListing(
        uint256 listingId
    ) external view returns (Listing memory) {

        require(
            listingId > 0 && listingId <= listingCount,
            "Invalid listing ID"
        );

        return listings[listingId];
    }

    function getBooking(
        uint256 bookingId
    ) external view returns (Booking memory) {

        require(
            bookingId > 0 && bookingId <= bookingCount,
            "Invalid booking ID"
        );

        return bookings[bookingId];
    }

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

    function getListingCount()
        external
        view
        returns (uint256)
    {

        return listingCount;
    }

    function getBookingCount()
        external
        view
        returns (uint256)
    {

        return bookingCount;
    }

    function getWithdrawableBalance(
        address user
    ) external view returns (uint256) {

        return withdrawableBalances[user];
    }
}
