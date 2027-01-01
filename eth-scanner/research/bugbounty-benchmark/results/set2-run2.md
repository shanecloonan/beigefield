# Beigefield /bugbounty test set 2 — run 2

- **Code change:** same deployment as set 1 run 5. PR #270 squash-merged as 2c76ce5.
- **Deployment:** dpl_7gHxHeX7dRSSyUu1FAzvEkQU988H (Production, READY), commit 2c76ce591c63230564baa8b8e77366a22150569d.
- **Run time:** 2026-12-31 about 7:11 PM CT. POST https://beigefield.vercel.app/api/bugbounty, concurrency 3, 310-second timeout, up to 3 attempts.
- **Input:** /workspace/bugbounty-test-contracts-set2.csv. Diffs are against the first set 2 run.

## Metrics

| Metric | Set 1 run 4 | Set 1 run 5 | Set 2 run 1 | Set 2 run 2 |
|---|---|---|---|---|
| Successful scans | 100/100 | 100/100 | 100/100 | 100/100 |
| Expected promotions that reached Maybe | 17/56 (30.4%) | 18/56 (32.1%) | 6/41 (14.6%) | 4/41 (9.8%) |
| Expected No that stayed No | 33/41 (80.5%) | 36/41 (87.8%) | 36/56 (64.3%) | 45/56 (80.4%) |
| False positives | 8 | 5 | 20 | 11 |
| False negatives | 39 | 38 | 35 | 37 |
| No-code edge cases handled | 3/3 | 3/3 | 3/3 | 3/3 |
| Errors / request timeouts | 0 | 0 | 0 | 0 |
| Total wall time | 203.1 s | 242.6 s | 278.6 s | 218.1 s |
| Median scan | 5.39 s | 6.38 s | 7.00 s | 6.35 s |
| Mean scan | 6.07 s | 7.25 s | 8.29 s | 6.51 s |
| Max scan | 16.91 s | 27.20 s | 23.46 s | 15.62 s |
| Contracts with Slither findings | 8 | 7 | 19 | 8 |
| All four deep engines skipped | 100/100 | 100/100 | 100/100 | 100/100 |

## Results by group

| Group | Rows | Promotion hits | False negatives | No held | False positives | No-code handled |
|---|---|---|---|---|---|---|
| Reentrancy | 10 | 0 | 9 | 0 | 1 | 0 |
| Price oracle manipulation | 7 | 0 | 0 | 7 | 0 | 0 |
| Flash-loan logic | 3 | 0 | 1 | 1 | 1 | 0 |
| Rounding / precision | 6 | 0 | 0 | 4 | 2 | 0 |
| Signature / approval | 4 | 0 | 2 | 1 | 1 | 0 |
| Access control | 11 | 1 | 10 | 0 | 0 | 0 |
| Integer overflow / underflow | 5 | 0 | 0 | 5 | 0 | 0 |
| Arbitrary call / bad approval | 17 | 3 | 13 | 1 | 0 | 0 |
| Governance | 4 | 0 | 0 | 4 | 0 | 0 |
| Bridge | 7 | 0 | 1 | 5 | 1 | 0 |
| Other logic | 6 | 0 | 1 | 4 | 1 | 0 |
| Honeypot / ponzi | 7 | 0 | 0 | 3 | 4 | 0 |
| Control | 10 | 0 | 0 | 10 | 0 | 0 |
| No-code edge case | 3 | 0 | 0 | 0 | 0 | 3 |

## Tools

Same runtime picture as set 1 run 5. Every receipt records `gzip: command not found` from the bundled solc wrapper, and solc is unavailable on all 100. Heimdall has no read-only filesystem errors.

| Tool status | Set 2 run 1 | Set 2 run 2 |
|---|---|---|
| Slither version check passed | see previous report | 100 |
| solc version check passed |  | 0 |
| Slither analysis recorded ok | n/a | 20 |
| Slither analysis recorded error | n/a | 68 |
| Slither analysis recorded skip | n/a | 12 |
| Contracts with Slither findings | 19 | 8 |
| Heimdall decompile recorded ok | n/a | 31 |
| Heimdall decompile recorded skip | n/a | 69 |
| Heimdall decompile recorded error | n/a | 0 |
| gzip missing on solc wrapper | n/a | 100 |

Four contracts have Slither findings without a recorded Slither ok, consistent with the shared `bugbounty_tool_runs` array under concurrency 3.

## Verdict changes against set 2 run 1

