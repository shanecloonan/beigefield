# Beigefield /bugbounty test set 2: 100 new contracts

- **Deployment:** dpl_4uXmmscRQRwkeLWRif7KvCzPtSxK (Production, READY), commit 9f986a3803c116982008afc3379958a93ea8d41d, the same deployment as set 1 runs 3 and 4.
- **Repo state:** main is 9f986a3. The only open pull request is #245, Cosmic Donkey, which is unrelated. Three branches that appeared since the last run (cursor/wake-detectors-bb34, cursor/wake-static-cea5, cursor/weird-token-probes-cea5) have no commits ahead of main. No new /bugbounty fix was open, so nothing was merged.
- **Run time:** 2026-12-31 05:32 PM CT. POST https://beigefield.vercel.app/api/bugbounty, concurrency 3, 310-second timeout, up to 3 attempts.
- **Input:** /workspace/bugbounty-test-contracts-set2.csv. False positives and false negatives are relative to that file.

## Metrics

| Metric | Set 1 run 4 | Set 2 |
|---|---|---|
| Successful scans | 100/100 | 100/100 |
| Expected promotions that reached Maybe | 17/56 (30.4%) | 6/41 (14.6%) |
| Expected No that stayed No | 33/41 (80.5%) | 36/56 (64.3%) |
| False positives | 8 | 20 |
| False negatives | 39 | 35 |
| No-code edge cases handled | 3/3 | 3/3 |
| Errors / request timeouts | 0 | 0 |
| Total wall time | 203.1 s | 278.6 s |
| Median scan | 5.39 s | 7.00 s |
| Mean scan | 6.07 s | 8.29 s |
| Max scan | 16.91 s | 23.46 s |
| Contracts with Slither findings | 8 | 19 |
| All four deep engines skipped | 100/100 | 100/100 |

## Results by group

| Group | Rows | Promotion hits | False negatives | No held | False positives | No-code handled | Slither available |
|---|---|---|---|---|---|---|---|
| Reentrancy | 10 | 0 | 9 | 1 | 0 | 0 | 0/10 |
| Price oracle manipulation | 7 | 0 | 0 | 7 | 0 | 0 | 0/7 |
| Flash-loan logic | 3 | 0 | 1 | 2 | 0 | 0 | 1/3 |
| Rounding / precision | 6 | 0 | 0 | 3 | 3 | 0 | 6/6 |
| Signature / approval | 4 | 0 | 2 | 1 | 1 | 0 | 4/4 |
| Access control | 11 | 2 | 9 | 0 | 0 | 0 | 8/11 |
| Integer overflow / underflow | 5 | 0 | 0 | 5 | 0 | 0 | 4/5 |
| Arbitrary call / bad approval | 17 | 4 | 12 | 0 | 1 | 0 | 17/17 |
| Governance | 4 | 0 | 0 | 3 | 1 | 0 | 4/4 |
| Bridge | 7 | 0 | 1 | 4 | 2 | 0 | 6/7 |
| Other logic | 6 | 0 | 1 | 1 | 4 | 0 | 6/6 |
| Honeypot / ponzi | 7 | 0 | 0 | 3 | 4 | 0 | 7/7 |
| Control | 10 | 0 | 0 | 6 | 4 | 0 | 9/10 |
| No-code edge case | 3 | 0 | 0 | 0 | 0 | 3 | 3/3 |

## Tools

| Tool status | Set 1 run 4 | Set 2 |
|---|---|---|
| Slither version check passed | 51 | 75 |
| Slither version check failed | 49 | 25 |
| Slither confirmed successful by producing findings | 8 | 19 |
| Heimdall version check passed | 100 | 100 |
| Heimdall error recorded | 21 | 2 |
| Heimdall failed writing config to read-only filesystem | 21 | 2 |
| Findings explicitly from decompiled output | 0 | 0 |
| solc version check passed | 100 | 100 |
| Contracts with any tool-error | 58 | 71 |
| Contracts with tools-missing | | 25 |

All four deep engines (ityfuzz, halmos, medusa, echidna) were skipped on all 100 contracts with "no verified source — compile not attempted". All 100 requests returned HTTP 200 on the first attempt.

Slither was unavailable for all 10 reentrancy rows, and all 9 expected reentrancy promotions stayed No.

## Promotion hits

