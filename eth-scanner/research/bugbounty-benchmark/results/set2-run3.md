# Beigefield /bugbounty test set 2, run 3

- **Code change:** same deployment as set 1 run 6. PR #271 squash-merged as a1f9cb3.
- **Deployment:** dpl_EiyXyNh61VXfG4mBnm1qu8UxR9NG (production, READY), commit a1f9cb300c24b18844c84eebe2581da76d798a06.
- **Run time:** 2026-12-31 about 8:07 PM CT. POST https://beigefield.vercel.app/api/bugbounty, concurrency 3.
- **Input:** `/workspace/bugbounty-test-contracts-set2.csv`. Diffs are against set 2 run 2.

## Metrics

| Metric | Set 1 run 5 | Set 1 run 6 | Set 2 run 2 | Set 2 run 3 |
|---|---|---|---|---|
| Successful scans | 100/100 | 100/100 | 100/100 | 100/100 |
| Expected promotions that reached Maybe | 18/56 (32.1%) | 29/56 (51.8%) | 4/41 (9.8%) | 9/41 (22.0%) |
| Expected No that stayed No | 36/41 (87.8%) | 32/41 (78.0%) | 45/56 (80.4%) | 37/56 (66.1%) |
| False positives | 5 | 9 | 11 | 19 |
| False negatives | 38 | 27 | 37 | 32 |
| No-code edge cases handled | 3/3 | 3/3 | 3/3 | 3/3 |
| Errors / request timeouts | 0 | 0 | 0 | 0 |
| Total wall time | 242.6 s | 325.4 s | 218.1 s | 280.3 s |
| Median scan | 6.38 s | 8.93 s | 6.35 s | 7.72 s |
| Mean scan | 7.25 s | 9.69 s | 6.51 s | 8.40 s |
| Max scan | 27.20 s | 30.28 s | 15.62 s | 23.94 s |
| Contracts with Slither findings | 7 | 25 | 8 | 25 |
| All four deep engines skipped | 100/100 | 100/100 | 100/100 | 100/100 |

## Results by group

| Group | Rows | Promotion hits | False negatives | No held | False positives | No-code handled |
|---|---|---|---|---|---|---|
| Reentrancy | 10 | 2 | 7 | 0 | 1 | 0 |
| Price oracle manipulation | 7 | 0 | 0 | 6 | 1 | 0 |
| Flash-loan logic | 3 | 0 | 1 | 1 | 1 | 0 |
| Rounding / precision | 6 | 0 | 0 | 3 | 3 | 0 |
| Signature / approval | 4 | 0 | 2 | 1 | 1 | 0 |
| Access control | 11 | 3 | 8 | 0 | 0 | 0 |
| Integer overflow / underflow | 5 | 0 | 0 | 5 | 0 | 0 |
| Arbitrary call / bad approval | 17 | 4 | 12 | 0 | 1 | 0 |
| Governance | 4 | 0 | 0 | 3 | 1 | 0 |
| Bridge | 7 | 0 | 1 | 4 | 2 | 0 |
| Other logic | 6 | 0 | 1 | 1 | 4 | 0 |
| Honeypot / ponzi | 7 | 0 | 0 | 3 | 4 | 0 |
| Control | 10 | 0 | 0 | 10 | 0 | 0 |
| No-code edge case | 3 | 0 | 0 | 0 | 0 | 3 |

## Tools

| Tool status | Set 2 run 2 | Set 2 run 3 |
|---|---|---|
| solc reported available | 0 | 100 |
| Slither analysis ok | 20 | 64 |
| Slither analysis error, no ok | 68 | 33 |
| Slither analysis skipped | 12 | 3 |
| Contracts with Slither findings | 8 | 25 |
| Heimdall decompile ok | 31 | 29 |
| Heimdall decompile skipped | 69 | 71 |
| Heimdall decompile error | 0 | 0 |
| gzip missing | 100 | 0 |

solc analysis is recorded as a skip because solc runs through Slither. `bugbounty_tools.solc` is true on all 100. No receipt has Slither findings without a recorded Slither success. Deep engines were skipped on all 100 with "no verified source — compile not attempted".

