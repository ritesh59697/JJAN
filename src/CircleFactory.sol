// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Clones} from "@openzeppelin/contracts/proxy/Clones.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Circle} from "./Circle.sol";
import {ReputationRegistry} from "./ReputationRegistry.sol";

/// @title CircleFactory — deploys cheap EIP-1167 clones of the Circle implementation.
/// @notice One implementation is deployed once; every new savings circle is a
///         minimal proxy, so creating a circle costs a fraction of a full deploy.
contract CircleFactory {
    address public immutable implementation;
    ReputationRegistry public immutable reputation;
    /// @notice GIWA Dojang Verified Address registry used for verified-only circles
    ///         (address(0) disables them), and the issuer whose verification counts.
    address public immutable verifier;
    bytes32 public immutable attesterId;

    address[] public circles;
    mapping(address => address[]) public circlesOf; // organizer => circles created

    event CircleCreated(address indexed circle, address indexed organizer, uint256 members);

    constructor(address _implementation, ReputationRegistry _reputation, address _verifier, bytes32 _attesterId) {
        require(_implementation != address(0), "impl=0");
        require(_verifier == address(0) || _attesterId != bytes32(0), "attester=0");
        implementation = _implementation;
        reputation = _reputation;
        verifier = _verifier;
        attesterId = _attesterId;
    }

    /// @notice Create and initialize a new savings circle.
    /// @param verifiedOnly if true, every member must be a GIWA Dojang Verified
    ///        Address (KYC-verified by the factory's issuer), checked at creation.
    function createCircle(
        IERC20 token,
        uint256 contribution,
        uint256 roundDuration,
        uint256 bond,
        address[] calldata payoutOrder,
        bool verifiedOnly
    ) external returns (address circle) {
        require(!verifiedOnly || verifier != address(0), "verification unavailable");
        circle = Clones.clone(implementation);
        Circle(circle)
            .initialize(
                token,
                contribution,
                roundDuration,
                bond,
                address(reputation),
                payoutOrder,
                verifiedOnly ? verifier : address(0),
                verifiedOnly ? attesterId : bytes32(0)
            );

        // authorize this circle to write reputation deltas
        if (address(reputation) != address(0)) {
            reputation.authorize(circle);
        }

        circles.push(circle);
        circlesOf[msg.sender].push(circle);
        emit CircleCreated(circle, msg.sender, payoutOrder.length);
    }

    function allCircles() external view returns (address[] memory) {
        return circles;
    }

    function circleCount() external view returns (uint256) {
        return circles.length;
    }
}
