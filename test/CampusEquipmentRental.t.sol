// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/CampusEquipmentRental.sol";

contract CampusEquipmentRentalTest is Test {
    CampusEquipmentRental rental;

    address coordinator;
    address owner;
    address borrower;

    uint256 rentalFee = 1 ether;
    uint256 deposit = 2 ether;

    function setUp() public {
        rental = new CampusEquipmentRental();

        coordinator = address(this);
        owner = makeAddr("equipmentOwner");
        borrower = makeAddr("equipmentBorrower");

        vm.deal(owner, 10 ether);
        vm.deal(borrower, 10 ether);

        vm.prank(owner);
        rental.registerUser("Equipment Owner", "avatarCID");

        vm.prank(borrower);
        rental.registerUser("Equipment Borrower", "borrowerAvatarCID");
    }

    // ---------------------------------------------------------
    // HELPER: CREATE A LISTING
    // ---------------------------------------------------------

    function _createListing() internal {
        vm.prank(owner);
        rental.createListing(rentalFee, deposit, "equipmentDetailsCID");
    }

    // ---------------------------------------------------------
    // HELPER: CREATE A BOOKING
    // ---------------------------------------------------------

    function _createBooking() internal {
        _createListing();

        vm.prank(borrower);
        rental.bookListing{value: rentalFee + deposit}(1, block.timestamp + 1 days, block.timestamp + 2 days);
    }

    // ---------------------------------------------------------
    // TEST 1: USER REGISTRATION
    // ---------------------------------------------------------

    function testUserRegistration() public {
        CampusEquipmentRental.UserProfile memory profile = rental.getUserProfile(owner);

        assertTrue(profile.isRegistered);
        assertEq(profile.name, "Equipment Owner");
        assertEq(profile.ipfsAvatarCID, "avatarCID");
    }

    // ---------------------------------------------------------
    // TEST 2: EQUIPMENT LISTING
    // ---------------------------------------------------------

    function testCreateListing() public {
        _createListing();

        CampusEquipmentRental.Listing memory listing = rental.getListing(1);

        assertEq(listing.listingId, 1);
        assertEq(listing.owner, owner);
        assertEq(listing.rentalFee, rentalFee);
        assertEq(listing.deposit, deposit);

        assertEq(uint256(listing.status), uint256(CampusEquipmentRental.ListingStatus.Available));

        assertEq(rental.getListingCount(), 1);
    }

    // ---------------------------------------------------------
    // TEST 3: BOOKING AND ESCROW
    // ---------------------------------------------------------

    function testBookListing() public {
        _createBooking();

        CampusEquipmentRental.Booking memory booking = rental.getBooking(1);

        assertEq(booking.bookingId, 1);
        assertEq(booking.listingId, 1);
        assertEq(booking.owner, owner);
        assertEq(booking.borrower, borrower);

        assertEq(uint256(booking.status), uint256(CampusEquipmentRental.BookingStatus.Booked));

        CampusEquipmentRental.Listing memory listing = rental.getListing(1);

        assertEq(uint256(listing.status), uint256(CampusEquipmentRental.ListingStatus.Unavailable));

        assertEq(address(rental).balance, rentalFee + deposit);
    }

    // ---------------------------------------------------------
    // TEST 4: CONFIRM PICKUP
    // ---------------------------------------------------------

    function testConfirmPickup() public {
        _createBooking();

        vm.prank(borrower);
        rental.confirmPickup(1);

        CampusEquipmentRental.Booking memory booking = rental.getBooking(1);

        assertEq(uint256(booking.status), uint256(CampusEquipmentRental.BookingStatus.InUse));
    }

    // ---------------------------------------------------------
    // TEST 5: CANCEL BOOKING AND REFUND
    // ---------------------------------------------------------

    function testCancelBooking() public {
        _createBooking();

        vm.prank(borrower);
        rental.cancelBooking(1);

        CampusEquipmentRental.Booking memory booking = rental.getBooking(1);

        assertEq(uint256(booking.status), uint256(CampusEquipmentRental.BookingStatus.Cancelled));

        CampusEquipmentRental.Listing memory listing = rental.getListing(1);

        assertEq(uint256(listing.status), uint256(CampusEquipmentRental.ListingStatus.Available));

        assertEq(rental.getWithdrawableBalance(borrower), rentalFee + deposit);
    }

    // ---------------------------------------------------------
    // TEST 6: EXPIRE BOOKING
    // ---------------------------------------------------------

    function testExpireBooking() public {
        _createBooking();

        vm.warp(block.timestamp + 1 days);

        vm.prank(owner);
        rental.expireBooking(1);

        CampusEquipmentRental.Booking memory booking = rental.getBooking(1);

        assertEq(uint256(booking.status), uint256(CampusEquipmentRental.BookingStatus.Expired));

        assertEq(rental.getWithdrawableBalance(borrower), rentalFee + deposit);

        CampusEquipmentRental.Listing memory listing = rental.getListing(1);

        assertEq(uint256(listing.status), uint256(CampusEquipmentRental.ListingStatus.Available));
    }

    // ---------------------------------------------------------
    // TEST 7: REPORT RETURN AND APPROVE RETURN
    // ---------------------------------------------------------

    function testApproveReturn() public {
        _createBooking();

        vm.prank(borrower);
        rental.confirmPickup(1);

        vm.prank(borrower);
        rental.reportReturn(1, "returnEvidenceCID");

        vm.prank(owner);
        rental.approveReturn(1);

        CampusEquipmentRental.Booking memory booking = rental.getBooking(1);

        assertEq(uint256(booking.status), uint256(CampusEquipmentRental.BookingStatus.Resolved));

        // 2% of 1 ETH = 0.02 ETH.
        assertEq(rental.getWithdrawableBalance(coordinator), 0.02 ether);

        // Owner receives 0.98 ETH.
        assertEq(rental.getWithdrawableBalance(owner), 0.98 ether);

        // Borrower receives the 2 ETH deposit.
        assertEq(rental.getWithdrawableBalance(borrower), 2 ether);

        CampusEquipmentRental.Listing memory listing = rental.getListing(1);

        assertEq(uint256(listing.status), uint256(CampusEquipmentRental.ListingStatus.Available));
    }

    // ---------------------------------------------------------
    // TEST 8: DISPUTE AFTER RETURN REPORT
    // ---------------------------------------------------------

    function testResolveDisputeAfterReturnReport() public {
        _createBooking();

        vm.prank(borrower);
        rental.confirmPickup(1);

        vm.prank(borrower);
        rental.reportReturn(1, "returnCID");

        vm.prank(owner);
        rental.openDispute(1, "disputeEvidenceCID");

        // Coordinator awards 1 ETH of the deposit to owner.
        rental.resolveDispute(1, 1 ether);

        CampusEquipmentRental.Booking memory booking = rental.getBooking(1);

        assertEq(uint256(booking.status), uint256(CampusEquipmentRental.BookingStatus.Resolved));

        assertEq(booking.ownerDepositAward, 1 ether);

        assertEq(rental.getWithdrawableBalance(coordinator), 0.02 ether);

        // 0.98 ETH rental payment + 1 ETH deposit award.
        assertEq(rental.getWithdrawableBalance(owner), 1.98 ether);

        // Remaining 1 ETH deposit goes to borrower.
        assertEq(rental.getWithdrawableBalance(borrower), 1 ether);
    }

    // ---------------------------------------------------------
    // TEST 9: DISPUTE WHEN EQUIPMENT WAS NOT RETURNED
    // ---------------------------------------------------------

    function testResolveDisputeWithoutReturn() public {
        _createBooking();

        // Borrower must confirm pickup first.
        vm.prank(borrower);
        rental.confirmPickup(1);

        // Move time beyond the return deadline.
        vm.warp(block.timestamp + 2 days + 1);

        // Owner opens a dispute because equipment was not returned.
        vm.prank(owner);
        rental.openDispute(1, "lateReturnEvidenceCID");

        // Without a reported return, full deposit goes to owner.
        rental.resolveDispute(1, 2 ether);

        CampusEquipmentRental.Booking memory booking = rental.getBooking(1);

        assertEq(uint256(booking.status), uint256(CampusEquipmentRental.BookingStatus.Resolved));

        assertEq(booking.ownerDepositAward, 2 ether);

        assertEq(rental.getWithdrawableBalance(coordinator), 0.02 ether);

        // Owner receives 0.98 ETH rental + 2 ETH deposit.
        assertEq(rental.getWithdrawableBalance(owner), 2.98 ether);

        assertEq(rental.getWithdrawableBalance(borrower), 0);

        // Listing remains unavailable because return was not reported.
        CampusEquipmentRental.Listing memory listing = rental.getListing(1);

        assertEq(uint256(listing.status), uint256(CampusEquipmentRental.ListingStatus.Unavailable));
    }

    // ---------------------------------------------------------
    // TEST 10: WITHDRAW FUNDS
    // ---------------------------------------------------------

    function testClaimFunds() public {
        _createBooking();

        vm.prank(borrower);
        rental.cancelBooking(1);

        uint256 balanceBefore = borrower.balance;

        vm.prank(borrower);
        rental.claimFunds();

        assertEq(borrower.balance, balanceBefore + rentalFee + deposit);

        assertEq(rental.getWithdrawableBalance(borrower), 0);
    }

    // ---------------------------------------------------------
    // GUARD / REJECTION TESTS (Checkpoint 2 & 4 proof)
    // ---------------------------------------------------------

    function testRevertWrongPaymentTooLow() public {
        _createListing();

        vm.prank(borrower);
        vm.expectRevert(
            abi.encodeWithSelector(
                CampusEquipmentRental.IncorrectPayment.selector, rentalFee + deposit, rentalFee + deposit - 1
            )
        );
        rental.bookListing{value: rentalFee + deposit - 1}(1, block.timestamp + 1 days, block.timestamp + 2 days);
    }

    function testRevertWrongPaymentTooHigh() public {
        _createListing();

        vm.prank(borrower);
        vm.expectRevert(
            abi.encodeWithSelector(
                CampusEquipmentRental.IncorrectPayment.selector, rentalFee + deposit, rentalFee + deposit + 1
            )
        );
        rental.bookListing{value: rentalFee + deposit + 1}(1, block.timestamp + 1 days, block.timestamp + 2 days);
    }

    function testRevertCoordinatorCannotRegister() public {
        vm.expectRevert(abi.encodeWithSelector(CampusEquipmentRental.CoordinatorCannotBeUser.selector));
        rental.registerUser("Coordinator", "coordinatorAvatarCID");
    }

    function testRevertUnregisteredUserCannotList() public {
        address stranger = makeAddr("stranger");

        vm.prank(stranger);
        vm.expectRevert(
            abi.encodeWithSelector(CampusEquipmentRental.NotRegisteredUser.selector, stranger)
        );
        rental.createListing(rentalFee, deposit, "equipmentDetailsCID");
    }

    function testRevertOwnerCannotBookOwnListing() public {
        _createListing();

        vm.prank(owner);
        vm.expectRevert(bytes("Owner cannot book own listing"));
        rental.bookListing{value: rentalFee + deposit}(1, block.timestamp + 1 days, block.timestamp + 2 days);
    }

    function testRevertListingCannotBeDoubleBooked() public {
        _createBooking();

        address secondBorrower = makeAddr("secondBorrower");
        vm.deal(secondBorrower, 10 ether);

        vm.prank(secondBorrower);
        rental.registerUser("Second Borrower", "secondBorrowerAvatarCID");

        vm.prank(secondBorrower);
        vm.expectRevert(bytes("Listing is not available"));
        rental.bookListing{value: rentalFee + deposit}(1, block.timestamp + 1 days, block.timestamp + 2 days);
    }

    function testRevertOnlyBorrowerCanConfirmPickup() public {
        _createBooking();

        vm.prank(owner);
        vm.expectRevert(bytes("Only borrower can confirm pickup"));
        rental.confirmPickup(1);
    }

    function testRevertOnlyOwnerCanApproveReturn() public {
        _createBooking();

        vm.prank(borrower);
        rental.confirmPickup(1);

        vm.prank(borrower);
        rental.reportReturn(1, "returnProofCID");

        vm.prank(borrower);
        vm.expectRevert(bytes("Only owner can approve return"));
        rental.approveReturn(1);
    }

    function testRevertOnlyCoordinatorCanResolveDispute() public {
        _createBooking();

        vm.prank(borrower);
        rental.confirmPickup(1);

        vm.prank(borrower);
        rental.reportReturn(1, "returnProofCID");

        vm.prank(borrower);
        rental.openDispute(1, "evidenceCID");

        vm.prank(borrower);
        vm.expectRevert(
            abi.encodeWithSelector(CampusEquipmentRental.NotCoordinator.selector, borrower)
        );
        rental.resolveDispute(1, 0);
    }
}
