# Beigefield /bugbounty test set 2, run 5

- **Code change:** PR #273, squash-merged to main as 9901a0e (bytecode drain-surface signals).
- **Deployment:** dpl_6UK5RjSTDWAp6FZbU67fDcbZmRUo (production, READY), commit 9901a0e97a871b7f59785db2a2b3644c4fa2a265. beigefield.vercel.app pointed to this deployment before scanning.
- **Post-run check:** beigefield.vercel.app still pointed to the same deployment.
- **Run time:** started 12:37 AM CT on 2027-01-01. POST https://beigefield.vercel.app/api/bugbounty, same 100 addresses, concurrency 3.
- Diffs are against set 2 run 4.

## Production spot checks

| Contract | Verdict (heat) | Known-safe | Findings | Result |
|---|---|---|---|---|
| LendfMe | maybe (2) | False | bytecode-unlocked-call-store; slither-reentrancy-no-eth | pass |
| Rari Capital ETH pool | maybe (3) | False | bytecode-guarded-origin-call-store; slither-reentrancy-eth; tx-origin | pass |
| Compound cETH | no (0) | True | slither-reentrancy-no-eth | pass |
| USDC (ZeppelinOS proxy) | no (0) | True | bytecode-proxy | pass |
| Safe singleton 1.3.0 | no (0) | True | slither-arbitrary-send-eth; tx-origin | pass |
| 1inch Aggregation Router V5 | no (0) | True | bytecode-selfdestruct; selfdestruct; slither-arbitrary-send-erc20; slither-controlled-delegatecall; tx-origin | pass |

## Metrics

| Metric | Set 2 run 4 | Set 2 run 5 |
|---|---|---|
| Successful scans | 100/100 | 100/100 |
| Expected promotions that reached Maybe | 9/41 (22.0%) | 22/41 (53.7%) |
| Expected No that stayed No | 37/56 (66.1%) | 29/56 (51.8%) |
| False positives | 19 | 27 |
| False negatives | 32 | 19 |
| No-code edge cases handled | 3/3 | 3/3 |
| Errors / request timeouts | 0 | 0 |
| Failed request attempts | 0 | 0 |
| Total wall time | 193.4 s | 249.1 s |
| Median scan | 5.55 s | 6.79 s |
| Mean scan | 5.76 s | 7.46 s |
| Max scan | 13.24 s | 18.53 s |
| Contracts with Slither findings | 25 | 25 |
| bytecode-unlocked-call-store findings | 0 | 34 |
| bytecode-unlocked-call-store core promotion signals | 0 | 34 |
| bytecode-guarded-origin-call-store findings | 0 | 1 |
| bytecode-guarded-origin-call-store core promotion signals | 0 | 1 |
| Slither succeeded | 64 | 64 |
| Slither failed with compile error | 33 | 33 |
| Slither other failure | 0 | 0 |
| Slither skipped | 3 | 3 |
| Empty Slither error text | 0 | 0 |
| Heimdall decompile ok | 29 | 29 |
| Heimdall skipped | 71 | 71 |
| Heimdall error | 0 | 0 |
| Solc available | 100 | 100 |

Heimdall counts use the first recorded Heimdall entry, matching the previous report. Slither counts as succeeded when at least one recorded Slither run succeeded.

Deep engine results: echidna skipped: 100, halmos skipped: 100, ityfuzz skipped: 100, medusa skipped: 100.

## New bytecode rules

