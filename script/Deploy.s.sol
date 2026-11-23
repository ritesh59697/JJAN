// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {Circle} from "../src/Circle.sol";
import {CircleFactory} from "../src/CircleFactory.sol";
import {ReputationRegistry} from "../src/ReputationRegistry.sol";
import {MockKRW} from "../src/mocks/MockKRW.sol";

/// @notice Deploys the full Jjan stack to GIWA testnet.
/// Usage:
///   forge script script/Deploy.s.sol --rpc-url giwa_testnet --broadcast --verify
/// Optional env:
///   DOJANG_SCROLL       GIWA Dojang Verified Address registry (enables verified-only
///                       circles; see docs.giwa.io/giwa-ecosystem/dojang/contracts)
///   DOJANG_ATTESTER_ID  issuer whose verification counts (testnet faucet / Upbit Korea)
///   MKRW                reuse an existing mock stablecoin instead of deploying one
contract Deploy is Script {
    function run() external {
        uint256 pk = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(pk);

        vm.startBroadcast(pk);

        // 1. Circle implementation (logic only; clones point here).
        Circle impl = new Circle();

        // 2. Resolve the factory<->registry circular dependency by precomputing the
        //    factory address. Registry is deployed next (nonce n), factory after (n+1).
        uint64 nonce = vm.getNonce(deployer);
        address predictedFactory = vm.computeCreateAddress(deployer, nonce + 1);

        ReputationRegistry registry = new ReputationRegistry(predictedFactory);
        CircleFactory factory = new CircleFactory(
            address(impl), registry, vm.envOr("DOJANG_SCROLL", address(0)), vm.envOr("DOJANG_ATTESTER_ID", bytes32(0))
        );
        require(address(factory) == predictedFactory, "factory address mismatch");

        // 3. Testnet-only mock stablecoin (reused if MKRW is set, so balances carry over).
        address existing = vm.envOr("MKRW", address(0));
        MockKRW mkrw = existing != address(0) ? MockKRW(existing) : new MockKRW();

        vm.stopBroadcast();

        console2.log("Circle implementation:", address(impl));
        console2.log("ReputationRegistry:   ", address(registry));
        console2.log("CircleFactory:        ", address(factory));
        console2.log("MockKRW (mKRW):       ", address(mkrw));
    }
}
