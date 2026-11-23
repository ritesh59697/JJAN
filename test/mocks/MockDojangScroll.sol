// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @notice Test stand-in for GIWA Dojang's DojangScroll Verified Address lookup.
contract MockDojangScroll {
    mapping(bytes32 => mapping(address => bool)) public verified;

    function setVerified(address account, bytes32 attesterId, bool v) external {
        verified[attesterId][account] = v;
    }

    function isVerified(address account, bytes32 attesterId) external view returns (bool) {
        return verified[attesterId][account];
    }
}
