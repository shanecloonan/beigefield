import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { summarizeBlendRuns, verdictOf } from "./board";
import { analyzeCoreSource, bytecodeCoreFindings, cloneImplementation, compilerVersionFor, corePromotes, decodeAddressArray, erc4626InflationFinding, rescoreReceipt, uncheckedEcrecover, uncheckedFlashCallback, uncheckedTokenCallback, vaultShareFeed } from "./core";
import { readFixture } from "./phases";

describe("bug bounty core rescoring", () => {
  it("raises a scanner No to Maybe when source or Slither shows a drain surface", () => {
    const leaky = analyzeCoreSource(readFixture("leaky"), "leaky");
    const safe = analyzeCoreSource(readFixture("safe"), "safe");
    assert.equal(corePromotes(leaky), true);
    assert.equal(corePromotes(safe), false);
    const promoted = rescoreReceipt({ bucket: "no", heat: 0, findings: [] }, leaky);
    assert.equal(promoted.bucket, "maybe");
    assert.equal(promoted.heat, 2);
    const quiet = rescoreReceipt({ bucket: "no", heat: 0, findings: [] }, safe);
    assert.equal(quiet.bucket, "no");
    assert.equal(quiet.heat, 0);
    const held = rescoreReceipt({
      bucket: "no",
      heat: 0,
      findings: [],
      heat_breakdown: { known_safe: true },
    }, leaky);
    assert.equal(held.bucket, "no");
    assert.equal(corePromotes([{
      engine: "bugbounty-core",
      kind: "core-surface",
      rule: "tools-missing",
      label: "Bug Bounty Potential",
      evidence: "missing",
    }]), false);
    assert.equal(compilerVersionFor("pragma solidity 0.4.24;"), "0.4.24");
    assert.equal(compilerVersionFor("pragma solidity ^0.5.16;"), "0.5.17");
    assert.equal(compilerVersionFor("pragma solidity ^0.8.1;"), "0.8.20");
    assert.equal(compilerVersionFor("pragma solidity >=0.6.0 <0.8.0;\npragma solidity 0.6.12;"), "0.6.12");
    assert.equal(compilerVersionFor("pragma solidity 0.5.12;"), "0.5.12");
    const proven = rescoreReceipt({
      bucket: "drain-found",
      heat: 3,
      findings: [{ kind: "drain-proof", rule: "no_third_party_balance_drop" }],
    }, leaky);
    assert.equal(proven.bucket, "drain-found");
    assert.equal(proven.heat, 3);
  });

  it("reads EVMole mutability and does not treat a pure dispatcher as a drain surface", () => {
    const leaky = "0x6080604052348015600e575f80fd5b50600436106026575f3560e01c80631817835814602a575b5f80fd5b60306032565b005b3373ffffffffffffffffffffffffffffffffffffffff166108fc4790811502906040515f60405180830381858888f193505050501580156074573d5f803e3d5ffd5b5056";
    const findings = bytecodeCoreFindings(leaky, ["poke()"]);
    assert.equal(findings.some((row) => row.rule === "bytecode-selfdestruct"), false);
    assert.equal(corePromotes([{
      engine: "bugbounty-core",
      kind: "core-surface",
      rule: "bytecode-selfdestruct",
      label: "Bug Bounty Potential",
      evidence: "opcode",
    }]), false);
    const board = summarizeBlendRuns([
      {
        address: "0x1111111111111111111111111111111111111111",
        kind: "blend",
        status: "done",
        blend_bucket: "no",
        heat: 0,
        blend_heat: 0,
        funds_usd: 500,
        blend_receipt: {
          bucket: "no",
          heat: 0,
          bugbounty_core: [{ rule: "unrestricted-balance-transfer", evidence: "A caller can transfer the contract balance." }],
        },
      },
      {
        address: "0x2222222222222222222222222222222222222222",
        kind: "blend",
        status: "done",
        blend_bucket: "no",
        heat: 0,
        funds_usd: 10,
      },
    ]);
    assert.equal(verdictOf({
      blend_bucket: "no",
      heat: 0,
      blend_receipt: { bugbounty_core: [{ rule: "slither-arbitrary-send-eth" }] },
    }).verdict, "maybe");
    assert.equal(board.totals.maybe, 1);
    assert.equal(board.totals.no, 1);
    assert.equal(board.leaderboard[0].verdict, "maybe");
    assert.equal(board.leaderboard[0].heat, 2);
  });

  it("treats a Heimdall-style decompile of an unrestricted transfer as a drain surface", () => {
    const decompiled = `
      function Unresolved_18178358() public payable {
        (bool success, bytes memory ret0) = address(msg.sender).transfer(address(this).balance);
      }
    `;
    const safe = `
      function withdraw(uint256 arg0) public {
        (bool success, bytes memory ret0) = address(msg.sender).transfer(arg0);
      }
      function balance() public view returns (uint256) { return address(this).balance; }
    `;
    assert.equal(corePromotes(analyzeCoreSource(decompiled, "decompiled")), true);
    assert.equal(corePromotes(analyzeCoreSource(safe, "safe-decompiled")), false);
    const delegated = analyzeCoreSource(`
      pragma solidity ^0.8.20;
      contract Delegate {
        function delegate(address to, bytes calldata data) external {
          (bool ok,) = to.delegatecall(data);
          require(ok);
        }
      }
    `, "delegate");
    assert.equal(delegated.some((row) => row.rule === "slither-controlled-delegatecall"), true);
    assert.equal(corePromotes(delegated), true);
    const reentrant = analyzeCoreSource(`
      pragma solidity ^0.8.20;
      contract R {
        mapping(address => uint256) public bal;
        function deposit() external payable { bal[msg.sender] += msg.value; }
        function withdraw() external {
          uint256 amount = bal[msg.sender];
          (bool ok,) = msg.sender.call{value: amount}("");
          require(ok);
          bal[msg.sender] = 0;
        }
      }
    `, "reentrant");
    assert.equal(reentrant.some((row) => row.rule === "slither-reentrancy-eth"), true);
    assert.equal(corePromotes(reentrant), true);
    assert.equal(uncheckedFlashCallback(`
      function uniswapV2Call(address sender, uint256 amount0, uint256 amount1, bytes calldata data) external {
        token.transfer(sender, amount0);
      }
    `)?.rule, "unchecked-flash-callback");
    assert.equal(uncheckedFlashCallback(`
      function uniswapV2Call(address sender, uint256 amount0, uint256 amount1, bytes calldata data) external {}
    `), null);
    assert.equal(uncheckedFlashCallback(`
      interface IUniswapV2Callee {
        function uniswapV2Call(address sender, uint amount0, uint amount1, bytes calldata data) external;
      }
      contract Pair {
        function swap() external {
          token.transfer(msg.sender, 1);
        }
      }
    `), null);
    assert.equal(corePromotes(analyzeCoreSource(`
      pragma solidity ^0.8.20;
      contract Owned {
        address owner;
        function destroy() external {
          require(msg.sender == owner);
          selfdestruct(payable(msg.sender));
        }
      }
    `, "owned-destroy")), false);
    assert.equal(uncheckedFlashCallback(`
      function uniswapV2Call(address sender, uint256 amount0, uint256 amount1, bytes calldata data) external {
        require(msg.sender == pair);
        token.transfer(sender, amount0);
      }
    `), null);
    const origin = analyzeCoreSource(`
      pragma solidity ^0.8.20;
      contract T {
        address owner;
        constructor() { owner = msg.sender; }
        function withdraw() external {
          require(tx.origin == owner);
          payable(msg.sender).transfer(address(this).balance);
        }
      }
    `, "origin");
    assert.equal(origin.some((row) => row.rule === "slither-tx-origin"), true);
    assert.equal(corePromotes(origin), true);
    assert.equal(uncheckedTokenCallback(`
      function tokensReceived(address, address, address, uint256, bytes calldata, bytes calldata) external {
        token.transfer(msg.sender, 1);
      }
    `), null);
    assert.equal(uncheckedTokenCallback(`
      function tokensReceived(address, address, address, uint256, bytes calldata, bytes calldata) external {
        token.transfer(operator, 1);
      }
    `)?.rule, "unchecked-token-callback");
    assert.equal(uncheckedTokenCallback(`
      function tokensReceived(address, address, address, uint256, bytes calldata, bytes calldata) external pure {}
    `), null);
    assert.equal(uncheckedTokenCallback(`
      function tokensReceived(address, address, address, uint256, bytes calldata, bytes calldata) external {
        require(msg.sender == token);
      }
    `), null);
    assert.equal(corePromotes([{
      engine: "bugbounty-core",
      kind: "core-surface",
      rule: "open-ownership",
      label: "Bug Bounty Potential",
      evidence: "owner",
    }]), true);
    assert.equal(corePromotes([{
      engine: "bugbounty-core",
      kind: "core-surface",
      rule: "open-mint",
      label: "Bug Bounty Potential",
      evidence: "mint",
    }]), true);
    assert.equal(uncheckedEcrecover(`
      function redeem(bytes32 hash, uint8 v, bytes32 r, bytes32 s) external {
        address signer = ecrecover(hash, v, r, s);
        require(signer == owner);
      }
    `)?.rule, "unchecked-ecrecover");
    assert.equal(uncheckedEcrecover(`
      function redeem(bytes32 hash, uint8 v, bytes32 r, bytes32 s) external {
        address signer = ecrecover(hash, v, r, s);
        require(signer != address(0));
        require(signer == owner);
      }
    `), null);
    assert.equal(corePromotes([{
      engine: "bugbounty-core",
      kind: "core-surface",
      rule: "open-rescue",
      label: "Bug Bounty Potential",
      evidence: "sweep",
    }]), true);
  });

  it("raises heat when a drain surface sits on a contract that still holds ETH", () => {
    const core = [{
      engine: "bugbounty-core" as const,
      kind: "core-surface" as const,
      rule: "unrestricted-balance-transfer",
      label: "Bug Bounty Potential",
      evidence: "A caller can transfer the contract balance.",
    }];
    const funded = rescoreReceipt({ bucket: "no", heat: 0, findings: [] }, core, 1n);
    assert.equal(funded.bucket, "maybe");
    assert.equal(funded.heat, 3);
    assert.equal(corePromotes([{
      engine: "bugbounty-core",
      kind: "core-surface",
      rule: "proxy-implementation-missing",
      label: "Bug Bounty Potential",
      evidence: "missing",
    }]), true);
    assert.equal(corePromotes([{
      engine: "bugbounty-core",
      kind: "core-surface",
      rule: "uninitialized-owner",
      label: "Bug Bounty Potential",
      evidence: "zero owner",
    }]), true);
    assert.equal(corePromotes([{
      engine: "bugbounty-core",
      kind: "core-surface",
      rule: "uninitialized-implementation",
      label: "Bug Bounty Potential",
      evidence: "open initializer",
    }]), true);
    const clone = "0x363d3d373d3d3d363d7311111111111111111111111111111111111111115af43d82803e903d91602b57fd5bf3";
    assert.equal(cloneImplementation(clone), "0x1111111111111111111111111111111111111111");
    assert.equal(cloneImplementation("0x6080604052"), "");
    assert.equal(vaultShareFeed("0x60006307a2d13a"), true);
    assert.equal(vaultShareFeed("0x6080604052"), false);
    assert.equal(corePromotes([{
      engine: "bugbounty-core",
      kind: "core-surface",
      rule: "oracle-vault-share-feed",
      label: "Bug Bounty Potential",
      evidence: "convertToAssets",
    }]), true);
    assert.equal(
      cloneImplementation("0x3660006000376110006000366000732157a7894439191e520825fe9399ab8655e0f7085af41558576110006000f3"),
      "0x2157a7894439191e520825fe9399ab8655e0f708",
    );
    const encoded = `0x${"0".repeat(62)}20${"0".repeat(63)}2${"0".repeat(24)}1111111111111111111111111111111111111111${"0".repeat(24)}2222222222222222222222222222222222222222`;
    assert.deepEqual(decodeAddressArray(encoded), [
      "0x1111111111111111111111111111111111111111",
      "0x2222222222222222222222222222222222222222",
    ]);
    assert.deepEqual(decodeAddressArray("0x"), []);
    assert.equal(erc4626InflationFinding({
      supply: 0n,
      assets: 5n,
      unit: 10n ** 18n,
      sharesForUnit: 10n ** 18n,
    })?.rule, "erc4626-donated-empty");
    assert.equal(erc4626InflationFinding({
      supply: 1n,
      assets: 10n ** 18n,
      unit: 10n ** 18n,
      sharesForUnit: 0n,
    })?.rule, "erc4626-zero-share-deposit");
    assert.equal(erc4626InflationFinding({
      supply: 10n ** 18n,
      assets: 10n ** 18n,
      unit: 10n ** 18n,
      sharesForUnit: 10n ** 18n,
    }), null);
    assert.equal(corePromotes([{
      engine: "bugbounty-core",
      kind: "core-surface",
      rule: "erc4626-zero-share-deposit",
      label: "Bug Bounty Potential",
      evidence: "zero shares",
    }]), true);
    assert.equal(corePromotes([{
      engine: "bugbounty-core",
      kind: "core-surface",
      rule: "unprotected-upgrade-call",
      label: "Bug Bounty Potential",
      evidence: "upgrade",
    }]), true);
    assert.equal(corePromotes([{
      engine: "bugbounty-core",
      kind: "core-surface",
      rule: "open-initialize",
      label: "Bug Bounty Potential",
      evidence: "initialize",
    }]), true);
    assert.equal(corePromotes([{
      engine: "bugbounty-core",
      kind: "core-surface",
      rule: "bytecode-unlocked-call-store",
      label: "Bug Bounty Potential",
      evidence: "unlocked call then store",
    }]), true);
    assert.equal(corePromotes([{
      engine: "bugbounty-core",
      kind: "core-surface",
      rule: "bytecode-guarded-origin-call-store",
      label: "Bug Bounty Potential",
      evidence: "guarded origin call then store",
    }]), false);
  });
});
