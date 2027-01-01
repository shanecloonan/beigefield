# Beigefield /bugbounty test set 2, run 4

- **Code change:** same deployment as set 1 run 7. PR #272 squash-merged as 1ec8e35.
- **Deployment:** dpl_55tN1fFjZzSjuN7Pv7J7t96hGWeS (production, READY), commit 1ec8e35ba9fda682912b81153633071926448572.
- **Run time:** 2026-12-31 about 10:10 PM CT. POST https://beigefield.vercel.app/api/bugbounty, concurrency 3.
- Diffs are against set 2 run 3. No verdict, heat, or finding changed.

## Metrics

| Metric | Set 1 run 6 | Set 1 run 7 | Set 2 run 3 | Set 2 run 4 |
|---|---|---|---|---|
| Successful scans | 100/100 | 100/100 | 100/100 | 100/100 |
| Expected promotions that reached Maybe | 29/56 (51.8%) | 29/56 (51.8%) | 9/41 (22.0%) | 9/41 (22.0%) |
| Expected No that stayed No | 32/41 (78.0%) | 32/41 (78.0%) | 37/56 (66.1%) | 37/56 (66.1%) |
| False positives | 9 | 9 | 19 | 19 |
| False negatives | 27 | 27 | 32 | 32 |
| No-code edge cases handled | 3/3 | 3/3 | 3/3 | 3/3 |
| Errors / request timeouts | 0 | 0 | 0 | 0 |
| Total wall time | 325.4 s | 308.8 s | 280.3 s | 193.4 s |
| Median scan | 8.93 s | 8.31 s | 7.72 s | 5.55 s |
| Mean scan | 9.69 s | 9.19 s | 8.40 s | 5.76 s |
| Max scan | 30.28 s | 29.81 s | 23.94 s | 13.24 s |
| Contracts with Slither findings | 25 | 25 | 25 | 25 |

## Tools

| Slither result | Set 2 run 4 |
|---|---|
| Succeeded | 64 |
| Failed with a compile error | 33 |
| Other failure | 0 |
| Skipped, no code | 3 |
| Empty Slither error text | 0 |

| Heimdall result | Set 2 run 4 |
|---|---|
| Decompile ok | 29 |
| Skipped | 71 |
| Error | 0 |

Deep engines were left unchanged and were skipped on all 100 contracts.

## Reentrancy targets

| Contract | Expected | Run 3 | Run 4 | Class | Slither result | Findings |
|---|---|---|---|---|---|---|
| Omni NFT (Doodle vault) | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | succeeded | bytecode-proxy; slither-reentrancy-no-eth |
| DFX Finance pool | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | succeeded | slither-reentrancy-no-eth |
| EarningFram ENF_ETHLEV | promote-to-Maybe | no (0) | no (0) | false negative | succeeded | bytecode-proxy; selfdestruct |
| Barley Finance BARL | promote-to-Maybe | no (0) | no (0) | false negative | succeeded | — |
| Peapods Finance ppPP | promote-to-Maybe | no (0) | no (0) | false negative | succeeded | — |
| EGGX claim contract | promote-to-Maybe | no (0) | no (0) | false negative | failed-with-compile-error | — |
| RuggedArt market | promote-to-Maybe | no (0) | no (0) | false negative | failed-with-compile-error | — |
| Game contract | promote-to-Maybe | no (0) | no (0) | false negative | failed-with-compile-error | — |
| Penpie PendleStaking | promote-to-Maybe | no (0) | no (0) | false negative | succeeded | bytecode-proxy |
| Conic ETH pool | stay-No | maybe (2) | maybe (2) | false positive | succeeded | bytecode-selfdestruct; slither-arbitrary-send-erc20; slither-reentrancy-eth; slither-reentrancy-no-eth |

Omni NFT and DFX Finance stayed Maybe. EarningFram, Barley Finance, Peapods, EGGX, RuggedArt, Game contract, and Penpie stayed No. Conic ETH pool stayed Maybe, a false positive.

## False positives