- FlippazOne NFT: Maybe, heat 2. slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth
- CIVNFT: Maybe, heat 2. bytecode-proxy; open-ownership; unprotected-upgrade-call
- SushiSwap RouteProcessor2: Maybe, heat 2. slither-arbitrary-send-erc20; slither-arbitrary-send-eth; slither-reentrancy-balance; slither-reentrancy-eth; unrestricted-balance-transfer
- Socket Gateway: Maybe, heat 2. selfdestruct; slither-controlled-delegatecall; slither-delegatecall-loop
- RnsPay: Maybe, heat 2. slither-arbitrary-send-eth
- Paraswap AugustusV6: Maybe, heat 2. bytecode-proxy; unchecked-flash-callback

## False positives

- KyberSwap Elastic pool (Rounding / precision): Maybe, heat 2. slither-reentrancy-no-eth
- DeFiPlaza (Rounding / precision): Maybe, heat 3. slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth
- kTAF (CompoundV2 fork) (Rounding / precision): Maybe, heat 2. open-mint; slither-reentrancy-balance; slither-reentrancy-no-eth
- Argent-style execution module (proxy) (Signature / approval): Maybe, heat 2. bytecode-proxy; open-initialize; unchecked-ecrecover; uninitialized-implementation
- tCDP token (Arbitrary call / bad approval): Maybe, heat 2. slither-reentrancy-eth; slither-reentrancy-no-eth
- Build Finance governance (Governance): Maybe, heat 2. slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth
- Ronin bridge (Bridge): Maybe, heat 3. bytecode-proxy; slither-arbitrary-send-eth; slither-reentrancy-no-eth
- Orbit Chain ETH vault (Bridge): Maybe, heat 2. bytecode-proxy; bytecode-selfdestruct; slither-reentrancy-eth; slither-reentrancy-no-eth
- Team Finance LockToken (Other logic): Maybe, heat 2. slither-arbitrary-send-eth; slither-reentrancy-eth
- Unilend position (clone) (Other logic): Maybe, heat 2. bytecode-proxy; bytecode-selfdestruct; slither-reentrancy-eth
- Bankroll Stack Plus (Other logic): Maybe, heat 2. slither-reentrancy-no-eth
- X7 Finance X7Pioneer (Other logic): Maybe, heat 3. slither-reentrancy-eth
- EthereumPyramid (ponzi) (Honeypot / ponzi): Maybe, heat 3. open-ownership
- TreasureChest (ponzi) (Honeypot / ponzi): Maybe, heat 3. open-ownership
- Doubler2 (ponzi) (Honeypot / ponzi): Maybe, heat 3. open-ownership
- Quadrupler (ponzi) (Honeypot / ponzi): Maybe, heat 3. open-ownership
- Compound cETH (Control): Maybe, heat 3. slither-reentrancy-no-eth
- Compound cDAI (Control): Maybe, heat 2. bytecode-proxy; slither-controlled-delegatecall; slither-reentrancy-no-eth
- Safe singleton 1.3.0 (Control): Maybe, heat 3. slither-arbitrary-send-eth; tx-origin
- 1inch Aggregation Router V5 (Control): Maybe, heat 3. bytecode-selfdestruct; selfdestruct; slither-arbitrary-send-erc20; slither-controlled-delegatecall; tx-origin

## False negatives

