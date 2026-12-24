// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC20Permit} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Permit.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

interface IReputationRegistry {
    function record(address member, int256 delta) external;
}

/// @notice GIWA Dojang's Verified Address registry (EAS-based). `isVerified` is true
///         when `attesterId`'s issuer (e.g. Upbit Korea) has KYC-verified `account`.
interface IDojangScroll {
    function isVerified(address account, bytes32 attesterId) external view returns (bool);
}

/// @title Circle — a trustless rotating savings club (Korean "kye" / 곗돈).
/// @notice Members contribute a fixed amount each round; the contract escrows the
///         pot and pays the scheduled recipient. There is NO admin key that can
///         drain funds — that non-custodial guarantee is the entire product.
/// @dev Deployed as an EIP-1167 clone, so state is set via initialize(), not a
///      constructor. Payout order is fixed at creation to avoid manipulation.
contract Circle is ReentrancyGuard {
    using SafeERC20 for IERC20;

    /// @notice Lets an app tell which features a circle has. Absent before 1.2, the
    ///         first version with leave() and joinWithPermit().
    string public constant version = "1.2";

    // --- config (set once in initialize) ---
    IERC20 public token;
    uint256 public contribution; // fixed amount per member per round
    uint256 public roundDuration; // seconds per round
    uint256 public bond; // posted on join, slashable on a missed round
    address public reputation; // optional ReputationRegistry (address(0) = off)
    address[] public payoutOrder; // who is paid each round, in order
    // Optional "verified members only" gate via GIWA Dojang (address(0) = open circle).
    // Chosen by the factory, never by the organizer, and checked only at creation:
    // it can stop a circle being created, but it has no say over where funds go.
    address public verifier; // DojangScroll
    bytes32 public attesterId; // which Dojang issuer must have verified each member

    // --- lifecycle state ---
    bool public initialized;
    bool public started;
    bool public finished;
    uint256 public currentRound; // 0-indexed; also index into payoutOrder
    uint256 public roundStart; // timestamp the current round opened

    // --- member state ---
    mapping(address => bool) public isMember;
    mapping(address => uint256) public bondOf;
    mapping(uint256 => mapping(address => bool)) public paid; // round => member => paid?
    mapping(uint256 => uint256) public potOf; // round => escrowed pot

    // solvency invariant support: everything the contract still owes to members
    uint256 public totalBonds; // sum of live bonds held
    uint256 public escrowedPot; // contributions/slashes not yet paid out

    event Initialized(address indexed token, uint256 contribution, uint256 members);
    event Joined(address indexed member);
    event Left(address indexed member, uint256 bondReturned);
    event Started(uint256 timestamp);
    event Contributed(address indexed member, uint256 indexed round);
    event Slashed(address indexed member, uint256 indexed round, uint256 amount);
    event RoundClosed(uint256 indexed round, address indexed recipient, uint256 amount);
    event Finished();

    modifier onlyStarted() {
        require(started && !finished, "not active");
        _;
    }

    /// @notice One-time setup for a cloned Circle.
    function initialize(
        IERC20 _token,
        uint256 _contribution,
        uint256 _roundDuration,
        uint256 _bond,
        address _reputation,
        address[] calldata _payoutOrder,
        address _verifier,
        bytes32 _attesterId
    ) external {
        require(!initialized, "initialized");
        require(address(_token) != address(0), "token=0");
        require(_contribution > 0, "contribution=0");
        require(_roundDuration > 0, "duration=0");
        require(_payoutOrder.length >= 2, "need >=2 members");

        // reject duplicate members (would break rotation + accounting)
        for (uint256 i; i < _payoutOrder.length; i++) {
            require(_payoutOrder[i] != address(0), "member=0");
            for (uint256 j = i + 1; j < _payoutOrder.length; j++) {
                require(_payoutOrder[i] != _payoutOrder[j], "dup member");
            }
        }

        // Verified circles: every invitee must be verified when the circle is created.
        // Checked here only, not again at join or leave: a verification that lapses
        // later must never stall a circle or hold back anyone's bond.
        if (_verifier != address(0)) {
            for (uint256 i; i < _payoutOrder.length; i++) {
                require(IDojangScroll(_verifier).isVerified(_payoutOrder[i], _attesterId), "member not verified");
            }
        }

        initialized = true;
        token = _token;
        contribution = _contribution;
        roundDuration = _roundDuration;
        bond = _bond;
        reputation = _reputation;
        payoutOrder = _payoutOrder;
        verifier = _verifier;
        attesterId = _attesterId;

        emit Initialized(address(_token), _contribution, _payoutOrder.length);
    }

    /// @notice Join the circle by posting the required bond. Only invited addresses.
    function join() external nonReentrant {
        _join();
    }

    /// @notice Join with one signature and one transaction, for tokens with EIP-2612
    ///         permit. The signed `value` can cover the bond and every round, so
    ///         contribute() needs no further approval.
    /// @dev The permit result is ignored on purpose: anyone can submit a permit they see
    ///      in the mempool, which would make a second submit revert. What decides is the
    ///      allowance, and _join() fails if that is too small.
    function joinWithPermit(uint256 value, uint256 deadline, uint8 v, bytes32 r, bytes32 s) external nonReentrant {
        try IERC20Permit(address(token)).permit(msg.sender, address(this), value, deadline, v, r, s) {} catch {}
        _join();
    }

    function _join() internal {
        require(initialized && !started, "join closed");
        require(_invited(msg.sender), "not invited");
        require(!isMember[msg.sender], "already joined");

        isMember[msg.sender] = true;
        bondOf[msg.sender] = bond;
        totalBonds += bond;
        if (bond > 0) token.safeTransferFrom(msg.sender, address(this), bond);

        emit Joined(msg.sender);
    }

    /// @notice Leave a circle that has not started and take the full bond back.
    ///         Only the member can do this, and only for their own bond: nobody can be
    ///         pushed out. The seat stays reserved, so the member may join again later.
    /// @dev Closed by start(): from then on the bond protects the other members. If a
    ///      leave lands before a start, start() reverts because a member is missing.
    ///      Reputation is untouched, because no round had begun.
    function leave() external nonReentrant {
        require(!started, "already started");
        require(isMember[msg.sender], "not member");

        uint256 amt = bondOf[msg.sender];
        isMember[msg.sender] = false;
        bondOf[msg.sender] = 0;
        totalBonds -= amt;
        if (amt > 0) token.safeTransfer(msg.sender, amt);

        emit Left(msg.sender, amt);
    }

    /// @notice Anyone can start the circle once every invited member has joined.
    function start() external nonReentrant {
        require(initialized && !started, "already started");
        for (uint256 i; i < payoutOrder.length; i++) {
            require(isMember[payoutOrder[i]], "members missing");
        }
        started = true;
        roundStart = block.timestamp;
        emit Started(block.timestamp);
    }

    /// @notice Contribute this round's fixed amount into escrow.
    function contribute() external nonReentrant onlyStarted {
        require(isMember[msg.sender], "not member");
        require(!paid[currentRound][msg.sender], "already paid");

        paid[currentRound][msg.sender] = true;
        potOf[currentRound] += contribution;
        escrowedPot += contribution;
        token.safeTransferFrom(msg.sender, address(this), contribution);

        emit Contributed(msg.sender, currentRound);
    }

    /// @notice Settle the current round: slash no-shows, pay the scheduled recipient,
    ///         advance to the next round (or finish). Callable by anyone after the
    ///         round window elapses. Recipient is fixed by payoutOrder — not caller-chosen.
    function closeRound() external nonReentrant onlyStarted {
        require(block.timestamp >= roundStart + roundDuration, "round not over");

        uint256 round = currentRound;
        address recipient = payoutOrder[round];
        uint256 pot = potOf[round];

        // Effects: slash members who missed this round into the pot.
        for (uint256 i; i < payoutOrder.length; i++) {
            address m = payoutOrder[i];
            if (!paid[round][m] && bondOf[m] > 0) {
                uint256 s = bondOf[m] >= contribution ? contribution : bondOf[m];
                bondOf[m] -= s;
                totalBonds -= s;
                pot += s;
                escrowedPot += s; // moved from bonds bucket into payable pot
                if (reputation != address(0)) IReputationRegistry(reputation).record(m, -1);
                emit Slashed(m, round, s);
            } else if (paid[round][m] && reputation != address(0)) {
                IReputationRegistry(reputation).record(m, 1);
            }
        }

        escrowedPot -= pot;
        currentRound = round + 1;
        roundStart = block.timestamp;
        if (currentRound >= payoutOrder.length) {
            finished = true;
            emit Finished();
        }

        // Interactions last.
        token.safeTransfer(recipient, pot);
        emit RoundClosed(round, recipient, pot);
    }

    /// @notice After the circle finishes, members withdraw any bond still standing.
    function withdrawBond() external nonReentrant {
        require(finished, "not finished");
        uint256 amt = bondOf[msg.sender];
        require(amt > 0, "nothing to withdraw");
        bondOf[msg.sender] = 0;
        totalBonds -= amt;
        token.safeTransfer(msg.sender, amt);
    }

    // --- views ---
    function members() external view returns (address[] memory) {
        return payoutOrder;
    }

    /// @notice True if only Dojang-verified wallets may join this circle.
    function verifiedOnly() external view returns (bool) {
        return verifier != address(0);
    }

    function memberCount() external view returns (uint256) {
        return payoutOrder.length;
    }

    /// @dev Solvency invariant: the token the contract holds must cover everything
    ///      it still owes (live bonds + unpaid escrow). Used by invariant tests.
    function obligations() external view returns (uint256) {
        return totalBonds + escrowedPot;
    }

    function _invited(address a) internal view returns (bool) {
        for (uint256 i; i < payoutOrder.length; i++) {
            if (payoutOrder[i] == a) return true;
        }
        return false;
    }
}