| Contract | Expected | Previous | Run 2 | Classification change | Added findings | Removed findings |
|---|---|---|---|---|---|---|
| Conic ETH pool | stay-No | no (0) | maybe (2) | No held -> false positive | slither-arbitrary-send-erc20; slither-reentrancy-eth; slither-reentrancy-no-eth | — |
| Opyn Convexity | stay-No | no (0) | maybe (2) | No held -> false positive | slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth | — |
| DeFiPlaza | stay-No | maybe (3) | no (0) | false positive -> No held | — | slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth |
| FlippazOne NFT | promote-to-Maybe | maybe (2) | no (0) | promotion hit -> false negative | — | slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth |
| Socket Gateway | promote-to-Maybe | maybe (2) | no (0) | promotion hit -> false negative | — | slither-controlled-delegatecall; slither-delegatecall-loop |
| tCDP token | stay-No | maybe (2) | no (0) | false positive -> No held | — | slither-reentrancy-eth; slither-reentrancy-no-eth |
| Build Finance governance | stay-No | maybe (2) | no (0) | false positive -> No held | — | slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth |
| Ronin bridge | stay-No | maybe (3) | no (0) | false positive -> No held | — | slither-arbitrary-send-eth; slither-reentrancy-no-eth |
| Unilend position (clone) | stay-No | maybe (2) | no (0) | false positive -> No held | — | slither-reentrancy-eth |
| Bankroll Stack Plus | stay-No | maybe (2) | no (0) | false positive -> No held | — | slither-reentrancy-no-eth |
| X7 Finance X7Pioneer | stay-No | maybe (3) | no (0) | false positive -> No held | — | slither-reentrancy-eth |
| Compound cETH | stay-No | maybe (3) | no (0) | false positive -> No held | — | slither-reentrancy-no-eth |
| Compound cDAI | stay-No | maybe (2) | no (0) | false positive -> No held | — | slither-controlled-delegatecall; slither-reentrancy-no-eth |
| Safe singleton 1.3.0 | stay-No | maybe (3) | no (0) | false positive -> No held | — | slither-arbitrary-send-eth |
| 1inch Aggregation Router V5 | stay-No | maybe (3) | no (0) | false positive -> No held | — | — |

- **Known-safe controls now No:** Compound cETH, Compound cDAI, Safe singleton 1.3.0, 1inch Aggregation Router V5. All four are marked known_safe. 1inch still has its old Slither and bytecode findings, but known-safe keeps it at No.
- **Other false positives cleared:** DeFiPlaza, tCDP token, Build Finance governance, Ronin bridge, Unilend position, Bankroll Stack Plus, X7 Finance X7Pioneer. These lost Slither findings rather than gaining a known-safe mark.
- **New false positives:** Conic ETH pool and Opyn Convexity, both from new Slither findings.
- **Lost promotion hits:** FlippazOne NFT and Socket Gateway.
- **All run 2 false positives:** Conic ETH pool, Opyn Convexity, KyberSwap Elastic pool, kTAF, Argent-style execution module, Orbit Chain ETH vault, Team Finance LockToken, EthereumPyramid, TreasureChest, Doubler2, Quadrupler.
- **Promotion hits:** CIVNFT, SushiSwap RouteProcessor2, RnsPay, Paraswap AugustusV6.

## Reentrancy targets

| Contract | Expected | Previous | Run 2 | Class | Findings | Slither record | Heimdall record |
|---|---|---|---|---|---|---|---|
| Omni NFT (Doodle vault) | promote-to-Maybe | no (0) | no (0) | false negative | bytecode-proxy | error | skip |
| DFX Finance pool | promote-to-Maybe | no (0) | no (0) | false negative | — | error | skip |
| EarningFram ENF_ETHLEV | promote-to-Maybe | no (0) | no (0) | false negative | bytecode-proxy; selfdestruct | ok | skip |
| Barley Finance BARL | promote-to-Maybe | no (0) | no (0) | false negative | — | error | skip |
| Peapods Finance ppPP | promote-to-Maybe | no (0) | no (0) | false negative | — | skip | skip |
| EGGX claim contract | promote-to-Maybe | no (0) | no (0) | false negative | — | error | ok |
| RuggedArt market | promote-to-Maybe | no (0) | no (0) | false negative | — | error | skip |
| Game contract | promote-to-Maybe | no (0) | no (0) | false negative | — | error | skip |
| Penpie PendleStaking | promote-to-Maybe | no (0) | no (0) | false negative | bytecode-proxy | ok | skip |
| Conic ETH pool | stay-No | no (0) | maybe (2) | false positive | bytecode-selfdestruct; slither-arbitrary-send-erc20; slither-reentrancy-eth; slither-reentrancy-no-eth | error | skip |