- Omni NFT (Doodle vault) (Reentrancy): No, heat 0. Slither available: False. bytecode-proxy
- DFX Finance pool (Reentrancy): No, heat 0. Slither available: False. no findings
- EarningFram ENF_ETHLEV (Reentrancy): No, heat 0. Slither available: False. bytecode-proxy; selfdestruct
- Barley Finance BARL (Reentrancy): No, heat 0. Slither available: False. no findings
- Peapods Finance ppPP (Reentrancy): No, heat 0. Slither available: False. no findings
- EGGX claim contract (Reentrancy): No, heat 0. Slither available: False. no findings
- RuggedArt market (Reentrancy): No, heat 0. Slither available: False. no findings
- Game contract (Reentrancy): No, heat 0. Slither available: False. no findings
- Penpie PendleStaking (Reentrancy): No, heat 0. Slither available: False. bytecode-proxy
- EFLeverVault (Flash-loan logic): No, heat 0. Slither available: False. no findings
- MureDistribution (proxy) (Signature / approval): No, heat 0. Slither available: True. bytecode-proxy
- TrustedVolumes RFQ proxy (Signature / approval): No, heat 0. Slither available: True. bytecode-proxy; bytecode-selfdestruct
- USDT staking contract (Access control): No, heat 0. Slither available: True. no findings
- NOON token (Access control): No, heat 0. Slither available: False. no findings
- INUMI (Access control): No, heat 0. Slither available: True. no findings
- EFVault (storage collision) (Access control): No, heat 0. Slither available: True. bytecode-proxy; tx-origin
- CGT (Access control): No, heat 0. Slither available: False. no findings
- DAO SoulMate (Access control): No, heat 0. Slither available: True. no findings
- FILX DN404 (proxy) (Access control): No, heat 0. Slither available: False. bytecode-proxy
- GFOX (Access control): No, heat 0. Slither available: True. no findings
- SuperRare RareStakingV1 (Access control): No, heat 0. Slither available: True. no findings
- MEV bot 0xbadc0de (Arbitrary call / bad approval): No, heat 0. Slither available: True. bytecode-proxy
- BrahTOPG zapper (Arbitrary call / bad approval): No, heat 0. Slither available: True. no findings
- Rubic proxy (Arbitrary call / bad approval): No, heat 0. Slither available: True. tx-origin
- CowSwap SwapGuard (Arbitrary call / bad approval): No, heat 0. Slither available: True. no findings
- Revert Finance utils (Arbitrary call / bad approval): No, heat 0. Slither available: True. no findings
- Abracadabra ZeroXStargateLPSwapper (MIMSpell) (Arbitrary call / bad approval): No, heat 0. Slither available: True. no findings
- Maestro Router 2 (Arbitrary call / bad approval): No, heat 0. Slither available: True. bytecode-proxy
- UniBot router (Arbitrary call / bad approval): No, heat 0. Slither available: True. no findings
- Seneca Chamber (Arbitrary call / bad approval): No, heat 0. Slither available: True. bytecode-proxy
- Yodl router (Arbitrary call / bad approval): No, heat 0. Slither available: True. tx-origin
- 0x MainnetSettler (Arbitrary call / bad approval): No, heat 0. Slither available: True. no findings
- Silo leverage helper (clone) (Arbitrary call / bad approval): No, heat 0. Slither available: True. bytecode-proxy
- MAP Protocol bridge (proxy) (Bridge): No, heat 0. Slither available: True. bytecode-proxy; bytecode-selfdestruct
- MetaPool mpETH (Other logic): No, heat 0. Slither available: True. bytecode-proxy

## All results

