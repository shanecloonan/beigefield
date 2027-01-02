import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { bytecodeIrFindings, cloneInitializerFindings, erc777HookFinding } from "./bytecode-ir";
import { bytecodeCoreFindings, corePromotes } from "./core";
import { emptyMarketFinding, shareAccountingFinding, unbackedAssetsFinding } from "./execute";
import { sourceSemanticFindings } from "./semantics";

function fixture(name: string): string {
  return readFileSync(new URL(`./fixtures/bytecode/${name}.hex`, import.meta.url), "utf8").trim();
}

describe("bug bounty semantic and execution surfaces", () => {
  it("recovers clone initializers, TempleDAO migrate, and Pickle vault swaps", () => {
    assert.equal(cloneInitializerFindings(fixture("mph_impl")).some((row) => row.rule === "ir-unprotected-initializer"), true);
    assert.equal(cloneInitializerFindings(fixture("daomaker_impl")).some((row) => row.rule === "ir-unprotected-initializer"), true);
    assert.equal(cloneInitializerFindings(fixture("silo_impl")).some((row) => row.rule === "ir-unprotected-initializer"), true);
    assert.equal(bytecodeIrFindings(fixture("temple")).some((row) => row.rule === "ir-unprotected-migrate"), true);
    assert.equal(bytecodeIrFindings(fixture("pickle")).some((row) => row.rule === "ir-untrusted-vault-swap"), true);
    assert.equal(corePromotes(bytecodeCoreFindings(fixture("temple"))), true);
    assert.equal(corePromotes(bytecodeCoreFindings(fixture("pickle"))), true);
    assert.equal(bytecodeIrFindings(fixture("noon")).some((row) => row.rule === "ir-public-internal-transfer"), true);
    assert.equal(bytecodeIrFindings(fixture("inumi")).some((row) => row.rule === "ir-unprotected-privileged-setter"), true);
    assert.equal(bytecodeIrFindings(fixture("soulmate")).some((row) => row.rule === "ir-unprotected-privileged-setter"), true);
    assert.equal(corePromotes(bytecodeCoreFindings(fixture("noon"))), true);
    for (const name of ["usdtstake", "depusdt_impl", "rubixi", "filx_impl", "uerii", "yodl", "unibot", "rubic", "seneca_impl", "gfox", "eggx", "depay", "unv16d0", "pyramid", "peapods", "a89f", "reddio_facet", "jay", "unv6883", "doubler", "rugged", "settler", "unv6f7a_impl"]) {
      assert.equal(bytecodeIrFindings(fixture(name)).some((row) => row.rule === "ir-unauthenticated-drain-selector"), true, name);
    }
  });

  it("reads unprotected source shapes without flagging the safe vault", () => {
    const mph = sourceSemanticFindings(`
      function init(address newOwner, string calldata tokenName, string calldata tokenSymbol) external {
        _transferOwnership(newOwner);
      }
    `);
    const temple = sourceSemanticFindings(`
      function migrateStake(address oldStaking, uint256 amount) external {
        StaxLPStaking(oldStaking).migrateWithdraw(msg.sender, amount);
        _applyStake(msg.sender, amount);
      }
    `);
    const visor = sourceSemanticFindings(`
      function deposit(uint256 visrDeposit, address from, address to) external {
        require(IVisor(from).owner() == msg.sender);
        IVisor(from).delegatedTransferERC20(address(visr), address(this), visrDeposit);
      }
    `);
    const pickle = sourceSemanticFindings(`
      function swapExactJarForJar(address _fromJar, address _toJar, uint256 _fromJarAmount, uint256 _toJarMinAmount, address[] memory _targets, uint256[] memory _data) public {
        address _fromJarToken = IJar(_fromJar).token();
        IJar(_fromJar).withdraw(_fromJarAmount);
      }
    `);
    const lifi = sourceSemanticFindings(`
      function swap(SwapData calldata swapData) internal {
        (bool success,) = swapData.callTo.call{value: swapData.callValue}(swapData.callData);
        require(success);
      }
    `);
    const cow = sourceSemanticFindings(`
      function envelope(Data[] calldata interactions) public payable {
        for (uint256 i = 0; i < interactions.length; i++) {
          interaction.target.call{value: interaction.value}(interaction.callData);
        }
      }
    `);
    const swapper = sourceSemanticFindings(`
      function swap(bytes calldata swapData) public {
        (bool success, ) = zeroXExchangeProxy.call(swapData);
        require(success);
      }
    `);
    const revertUtils = sourceSemanticFindings(`
      function _swap(bytes memory swapData) internal {
        (address swapRouter, address allowanceTarget, bytes memory data) = abi.decode(swapData, (address, address, bytes));
        (bool success,) = swapRouter.call(data);
        require(success);
      }
    `);
    const etherfi = sourceSemanticFindings(`
      function solve(address solver) external nonReentrant {
        IAtomicSolver(solver).finishSolve(runData, msg.sender, offer, want, assetsToOffer, assetsForWant);
      }
    `);
    const yodl = sourceSemanticFindings(`
      function transferFee(uint256 amount, uint256 feeBps, address token, address from, address to) public returns (uint256) {
        TransferHelper.safeTransferFrom(token, from, to, fee);
      }
    `);
    const uerii = sourceSemanticFindings(`
      function mint() public returns (bool) {
        _mint(msg.sender, 100000000000000000);
        return true;
      }
    `);
    const depay = sourceSemanticFindings(`
      function route(address[] calldata path, uint256[] calldata amounts, address[] calldata addresses, address[] calldata plugins, string[] calldata data) external payable returns (bool) {
        (bool success,) = plugins[0].delegatecall(abi.encodeWithSignature(data[0]));
        require(success);
      }
    `);
    const filx = sourceSemanticFindings(`
      function init(IERC20 initToken, uint256 initPeriods, uint256 initInterval) public {
        token = initToken;
        owner = _msgSender();
      }
    `);
    const mure = sourceSemanticFindings(`
      function reinitialize(address signer) external reinitializer(2) {
        $.signer = signer;
      }
    `);
    const dep = sourceSemanticFindings(`
      function initialize(address underlying_) public {
        admin = payable(msg.sender);
      }
    `);
    const safe = sourceSemanticFindings(`
      function withdraw(uint256 amount) external {
        require(claim[msg.sender] >= amount, "exceeds deposit");
        claim[msg.sender] -= amount;
      }
      function initialize(address owner_) external initializer {
        _transferOwnership(owner_);
      }
      function init(bytes calldata data) public {
        require(address(collateral) == address(0), "already initialized");
        _transferOwnership(msg.sender);
      }
      function migrate() external {
        token.transferFrom(msg.sender, address(this), 1);
        balance[msg.sender] += 1;
      }
    `);
    assert.equal(mph[0]?.rule, "source-unprotected-initializer");
    assert.equal(temple[0]?.rule, "source-unprotected-migrate");
    assert.equal(visor[0]?.rule, "source-owner-callback-auth");
    assert.equal(pickle[0]?.rule, "source-untrusted-vault-swap");
    assert.equal(lifi[0]?.rule, "source-untrusted-external-call");
    assert.equal(cow[0]?.rule, "source-untrusted-external-call");
    assert.equal(swapper[0]?.rule, "source-untrusted-external-call");
    assert.equal(revertUtils[0]?.rule, "source-untrusted-external-call");
    assert.equal(etherfi[0]?.rule, "source-untrusted-solver-callback");
    assert.equal(mure[0]?.rule, "source-unprotected-reinitialize");
    assert.equal(dep[0]?.rule, "source-unprotected-initializer");
    assert.equal(yodl[0]?.rule, "source-unauthenticated-drain");
    assert.equal(uerii[0]?.rule, "source-unauthenticated-drain");
    assert.equal(filx[0]?.rule, "source-unprotected-initializer");
    assert.equal(depay[0]?.rule, "source-unauthenticated-drain");
    const earning = sourceSemanticFindings(`
      function withdraw(uint256 assets, address receiver) public returns (uint256 shares) {
        (uint256 withdrawn, uint256 fee) = IController(controller).withdraw(assets, receiver);
        _burn(msg.sender, shares);
      }
    `);
    const penpie = sourceSemanticFindings(`
      function harvestMarketReward(address _market, address _caller, uint256 _minEthRecive) external {
        _harvestBatchMarketRewards(_markets, _caller, _minEthRecive);
      }
      function _harvestMarketRewards(address _market, bool _force) internal {
        IPendleMarket(_market).redeemRewards(address(this));
      }
    `);
    const burnedFirst = sourceSemanticFindings(`
      function withdraw(uint256 assets, address receiver) public returns (uint256 shares) {
        _burn(msg.sender, shares);
        IController(controller).withdraw(assets, receiver);
      }
    `);
    assert.equal(earning[0]?.rule, "source-withdraw-before-burn");
    assert.equal(penpie[0]?.rule, "source-unlisted-market-harvest");
    const lever = sourceSemanticFindings(`
      function withdraw(uint256 _amount) public {
        IBalancer(balancer).flashLoan(address(this), tokens, amounts, userData);
        uint256 to_send = address(this).balance;
        msg.sender.call.value(to_send)("");
        TokenInterfaceERC20(ef_token).destroyTokens(msg.sender, _amount);
      }
    `);
    const resupply = sourceSemanticFindings(`
      function borrow(uint256 amount) external {
        uint256 rate = IOracle(oracle).getPrices(address(collateral));
        uint256 shares = IERC4626(address(collateral)).deposit(amount, address(this));
      }
    `);
    assert.equal(lever.some((row) => row.rule === "source-balance-payout"), true);
    assert.equal(resupply.some((row) => row.rule === "source-vault-share-oracle"), true);
    assert.deepEqual(burnedFirst, []);
    assert.deepEqual(safe, []);
  });

  it("keeps known-safe controls quiet on the new bytecode IR rules", () => {
    const controls = ["usdc", "usdc_impl", "safe", "oneinch", "ceth", "cdai", "cdai_impl", "weth", "dai", "link", "univ2", "univ3"];
    for (const name of controls) {
      assert.deepEqual(bytecodeIrFindings(fixture(name)), [], name);
    }
    assert.deepEqual(bytecodeIrFindings(fixture("uwu_impl")), []);
    assert.deepEqual(cloneInitializerFindings(fixture("univ2")), []);
    assert.equal(bytecodeIrFindings(fixture("sense_impl")).some((row) => row.rule === "ir-public-price-update"), true);
    assert.equal(corePromotes(bytecodeCoreFindings(fixture("sense_impl"))), true);
    assert.equal(bytecodeIrFindings(fixture("univ1_impl")).some((row) => row.rule === "ir-unauthenticated-drain-selector"), true);
    assert.equal(corePromotes(bytecodeCoreFindings(fixture("univ1_impl"))), true);
    for (const name of ["amp", "n00d", "imbtc"]) {
      assert.equal(erc777HookFinding(fixture(name))?.rule, "erc777-transfer-hooks", name);
      assert.equal(corePromotes([{
        engine: "bugbounty-core",
        kind: "core-surface",
        rule: "erc777-transfer-hooks",
        label: "Bug Bounty Potential",
        evidence: name,
      }]), true, name);
    }
    assert.equal(erc777HookFinding(fixture("weth")), null);
    assert.equal(erc777HookFinding(fixture("snood")), null);
  });

  it("flags an unchecked payment router and a repeatable staking collect", () => {
    const router = sourceSemanticFindings(`
      function _convert(Payment calldata payment) internal {
        (success,) = payment.dexRouterContractAddress.call(payment.dexRouterFeedData);
      }
    `);
    const checked = sourceSemanticFindings(`
      function _convert(Payment calldata payment) internal {
        require(exchanges[payment.dexRouterContractAddress]);
        (success,) = payment.dexRouterContractAddress.call(payment.dexRouterFeedData);
      }
    `);
    const collect = sourceSemanticFindings(`
      function collectInterest(address[] calldata _stakingContracts, bool _force) external {
        for (uint256 i = _stakingContracts.length; i > 0; i--) {
          require(isActiveContract(_stakingContracts[i - 1]));
          IGoodStaking(_stakingContracts[i - 1]).collectUBIInterest(reserveAddress);
        }
      }
    `);
    assert.equal(router[0]?.rule, "source-untrusted-router-call");
    assert.deepEqual(checked, []);
    assert.equal(collect[0]?.rule, "source-duplicate-staking-collect");
    const unicly = sourceSemanticFindings(`
      function deposit(uint256 _pid, uint256 _amount) public {
        if (user.amount > 0) {
          _mint(msg.sender, _pid, pending, data);
        }
        if (_amount > 0) {
          user.amount = user.amount.add(_amount);
        }
        user.rewardDebt = user.amount;
      }
    `);
    const updatedFirst = sourceSemanticFindings(`
      function deposit(uint256 _pid, uint256 _amount) public {
        user.amount = user.amount.add(_amount);
        _mint(msg.sender, _pid, pending, data);
      }
    `);
    assert.equal(unicly[0]?.rule, "source-reward-mint-before-update");
    assert.deepEqual(updatedFirst, []);
    const pln = sourceSemanticFindings(`
      function _transfer(address sender, address recipient, uint256 amount) private returns (bool) {
        if (isExcludedFromFee[sender] || isExcludedFromFee[recipient]) {
          if (recipient == address(0xdead)) liqBurnAt();
        }
      }
      function liqBurnAt() internal returns (bool) {
        _basicTransfer(uniswapV2Pair, deadAddress, amountToBurn);
        pair.sync();
      }
    `);
    const guardedBurn = sourceSemanticFindings(`
      function _transfer(address sender, address recipient, uint256 amount) private returns (bool) {
        require(amount > 0);
        if (recipient == address(0xdead)) liqBurnAt();
      }
      function liqBurnAt() internal returns (bool) {
        _basicTransfer(uniswapV2Pair, deadAddress, amountToBurn);
        pair.sync();
      }
    `);
    assert.equal(pln[0]?.rule, "source-dead-transfer-pair-burn");
    assert.deepEqual(guardedBurn, []);
    const replay = sourceSemanticFindings(`
      function claim(bytes memory _signature) external {
        signatureClaimed[_signature] = true;
        tokenClaimed[contractAddr][tokenId] = true;
      }
    `);
    const checkedReplay = sourceSemanticFindings(`
      function claim(bytes memory _signature) external {
        require(!signatureClaimed[_signature]);
        signatureClaimed[_signature] = true;
        tokenClaimed[contractAddr][tokenId] = true;
      }
    `);
    assert.equal(replay[0]?.rule, "source-signature-claim-replay");
    assert.deepEqual(checkedReplay, []);
  });

  it("flags broken economic invariants and ignores healthy vault math", () => {
    assert.equal(emptyMarketFinding({ supply: 0n, cash: 5n })?.rule, "econ-empty-market-cash");
    assert.equal(emptyMarketFinding({ supply: 10n, cash: 5n }), null);
    assert.equal(shareAccountingFinding({ supply: 10n, assets: 100n, converted: 100n }), null);
    assert.equal(shareAccountingFinding({ supply: 10n, assets: 100n, converted: 130n })?.rule, "econ-share-accounting-gap");
    assert.equal(unbackedAssetsFinding({ assets: 100n, balance: 100n }), null);
    assert.equal(unbackedAssetsFinding({ assets: 100n, balance: 10n })?.rule, "econ-unbacked-assets");
    assert.equal(corePromotes([{
      engine: "bugbounty-core",
      kind: "core-surface",
      rule: "exec-open-initialize",
      label: "Bug Bounty Potential",
      evidence: "init",
    }]), true);
    assert.equal(corePromotes([{
      engine: "bugbounty-core",
      kind: "core-surface",
      rule: "econ-unbacked-assets",
      label: "Bug Bounty Potential",
      evidence: "gap",
    }]), false);
  });
});
