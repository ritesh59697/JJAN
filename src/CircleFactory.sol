// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Clones} from "@openzeppelin/contracts/proxy/Clones.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {MessageHashUtils} from "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";
import {Circle, IDojangScroll} from "./Circle.sol";
import {ReputationRegistry} from "./ReputationRegistry.sol";

/// @title CircleFactory — deploys cheap EIP-1167 clones of the Circle implementation.
/// @notice One implementation is deployed once; every new savings circle is a
///         minimal proxy, so creating a circle costs a fraction of a full deploy.
///
///         Two ways to create one: list every wallet yourself (createCircle), or share an
///         invite link (openInvite), let friends ask for a seat, and lock the order. An
///         invite holds no money. The circle, with its fixed payout order, only comes into
///         being at lockOrder, so nobody can pay before the order is final.
contract CircleFactory {
    address public immutable implementation;
    ReputationRegistry public immutable reputation;
    /// @notice GIWA Dojang Verified Address registry used for verified-only circles
    ///         (address(0) disables them), and the issuer whose verification counts.
    address public immutable verifier;
    bytes32 public immutable attesterId;

    address[] public circles;
    mapping(address => address[]) public circlesOf; // organizer => circles created

    struct Invite {
        address organizer;
        IERC20 token;
        uint256 contribution;
        uint256 roundDuration;
        uint256 bond;
        uint256 seats;
        bool verifiedOnly;
        address linkKey; // public half of the key inside the link; address(0) = no new asks
        address circle; // set once the order is locked
    }

    struct Ask {
        address who;
        bytes note; // nickname, encrypted by the app with the link's secret
    }

    /// @notice Longest note accepted with an ask, in bytes.
    uint256 public constant MAX_NOTE = 256;

    Invite[] internal _invites;
    mapping(address => uint256[]) internal _invitesOf; // organizer => invite ids
    mapping(uint256 => Ask[]) internal _asks;
    mapping(uint256 => mapping(address => bool)) public hasAsked; // invite => wallet => asked?

    event InviteOpened(uint256 indexed id, address indexed organizer, uint256 seats);
    event LinkReplaced(uint256 indexed id);
    event SeatAsked(uint256 indexed id, address indexed who);
    event OrderLocked(uint256 indexed id, address indexed circle);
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
        return _create(token, contribution, roundDuration, bond, payoutOrder, verifiedOnly);
    }

    // --- invite links ---

    /// @notice Offer seats in a future circle. The terms are fixed here, so what friends
    ///         read when they ask for a seat is what the circle will have.
    /// @param linkKey address of a throwaway key whose private half travels in the link.
    function openInvite(
        IERC20 token,
        uint256 contribution,
        uint256 roundDuration,
        uint256 bond,
        uint256 seats,
        bool verifiedOnly,
        address linkKey
    ) external returns (uint256 id) {
        require(address(token) != address(0), "token=0");
        require(contribution > 0, "contribution=0");
        require(roundDuration > 0, "duration=0");
        require(seats >= 2, "need >=2 members");
        require(!verifiedOnly || verifier != address(0), "verification unavailable");
        require(linkKey != address(0), "link=0");

        id = _invites.length;
        _invites.push(
            Invite(msg.sender, token, contribution, roundDuration, bond, seats, verifiedOnly, linkKey, address(0))
        );
        _invitesOf[msg.sender].push(id);
        emit InviteOpened(id, msg.sender, seats);
    }

    /// @notice Turn the old link off and use a new one, or address(0) to stop new asks.
    ///         Earlier asks stay listed. They give no seat: the organizer still picks.
    function replaceLink(uint256 id, address linkKey) external {
        Invite storage inv = _invites[id];
        require(msg.sender == inv.organizer, "not organizer");
        require(inv.circle == address(0), "order locked");
        inv.linkKey = linkKey;
        emit LinkReplaced(id);
    }

    /// @notice Ask for a seat with the link. This is only a request: it takes no seat and
    ///         moves no money, so a leaked link can add names to a list and nothing more.
    /// @param sig the link key's signature over askDigest(id, msg.sender). It names the
    ///        asker, so copying it from the mempool is useless to anyone else.
    function askSeat(uint256 id, bytes calldata note, bytes calldata sig) external {
        Invite storage inv = _invites[id];
        require(inv.circle == address(0), "order locked");
        require(msg.sender != inv.organizer, "organizer has a seat");
        require(!hasAsked[id][msg.sender], "already asked");
        require(note.length <= MAX_NOTE, "note too long");
        (address signer, ECDSA.RecoverError err,) =
            ECDSA.tryRecover(MessageHashUtils.toEthSignedMessageHash(askDigest(id, msg.sender)), sig);
        require(err == ECDSA.RecoverError.NoError && signer == inv.linkKey, "bad link");
        require(!inv.verifiedOnly || IDojangScroll(verifier).isVerified(msg.sender, attesterId), "member not verified");

        hasAsked[id][msg.sender] = true;
        _asks[id].push(Ask(msg.sender, note));
        emit SeatAsked(id, msg.sender);
    }

    /// @notice Organizer picks who is in and the payout order. This creates the circle, and
    ///         the order can never change after it. Only wallets that asked (or the
    ///         organizer) can be listed, so nobody is put in a circle they did not ask for.
    function lockOrder(uint256 id, address[] calldata payoutOrder) external returns (address circle) {
        Invite storage inv = _invites[id];
        require(msg.sender == inv.organizer, "not organizer");
        require(inv.circle == address(0), "order locked");
        require(payoutOrder.length == inv.seats, "fill every seat");
        for (uint256 i; i < payoutOrder.length; i++) {
            require(payoutOrder[i] == inv.organizer || hasAsked[id][payoutOrder[i]], "has not asked");
        }
        circle = _create(inv.token, inv.contribution, inv.roundDuration, inv.bond, payoutOrder, inv.verifiedOnly);
        inv.circle = circle;
        emit OrderLocked(id, circle);
    }

    /// @notice What the link key signs for `who` to ask for a seat.
    function askDigest(uint256 id, address who) public view returns (bytes32) {
        return keccak256(abi.encode(block.chainid, address(this), id, who));
    }

    function invite(uint256 id) external view returns (Invite memory) {
        return _invites[id];
    }

    function invitesOf(address organizer) external view returns (uint256[] memory) {
        return _invitesOf[organizer];
    }

    function askCount(uint256 id) external view returns (uint256) {
        return _asks[id].length;
    }

    /// @notice Asks in the order they came in, at most `max` starting at `from`.
    function asks(uint256 id, uint256 from, uint256 max) external view returns (Ask[] memory page) {
        uint256 total = _asks[id].length;
        uint256 n = from >= total ? 0 : total - from;
        if (n > max) n = max;
        page = new Ask[](n);
        for (uint256 i; i < n; i++) {
            page[i] = _asks[id][from + i];
        }
    }

    // --- shared ---

    function _create(
        IERC20 token,
        uint256 contribution,
        uint256 roundDuration,
        uint256 bond,
        address[] calldata payoutOrder,
        bool verifiedOnly
    ) internal returns (address circle) {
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