## Verdict changes against set 2 run 2

| Contract | Expected | Run 2 | Run 3 | Classification change | Added findings | Removed findings |
|---|---|---|---|---|---|---|
| Omni NFT (Doodle vault) | promote-to-Maybe | no (0) | maybe (2) | false negative -> promotion hit | slither-reentrancy-no-eth | — |
| DFX Finance pool | promote-to-Maybe | no (0) | maybe (2) | false negative -> promotion hit | slither-reentrancy-no-eth | — |
| Inverse Finance anchor | stay-No | no (0) | maybe (2) | No held -> false positive | slither-reentrancy-no-eth | — |
| DeFiPlaza | stay-No | no (0) | maybe (3) | No held -> false positive | slither-arbitrary-send-eth; slither-reentrancy-balance; slither-reentrancy-eth; slither-reentrancy-no-eth | — |
| FlippazOne NFT | promote-to-Maybe | no (0) | maybe (2) | false negative -> promotion hit | slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth | — |
| CGT | promote-to-Maybe | no (0) | maybe (2) | false negative -> promotion hit | slither-reentrancy-no-eth | — |
| Socket Gateway | promote-to-Maybe | no (0) | maybe (2) | false negative -> promotion hit | slither-controlled-delegatecall; slither-delegatecall-loop | — |
| tCDP token | stay-No | no (0) | maybe (2) | No held -> false positive | slither-reentrancy-eth; slither-reentrancy-no-eth | — |
| Build Finance governance | stay-No | no (0) | maybe (2) | No held -> false positive | slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth | — |
| Ronin bridge | stay-No | no (0) | maybe (3) | No held -> false positive | slither-arbitrary-send-eth; slither-reentrancy-no-eth | — |
| Unilend position (clone) | stay-No | no (0) | maybe (2) | No held -> false positive | slither-reentrancy-eth | — |
| Bankroll Stack Plus | stay-No | no (0) | maybe (2) | No held -> false positive | slither-reentrancy-no-eth | — |
| X7 Finance X7Pioneer | stay-No | no (0) | maybe (3) | No held -> false positive | slither-reentrancy-eth | — |

- **New promotion hits:** Omni NFT, DFX Finance pool, FlippazOne NFT, CGT, Socket Gateway.
- **New false positives:** Inverse Finance anchor, DeFiPlaza, tCDP token, Build Finance governance, Ronin bridge, Unilend position, Bankroll Stack Plus, X7 Finance X7Pioneer.
- **All run 3 false positives:** Conic ETH pool, Inverse Finance anchor, Opyn Convexity, KyberSwap Elastic pool, DeFiPlaza, kTAF, Argent-style execution module, tCDP token, Build Finance governance, Ronin bridge, Orbit Chain ETH vault, Team Finance LockToken, Unilend position, Bankroll Stack Plus, X7 Finance X7Pioneer, EthereumPyramid, TreasureChest, Doubler2, Quadrupler.
- **Controls:** all 10 stayed No. Compound cETH, Compound cDAI, Safe singleton 1.3.0, and 1inch Aggregation Router V5 are still known-safe.

## Reentrancy targets

| Contract | Expected | Run 2 | Run 3 | Class | Findings | Slither | Heimdall |
|---|---|---|---|---|---|---|---|
| Omni NFT (Doodle vault) | promote-to-Maybe | no (0) | maybe (2) | promotion hit | bytecode-proxy; slither-reentrancy-no-eth | ok | skip |
| DFX Finance pool | promote-to-Maybe | no (0) | maybe (2) | promotion hit | slither-reentrancy-no-eth | ok | skip |
| EarningFram ENF_ETHLEV | promote-to-Maybe | no (0) | no (0) | false negative | bytecode-proxy; selfdestruct | ok | skip |
| Barley Finance BARL | promote-to-Maybe | no (0) | no (0) | false negative | — | ok | skip |
| Peapods Finance ppPP | promote-to-Maybe | no (0) | no (0) | false negative | — | ok | skip |
| EGGX claim contract | promote-to-Maybe | no (0) | no (0) | false negative | — | error | ok |
| RuggedArt market | promote-to-Maybe | no (0) | no (0) | false negative | — | error | skip |
| Game contract | promote-to-Maybe | no (0) | no (0) | false negative | — | error | skip |
| Penpie PendleStaking | promote-to-Maybe | no (0) | no (0) | false negative | bytecode-proxy | ok | skip |
| Conic ETH pool | stay-No | maybe (2) | maybe (2) | false positive | bytecode-selfdestruct; slither-arbitrary-send-erc20; slither-reentrancy-eth; slither-reentrancy-no-eth | ok | skip |