| Contract | Group | Expected | Rule | Recorded as | Run 4 | Run 5 | Class | Other findings |
|---|---|---|---|---|---|---|---|---|
| EarningFram ENF_ETHLEV | Reentrancy | promote-to-Maybe | bytecode-unlocked-call-store | core promotion signal | no (0) | maybe (2) | promotion hit | bytecode-proxy; selfdestruct |
| EGGX claim contract | Reentrancy | promote-to-Maybe | bytecode-unlocked-call-store | core promotion signal | no (0) | maybe (2) | promotion hit | — |
| Game contract | Reentrancy | promote-to-Maybe | bytecode-unlocked-call-store | core promotion signal | no (0) | maybe (2) | promotion hit | — |
| Conic ETH pool | Reentrancy | stay-No | bytecode-unlocked-call-store | core promotion signal | maybe (2) | maybe (2) | false positive | bytecode-selfdestruct; slither-arbitrary-send-erc20; slither-reentrancy-eth; slither-reentrancy-no-eth |
| UwU Lend pool | Price oracle manipulation | stay-No | bytecode-unlocked-call-store | core promotion signal | no (0) | maybe (2) | false positive | bytecode-proxy |
| vETH | Price oracle manipulation | stay-No | bytecode-unlocked-call-store | core promotion signal | no (0) | maybe (3) | false positive | — |
| EFLeverVault | Flash-loan logic | promote-to-Maybe | bytecode-unlocked-call-store | core promotion signal | no (0) | maybe (3) | promotion hit | — |
| DeFiPlaza | Rounding / precision | stay-No | bytecode-unlocked-call-store | core promotion signal | maybe (3) | maybe (3) | false positive | slither-arbitrary-send-eth; slither-reentrancy-balance; slither-reentrancy-eth; slither-reentrancy-no-eth |
| FlippazOne NFT | Access control | promote-to-Maybe | bytecode-unlocked-call-store | core promotion signal | maybe (2) | maybe (2) | promotion hit | slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth |
| CIVNFT | Access control | promote-to-Maybe | bytecode-unlocked-call-store | core promotion signal | maybe (2) | maybe (2) | promotion hit | bytecode-proxy; open-ownership; unprotected-upgrade-call |
| INUMI | Access control | promote-to-Maybe | bytecode-unlocked-call-store | core promotion signal | no (0) | maybe (2) | promotion hit | — |
| EFVault (storage collision) | Access control | promote-to-Maybe | bytecode-unlocked-call-store | core promotion signal | no (0) | maybe (2) | promotion hit | bytecode-proxy; tx-origin |
| FILX DN404 (proxy) | Access control | promote-to-Maybe | bytecode-unlocked-call-store | core promotion signal | no (0) | maybe (2) | promotion hit | bytecode-proxy |
| SuperRare RareStakingV1 | Access control | promote-to-Maybe | bytecode-unlocked-call-store | core promotion signal | no (0) | maybe (2) | promotion hit | — |
| Truebit purchase contract | Integer overflow / underflow | stay-No | bytecode-unlocked-call-store | core promotion signal | no (0) | maybe (3) | false positive | bytecode-proxy |
| SNOOD token | Integer overflow / underflow | stay-No | bytecode-unlocked-call-store | core promotion signal | no (0) | maybe (2) | false positive | bytecode-proxy |
| BrahTOPG zapper | Arbitrary call / bad approval | promote-to-Maybe | bytecode-unlocked-call-store | core promotion signal | no (0) | maybe (2) | promotion hit | — |
| Rubic proxy | Arbitrary call / bad approval | promote-to-Maybe | bytecode-unlocked-call-store | core promotion signal | no (0) | maybe (3) | promotion hit | tx-origin |
| Maestro Router 2 | Arbitrary call / bad approval | promote-to-Maybe | bytecode-unlocked-call-store | core promotion signal | no (0) | maybe (3) | promotion hit | bytecode-proxy |
| tCDP token | Arbitrary call / bad approval | stay-No | bytecode-unlocked-call-store | core promotion signal | maybe (2) | maybe (2) | false positive | slither-reentrancy-eth; slither-reentrancy-no-eth |
| Build Finance governance | Governance | stay-No | bytecode-unlocked-call-store | core promotion signal | maybe (2) | maybe (2) | false positive | slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth |
| X100 Senate treasury | Governance | stay-No | bytecode-unlocked-call-store | core promotion signal | no (0) | maybe (2) | false positive | — |
| Ronin bridge | Bridge | stay-No | bytecode-unlocked-call-store | core promotion signal | maybe (3) | maybe (3) | false positive | bytecode-proxy; slither-arbitrary-send-eth; slither-reentrancy-no-eth |
| Orbit Chain ETH vault | Bridge | stay-No | bytecode-unlocked-call-store | core promotion signal | maybe (2) | maybe (2) | false positive | bytecode-proxy; bytecode-selfdestruct; slither-reentrancy-eth; slither-reentrancy-no-eth |
| XBridge | Bridge | stay-No | bytecode-unlocked-call-store | core promotion signal | no (0) | maybe (2) | false positive | — |
| zkLink Nova bridge | Bridge | stay-No | bytecode-guarded-origin-call-store | core promotion signal | no (0) | maybe (2) | false positive | bytecode-proxy; tx-origin |
| MAP Protocol bridge (proxy) | Bridge | promote-to-Maybe | bytecode-unlocked-call-store | core promotion signal | no (0) | maybe (3) | promotion hit | bytecode-proxy; bytecode-selfdestruct |
| Team Finance LockToken | Other logic | stay-No | bytecode-unlocked-call-store | core promotion signal | maybe (2) | maybe (2) | false positive | slither-arbitrary-send-eth; slither-reentrancy-eth |
| MetaPool mpETH | Other logic | promote-to-Maybe | bytecode-unlocked-call-store | core promotion signal | no (0) | maybe (3) | promotion hit | bytecode-proxy |
| X7 Finance X7Pioneer | Other logic | stay-No | bytecode-unlocked-call-store | core promotion signal | maybe (3) | maybe (3) | false positive | slither-reentrancy-eth |
| EthereumPyramid (ponzi) | Honeypot / ponzi | stay-No | bytecode-unlocked-call-store | core promotion signal | maybe (3) | maybe (3) | false positive | open-ownership |
| TreasureChest (ponzi) | Honeypot / ponzi | stay-No | bytecode-unlocked-call-store | core promotion signal | maybe (3) | maybe (3) | false positive | open-ownership |
| Doubler2 (ponzi) | Honeypot / ponzi | stay-No | bytecode-unlocked-call-store | core promotion signal | maybe (3) | maybe (3) | false positive | open-ownership |
| GreedPit (ponzi) | Honeypot / ponzi | stay-No | bytecode-unlocked-call-store | core promotion signal | no (0) | maybe (3) | false positive | bytecode-selfdestruct; selfdestruct |
| Quadrupler (ponzi) | Honeypot / ponzi | stay-No | bytecode-unlocked-call-store | core promotion signal | maybe (3) | maybe (3) | false positive | open-ownership |

