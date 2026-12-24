// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {StdInvariant} from "forge-std/StdInvariant.sol";
import {Circle} from "../src/Circle.sol";
import {CircleFactory} from "../src/CircleFactory.sol";
import {ReputationRegistry} from "../src/ReputationRegistry.sol";
import {MockKRW} from "../src/mocks/MockKRW.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/// @dev Drives a live Circle through random join/contribute/close/withdraw sequences.
contract CircleHandler is Test {
    Circle public c;
    MockKRW public token;
    address[3] public us;
    uint256 public duration;

    // ghosts: prove the random runs really reach these paths
    uint256 public leaves;
    uint256 public closes;
    // set if a leave ever succeeds after start or pays back less than the full bond
    bool public badLeave;

    constructor(Circle _c, MockKRW _token, address[3] memory _us, uint256 _dur) {
        c = _c;
        token = _token;
        us = _us;
        duration = _dur;
    }

    function _actor(uint256 seed) internal view returns (address) {
        return us[seed % 3];
    }

    function join(uint256 seed) external {
        address a = _actor(seed);
        vm.startPrank(a);
        token.approve(address(c), type(uint256).max);
        try c.join() {} catch {}
        vm.stopPrank();
    }

    function leave(uint256 seed) external {
        address a = _actor(seed);
        bool wasStarted = c.started();
        uint256 owed = c.bondOf(a);
        uint256 before = token.balanceOf(a);
        vm.prank(a);
        try c.leave() {
            if (wasStarted || token.balanceOf(a) - before != owed) badLeave = true;
            leaves++;
        } catch {}
    }

    function start() external {
        try c.start() {} catch {}
    }

    /// Fill every seat and start, so runs reach the paid rounds despite leave().
    function joinAllAndStart() external {
        for (uint256 i; i < 3; i++) {
            vm.startPrank(us[i]);
            token.approve(address(c), type(uint256).max);
            try c.join() {} catch {}
            vm.stopPrank();
        }
        try c.start() {} catch {}
    }

    function contribute(uint256 seed) external {
        address a = _actor(seed);
        vm.prank(a);
        try c.contribute() {} catch {}
    }

    function closeRound(uint256 warpBy) external {
        vm.warp(block.timestamp + (warpBy % (duration * 2)) + 1);
        try c.closeRound() {
            closes++;
        } catch {}
    }

    function withdrawBond(uint256 seed) external {
        address a = _actor(seed);
        vm.prank(a);
        try c.withdrawBond() {} catch {}
    }
}

contract CircleInvariantTest is StdInvariant, Test {
    Circle c;
    MockKRW token;
    CircleHandler handler;

    function setUp() public {
        address alice = makeAddr("alice");
        address bob = makeAddr("bob");
        address carol = makeAddr("carol");

        Circle impl = new Circle();
        address predicted = vm.computeCreateAddress(address(this), vm.getNonce(address(this)) + 1);
        ReputationRegistry registry = new ReputationRegistry(predicted);
        CircleFactory factory = new CircleFactory(address(impl), registry, address(0), bytes32(0));

        token = new MockKRW();
        address[3] memory us = [alice, bob, carol];
        for (uint256 i; i < 3; i++) {
            token.mintTo(us[i], 100_000_000e18);
        }

        address[] memory order = new address[](3);
        order[0] = alice;
        order[1] = bob;
        order[2] = carol;
        c = Circle(factory.createCircle(IERC20(address(token)), 100_000e18, 7 days, 50_000e18, order, false));

        handler = new CircleHandler(c, token, us, 7 days);
        targetContract(address(handler));
    }

    /// @notice The Circle's token balance must ALWAYS be enough to cover everything
    ///         it still owes members (live bonds + unpaid escrow). If this ever
    ///         breaks, some member's money became unbacked. It must never break.
    function invariant_Solvency() public view {
        assertGe(token.balanceOf(address(c)), c.obligations(), "circle is insolvent");
    }

    /// @notice The bond total always matches the members' own bonds, and before start
    ///         the circle holds exactly what it can hand back through leave().
    function invariant_BondsAddUp() public view {
        uint256 sum;
        for (uint256 i; i < 3; i++) {
            address a = handler.us(i);
            sum += c.bondOf(a);
            if (!c.isMember(a)) assertEq(c.bondOf(a), 0, "bond without a seat");
        }
        assertEq(c.totalBonds(), sum, "bond total drifted");
        assertFalse(handler.badLeave(), "leave after start, or short refund");
        if (!c.started()) {
            assertEq(token.balanceOf(address(c)), sum, "exit not fully backed");
        }
    }

    /// Not an invariant: a fixed walk showing the handler reaches both paths.
    function test_HandlerReachesLeaveAndClose() public {
        handler.join(0);
        handler.leave(0);
        handler.joinAllAndStart();
        handler.closeRound(handler.duration());
        assertEq(handler.leaves(), 1);
        assertEq(handler.closes(), 1);
    }
}