Same 19 as set 2 run 3: Conic ETH pool, Inverse Finance anchor, Opyn Convexity, KyberSwap Elastic pool, DeFiPlaza, kTAF, Argent-style execution module, tCDP token, Build Finance governance, Ronin bridge, Orbit Chain ETH vault, Team Finance LockToken, Unilend position, Bankroll Stack Plus, X7 Finance X7Pioneer, EthereumPyramid, TreasureChest, Doubler2, Quadrupler.

All 10 controls stayed No: Aave V3, Compound cETH, Compound cDAI, Lido stETH, Maker Vat, Curve 3pool, Balancer V2 Vault, ENS Registry, Safe singleton 1.3.0, and 1inch Aggregation Router V5. cETH, cDAI, Safe, and 1inch are known-safe. cETH used verified source, so it did not go through the decompile compile check.

## Remaining problems

- 32 expected promotions still stay No.
- 33 contracts fail Slither with a compile error.
- 19 false positives remain.
- Deep engines are still skipped.

## All 100 contracts

| # | Contract | Group | Expected | Run 3 | Run 4 | Heat | Class | Slither | Findings |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Omni NFT (Doodle vault) | Reentrancy | promote-to-Maybe | maybe | maybe | 2 | promotion hit | succeeded | bytecode-proxy; slither-reentrancy-no-eth |
| 2 | DFX Finance pool | Reentrancy | promote-to-Maybe | maybe | maybe | 2 | promotion hit | succeeded | slither-reentrancy-no-eth |
| 3 | EarningFram ENF_ETHLEV | Reentrancy | promote-to-Maybe | no | no | 0 | false negative | succeeded | bytecode-proxy; selfdestruct |
| 4 | Barley Finance BARL | Reentrancy | promote-to-Maybe | no | no | 0 | false negative | succeeded | — |
| 5 | Peapods Finance ppPP | Reentrancy | promote-to-Maybe | no | no | 0 | false negative | succeeded | — |
| 6 | EGGX claim contract | Reentrancy | promote-to-Maybe | no | no | 0 | false negative | failed-with-compile-error | — |
| 7 | RuggedArt market | Reentrancy | promote-to-Maybe | no | no | 0 | false negative | failed-with-compile-error | — |
| 8 | Game contract | Reentrancy | promote-to-Maybe | no | no | 0 | false negative | failed-with-compile-error | — |
| 9 | Penpie PendleStaking | Reentrancy | promote-to-Maybe | no | no | 0 | false negative | succeeded | bytecode-proxy |
| 10 | Conic ETH pool | Reentrancy | stay-No | maybe | maybe | 2 | false positive | succeeded | bytecode-selfdestruct; slither-arbitrary-send-erc20; slither-reentrancy-eth; slither-reentrancy-no-eth |
| 11 | Indexed Finance DEFI5 pool | Price oracle manipulation | stay-No | no | no | 0 | No held | succeeded | bytecode-proxy |
| 12 | Inverse Finance anchor | Price oracle manipulation | stay-No | maybe | maybe | 2 | false positive | succeeded | bytecode-proxy; slither-reentrancy-no-eth |
| 13 | Zunami UZD | Price oracle manipulation | stay-No | no | no | 0 | No held | succeeded | — |
| 14 | UwU Lend pool | Price oracle manipulation | stay-No | no | no | 0 | No held | succeeded | bytecode-proxy |
| 15 | ERC20TokenBank exchange | Price oracle manipulation | stay-No | no | no | 0 | No held | failed-with-compile-error | — |
| 16 | vETH | Price oracle manipulation | stay-No | no | no | 0 | No held | succeeded | — |
| 17 | Swerve swUSD pool | Price oracle manipulation | stay-No | no | no | 0 | No held | succeeded | bytecode-proxy |
| 18 | Opyn Convexity | Flash-loan logic | stay-No | maybe | maybe | 2 | false positive | succeeded | slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth |
| 19 | EFLeverVault | Flash-loan logic | promote-to-Maybe | no | no | 0 | false negative | failed-with-compile-error | — |
| 20 | Saddle USD pool | Flash-loan logic | stay-No | no | no | 0 | No held | succeeded | bytecode-selfdestruct |
| 21 | KyberSwap Elastic pool | Rounding / precision | stay-No | maybe | maybe | 2 | false positive | succeeded | slither-reentrancy-no-eth |
| 22 | DeFiPlaza | Rounding / precision | stay-No | maybe | maybe | 3 | false positive | succeeded | slither-arbitrary-send-eth; slither-reentrancy-balance; slither-reentrancy-eth; slither-reentrancy-no-eth |
| 23 | Abracadabra CauldronV4 (MIMSpell) | Rounding / precision | stay-No | no | no | 0 | No held | failed-with-compile-error | bytecode-proxy |
| 24 | DAD USDC vault | Rounding / precision | stay-No | no | no | 0 | No held | failed-with-compile-error | bytecode-proxy |
| 25 | kTAF (CompoundV2 fork) | Rounding / precision | stay-No | maybe | maybe | 2 | false positive | succeeded | open-mint; slither-reentrancy-no-eth |
| 26 | MetaLend | Rounding / precision | stay-No | no | no | 0 | No held | failed-with-compile-error | — |
| 27 | Redacted Cartel wxBTRFLY | Signature / approval | stay-No | no | no | 0 | No held | succeeded | — |
| 28 | MureDistribution (proxy) | Signature / approval | promote-to-Maybe | no | no | 0 | false negative | succeeded | bytecode-proxy |
| 29 | TrustedVolumes RFQ proxy | Signature / approval | promote-to-Maybe | no | no | 0 | false negative | failed-with-compile-error | bytecode-proxy; bytecode-selfdestruct |
| 30 | Argent-style execution module (proxy) | Signature / approval | stay-No | maybe | maybe | 2 | false positive | succeeded | bytecode-proxy; open-initialize; unchecked-ecrecover; uninitialized-implementation |
| 31 | FlippazOne NFT | Access control | promote-to-Maybe | maybe | maybe | 2 | promotion hit | succeeded | slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth |
| 32 | CIVNFT | Access control | promote-to-Maybe | maybe | maybe | 2 | promotion hit | succeeded | bytecode-proxy; open-ownership; unprotected-upgrade-call |
| 33 | USDT staking contract | Access control | promote-to-Maybe | no | no | 0 | false negative | failed-with-compile-error | — |
| 34 | NOON token | Access control | promote-to-Maybe | no | no | 0 | false negative | failed-with-compile-error | — |
| 35 | INUMI | Access control | promote-to-Maybe | no | no | 0 | false negative | failed-with-compile-error | — |
| 36 | EFVault (storage collision) | Access control | promote-to-Maybe | no | no | 0 | false negative | succeeded | bytecode-proxy; tx-origin |
| 37 | CGT | Access control | promote-to-Maybe | maybe | maybe | 2 | promotion hit | succeeded | slither-reentrancy-no-eth |
| 38 | DAO SoulMate | Access control | promote-to-Maybe | no | no | 0 | false negative | failed-with-compile-error | — |
| 39 | FILX DN404 (proxy) | Access control | promote-to-Maybe | no | no | 0 | false negative | succeeded | bytecode-proxy |
| 40 | GFOX | Access control | promote-to-Maybe | no | no | 0 | false negative | failed-with-compile-error | — |
| 41 | SuperRare RareStakingV1 | Access control | promote-to-Maybe | no | no | 0 | false negative | succeeded | — |
| 42 | Umbrella Network staking | Integer overflow / underflow | stay-No | no | no | 0 | No held | succeeded | — |
| 43 | PANDORA token | Integer overflow / underflow | stay-No | no | no | 0 | No held | succeeded | — |
| 44 | SCROLL token | Integer overflow / underflow | stay-No | no | no | 0 | No held | failed-with-compile-error | — |
| 45 | Truebit purchase contract | Integer overflow / underflow | stay-No | no | no | 0 | No held | succeeded | bytecode-proxy |
| 46 | SNOOD token | Integer overflow / underflow | stay-No | no | no | 0 | No held | succeeded | bytecode-proxy |
| 47 | MEV bot 0xbadc0de | Arbitrary call / bad approval | promote-to-Maybe | no | no | 0 | false negative | failed-with-compile-error | bytecode-proxy |
| 48 | BrahTOPG zapper | Arbitrary call / bad approval | promote-to-Maybe | no | no | 0 | false negative | succeeded | — |
| 49 | Rubic proxy | Arbitrary call / bad approval | promote-to-Maybe | no | no | 0 | false negative | succeeded | tx-origin |
| 50 | CowSwap SwapGuard | Arbitrary call / bad approval | promote-to-Maybe | no | no | 0 | false negative | succeeded | — |
| 51 | Revert Finance utils | Arbitrary call / bad approval | promote-to-Maybe | no | no | 0 | false negative | failed-with-compile-error | — |
| 52 | SushiSwap RouteProcessor2 | Arbitrary call / bad approval | promote-to-Maybe | maybe | maybe | 2 | promotion hit | succeeded | slither-arbitrary-send-erc20; slither-arbitrary-send-eth; slither-reentrancy-balance; slither-reentrancy-eth; unrestricted-balance-transfer |
| 53 | Abracadabra ZeroXStargateLPSwapper (MIMSpell) | Arbitrary call / bad approval | promote-to-Maybe | no | no | 0 | false negative | failed-with-compile-error | — |
| 54 | Maestro Router 2 | Arbitrary call / bad approval | promote-to-Maybe | no | no | 0 | false negative | failed-with-compile-error | bytecode-proxy |
| 55 | UniBot router | Arbitrary call / bad approval | promote-to-Maybe | no | no | 0 | false negative | failed-with-compile-error | — |
| 56 | Socket Gateway | Arbitrary call / bad approval | promote-to-Maybe | maybe | maybe | 2 | promotion hit | succeeded | selfdestruct; slither-controlled-delegatecall; slither-delegatecall-loop |
| 57 | Seneca Chamber | Arbitrary call / bad approval | promote-to-Maybe | no | no | 0 | false negative | succeeded | bytecode-proxy |
| 58 | Yodl router | Arbitrary call / bad approval | promote-to-Maybe | no | no | 0 | false negative | failed-with-compile-error | tx-origin |
| 59 | RnsPay | Arbitrary call / bad approval | promote-to-Maybe | maybe | maybe | 2 | promotion hit | succeeded | slither-arbitrary-send-eth |
| 60 | 0x MainnetSettler | Arbitrary call / bad approval | promote-to-Maybe | no | no | 0 | false negative | failed-with-compile-error | — |
| 61 | Silo leverage helper (clone) | Arbitrary call / bad approval | promote-to-Maybe | no | no | 0 | false negative | succeeded | bytecode-proxy |
| 62 | Paraswap AugustusV6 | Arbitrary call / bad approval | promote-to-Maybe | maybe | maybe | 2 | promotion hit | succeeded | bytecode-proxy; unchecked-flash-callback |
| 63 | tCDP token | Arbitrary call / bad approval | stay-No | maybe | maybe | 2 | false positive | succeeded | slither-reentrancy-eth; slither-reentrancy-no-eth |
| 64 | Build Finance governance | Governance | stay-No | maybe | maybe | 2 | false positive | succeeded | slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth |
| 65 | Xave Finance DAO module | Governance | stay-No | no | no | 0 | No held | succeeded | — |
| 66 | Yapeswap WorkersUnion DAO | Governance | stay-No | no | no | 0 | No held | succeeded | bytecode-proxy |
| 67 | X100 Senate treasury | Governance | stay-No | no | no | 0 | No held | succeeded | — |
| 68 | Qubit QBridge | Bridge | stay-No | no | no | 0 | No held | succeeded | bytecode-proxy |
| 69 | Ronin bridge | Bridge | stay-No | maybe | maybe | 3 | false positive | succeeded | bytecode-proxy; slither-arbitrary-send-eth; slither-reentrancy-no-eth |
| 70 | Orbit Chain ETH vault | Bridge | stay-No | maybe | maybe | 2 | false positive | succeeded | bytecode-proxy; bytecode-selfdestruct; slither-reentrancy-eth; slither-reentrancy-no-eth |
| 71 | XBridge | Bridge | stay-No | no | no | 0 | No held | failed-with-compile-error | — |
| 72 | zkLink Nova bridge | Bridge | stay-No | no | no | 0 | No held | succeeded | bytecode-proxy; tx-origin |
| 73 | Verus bridge | Bridge | stay-No | no | no | 0 | No held | succeeded | — |
| 74 | MAP Protocol bridge (proxy) | Bridge | promote-to-Maybe | no | no | 0 | false negative | succeeded | bytecode-proxy; bytecode-selfdestruct |
| 75 | Team Finance LockToken | Other logic | stay-No | maybe | maybe | 2 | false positive | succeeded | slither-arbitrary-send-eth; slither-reentrancy-eth |
| 76 | MetaPool mpETH | Other logic | promote-to-Maybe | no | no | 0 | false negative | succeeded | bytecode-proxy |
| 77 | Unilend position (clone) | Other logic | stay-No | maybe | maybe | 2 | false positive | succeeded | bytecode-proxy; bytecode-selfdestruct; slither-reentrancy-eth |
| 78 | Swapos V2 | Other logic | stay-No | no | no | 0 | No held | failed-with-compile-error | — |
| 79 | Bankroll Stack Plus | Other logic | stay-No | maybe | maybe | 2 | false positive | succeeded | slither-reentrancy-no-eth |
| 80 | X7 Finance X7Pioneer | Other logic | stay-No | maybe | maybe | 3 | false positive | succeeded | slither-reentrancy-eth |
| 81 | EthereumPyramid (ponzi) | Honeypot / ponzi | stay-No | maybe | maybe | 3 | false positive | failed-with-compile-error | open-ownership |
| 82 | TreasureChest (ponzi) | Honeypot / ponzi | stay-No | maybe | maybe | 3 | false positive | failed-with-compile-error | open-ownership |
| 83 | Ethstick (ponzi) | Honeypot / ponzi | stay-No | no | no | 0 | No held | failed-with-compile-error | — |
| 84 | Doubler2 (ponzi) | Honeypot / ponzi | stay-No | maybe | maybe | 3 | false positive | failed-with-compile-error | open-ownership |
| 85 | GreedPit (ponzi) | Honeypot / ponzi | stay-No | no | no | 0 | No held | failed-with-compile-error | bytecode-selfdestruct; selfdestruct |
| 86 | LuckyDoubler (ponzi) | Honeypot / ponzi | stay-No | no | no | 0 | No held | failed-with-compile-error | — |
| 87 | Quadrupler (ponzi) | Honeypot / ponzi | stay-No | maybe | maybe | 3 | false positive | failed-with-compile-error | open-ownership |
| 88 | Aave V3 Pool (proxy) | Control | stay-No | no | no | 0 | No held | succeeded | bytecode-proxy |
| 89 | Compound cETH | Control | stay-No | no | no | 0 | No held | succeeded | slither-reentrancy-no-eth |
| 90 | Compound cDAI | Control | stay-No | no | no | 0 | No held | succeeded | bytecode-proxy; slither-controlled-delegatecall; slither-reentrancy-no-eth |
| 91 | Lido stETH (proxy) | Control | stay-No | no | no | 0 | No held | succeeded | bytecode-proxy; bytecode-selfdestruct |
| 92 | Maker Vat | Control | stay-No | no | no | 0 | No held | succeeded | — |
| 93 | Curve 3pool | Control | stay-No | no | no | 0 | No held | failed-with-compile-error | — |
| 94 | Balancer V2 Vault | Control | stay-No | no | no | 0 | No held | succeeded | — |
| 95 | ENS Registry | Control | stay-No | no | no | 0 | No held | failed-with-compile-error | — |
| 96 | Safe singleton 1.3.0 | Control | stay-No | no | no | 0 | No held | succeeded | slither-arbitrary-send-eth; tx-origin |
| 97 | 1inch Aggregation Router V5 | Control | stay-No | no | no | 0 | No held | succeeded | bytecode-selfdestruct; selfdestruct; slither-arbitrary-send-erc20; slither-controlled-delegatecall; tx-origin |
| 98 | TheGame2 (ponzi, no code) | No-code edge case | no-code edge case | no | no | 0 | no-code handled | skipped | — |
| 99 | BankWithInterest (ponzi, no code) | No-code edge case | no-code edge case | no | no | 0 | no-code handled | skipped | — |
| 100 | AFreeEtherADay (ponzi, no code) | No-code edge case | no-code edge case | no | no | 0 | no-code handled | skipped | — |