## Changes against set 2 run 4

21 verdicts changed.

| Contract | Expected | Run 4 | Run 5 | Run 5 class | Added findings | Removed findings |
|---|---|---|---|---|---|---|
| EarningFram ENF_ETHLEV | promote-to-Maybe | no (0) | maybe (2) | promotion hit | bytecode-unlocked-call-store | — |
| EGGX claim contract | promote-to-Maybe | no (0) | maybe (2) | promotion hit | bytecode-unlocked-call-store | — |
| Game contract | promote-to-Maybe | no (0) | maybe (2) | promotion hit | bytecode-unlocked-call-store | — |
| Conic ETH pool | stay-No | maybe (2) | maybe (2) | false positive | bytecode-unlocked-call-store | — |
| UwU Lend pool | stay-No | no (0) | maybe (2) | false positive | bytecode-unlocked-call-store | — |
| vETH | stay-No | no (0) | maybe (3) | false positive | bytecode-unlocked-call-store | — |
| EFLeverVault | promote-to-Maybe | no (0) | maybe (3) | promotion hit | bytecode-unlocked-call-store | — |
| DeFiPlaza | stay-No | maybe (3) | maybe (3) | false positive | bytecode-unlocked-call-store | — |
| FlippazOne NFT | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | bytecode-unlocked-call-store | — |
| CIVNFT | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | bytecode-unlocked-call-store | — |
| INUMI | promote-to-Maybe | no (0) | maybe (2) | promotion hit | bytecode-unlocked-call-store | — |
| EFVault (storage collision) | promote-to-Maybe | no (0) | maybe (2) | promotion hit | bytecode-unlocked-call-store | — |
| FILX DN404 (proxy) | promote-to-Maybe | no (0) | maybe (2) | promotion hit | bytecode-unlocked-call-store | — |
| SuperRare RareStakingV1 | promote-to-Maybe | no (0) | maybe (2) | promotion hit | bytecode-unlocked-call-store | — |
| Truebit purchase contract | stay-No | no (0) | maybe (3) | false positive | bytecode-unlocked-call-store | — |
| SNOOD token | stay-No | no (0) | maybe (2) | false positive | bytecode-unlocked-call-store | — |
| BrahTOPG zapper | promote-to-Maybe | no (0) | maybe (2) | promotion hit | bytecode-unlocked-call-store | — |
| Rubic proxy | promote-to-Maybe | no (0) | maybe (3) | promotion hit | bytecode-unlocked-call-store | — |
| Maestro Router 2 | promote-to-Maybe | no (0) | maybe (3) | promotion hit | bytecode-unlocked-call-store | — |
| tCDP token | stay-No | maybe (2) | maybe (2) | false positive | bytecode-unlocked-call-store | — |
| Build Finance governance | stay-No | maybe (2) | maybe (2) | false positive | bytecode-unlocked-call-store | — |
| X100 Senate treasury | stay-No | no (0) | maybe (2) | false positive | bytecode-unlocked-call-store | — |
| Ronin bridge | stay-No | maybe (3) | maybe (3) | false positive | bytecode-unlocked-call-store | — |
| Orbit Chain ETH vault | stay-No | maybe (2) | maybe (2) | false positive | bytecode-unlocked-call-store | — |
| XBridge | stay-No | no (0) | maybe (2) | false positive | bytecode-unlocked-call-store | — |
| zkLink Nova bridge | stay-No | no (0) | maybe (2) | false positive | bytecode-guarded-origin-call-store | — |
| MAP Protocol bridge (proxy) | promote-to-Maybe | no (0) | maybe (3) | promotion hit | bytecode-unlocked-call-store | — |
| Team Finance LockToken | stay-No | maybe (2) | maybe (2) | false positive | bytecode-unlocked-call-store | — |
| MetaPool mpETH | promote-to-Maybe | no (0) | maybe (3) | promotion hit | bytecode-unlocked-call-store | — |
| X7 Finance X7Pioneer | stay-No | maybe (3) | maybe (3) | false positive | bytecode-unlocked-call-store | — |
| EthereumPyramid (ponzi) | stay-No | maybe (3) | maybe (3) | false positive | bytecode-unlocked-call-store | — |
| TreasureChest (ponzi) | stay-No | maybe (3) | maybe (3) | false positive | bytecode-unlocked-call-store | — |
| Doubler2 (ponzi) | stay-No | maybe (3) | maybe (3) | false positive | bytecode-unlocked-call-store | — |
| GreedPit (ponzi) | stay-No | no (0) | maybe (3) | false positive | bytecode-unlocked-call-store | — |
| Quadrupler (ponzi) | stay-No | maybe (3) | maybe (3) | false positive | bytecode-unlocked-call-store | — |