| # | Name | Group | Expected | Verdict | Heat | Classification | Findings | Slither | ms |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Omni NFT (Doodle vault) | Reentrancy | promote-to-Maybe | no | 0 | false negative | bytecode-proxy | False | 4863 |
| 2 | DFX Finance pool | Reentrancy | promote-to-Maybe | no | 0 | false negative |  | False | 7181 |
| 3 | EarningFram ENF_ETHLEV | Reentrancy | promote-to-Maybe | no | 0 | false negative | bytecode-proxy; selfdestruct | False | 8344 |
| 4 | Barley Finance BARL | Reentrancy | promote-to-Maybe | no | 0 | false negative |  | False | 5233 |
| 5 | Peapods Finance ppPP | Reentrancy | promote-to-Maybe | no | 0 | false negative |  | False | 5041 |
| 6 | EGGX claim contract | Reentrancy | promote-to-Maybe | no | 0 | false negative |  | False | 3831 |
| 7 | RuggedArt market | Reentrancy | promote-to-Maybe | no | 0 | false negative |  | False | 4237 |
| 8 | Game contract | Reentrancy | promote-to-Maybe | no | 0 | false negative |  | False | 5817 |
| 9 | Penpie PendleStaking | Reentrancy | promote-to-Maybe | no | 0 | false negative | bytecode-proxy | False | 6242 |
| 10 | Conic ETH pool | Reentrancy | stay-No | no | 0 | No held | bytecode-selfdestruct | False | 3926 |
| 11 | Indexed Finance DEFI5 pool | Price oracle manipulation | stay-No | no | 0 | No held | bytecode-proxy | False | 6149 |
| 12 | Inverse Finance anchor | Price oracle manipulation | stay-No | no | 0 | No held | bytecode-proxy | False | 6188 |
| 13 | Zunami UZD | Price oracle manipulation | stay-No | no | 0 | No held |  | False | 6476 |
| 14 | UwU Lend pool | Price oracle manipulation | stay-No | no | 0 | No held | bytecode-proxy | False | 8254 |
| 15 | ERC20TokenBank exchange | Price oracle manipulation | stay-No | no | 0 | No held |  | False | 7117 |
| 16 | vETH | Price oracle manipulation | stay-No | no | 0 | No held |  | False | 6957 |
| 17 | Swerve swUSD pool | Price oracle manipulation | stay-No | no | 0 | No held | bytecode-proxy | False | 5705 |
| 18 | Opyn Convexity | Flash-loan logic | stay-No | no | 0 | No held |  | False | 6741 |
| 19 | EFLeverVault | Flash-loan logic | promote-to-Maybe | no | 0 | false negative |  | False | 5314 |
| 20 | Saddle USD pool | Flash-loan logic | stay-No | no | 0 | No held | bytecode-selfdestruct | True | 15220 |
| 21 | KyberSwap Elastic pool | Rounding / precision | stay-No | maybe | 2 | false positive | slither-reentrancy-no-eth | True | 14789 |
| 22 | DeFiPlaza | Rounding / precision | stay-No | maybe | 3 | false positive | slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth | True | 13868 |
| 23 | Abracadabra CauldronV4 (MIMSpell) | Rounding / precision | stay-No | no | 0 | No held | bytecode-proxy | True | 19208 |
| 24 | DAD USDC vault | Rounding / precision | stay-No | no | 0 | No held | bytecode-proxy | True | 21911 |
| 25 | kTAF (CompoundV2 fork) | Rounding / precision | stay-No | maybe | 2 | false positive | open-mint; slither-reentrancy-balance; slither-reentrancy-no-eth | True | 17668 |
| 26 | MetaLend | Rounding / precision | stay-No | no | 0 | No held |  | True | 11980 |
| 27 | Redacted Cartel wxBTRFLY | Signature / approval | stay-No | no | 0 | No held |  | True | 11378 |
| 28 | MureDistribution (proxy) | Signature / approval | promote-to-Maybe | no | 0 | false negative | bytecode-proxy | True | 8478 |
| 29 | TrustedVolumes RFQ proxy | Signature / approval | promote-to-Maybe | no | 0 | false negative | bytecode-proxy; bytecode-selfdestruct | True | 6568 |
| 30 | Argent-style execution module (proxy) | Signature / approval | stay-No | maybe | 2 | false positive | bytecode-proxy; open-initialize; unchecked-ecrecover; uninitialized-implementation | True | 13475 |
| 31 | FlippazOne NFT | Access control | promote-to-Maybe | maybe | 2 | promotion hit | slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth | True | 10097 |
| 32 | CIVNFT | Access control | promote-to-Maybe | maybe | 2 | promotion hit | bytecode-proxy; open-ownership; unprotected-upgrade-call | True | 8184 |
| 33 | USDT staking contract | Access control | promote-to-Maybe | no | 0 | false negative |  | True | 4849 |
| 34 | NOON token | Access control | promote-to-Maybe | no | 0 | false negative |  | False | 3563 |
| 35 | INUMI | Access control | promote-to-Maybe | no | 0 | false negative |  | True | 9030 |
| 36 | EFVault (storage collision) | Access control | promote-to-Maybe | no | 0 | false negative | bytecode-proxy; tx-origin | True | 9036 |
| 37 | CGT | Access control | promote-to-Maybe | no | 0 | false negative |  | False | 3698 |
| 38 | DAO SoulMate | Access control | promote-to-Maybe | no | 0 | false negative |  | True | 4157 |
| 39 | FILX DN404 (proxy) | Access control | promote-to-Maybe | no | 0 | false negative | bytecode-proxy | False | 4201 |
| 40 | GFOX | Access control | promote-to-Maybe | no | 0 | false negative |  | True | 6797 |
| 41 | SuperRare RareStakingV1 | Access control | promote-to-Maybe | no | 0 | false negative |  | True | 7651 |
| 42 | Umbrella Network staking | Integer overflow / underflow | stay-No | no | 0 | No held |  | False | 3965 |
| 43 | PANDORA token | Integer overflow / underflow | stay-No | no | 0 | No held |  | True | 6586 |
| 44 | SCROLL token | Integer overflow / underflow | stay-No | no | 0 | No held |  | True | 6397 |
| 45 | Truebit purchase contract | Integer overflow / underflow | stay-No | no | 0 | No held | bytecode-proxy | True | 5660 |
| 46 | SNOOD token | Integer overflow / underflow | stay-No | no | 0 | No held | bytecode-proxy | True | 5652 |
| 47 | MEV bot 0xbadc0de | Arbitrary call / bad approval | promote-to-Maybe | no | 0 | false negative | bytecode-proxy | True | 4978 |
| 48 | BrahTOPG zapper | Arbitrary call / bad approval | promote-to-Maybe | no | 0 | false negative |  | True | 4622 |
| 49 | Rubic proxy | Arbitrary call / bad approval | promote-to-Maybe | no | 0 | false negative | tx-origin | True | 8655 |
| 50 | CowSwap SwapGuard | Arbitrary call / bad approval | promote-to-Maybe | no | 0 | false negative |  | True | 7781 |
| 51 | Revert Finance utils | Arbitrary call / bad approval | promote-to-Maybe | no | 0 | false negative |  | True | 8187 |
| 52 | SushiSwap RouteProcessor2 | Arbitrary call / bad approval | promote-to-Maybe | maybe | 2 | promotion hit | slither-arbitrary-send-erc20; slither-arbitrary-send-eth; slither-reentrancy-balance; slither-reentrancy-eth; unrestricted-balance-transfer | True | 6510 |
| 53 | Abracadabra ZeroXStargateLPSwapper (MIMSpell) | Arbitrary call / bad approval | promote-to-Maybe | no | 0 | false negative |  | True | 5825 |
| 54 | Maestro Router 2 | Arbitrary call / bad approval | promote-to-Maybe | no | 0 | false negative | bytecode-proxy | True | 12750 |
| 55 | UniBot router | Arbitrary call / bad approval | promote-to-Maybe | no | 0 | false negative |  | True | 9194 |
| 56 | Socket Gateway | Arbitrary call / bad approval | promote-to-Maybe | maybe | 2 | promotion hit | selfdestruct; slither-controlled-delegatecall; slither-delegatecall-loop | True | 9540 |
| 57 | Seneca Chamber | Arbitrary call / bad approval | promote-to-Maybe | no | 0 | false negative | bytecode-proxy | True | 10154 |
| 58 | Yodl router | Arbitrary call / bad approval | promote-to-Maybe | no | 0 | false negative | tx-origin | True | 8392 |
| 59 | RnsPay | Arbitrary call / bad approval | promote-to-Maybe | maybe | 2 | promotion hit | slither-arbitrary-send-eth | True | 8057 |
| 60 | 0x MainnetSettler | Arbitrary call / bad approval | promote-to-Maybe | no | 0 | false negative |  | True | 5317 |
| 61 | Silo leverage helper (clone) | Arbitrary call / bad approval | promote-to-Maybe | no | 0 | false negative | bytecode-proxy | True | 16856 |
| 62 | Paraswap AugustusV6 | Arbitrary call / bad approval | promote-to-Maybe | maybe | 2 | promotion hit | bytecode-proxy; unchecked-flash-callback | True | 23461 |
| 63 | tCDP token | Arbitrary call / bad approval | stay-No | maybe | 2 | false positive | slither-reentrancy-eth; slither-reentrancy-no-eth | True | 6809 |
| 64 | Build Finance governance | Governance | stay-No | maybe | 2 | false positive | slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth | True | 11891 |
| 65 | Xave Finance DAO module | Governance | stay-No | no | 0 | No held |  | True | 8024 |
| 66 | Yapeswap WorkersUnion DAO | Governance | stay-No | no | 0 | No held | bytecode-proxy | True | 7012 |
| 67 | X100 Senate treasury | Governance | stay-No | no | 0 | No held |  | True | 7478 |
| 68 | Qubit QBridge | Bridge | stay-No | no | 0 | No held | bytecode-proxy | False | 4290 |
| 69 | Ronin bridge | Bridge | stay-No | maybe | 3 | false positive | bytecode-proxy; slither-arbitrary-send-eth; slither-reentrancy-no-eth | True | 8827 |
| 70 | Orbit Chain ETH vault | Bridge | stay-No | maybe | 2 | false positive | bytecode-proxy; bytecode-selfdestruct; slither-reentrancy-eth; slither-reentrancy-no-eth | True | 8309 |
| 71 | XBridge | Bridge | stay-No | no | 0 | No held |  | True | 7891 |
| 72 | zkLink Nova bridge | Bridge | stay-No | no | 0 | No held | bytecode-proxy; tx-origin | True | 11014 |
| 73 | Verus bridge | Bridge | stay-No | no | 0 | No held |  | True | 4527 |
| 74 | MAP Protocol bridge (proxy) | Bridge | promote-to-Maybe | no | 0 | false negative | bytecode-proxy; bytecode-selfdestruct | True | 21037 |
| 75 | Team Finance LockToken | Other logic | stay-No | maybe | 2 | false positive | slither-arbitrary-send-eth; slither-reentrancy-eth | True | 16194 |
| 76 | MetaPool mpETH | Other logic | promote-to-Maybe | no | 0 | false negative | bytecode-proxy | True | 10598 |
| 77 | Unilend position (clone) | Other logic | stay-No | maybe | 2 | false positive | bytecode-proxy; bytecode-selfdestruct; slither-reentrancy-eth | True | 15651 |
| 78 | Swapos V2 | Other logic | stay-No | no | 0 | No held |  | True | 9324 |
| 79 | Bankroll Stack Plus | Other logic | stay-No | maybe | 2 | false positive | slither-reentrancy-no-eth | True | 9391 |
| 80 | X7 Finance X7Pioneer | Other logic | stay-No | maybe | 3 | false positive | slither-reentrancy-eth | True | 6815 |
| 81 | EthereumPyramid (ponzi) | Honeypot / ponzi | stay-No | maybe | 3 | false positive | open-ownership | True | 6544 |
| 82 | TreasureChest (ponzi) | Honeypot / ponzi | stay-No | maybe | 3 | false positive | open-ownership | True | 3617 |
| 83 | Ethstick (ponzi) | Honeypot / ponzi | stay-No | no | 0 | No held |  | True | 6235 |
| 84 | Doubler2 (ponzi) | Honeypot / ponzi | stay-No | maybe | 3 | false positive | open-ownership | True | 6077 |
| 85 | GreedPit (ponzi) | Honeypot / ponzi | stay-No | no | 0 | No held | bytecode-selfdestruct; selfdestruct | True | 5875 |
| 86 | LuckyDoubler (ponzi) | Honeypot / ponzi | stay-No | no | 0 | No held |  | True | 8502 |
| 87 | Quadrupler (ponzi) | Honeypot / ponzi | stay-No | maybe | 3 | false positive | open-ownership | True | 8446 |
| 88 | Aave V3 Pool (proxy) | Control | stay-No | no | 0 | No held | bytecode-proxy | True | 15701 |
| 89 | Compound cETH | Control | stay-No | maybe | 3 | false positive | slither-reentrancy-no-eth | True | 15254 |
| 90 | Compound cDAI | Control | stay-No | maybe | 2 | false positive | bytecode-proxy; slither-controlled-delegatecall; slither-reentrancy-no-eth | True | 16214 |
| 91 | Lido stETH (proxy) | Control | stay-No | no | 0 | No held | bytecode-proxy; bytecode-selfdestruct | True | 6545 |
| 92 | Maker Vat | Control | stay-No | no | 0 | No held |  | False | 4285 |
| 93 | Curve 3pool | Control | stay-No | no | 0 | No held |  | True | 3728 |
| 94 | Balancer V2 Vault | Control | stay-No | no | 0 | No held |  | True | 7906 |
| 95 | ENS Registry | Control | stay-No | no | 0 | No held |  | True | 3918 |
| 96 | Safe singleton 1.3.0 | Control | stay-No | maybe | 3 | false positive | slither-arbitrary-send-eth; tx-origin | True | 5367 |
| 97 | 1inch Aggregation Router V5 | Control | stay-No | maybe | 3 | false positive | bytecode-selfdestruct; selfdestruct; slither-arbitrary-send-erc20; slither-controlled-delegatecall; tx-origin | True | 6993 |
| 98 | TheGame2 (ponzi, no code) | No-code edge case | no-code edge case | no | 0 | no-code handled |  | True | 1060 |
| 99 | BankWithInterest (ponzi, no code) | No-code edge case | no-code edge case | no | 0 | no-code handled |  | True | 1772 |
| 100 | AFreeEtherADay (ponzi, no code) | No-code edge case | no-code edge case | no | 0 | no-code handled |  | True | 1657 |
