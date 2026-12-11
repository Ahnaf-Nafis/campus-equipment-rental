// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.20;

import {Script} from "forge-std/Script.sol";
import {CampusEquipmentRental} from "../src/CampusEquipmentRental.sol";

contract DeployCampusEquipmentRental is Script {
    function run() external returns (CampusEquipmentRental deployed) {
        vm.startBroadcast();

        deployed = new CampusEquipmentRental();

        vm.stopBroadcast();
    }
}