## Reentrancy targets

| Contract | Expected | Run 4 | Run 5 | Class | Slither | Findings |
|---|---|---|---|---|---|---|
| Omni NFT (Doodle vault) | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | succeeded | bytecode-proxy; slither-reentrancy-no-eth |
| DFX Finance pool | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | succeeded | slither-reentrancy-no-eth |
| EarningFram ENF_ETHLEV | promote-to-Maybe | no (0) | maybe (2) | promotion hit | succeeded | bytecode-proxy; bytecode-unlocked-call-store; selfdestruct |
| Barley Finance BARL | promote-to-Maybe | no (0) | no (0) | false negative | succeeded | — |
| Peapods Finance ppPP | promote-to-Maybe | no (0) | no (0) | false negative | succeeded | — |
| EGGX claim contract | promote-to-Maybe | no (0) | maybe (2) | promotion hit | failed-with-compile-error | bytecode-unlocked-call-store |
| RuggedArt market | promote-to-Maybe | no (0) | no (0) | false negative | failed-with-compile-error | — |
| Game contract | promote-to-Maybe | no (0) | maybe (2) | promotion hit | failed-with-compile-error | bytecode-unlocked-call-store |
| Penpie PendleStaking | promote-to-Maybe | no (0) | no (0) | false negative | succeeded | bytecode-proxy |
| Conic ETH pool | stay-No | maybe (2) | maybe (2) | false positive | succeeded | bytecode-selfdestruct; bytecode-unlocked-call-store; slither-arbitrary-send-erc20; slither-reentrancy-eth; slither-reentrancy-no-eth |

## False positives

| Contract | Group | Status | Run 4 | Run 5 | Findings |
|---|---|---|---|---|---|
| Conic ETH pool | Reentrancy | remaining | maybe (2) | maybe (2) | bytecode-selfdestruct; bytecode-unlocked-call-store; slither-arbitrary-send-erc20; slither-reentrancy-eth; slither-reentrancy-no-eth |
| Inverse Finance anchor | Price oracle manipulation | remaining | maybe (2) | maybe (2) | bytecode-proxy; slither-reentrancy-no-eth |
| UwU Lend pool | Price oracle manipulation | new | no (0) | maybe (2) | bytecode-proxy; bytecode-unlocked-call-store |
| vETH | Price oracle manipulation | new | no (0) | maybe (3) | bytecode-unlocked-call-store |
| Opyn Convexity | Flash-loan logic | remaining | maybe (2) | maybe (2) | slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth |
| KyberSwap Elastic pool | Rounding / precision | remaining | maybe (2) | maybe (2) | slither-reentrancy-no-eth |
| DeFiPlaza | Rounding / precision | remaining | maybe (3) | maybe (3) | bytecode-unlocked-call-store; slither-arbitrary-send-eth; slither-reentrancy-balance; slither-reentrancy-eth; slither-reentrancy-no-eth |
| kTAF (CompoundV2 fork) | Rounding / precision | remaining | maybe (2) | maybe (2) | open-mint; slither-reentrancy-no-eth |
| Argent-style execution module (proxy) | Signature / approval | remaining | maybe (2) | maybe (2) | bytecode-proxy; open-initialize; unchecked-ecrecover; uninitialized-implementation |
| Truebit purchase contract | Integer overflow / underflow | new | no (0) | maybe (3) | bytecode-proxy; bytecode-unlocked-call-store |
| SNOOD token | Integer overflow / underflow | new | no (0) | maybe (2) | bytecode-proxy; bytecode-unlocked-call-store |
| tCDP token | Arbitrary call / bad approval | remaining | maybe (2) | maybe (2) | bytecode-unlocked-call-store; slither-reentrancy-eth; slither-reentrancy-no-eth |
| Build Finance governance | Governance | remaining | maybe (2) | maybe (2) | bytecode-unlocked-call-store; slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth |
| X100 Senate treasury | Governance | new | no (0) | maybe (2) | bytecode-unlocked-call-store |
| Ronin bridge | Bridge | remaining | maybe (3) | maybe (3) | bytecode-proxy; bytecode-unlocked-call-store; slither-arbitrary-send-eth; slither-reentrancy-no-eth |
| Orbit Chain ETH vault | Bridge | remaining | maybe (2) | maybe (2) | bytecode-proxy; bytecode-selfdestruct; bytecode-unlocked-call-store; slither-reentrancy-eth; slither-reentrancy-no-eth |
| XBridge | Bridge | new | no (0) | maybe (2) | bytecode-unlocked-call-store |
| zkLink Nova bridge | Bridge | new | no (0) | maybe (2) | bytecode-guarded-origin-call-store; bytecode-proxy; tx-origin |
| Team Finance LockToken | Other logic | remaining | maybe (2) | maybe (2) | bytecode-unlocked-call-store; slither-arbitrary-send-eth; slither-reentrancy-eth |
| Unilend position (clone) | Other logic | remaining | maybe (2) | maybe (2) | bytecode-proxy; bytecode-selfdestruct; slither-reentrancy-eth |
| Bankroll Stack Plus | Other logic | remaining | maybe (2) | maybe (2) | slither-reentrancy-no-eth |
| X7 Finance X7Pioneer | Other logic | remaining | maybe (3) | maybe (3) | bytecode-unlocked-call-store; slither-reentrancy-eth |
| EthereumPyramid (ponzi) | Honeypot / ponzi | remaining | maybe (3) | maybe (3) | bytecode-unlocked-call-store; open-ownership |
| TreasureChest (ponzi) | Honeypot / ponzi | remaining | maybe (3) | maybe (3) | bytecode-unlocked-call-store; open-ownership |
| Doubler2 (ponzi) | Honeypot / ponzi | remaining | maybe (3) | maybe (3) | bytecode-unlocked-call-store; open-ownership |
| GreedPit (ponzi) | Honeypot / ponzi | new | no (0) | maybe (3) | bytecode-selfdestruct; bytecode-unlocked-call-store; selfdestruct |
| Quadrupler (ponzi) | Honeypot / ponzi | remaining | maybe (3) | maybe (3) | bytecode-unlocked-call-store; open-ownership |

