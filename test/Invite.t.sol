// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {Circle} from "../src/Circle.sol";
import {CircleFactory} from "../src/CircleFactory.sol";
import {ReputationRegistry} from "../src/ReputationRegistry.sol";
import {MockKRW} from "../src/mocks/MockKRW.sol";
import {MockDojangScroll} from "./mocks/MockDojangScroll.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {MessageHashUtils} from "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";

/// @dev Same as the mKRW already live on GIWA Sepolia: no permit.
contract PlainToken is ERC20("Plain", "PLN") {
    function mintTo(address to, uint256 amount) external {
        _mint(to, amount);
    }
}

contract InviteTest is Test {
    CircleFactory factory;
    ReputationRegistry registry;
    MockKRW token;
    MockDojangScroll dojang;
    bytes32 constant ATTESTER = keccak256("test.attester");

    address org = makeAddr("organizer");
    address minji;
    uint256 minjiKey;
    address jun;
    uint256 junKey;
    address stranger = makeAddr("stranger");
    address link;
    uint256 linkKey;

    uint256 constant CONTRIB = 100_000e18;
    uint256 constant BOND = 50_000e18;
    uint256 constant DUR = 7 days;

    function setUp() public {
        (minji, minjiKey) = makeAddrAndKey("minji");
        (jun, junKey) = makeAddrAndKey("jun");
        (link, linkKey) = makeAddrAndKey("link");
        dojang = new MockDojangScroll();
        token = new MockKRW();
        Circle impl = new Circle();
        address predicted = vm.computeCreateAddress(address(this), vm.getNonce(address(this)) + 1);
        registry = new ReputationRegistry(predicted);
        factory = new CircleFactory(address(impl), registry, address(dojang), ATTESTER);
        address[4] memory us = [org, minji, jun, stranger];
        for (uint256 i; i < us.length; i++) {
            token.mintTo(us[i], 10_000_000e18);
        }
    }

    function _open(bool verifiedOnly) internal returns (uint256 id) {
        vm.prank(org);
        id = factory.openInvite(IERC20(address(token)), CONTRIB, DUR, BOND, 3, verifiedOnly, link);
    }

    function _sign(uint256 key, bytes32 digest) internal pure returns (bytes memory) {
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(key, MessageHashUtils.toEthSignedMessageHash(digest));
        return abi.encodePacked(r, s, v);
    }

    function _ask(uint256 id, address who) internal {
        bytes memory sig = _sign(linkKey, factory.askDigest(id, who));
        vm.prank(who);
        factory.askSeat(id, "note", sig);
    }

    function _order(address a, address b, address c) internal pure returns (address[] memory o) {
        o = new address[](3);
        (o[0], o[1], o[2]) = (a, b, c);
    }

    function _permit(uint256 key, address c, uint256 value, uint256 deadline)
        internal
        view
        returns (uint8 v, bytes32 r, bytes32 s)
    {
        address owner = vm.addr(key);
        bytes32 typehash =
            keccak256("Permit(address owner,address spender,uint256 value,uint256 nonce,uint256 deadline)");
        bytes32 h = keccak256(abi.encode(typehash, owner, c, value, token.nonces(owner), deadline));
        return vm.sign(key, MessageHashUtils.toTypedDataHash(token.DOMAIN_SEPARATOR(), h));
    }

    // --- the whole path, with one signature and one transaction to join ---
    function test_Invite_FullPath() public {
        uint256 id = _open(false);
        _ask(id, minji);
        _ask(id, jun);
        assertEq(factory.askCount(id), 2);

        vm.prank(org);
        Circle c = Circle(factory.lockOrder(id, _order(minji, org, jun)));
        assertEq(factory.invite(id).circle, address(c));
        assertEq(c.payoutOrder(0), minji);
        assertEq(c.contribution(), CONTRIB);
        assertEq(c.bond(), BOND);
        assertEq(c.roundDuration(), DUR);
        assertTrue(registry.isCircle(address(c)));
        assertEq(factory.circlesOf(org, 0), address(c), "credited to the organizer");

        uint256 whole = BOND + 3 * CONTRIB;
        uint256[2] memory keys = [minjiKey, junKey];
        for (uint256 i; i < 2; i++) {
            (uint8 v, bytes32 r, bytes32 s) = _permit(keys[i], address(c), whole, block.timestamp);
            vm.prank(vm.addr(keys[i]));
            c.joinWithPermit(whole, block.timestamp, v, r, s);
        }
        vm.startPrank(org);
        token.approve(address(c), whole);
        c.join();
        vm.stopPrank();
        c.start();

        address[3] memory us = [minji, org, jun];
        for (uint256 r; r < 3; r++) {
            for (uint256 i; i < 3; i++) {
                vm.prank(us[i]);
                c.contribute(); // no second approval anywhere
            }
            vm.warp(block.timestamp + DUR);
            c.closeRound();
        }
        for (uint256 i; i < 3; i++) {
            vm.prank(us[i]);
            c.withdrawBond();
            assertEq(token.balanceOf(us[i]), 10_000_000e18);
            assertEq(token.allowance(us[i], address(c)), 0, "nothing left approved");
        }
        assertEq(token.balanceOf(address(c)), 0);
    }

    // --- strangers, leaked links, copied transactions ---
    function test_Ask_CopiedSignatureIsUseless() public {
        uint256 id = _open(false);
        bytes memory sig = _sign(linkKey, factory.askDigest(id, minji));
        vm.prank(stranger); // front-runs minji with her own calldata
        vm.expectRevert("bad link");
        factory.askSeat(id, "", sig);
        vm.prank(minji);
        factory.askSeat(id, "", sig);
        assertTrue(factory.hasAsked(id, minji));
    }

    function test_Ask_SignatureBoundToInviteFactoryAndChain() public {
        uint256 id = _open(false);
        uint256 other = _open(false);
        bytes memory sig = _sign(linkKey, factory.askDigest(id, minji));
        vm.prank(minji);
        vm.expectRevert("bad link");
        factory.askSeat(other, "", sig);

        CircleFactory f2 = new CircleFactory(address(new Circle()), registry, address(0), bytes32(0));
        f2.openInvite(IERC20(address(token)), CONTRIB, DUR, BOND, 3, false, link);
        vm.prank(minji);
        vm.expectRevert("bad link");
        f2.askSeat(0, "", sig);

        vm.chainId(block.chainid + 1);
        vm.prank(minji);
        vm.expectRevert("bad link");
        factory.askSeat(id, "", sig);
    }

    /// A stranger holding a leaked link gets on the list, and nothing else.
    function test_Ask_LeakedLinkTakesNoSeat() public {
        uint256 id = _open(false);
        _ask(id, stranger);
        vm.prank(stranger);
        vm.expectRevert("not organizer");
        factory.lockOrder(id, _order(stranger, minji, jun));

        _ask(id, minji);
        _ask(id, jun);
        vm.prank(org);
        Circle c = Circle(factory.lockOrder(id, _order(org, minji, jun)));
        vm.startPrank(stranger);
        token.approve(address(c), type(uint256).max);
        vm.expectRevert("not invited");
        c.join();
        vm.stopPrank();
    }

    function test_Ask_GarbageSignatureRejected() public {
        uint256 id = _open(false);
        vm.startPrank(minji);
        vm.expectRevert("bad link");
        factory.askSeat(id, "", "");
        vm.expectRevert("bad link");
        factory.askSeat(id, "", new bytes(65));
        vm.stopPrank();
    }

    function test_Ask_OnceAndNotTheOrganizerAndShortNote() public {
        uint256 id = _open(false);
        _ask(id, minji);
        bytes memory sig = _sign(linkKey, factory.askDigest(id, minji));
        vm.prank(minji);
        vm.expectRevert("already asked");
        factory.askSeat(id, "", sig);

        sig = _sign(linkKey, factory.askDigest(id, org));
        vm.prank(org);
        vm.expectRevert("organizer has a seat");
        factory.askSeat(id, "", sig);

        sig = _sign(linkKey, factory.askDigest(id, jun));
        bytes memory long = new bytes(factory.MAX_NOTE() + 1);
        vm.prank(jun);
        vm.expectRevert("note too long");
        factory.askSeat(id, long, sig);
    }

    function test_ReplaceLink() public {
        uint256 id = _open(false);
        _ask(id, minji);
        (address link2, uint256 key2) = makeAddrAndKey("link2");
        vm.prank(stranger);
        vm.expectRevert("not organizer");
        factory.replaceLink(id, link2);
        vm.prank(org);
        factory.replaceLink(id, link2);

        bytes memory old = _sign(linkKey, factory.askDigest(id, jun));
        vm.prank(jun);
        vm.expectRevert("bad link");
        factory.askSeat(id, "", old);
        bytes memory fresh = _sign(key2, factory.askDigest(id, jun));
        vm.prank(jun);
        factory.askSeat(id, "", fresh);
        assertTrue(factory.hasAsked(id, minji), "earlier asks stay");

        // address(0) stops new asks; an unrecoverable signature must not match it
        vm.prank(org);
        factory.replaceLink(id, address(0));
        vm.prank(stranger);
        vm.expectRevert("bad link");
        factory.askSeat(id, "", new bytes(65));
    }

    // --- locking the order ---
    function test_Lock_Guards() public {
        uint256 id = _open(false);
        _ask(id, minji);
        vm.startPrank(org);
        vm.expectRevert("has not asked");
        factory.lockOrder(id, _order(org, minji, jun));
        address[] memory two = new address[](2);
        (two[0], two[1]) = (org, minji);
        vm.expectRevert("fill every seat");
        factory.lockOrder(id, two);
        vm.expectRevert("dup member");
        factory.lockOrder(id, _order(org, minji, minji));
        vm.stopPrank();

        _ask(id, jun);
        vm.startPrank(org);
        factory.lockOrder(id, _order(jun, org, minji));
        vm.expectRevert("order locked");
        factory.lockOrder(id, _order(org, jun, minji));
        vm.expectRevert("order locked");
        factory.replaceLink(id, link);
        vm.stopPrank();
        bytes memory sig = _sign(linkKey, factory.askDigest(id, stranger));
        vm.prank(stranger);
        vm.expectRevert("order locked");
        factory.askSeat(id, "", sig);
    }

    function test_Verified_CheckedAtAskAndAtLock() public {
        uint256 id = _open(true);
        dojang.setVerified(org, ATTESTER, true);
        dojang.setVerified(minji, ATTESTER, true);
        bytes memory sig = _sign(linkKey, factory.askDigest(id, jun));
        vm.prank(jun);
        vm.expectRevert("member not verified");
        factory.askSeat(id, "", sig);

        dojang.setVerified(jun, ATTESTER, true);
        _ask(id, minji);
        _ask(id, jun);
        dojang.setVerified(jun, ATTESTER, false); // lapses before the lock, no money in yet
        vm.prank(org);
        vm.expectRevert("member not verified");
        factory.lockOrder(id, _order(org, minji, jun));
        dojang.setVerified(jun, ATTESTER, true);
        vm.prank(org);
        assertTrue(Circle(factory.lockOrder(id, _order(org, minji, jun))).verifiedOnly());
    }

    function test_Open_Guards() public {
        IERC20 t = IERC20(address(token));
        vm.expectRevert("token=0");
        factory.openInvite(IERC20(address(0)), CONTRIB, DUR, BOND, 3, false, link);
        vm.expectRevert("contribution=0");
        factory.openInvite(t, 0, DUR, BOND, 3, false, link);
        vm.expectRevert("duration=0");
        factory.openInvite(t, CONTRIB, 0, BOND, 3, false, link);
        vm.expectRevert("need >=2 members");
        factory.openInvite(t, CONTRIB, DUR, BOND, 1, false, link);
        vm.expectRevert("link=0");
        factory.openInvite(t, CONTRIB, DUR, BOND, 3, false, address(0));
        CircleFactory plain = new CircleFactory(address(new Circle()), registry, address(0), bytes32(0));
        vm.expectRevert("verification unavailable");
        plain.openInvite(t, CONTRIB, DUR, BOND, 3, true, link);
    }

    function test_Asks_Paging() public {
        uint256 id = _open(false);
        _ask(id, minji);
        _ask(id, jun);
        _ask(id, stranger);
        CircleFactory.Ask[] memory p = factory.asks(id, 1, 1);
        assertEq(p.length, 1);
        assertEq(p[0].who, jun);
        assertEq(factory.asks(id, 0, type(uint256).max).length, 3);
        assertEq(factory.asks(id, 3, 5).length, 0);
        assertEq(factory.asks(id, type(uint256).max, 5).length, 0);
    }

    // --- joinWithPermit ---
    function _locked() internal returns (Circle c) {
        uint256 id = _open(false);
        _ask(id, minji);
        _ask(id, jun);
        vm.prank(org);
        c = Circle(factory.lockOrder(id, _order(minji, org, jun)));
    }

    function test_Permit_FrontRunCannotBlockJoin() public {
        Circle c = _locked();
        (uint8 v, bytes32 r, bytes32 s) = _permit(minjiKey, address(c), BOND, block.timestamp);
        vm.prank(stranger); // submits minji's permit first, spending the nonce
        token.permit(minji, address(c), BOND, block.timestamp, v, r, s);
        vm.prank(minji);
        c.joinWithPermit(BOND, block.timestamp, v, r, s);
        assertTrue(c.isMember(minji));
    }

    function test_Permit_SomeoneElsesSignatureCannotSpendTheirMoney() public {
        Circle c = _locked();
        (uint8 v, bytes32 r, bytes32 s) = _permit(junKey, address(c), BOND, block.timestamp);
        vm.prank(minji); // minji sends jun's signature
        vm.expectRevert();
        c.joinWithPermit(BOND, block.timestamp, v, r, s);
        assertFalse(c.isMember(minji));
        assertEq(token.balanceOf(jun), 10_000_000e18);
    }

    function test_Permit_ExpiredOrTooSmallReverts() public {
        Circle c = _locked();
        (uint8 v, bytes32 r, bytes32 s) = _permit(minjiKey, address(c), BOND, block.timestamp - 1);
        vm.prank(minji);
        vm.expectRevert();
        c.joinWithPermit(BOND, block.timestamp - 1, v, r, s);
        (v, r, s) = _permit(minjiKey, address(c), BOND - 1, block.timestamp);
        vm.prank(minji);
        vm.expectRevert();
        c.joinWithPermit(BOND - 1, block.timestamp, v, r, s);
    }

    function test_Permit_LeaveThenRejoin() public {
        Circle c = _locked();
        uint256 whole = BOND + 3 * CONTRIB;
        (uint8 v, bytes32 r, bytes32 s) = _permit(minjiKey, address(c), whole, block.timestamp);
        vm.startPrank(minji);
        c.joinWithPermit(whole, block.timestamp, v, r, s);
        c.leave();
        assertEq(token.balanceOf(minji), 10_000_000e18);
        c.join(); // allowance from the first signature still covers it
        vm.stopPrank();
        assertTrue(c.isMember(minji));
    }

    function test_TokenWithoutPermitStillJoins() public {
        PlainToken plain = new PlainToken();
        plain.mintTo(org, BOND);
        Circle c =
            Circle(factory.createCircle(IERC20(address(plain)), CONTRIB, DUR, BOND, _order(org, minji, jun), false));
        vm.startPrank(org);
        vm.expectRevert();
        c.joinWithPermit(BOND, block.timestamp, 27, bytes32(0), bytes32(0));
        plain.approve(address(c), BOND);
        c.joinWithPermit(BOND, block.timestamp, 27, bytes32(0), bytes32(0));
        vm.stopPrank();
        assertTrue(c.isMember(org));
    }

    // --- fuzz ---
    /// Only the exact wallet the link key signed for can use a signature.
    function testFuzz_Ask_OnlyTheNamedWallet(address who, uint256 wrongKey) public {
        vm.assume(who != minji && who != org && who != address(0));
        wrongKey = bound(wrongKey, 1, type(uint128).max);
        vm.assume(wrongKey != linkKey);
        uint256 id = _open(false);
        bytes memory forMinji = _sign(linkKey, factory.askDigest(id, minji));
        vm.prank(who);
        vm.expectRevert("bad link");
        factory.askSeat(id, "", forMinji);
        bytes memory forged = _sign(wrongKey, factory.askDigest(id, who));
        vm.prank(who);
        vm.expectRevert("bad link");
        factory.askSeat(id, "", forged);
    }

    /// A locked order only ever holds wallets that asked, or the organizer.
    function testFuzz_Lock_OnlyAskers(uint8 mask, uint8 perm) public {
        uint256 id = _open(false);
        address[3] memory pool = [minji, jun, stranger];
        bool[3] memory asked;
        for (uint256 i; i < 3; i++) {
            if (mask & (1 << i) != 0) {
                _ask(id, pool[i]);
                asked[i] = true;
            }
        }
        uint256 a = perm % 3;
        uint256 b = (a + 1 + (perm / 3) % 2) % 3;
        vm.prank(org);
        if (!asked[a] || !asked[b]) vm.expectRevert("has not asked");
        address made = factory.lockOrder(id, _order(pool[a], org, pool[b]));
        assertEq(factory.circleCount(), asked[a] && asked[b] ? 1 : 0);
        if (asked[a] && asked[b]) assertEq(Circle(made).payoutOrder(0), pool[a]);
    }
}