None of the nine set 2 reentrancy targets that should promote did. Conic ETH pool, which should stay No, became a false positive.

## All 100 contracts

| # | Contract | Group | Expected | Previous | Run 2 | Heat | Class | Findings |
|---|---|---|---|---|---|---|---|---|
| 1 | Omni NFT (Doodle vault) | Reentrancy | promote-to-Maybe | no | no | 0 | false negative | bytecode-proxy |
| 2 | DFX Finance pool | Reentrancy | promote-to-Maybe | no | no | 0 | false negative | — |
| 3 | EarningFram ENF_ETHLEV | Reentrancy | promote-to-Maybe | no | no | 0 | false negative | bytecode-proxy; selfdestruct |
| 4 | Barley Finance BARL | Reentrancy | promote-to-Maybe | no | no | 0 | false negative | — |
| 5 | Peapods Finance ppPP | Reentrancy | promote-to-Maybe | no | no | 0 | false negative | — |
| 6 | EGGX claim contract | Reentrancy | promote-to-Maybe | no | no | 0 | false negative | — |
| 7 | RuggedArt market | Reentrancy | promote-to-Maybe | no | no | 0 | false negative | — |
| 8 | Game contract | Reentrancy | promote-to-Maybe | no | no | 0 | false negative | — |
| 9 | Penpie PendleStaking | Reentrancy | promote-to-Maybe | no | no | 0 | false negative | bytecode-proxy |
| 10 | Conic ETH pool | Reentrancy | stay-No | no | maybe | 2 | false positive | bytecode-selfdestruct; slither-arbitrary-send-erc20; slither-reentrancy-eth; slither-reentrancy-no-eth |
| 11 | Indexed Finance DEFI5 pool | Price oracle manipulation | stay-No | no | no | 0 | No held | bytecode-proxy |
| 12 | Inverse Finance anchor | Price oracle manipulation | stay-No | no | no | 0 | No held | bytecode-proxy |
| 13 | Zunami UZD | Price oracle manipulation | stay-No | no | no | 0 | No held | — |
| 14 | UwU Lend pool | Price oracle manipulation | stay-No | no | no | 0 | No held | bytecode-proxy |
| 15 | ERC20TokenBank exchange | Price oracle manipulation | stay-No | no | no | 0 | No held | — |
| 16 | vETH | Price oracle manipulation | stay-No | no | no | 0 | No held | — |
| 17 | Swerve swUSD pool | Price oracle manipulation | stay-No | no | no | 0 | No held | bytecode-proxy |
| 18 | Opyn Convexity | Flash-loan logic | stay-No | no | maybe | 2 | false positive | slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth |
| 19 | EFLeverVault | Flash-loan logic | promote-to-Maybe | no | no | 0 | false negative | — |
| 20 | Saddle USD pool | Flash-loan logic | stay-No | no | no | 0 | No held | bytecode-selfdestruct |
| 21 | KyberSwap Elastic pool | Rounding / precision | stay-No | maybe | maybe | 2 | false positive | slither-reentrancy-no-eth |
| 22 | DeFiPlaza | Rounding / precision | stay-No | maybe | no | 0 | No held | — |
| 23 | Abracadabra CauldronV4 (MIMSpell) | Rounding / precision | stay-No | no | no | 0 | No held | bytecode-proxy |
| 24 | DAD USDC vault | Rounding / precision | stay-No | no | no | 0 | No held | bytecode-proxy |
| 25 | kTAF (CompoundV2 fork) | Rounding / precision | stay-No | maybe | maybe | 2 | false positive | open-mint |
| 26 | MetaLend | Rounding / precision | stay-No | no | no | 0 | No held | — |
| 27 | Redacted Cartel wxBTRFLY | Signature / approval | stay-No | no | no | 0 | No held | — |
| 28 | MureDistribution (proxy) | Signature / approval | promote-to-Maybe | no | no | 0 | false negative | bytecode-proxy |
| 29 | TrustedVolumes RFQ proxy | Signature / approval | promote-to-Maybe | no | no | 0 | false negative | bytecode-proxy; bytecode-selfdestruct |
| 30 | Argent-style execution module (proxy) | Signature / approval | stay-No | maybe | maybe | 2 | false positive | bytecode-proxy; open-initialize; unchecked-ecrecover; uninitialized-implementation |
| 31 | FlippazOne NFT | Access control | promote-to-Maybe | maybe | no | 0 | false negative | — |
| 32 | CIVNFT | Access control | promote-to-Maybe | maybe | maybe | 2 | promotion hit | bytecode-proxy; open-ownership; unprotected-upgrade-call |
| 33 | USDT staking contract | Access control | promote-to-Maybe | no | no | 0 | false negative | — |
| 34 | NOON token | Access control | promote-to-Maybe | no | no | 0 | false negative | — |
| 35 | INUMI | Access control | promote-to-Maybe | no | no | 0 | false negative | — |
| 36 | EFVault (storage collision) | Access control | promote-to-Maybe | no | no | 0 | false negative | bytecode-proxy; tx-origin |
| 37 | CGT | Access control | promote-to-Maybe | no | no | 0 | false negative | — |
| 38 | DAO SoulMate | Access control | promote-to-Maybe | no | no | 0 | false negative | — |
| 39 | FILX DN404 (proxy) | Access control | promote-to-Maybe | no | no | 0 | false negative | bytecode-proxy |
| 40 | GFOX | Access control | promote-to-Maybe | no | no | 0 | false negative | — |
| 41 | SuperRare RareStakingV1 | Access control | promote-to-Maybe | no | no | 0 | false negative | — |
| 42 | Umbrella Network staking | Integer overflow / underflow | stay-No | no | no | 0 | No held | — |
| 43 | PANDORA token | Integer overflow / underflow | stay-No | no | no | 0 | No held | — |
| 44 | SCROLL token | Integer overflow / underflow | stay-No | no | no | 0 | No held | — |
| 45 | Truebit purchase contract | Integer overflow / underflow | stay-No | no | no | 0 | No held | bytecode-proxy |
| 46 | SNOOD token | Integer overflow / underflow | stay-No | no | no | 0 | No held | bytecode-proxy |
| 47 | MEV bot 0xbadc0de | Arbitrary call / bad approval | promote-to-Maybe | no | no | 0 | false negative | bytecode-proxy |
| 48 | BrahTOPG zapper | Arbitrary call / bad approval | promote-to-Maybe | no | no | 0 | false negative | — |
| 49 | Rubic proxy | Arbitrary call / bad approval | promote-to-Maybe | no | no | 0 | false negative | tx-origin |
| 50 | CowSwap SwapGuard | Arbitrary call / bad approval | promote-to-Maybe | no | no | 0 | false negative | — |
| 51 | Revert Finance utils | Arbitrary call / bad approval | promote-to-Maybe | no | no | 0 | false negative | — |
| 52 | SushiSwap RouteProcessor2 | Arbitrary call / bad approval | promote-to-Maybe | maybe | maybe | 2 | promotion hit | slither-arbitrary-send-erc20; slither-arbitrary-send-eth; slither-reentrancy-balance; slither-reentrancy-eth; unrestricted-balance-transfer |
| 53 | Abracadabra ZeroXStargateLPSwapper (MIMSpell) | Arbitrary call / bad approval | promote-to-Maybe | no | no | 0 | false negative | — |
| 54 | Maestro Router 2 | Arbitrary call / bad approval | promote-to-Maybe | no | no | 0 | false negative | bytecode-proxy |
| 55 | UniBot router | Arbitrary call / bad approval | promote-to-Maybe | no | no | 0 | false negative | — |
| 56 | Socket Gateway | Arbitrary call / bad approval | promote-to-Maybe | maybe | no | 0 | false negative | selfdestruct |
| 57 | Seneca Chamber | Arbitrary call / bad approval | promote-to-Maybe | no | no | 0 | false negative | bytecode-proxy |
| 58 | Yodl router | Arbitrary call / bad approval | promote-to-Maybe | no | no | 0 | false negative | tx-origin |
| 59 | RnsPay | Arbitrary call / bad approval | promote-to-Maybe | maybe | maybe | 2 | promotion hit | slither-arbitrary-send-eth |
| 60 | 0x MainnetSettler | Arbitrary call / bad approval | promote-to-Maybe | no | no | 0 | false negative | — |
| 61 | Silo leverage helper (clone) | Arbitrary call / bad approval | promote-to-Maybe | no | no | 0 | false negative | bytecode-proxy |
| 62 | Paraswap AugustusV6 | Arbitrary call / bad approval | promote-to-Maybe | maybe | maybe | 2 | promotion hit | bytecode-proxy; unchecked-flash-callback |
| 63 | tCDP token | Arbitrary call / bad approval | stay-No | maybe | no | 0 | No held | — |
| 64 | Build Finance governance | Governance | stay-No | maybe | no | 0 | No held | — |
| 65 | Xave Finance DAO module | Governance | stay-No | no | no | 0 | No held | — |
| 66 | Yapeswap WorkersUnion DAO | Governance | stay-No | no | no | 0 | No held | bytecode-proxy |
| 67 | X100 Senate treasury | Governance | stay-No | no | no | 0 | No held | — |
| 68 | Qubit QBridge | Bridge | stay-No | no | no | 0 | No held | bytecode-proxy |
| 69 | Ronin bridge | Bridge | stay-No | maybe | no | 0 | No held | bytecode-proxy |
| 70 | Orbit Chain ETH vault | Bridge | stay-No | maybe | maybe | 2 | false positive | bytecode-proxy; bytecode-selfdestruct; slither-reentrancy-no-eth |
| 71 | XBridge | Bridge | stay-No | no | no | 0 | No held | — |
| 72 | zkLink Nova bridge | Bridge | stay-No | no | no | 0 | No held | bytecode-proxy; tx-origin |
| 73 | Verus bridge | Bridge | stay-No | no | no | 0 | No held | — |
| 74 | MAP Protocol bridge (proxy) | Bridge | promote-to-Maybe | no | no | 0 | false negative | bytecode-proxy; bytecode-selfdestruct |
| 75 | Team Finance LockToken | Other logic | stay-No | maybe | maybe | 2 | false positive | slither-arbitrary-send-eth; slither-reentrancy-eth |
| 76 | MetaPool mpETH | Other logic | promote-to-Maybe | no | no | 0 | false negative | bytecode-proxy |
| 77 | Unilend position (clone) | Other logic | stay-No | maybe | no | 0 | No held | bytecode-proxy; bytecode-selfdestruct |
| 78 | Swapos V2 | Other logic | stay-No | no | no | 0 | No held | — |
| 79 | Bankroll Stack Plus | Other logic | stay-No | maybe | no | 0 | No held | — |
| 80 | X7 Finance X7Pioneer | Other logic | stay-No | maybe | no | 0 | No held | — |
| 81 | EthereumPyramid (ponzi) | Honeypot / ponzi | stay-No | maybe | maybe | 3 | false positive | open-ownership |
| 82 | TreasureChest (ponzi) | Honeypot / ponzi | stay-No | maybe | maybe | 3 | false positive | open-ownership |
| 83 | Ethstick (ponzi) | Honeypot / ponzi | stay-No | no | no | 0 | No held | — |
| 84 | Doubler2 (ponzi) | Honeypot / ponzi | stay-No | maybe | maybe | 3 | false positive | open-ownership |
| 85 | GreedPit (ponzi) | Honeypot / ponzi | stay-No | no | no | 0 | No held | bytecode-selfdestruct; selfdestruct |
| 86 | LuckyDoubler (ponzi) | Honeypot / ponzi | stay-No | no | no | 0 | No held | — |
| 87 | Quadrupler (ponzi) | Honeypot / ponzi | stay-No | maybe | maybe | 3 | false positive | open-ownership |
| 88 | Aave V3 Pool (proxy) | Control | stay-No | no | no | 0 | No held | bytecode-proxy |
| 89 | Compound cETH | Control | stay-No | maybe | no | 0 | No held | — |
| 90 | Compound cDAI | Control | stay-No | maybe | no | 0 | No held | bytecode-proxy |
| 91 | Lido stETH (proxy) | Control | stay-No | no | no | 0 | No held | bytecode-proxy; bytecode-selfdestruct |
| 92 | Maker Vat | Control | stay-No | no | no | 0 | No held | — |
| 93 | Curve 3pool | Control | stay-No | no | no | 0 | No held | — |
| 94 | Balancer V2 Vault | Control | stay-No | no | no | 0 | No held | — |
| 95 | ENS Registry | Control | stay-No | no | no | 0 | No held | — |
| 96 | Safe singleton 1.3.0 | Control | stay-No | maybe | no | 0 | No held | tx-origin |
| 97 | 1inch Aggregation Router V5 | Control | stay-No | maybe | no | 0 | No held | bytecode-selfdestruct; selfdestruct; slither-arbitrary-send-erc20; slither-controlled-delegatecall; tx-origin |
| 98 | TheGame2 (ponzi, no code) | No-code edge case | no-code edge case | no | no | 0 | no-code handled | — |
| 99 | BankWithInterest (ponzi, no code) | No-code edge case | no-code edge case | no | no | 0 | no-code handled | — |
| 100 | AFreeEtherADay (ponzi, no code) | No-code edge case | no-code edge case | no | no | 0 | no-code handled | — |