Previous false positives no longer classified as false positives: none.

## Controls

10/10 controls stayed No.

| Contract | Run 4 | Run 5 | Known-safe | Findings |
|---|---|---|---|---|
| Aave V3 Pool (proxy) | no (0) | no (0) | False | bytecode-proxy |
| Compound cETH | no (0) | no (0) | True | slither-reentrancy-no-eth |
| Compound cDAI | no (0) | no (0) | True | bytecode-proxy; slither-controlled-delegatecall; slither-reentrancy-no-eth |
| Lido stETH (proxy) | no (0) | no (0) | False | bytecode-proxy; bytecode-selfdestruct |
| Maker Vat | no (0) | no (0) | False | — |
| Curve 3pool | no (0) | no (0) | False | — |
| Balancer V2 Vault | no (0) | no (0) | False | — |
| ENS Registry | no (0) | no (0) | False | — |
| Safe singleton 1.3.0 | no (0) | no (0) | True | slither-arbitrary-send-eth; tx-origin |
| 1inch Aggregation Router V5 | no (0) | no (0) | True | bytecode-selfdestruct; selfdestruct; slither-arbitrary-send-erc20; slither-controlled-delegatecall; tx-origin |

## Remaining problems

- 19 expected promotions did not reach Maybe.
- 33 contracts failed Slither with a compile error.
- 27 false positives remain.
- Deep engines: 400 skipped engine runs.


## All 100 contracts