Omni NFT and DFX Finance promoted. EarningFram, Barley Finance, Peapods, EGGX, RuggedArt, Game contract, and Penpie stayed No. Conic ETH pool, which should stay No, stayed Maybe.

## All 100 contracts

| # | Contract | Group | Expected | Run 2 | Run 3 | Heat | Class | Findings |
|---|---|---|---|---|---|---|---|---|
| 1 | Omni NFT (Doodle vault) | Reentrancy | promote-to-Maybe | no | maybe | 2 | promotion hit | bytecode-proxy; slither-reentrancy-no-eth |
| 2 | DFX Finance pool | Reentrancy | promote-to-Maybe | no | maybe | 2 | promotion hit | slither-reentrancy-no-eth |
| 3 | EarningFram ENF_ETHLEV | Reentrancy | promote-to-Maybe | no | no | 0 | false negative | bytecode-proxy; selfdestruct |
| 4 | Barley Finance BARL | Reentrancy | promote-to-Maybe | no | no | 0 | false negative | — |
| 5 | Peapods Finance ppPP | Reentrancy | promote-to-Maybe | no | no | 0 | false negative | — |
| 6 | EGGX claim contract | Reentrancy | promote-to-Maybe | no | no | 0 | false negative | — |
| 7 | RuggedArt market | Reentrancy | promote-to-Maybe | no | no | 0 | false negative | — |
| 8 | Game contract | Reentrancy | promote-to-Maybe | no | no | 0 | false negative | — |
| 9 | Penpie PendleStaking | Reentrancy | promote-to-Maybe | no | no | 0 | false negative | bytecode-proxy |
| 10 | Conic ETH pool | Reentrancy | stay-No | maybe | maybe | 2 | false positive | bytecode-selfdestruct; slither-arbitrary-send-erc20; slither-reentrancy-eth; slither-reentrancy-no-eth |
| 11 | Indexed Finance DEFI5 pool | Price oracle manipulation | stay-No | no | no | 0 | No held | bytecode-proxy |
| 12 | Inverse Finance anchor | Price oracle manipulation | stay-No | no | maybe | 2 | false positive | bytecode-proxy; slither-reentrancy-no-eth |
| 13 | Zunami UZD | Price oracle manipulation | stay-No | no | no | 0 | No held | — |
| 14 | UwU Lend pool | Price oracle manipulation | stay-No | no | no | 0 | No held | bytecode-proxy |
| 15 | ERC20TokenBank exchange | Price oracle manipulation | stay-No | no | no | 0 | No held | — |
| 16 | vETH | Price oracle manipulation | stay-No | no | no | 0 | No held | — |
| 17 | Swerve swUSD pool | Price oracle manipulation | stay-No | no | no | 0 | No held | bytecode-proxy |
| 18 | Opyn Convexity | Flash-loan logic | stay-No | maybe | maybe | 2 | false positive | slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth |
| 19 | EFLeverVault | Flash-loan logic | promote-to-Maybe | no | no | 0 | false negative | — |
| 20 | Saddle USD pool | Flash-loan logic | stay-No | no | no | 0 | No held | bytecode-selfdestruct |
| 21 | KyberSwap Elastic pool | Rounding / precision | stay-No | maybe | maybe | 2 | false positive | slither-reentrancy-no-eth |
| 22 | DeFiPlaza | Rounding / precision | stay-No | no | maybe | 3 | false positive | slither-arbitrary-send-eth; slither-reentrancy-balance; slither-reentrancy-eth; slither-reentrancy-no-eth |
| 23 | Abracadabra CauldronV4 (MIMSpell) | Rounding / precision | stay-No | no | no | 0 | No held | bytecode-proxy |
| 24 | DAD USDC vault | Rounding / precision | stay-No | no | no | 0 | No held | bytecode-proxy |
| 25 | kTAF (CompoundV2 fork) | Rounding / precision | stay-No | maybe | maybe | 2 | false positive | open-mint; slither-reentrancy-no-eth |
| 26 | MetaLend | Rounding / precision | stay-No | no | no | 0 | No held | — |
| 27 | Redacted Cartel wxBTRFLY | Signature / approval | stay-No | no | no | 0 | No held | — |
| 28 | MureDistribution (proxy) | Signature / approval | promote-to-Maybe | no | no | 0 | false negative | bytecode-proxy |
| 29 | TrustedVolumes RFQ proxy | Signature / approval | promote-to-Maybe | no | no | 0 | false negative | bytecode-proxy; bytecode-selfdestruct |
| 30 | Argent-style execution module (proxy) | Signature / approval | stay-No | maybe | maybe | 2 | false positive | bytecode-proxy; open-initialize; unchecked-ecrecover; uninitialized-implementation |
| 31 | FlippazOne NFT | Access control | promote-to-Maybe | no | maybe | 2 | promotion hit | slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth |
| 32 | CIVNFT | Access control | promote-to-Maybe | maybe | maybe | 2 | promotion hit | bytecode-proxy; open-ownership; unprotected-upgrade-call |
| 33 | USDT staking contract | Access control | promote-to-Maybe | no | no | 0 | false negative | — |
| 34 | NOON token | Access control | promote-to-Maybe | no | no | 0 | false negative | — |
| 35 | INUMI | Access control | promote-to-Maybe | no | no | 0 | false negative | — |
| 36 | EFVault (storage collision) | Access control | promote-to-Maybe | no | no | 0 | false negative | bytecode-proxy; tx-origin |
| 37 | CGT | Access control | promote-to-Maybe | no | maybe | 2 | promotion hit | slither-reentrancy-no-eth |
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
| 56 | Socket Gateway | Arbitrary call / bad approval | promote-to-Maybe | no | maybe | 2 | promotion hit | selfdestruct; slither-controlled-delegatecall; slither-delegatecall-loop |
| 57 | Seneca Chamber | Arbitrary call / bad approval | promote-to-Maybe | no | no | 0 | false negative | bytecode-proxy |
| 58 | Yodl router | Arbitrary call / bad approval | promote-to-Maybe | no | no | 0 | false negative | tx-origin |
| 59 | RnsPay | Arbitrary call / bad approval | promote-to-Maybe | maybe | maybe | 2 | promotion hit | slither-arbitrary-send-eth |
| 60 | 0x MainnetSettler | Arbitrary call / bad approval | promote-to-Maybe | no | no | 0 | false negative | — |
| 61 | Silo leverage helper (clone) | Arbitrary call / bad approval | promote-to-Maybe | no | no | 0 | false negative | bytecode-proxy |
| 62 | Paraswap AugustusV6 | Arbitrary call / bad approval | promote-to-Maybe | maybe | maybe | 2 | promotion hit | bytecode-proxy; unchecked-flash-callback |
| 63 | tCDP token | Arbitrary call / bad approval | stay-No | no | maybe | 2 | false positive | slither-reentrancy-eth; slither-reentrancy-no-eth |
| 64 | Build Finance governance | Governance | stay-No | no | maybe | 2 | false positive | slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth |
| 65 | Xave Finance DAO module | Governance | stay-No | no | no | 0 | No held | — |
| 66 | Yapeswap WorkersUnion DAO | Governance | stay-No | no | no | 0 | No held | bytecode-proxy |
| 67 | X100 Senate treasury | Governance | stay-No | no | no | 0 | No held | — |
| 68 | Qubit QBridge | Bridge | stay-No | no | no | 0 | No held | bytecode-proxy |
| 69 | Ronin bridge | Bridge | stay-No | no | maybe | 3 | false positive | bytecode-proxy; slither-arbitrary-send-eth; slither-reentrancy-no-eth |
| 70 | Orbit Chain ETH vault | Bridge | stay-No | maybe | maybe | 2 | false positive | bytecode-proxy; bytecode-selfdestruct; slither-reentrancy-eth; slither-reentrancy-no-eth |
| 71 | XBridge | Bridge | stay-No | no | no | 0 | No held | — |
| 72 | zkLink Nova bridge | Bridge | stay-No | no | no | 0 | No held | bytecode-proxy; tx-origin |
| 73 | Verus bridge | Bridge | stay-No | no | no | 0 | No held | — |
| 74 | MAP Protocol bridge (proxy) | Bridge | promote-to-Maybe | no | no | 0 | false negative | bytecode-proxy; bytecode-selfdestruct |
| 75 | Team Finance LockToken | Other logic | stay-No | maybe | maybe | 2 | false positive | slither-arbitrary-send-eth; slither-reentrancy-eth |
| 76 | MetaPool mpETH | Other logic | promote-to-Maybe | no | no | 0 | false negative | bytecode-proxy |
| 77 | Unilend position (clone) | Other logic | stay-No | no | maybe | 2 | false positive | bytecode-proxy; bytecode-selfdestruct; slither-reentrancy-eth |
| 78 | Swapos V2 | Other logic | stay-No | no | no | 0 | No held | — |
| 79 | Bankroll Stack Plus | Other logic | stay-No | no | maybe | 2 | false positive | slither-reentrancy-no-eth |
| 80 | X7 Finance X7Pioneer | Other logic | stay-No | no | maybe | 3 | false positive | slither-reentrancy-eth |
| 81 | EthereumPyramid (ponzi) | Honeypot / ponzi | stay-No | maybe | maybe | 3 | false positive | open-ownership |
| 82 | TreasureChest (ponzi) | Honeypot / ponzi | stay-No | maybe | maybe | 3 | false positive | open-ownership |
| 83 | Ethstick (ponzi) | Honeypot / ponzi | stay-No | no | no | 0 | No held | — |
| 84 | Doubler2 (ponzi) | Honeypot / ponzi | stay-No | maybe | maybe | 3 | false positive | open-ownership |
| 85 | GreedPit (ponzi) | Honeypot / ponzi | stay-No | no | no | 0 | No held | bytecode-selfdestruct; selfdestruct |
| 86 | LuckyDoubler (ponzi) | Honeypot / ponzi | stay-No | no | no | 0 | No held | — |
| 87 | Quadrupler (ponzi) | Honeypot / ponzi | stay-No | maybe | maybe | 3 | false positive | open-ownership |
| 88 | Aave V3 Pool (proxy) | Control | stay-No | no | no | 0 | No held | bytecode-proxy |
| 89 | Compound cETH | Control | stay-No | no | no | 0 | No held | slither-reentrancy-no-eth |
| 90 | Compound cDAI | Control | stay-No | no | no | 0 | No held | bytecode-proxy; slither-controlled-delegatecall; slither-reentrancy-no-eth |
| 91 | Lido stETH (proxy) | Control | stay-No | no | no | 0 | No held | bytecode-proxy; bytecode-selfdestruct |
| 92 | Maker Vat | Control | stay-No | no | no | 0 | No held | — |
| 93 | Curve 3pool | Control | stay-No | no | no | 0 | No held | — |
| 94 | Balancer V2 Vault | Control | stay-No | no | no | 0 | No held | — |
| 95 | ENS Registry | Control | stay-No | no | no | 0 | No held | — |
| 96 | Safe singleton 1.3.0 | Control | stay-No | no | no | 0 | No held | slither-arbitrary-send-eth; tx-origin |
| 97 | 1inch Aggregation Router V5 | Control | stay-No | no | no | 0 | No held | bytecode-selfdestruct; selfdestruct; slither-arbitrary-send-erc20; slither-controlled-delegatecall; tx-origin |
| 98 | TheGame2 (ponzi, no code) | No-code edge case | no-code edge case | no | no | 0 | no-code handled | — |
| 99 | BankWithInterest (ponzi, no code) | No-code edge case | no-code edge case | no | no | 0 | no-code handled | — |
| 100 | AFreeEtherADay (ponzi, no code) | No-code edge case | no-code edge case | no | no | 0 | no-code handled | — |