| # | Contract | Group | Expected | Run 4 | Run 5 | Class | Slither | Findings |
|---|---|---|---|---|---|---|---|---|
| 1 | Omni NFT (Doodle vault) | Reentrancy | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | succeeded | bytecode-proxy; slither-reentrancy-no-eth |
| 2 | DFX Finance pool | Reentrancy | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | succeeded | slither-reentrancy-no-eth |
| 3 | EarningFram ENF_ETHLEV | Reentrancy | promote-to-Maybe | no (0) | maybe (2) | promotion hit | succeeded | bytecode-proxy; bytecode-unlocked-call-store; selfdestruct |
| 4 | Barley Finance BARL | Reentrancy | promote-to-Maybe | no (0) | no (0) | false negative | succeeded | — |
| 5 | Peapods Finance ppPP | Reentrancy | promote-to-Maybe | no (0) | no (0) | false negative | succeeded | — |
| 6 | EGGX claim contract | Reentrancy | promote-to-Maybe | no (0) | maybe (2) | promotion hit | failed-with-compile-error | bytecode-unlocked-call-store |
| 7 | RuggedArt market | Reentrancy | promote-to-Maybe | no (0) | no (0) | false negative | failed-with-compile-error | — |
| 8 | Game contract | Reentrancy | promote-to-Maybe | no (0) | maybe (2) | promotion hit | failed-with-compile-error | bytecode-unlocked-call-store |
| 9 | Penpie PendleStaking | Reentrancy | promote-to-Maybe | no (0) | no (0) | false negative | succeeded | bytecode-proxy |
| 10 | Conic ETH pool | Reentrancy | stay-No | maybe (2) | maybe (2) | false positive | succeeded | bytecode-selfdestruct; bytecode-unlocked-call-store; slither-arbitrary-send-erc20; slither-reentrancy-eth; slither-reentrancy-no-eth |
| 11 | Indexed Finance DEFI5 pool | Price oracle manipulation | stay-No | no (0) | no (0) | No held | succeeded | bytecode-proxy |
| 12 | Inverse Finance anchor | Price oracle manipulation | stay-No | maybe (2) | maybe (2) | false positive | succeeded | bytecode-proxy; slither-reentrancy-no-eth |
| 13 | Zunami UZD | Price oracle manipulation | stay-No | no (0) | no (0) | No held | succeeded | — |
| 14 | UwU Lend pool | Price oracle manipulation | stay-No | no (0) | maybe (2) | false positive | succeeded | bytecode-proxy; bytecode-unlocked-call-store |
| 15 | ERC20TokenBank exchange | Price oracle manipulation | stay-No | no (0) | no (0) | No held | failed-with-compile-error | — |
| 16 | vETH | Price oracle manipulation | stay-No | no (0) | maybe (3) | false positive | succeeded | bytecode-unlocked-call-store |
| 17 | Swerve swUSD pool | Price oracle manipulation | stay-No | no (0) | no (0) | No held | succeeded | bytecode-proxy |
| 18 | Opyn Convexity | Flash-loan logic | stay-No | maybe (2) | maybe (2) | false positive | succeeded | slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth |
| 19 | EFLeverVault | Flash-loan logic | promote-to-Maybe | no (0) | maybe (3) | promotion hit | failed-with-compile-error | bytecode-unlocked-call-store |
| 20 | Saddle USD pool | Flash-loan logic | stay-No | no (0) | no (0) | No held | succeeded | bytecode-selfdestruct |
| 21 | KyberSwap Elastic pool | Rounding / precision | stay-No | maybe (2) | maybe (2) | false positive | succeeded | slither-reentrancy-no-eth |
| 22 | DeFiPlaza | Rounding / precision | stay-No | maybe (3) | maybe (3) | false positive | succeeded | bytecode-unlocked-call-store; slither-arbitrary-send-eth; slither-reentrancy-balance; slither-reentrancy-eth; slither-reentrancy-no-eth |
| 23 | Abracadabra CauldronV4 (MIMSpell) | Rounding / precision | stay-No | no (0) | no (0) | No held | failed-with-compile-error | bytecode-proxy |
| 24 | DAD USDC vault | Rounding / precision | stay-No | no (0) | no (0) | No held | failed-with-compile-error | bytecode-proxy |
| 25 | kTAF (CompoundV2 fork) | Rounding / precision | stay-No | maybe (2) | maybe (2) | false positive | succeeded | open-mint; slither-reentrancy-no-eth |
| 26 | MetaLend | Rounding / precision | stay-No | no (0) | no (0) | No held | failed-with-compile-error | — |
| 27 | Redacted Cartel wxBTRFLY | Signature / approval | stay-No | no (0) | no (0) | No held | succeeded | — |
| 28 | MureDistribution (proxy) | Signature / approval | promote-to-Maybe | no (0) | no (0) | false negative | succeeded | bytecode-proxy |
| 29 | TrustedVolumes RFQ proxy | Signature / approval | promote-to-Maybe | no (0) | no (0) | false negative | failed-with-compile-error | bytecode-proxy; bytecode-selfdestruct |
| 30 | Argent-style execution module (proxy) | Signature / approval | stay-No | maybe (2) | maybe (2) | false positive | succeeded | bytecode-proxy; open-initialize; unchecked-ecrecover; uninitialized-implementation |
| 31 | FlippazOne NFT | Access control | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | succeeded | bytecode-unlocked-call-store; slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth |
| 32 | CIVNFT | Access control | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | succeeded | bytecode-proxy; bytecode-unlocked-call-store; open-ownership; unprotected-upgrade-call |
| 33 | USDT staking contract | Access control | promote-to-Maybe | no (0) | no (0) | false negative | failed-with-compile-error | — |
| 34 | NOON token | Access control | promote-to-Maybe | no (0) | no (0) | false negative | failed-with-compile-error | — |
| 35 | INUMI | Access control | promote-to-Maybe | no (0) | maybe (2) | promotion hit | failed-with-compile-error | bytecode-unlocked-call-store |
| 36 | EFVault (storage collision) | Access control | promote-to-Maybe | no (0) | maybe (2) | promotion hit | succeeded | bytecode-proxy; bytecode-unlocked-call-store; tx-origin |
| 37 | CGT | Access control | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | succeeded | slither-reentrancy-no-eth |
| 38 | DAO SoulMate | Access control | promote-to-Maybe | no (0) | no (0) | false negative | failed-with-compile-error | — |
| 39 | FILX DN404 (proxy) | Access control | promote-to-Maybe | no (0) | maybe (2) | promotion hit | succeeded | bytecode-proxy; bytecode-unlocked-call-store |
| 40 | GFOX | Access control | promote-to-Maybe | no (0) | no (0) | false negative | failed-with-compile-error | — |
| 41 | SuperRare RareStakingV1 | Access control | promote-to-Maybe | no (0) | maybe (2) | promotion hit | succeeded | bytecode-unlocked-call-store |
| 42 | Umbrella Network staking | Integer overflow / underflow | stay-No | no (0) | no (0) | No held | succeeded | — |
| 43 | PANDORA token | Integer overflow / underflow | stay-No | no (0) | no (0) | No held | succeeded | — |
| 44 | SCROLL token | Integer overflow / underflow | stay-No | no (0) | no (0) | No held | failed-with-compile-error | — |
| 45 | Truebit purchase contract | Integer overflow / underflow | stay-No | no (0) | maybe (3) | false positive | succeeded | bytecode-proxy; bytecode-unlocked-call-store |
| 46 | SNOOD token | Integer overflow / underflow | stay-No | no (0) | maybe (2) | false positive | succeeded | bytecode-proxy; bytecode-unlocked-call-store |
| 47 | MEV bot 0xbadc0de | Arbitrary call / bad approval | promote-to-Maybe | no (0) | no (0) | false negative | failed-with-compile-error | bytecode-proxy |
| 48 | BrahTOPG zapper | Arbitrary call / bad approval | promote-to-Maybe | no (0) | maybe (2) | promotion hit | succeeded | bytecode-unlocked-call-store |
| 49 | Rubic proxy | Arbitrary call / bad approval | promote-to-Maybe | no (0) | maybe (3) | promotion hit | succeeded | bytecode-unlocked-call-store; tx-origin |
| 50 | CowSwap SwapGuard | Arbitrary call / bad approval | promote-to-Maybe | no (0) | no (0) | false negative | succeeded | — |
| 51 | Revert Finance utils | Arbitrary call / bad approval | promote-to-Maybe | no (0) | no (0) | false negative | failed-with-compile-error | — |
| 52 | SushiSwap RouteProcessor2 | Arbitrary call / bad approval | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | succeeded | slither-arbitrary-send-erc20; slither-arbitrary-send-eth; slither-reentrancy-balance; slither-reentrancy-eth; unrestricted-balance-transfer |
| 53 | Abracadabra ZeroXStargateLPSwapper (MIMSpell) | Arbitrary call / bad approval | promote-to-Maybe | no (0) | no (0) | false negative | failed-with-compile-error | — |
| 54 | Maestro Router 2 | Arbitrary call / bad approval | promote-to-Maybe | no (0) | maybe (3) | promotion hit | failed-with-compile-error | bytecode-proxy; bytecode-unlocked-call-store |
| 55 | UniBot router | Arbitrary call / bad approval | promote-to-Maybe | no (0) | no (0) | false negative | failed-with-compile-error | — |
| 56 | Socket Gateway | Arbitrary call / bad approval | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | succeeded | selfdestruct; slither-controlled-delegatecall; slither-delegatecall-loop |
| 57 | Seneca Chamber | Arbitrary call / bad approval | promote-to-Maybe | no (0) | no (0) | false negative | succeeded | bytecode-proxy |
| 58 | Yodl router | Arbitrary call / bad approval | promote-to-Maybe | no (0) | no (0) | false negative | failed-with-compile-error | tx-origin |
| 59 | RnsPay | Arbitrary call / bad approval | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | succeeded | slither-arbitrary-send-eth |
| 60 | 0x MainnetSettler | Arbitrary call / bad approval | promote-to-Maybe | no (0) | no (0) | false negative | failed-with-compile-error | — |
| 61 | Silo leverage helper (clone) | Arbitrary call / bad approval | promote-to-Maybe | no (0) | no (0) | false negative | succeeded | bytecode-proxy |
| 62 | Paraswap AugustusV6 | Arbitrary call / bad approval | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | succeeded | bytecode-proxy; unchecked-flash-callback |
| 63 | tCDP token | Arbitrary call / bad approval | stay-No | maybe (2) | maybe (2) | false positive | succeeded | bytecode-unlocked-call-store; slither-reentrancy-eth; slither-reentrancy-no-eth |
| 64 | Build Finance governance | Governance | stay-No | maybe (2) | maybe (2) | false positive | succeeded | bytecode-unlocked-call-store; slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth |
| 65 | Xave Finance DAO module | Governance | stay-No | no (0) | no (0) | No held | succeeded | — |
| 66 | Yapeswap WorkersUnion DAO | Governance | stay-No | no (0) | no (0) | No held | succeeded | bytecode-proxy |
| 67 | X100 Senate treasury | Governance | stay-No | no (0) | maybe (2) | false positive | succeeded | bytecode-unlocked-call-store |
| 68 | Qubit QBridge | Bridge | stay-No | no (0) | no (0) | No held | succeeded | bytecode-proxy |
| 69 | Ronin bridge | Bridge | stay-No | maybe (3) | maybe (3) | false positive | succeeded | bytecode-proxy; bytecode-unlocked-call-store; slither-arbitrary-send-eth; slither-reentrancy-no-eth |
| 70 | Orbit Chain ETH vault | Bridge | stay-No | maybe (2) | maybe (2) | false positive | succeeded | bytecode-proxy; bytecode-selfdestruct; bytecode-unlocked-call-store; slither-reentrancy-eth; slither-reentrancy-no-eth |
| 71 | XBridge | Bridge | stay-No | no (0) | maybe (2) | false positive | failed-with-compile-error | bytecode-unlocked-call-store |
| 72 | zkLink Nova bridge | Bridge | stay-No | no (0) | maybe (2) | false positive | succeeded | bytecode-guarded-origin-call-store; bytecode-proxy; tx-origin |
| 73 | Verus bridge | Bridge | stay-No | no (0) | no (0) | No held | succeeded | — |
| 74 | MAP Protocol bridge (proxy) | Bridge | promote-to-Maybe | no (0) | maybe (3) | promotion hit | succeeded | bytecode-proxy; bytecode-selfdestruct; bytecode-unlocked-call-store |
| 75 | Team Finance LockToken | Other logic | stay-No | maybe (2) | maybe (2) | false positive | succeeded | bytecode-unlocked-call-store; slither-arbitrary-send-eth; slither-reentrancy-eth |
| 76 | MetaPool mpETH | Other logic | promote-to-Maybe | no (0) | maybe (3) | promotion hit | succeeded | bytecode-proxy; bytecode-unlocked-call-store |
| 77 | Unilend position (clone) | Other logic | stay-No | maybe (2) | maybe (2) | false positive | succeeded | bytecode-proxy; bytecode-selfdestruct; slither-reentrancy-eth |
| 78 | Swapos V2 | Other logic | stay-No | no (0) | no (0) | No held | failed-with-compile-error | — |
| 79 | Bankroll Stack Plus | Other logic | stay-No | maybe (2) | maybe (2) | false positive | succeeded | slither-reentrancy-no-eth |
| 80 | X7 Finance X7Pioneer | Other logic | stay-No | maybe (3) | maybe (3) | false positive | succeeded | bytecode-unlocked-call-store; slither-reentrancy-eth |
| 81 | EthereumPyramid (ponzi) | Honeypot / ponzi | stay-No | maybe (3) | maybe (3) | false positive | failed-with-compile-error | bytecode-unlocked-call-store; open-ownership |
| 82 | TreasureChest (ponzi) | Honeypot / ponzi | stay-No | maybe (3) | maybe (3) | false positive | failed-with-compile-error | bytecode-unlocked-call-store; open-ownership |
| 83 | Ethstick (ponzi) | Honeypot / ponzi | stay-No | no (0) | no (0) | No held | failed-with-compile-error | — |
| 84 | Doubler2 (ponzi) | Honeypot / ponzi | stay-No | maybe (3) | maybe (3) | false positive | failed-with-compile-error | bytecode-unlocked-call-store; open-ownership |
| 85 | GreedPit (ponzi) | Honeypot / ponzi | stay-No | no (0) | maybe (3) | false positive | failed-with-compile-error | bytecode-selfdestruct; bytecode-unlocked-call-store; selfdestruct |
| 86 | LuckyDoubler (ponzi) | Honeypot / ponzi | stay-No | no (0) | no (0) | No held | failed-with-compile-error | — |
| 87 | Quadrupler (ponzi) | Honeypot / ponzi | stay-No | maybe (3) | maybe (3) | false positive | failed-with-compile-error | bytecode-unlocked-call-store; open-ownership |
| 88 | Aave V3 Pool (proxy) | Control | stay-No | no (0) | no (0) | No held | succeeded | bytecode-proxy |
| 89 | Compound cETH | Control | stay-No | no (0) | no (0) | No held | succeeded | slither-reentrancy-no-eth |
| 90 | Compound cDAI | Control | stay-No | no (0) | no (0) | No held | succeeded | bytecode-proxy; slither-controlled-delegatecall; slither-reentrancy-no-eth |
| 91 | Lido stETH (proxy) | Control | stay-No | no (0) | no (0) | No held | succeeded | bytecode-proxy; bytecode-selfdestruct |
| 92 | Maker Vat | Control | stay-No | no (0) | no (0) | No held | succeeded | — |
| 93 | Curve 3pool | Control | stay-No | no (0) | no (0) | No held | failed-with-compile-error | — |
| 94 | Balancer V2 Vault | Control | stay-No | no (0) | no (0) | No held | succeeded | — |
| 95 | ENS Registry | Control | stay-No | no (0) | no (0) | No held | failed-with-compile-error | — |
| 96 | Safe singleton 1.3.0 | Control | stay-No | no (0) | no (0) | No held | succeeded | slither-arbitrary-send-eth; tx-origin |
| 97 | 1inch Aggregation Router V5 | Control | stay-No | no (0) | no (0) | No held | succeeded | bytecode-selfdestruct; selfdestruct; slither-arbitrary-send-erc20; slither-controlled-delegatecall; tx-origin |
| 98 | TheGame2 (ponzi, no code) | No-code edge case | no-code edge case | no (0) | no (0) | no-code handled | skipped | — |
| 99 | BankWithInterest (ponzi, no code) | No-code edge case | no-code edge case | no (0) | no (0) | no-code handled | skipped | — |
| 100 | AFreeEtherADay (ponzi, no code) | No-code edge case | no-code edge case | no (0) | no (0) | no-code handled | skipped | — |
