# Beigefield /bugbounty 100-Contract Test — Run 2

- **Endpoint:** POST https://beigefield.vercel.app/api/bugbounty with the same address-only JSON body.
- **Deployment:** dpl_5ufB94ryoZjXtfVhewuYEUpUVScj (Production, READY). The production alias pointed to this deployment before and after the run.
- **Commit:** 10d4420350d14bc9ffea4e032a0cfa67532d2cdc, squash merge of PR #268. Run 1 used 1bb2d68 (PR #267).
- **Run time:** 2026-12-31 12:55 AM CT (CST).
- **Method:** Same 100 input contracts, concurrency 3, 310-second client timeout, up to 3 attempts. False positives and false negatives are relative to the input CSV expectations.

## Summary

The fix made detection slightly worse: expected promotions dropped from 14 to 13. Both Uniswap controls are now No, and scans took more than twice as long.

## What PR #268 changed

- Bundles Slither 0.11.6, solc 0.8.20 and Heimdall 0.9.3 into the Vercel function and adds tools-missing when a tool fails its version check.
- Additionally runs Slither on the multi-file Sourcify source tree. The original combined-source Slither run is still performed.
- Honors heat_breakdown.known_safe and adds the Uniswap V2 USDC-WETH pair and V3 USDC-WETH 0.05% and 0.30% pools to that list. Interface-only callback declarations no longer count as unchecked callbacks.
- Removes selfdestruct from the rules that promote a contract to Maybe.

## Metrics

| Metric | Run 1 | Run 2 |
|---|---|---|
| Successful scans | 100/100 | 100/100 |
| Expected promotions that reached Maybe | 14 / 56 (25.0%) | 13 / 56 (23.2%) |
| Expected No that stayed No | 36 / 41 (87.8%) | 37 / 41 (90.2%) |
| False positives | 5 | 4 |
| False negatives | 42 | 43 |
| No-code edge cases handled | 3/3 | 3/3 |
| Errors / request timeouts | 0 | 0 |
| Total wall time (concurrency 3) | 111.9 s | 240.4 s |
| Median scan | 3.33 s | 6.17 s |
| Mean scan | 3.33 s | 7.16 s |
| Max scan | 6.12 s | 23.86 s |
| Contracts with Slither findings | 0 | 1 |
| Contracts with all four deep engines skipped | 100/100 | 100/100 |

## Tools and failure checks

- **Slither is executing, but rarely produces findings.** Its version check passed on all 100 contracts. Only Anyswap V4 router returned a Slither finding (slither-arbitrary-send-erc20-permit, three occurrences). No Slither reentrancy findings appeared. The availability check only runs --version; individual Slither compilation failures and timeouts still return an empty list without reporting an error.
- **Heimdall is still unavailable on all 100 contracts.** Every receipt reports slither=true, solc=true, heimdall=false and includes tools-missing. The build log confirms Heimdall was downloaded during the build, but the build does not execute it. The receipts do not say why its runtime version check failed. No decompilation-specific evidence appeared in any receipt.
- **Deep engines remain skipped.** ityfuzz, halmos, medusa and echidna were skipped on all 100 contracts, each with "no verified source — compile not attempted", as in run 1.
- **No request failures or request timeouts.** All 100 requests returned HTTP 200 on the first attempt; no retries occurred. The deployment built successfully with no function-size error, though the build warned about broad file tracing. Vercel returned no runtime logs for this deployment and no runtime errors for /api/bugbounty in the last hour.
- Slower scans: 17 contracts took over 10 seconds and 3 took over 20 seconds. The slowest were Cover Protocol (23.86 s), Sturdy (23.78 s) and Beanstalk (23.76 s). The internal Slither limit is 25 seconds and Heimdall's is 20 seconds; internal analysis failures are silent, so the receipts cannot rule them out.
- **tools-missing is labeled "Bug Bounty Potential"** on every contract, including the no-code contracts and known-safe controls. It does not itself promote a contract, but it adds the same warning to every result.

## Verdict and finding changes

| Contract | Expected | Run 1 (heat) | Run 2 (heat) | Added findings | Removed findings | Note |
|---|---|---|---|---|---|---|
| DEPUSDT (proxy) | promote-to-Maybe | maybe (2) | no (0) | — | — | PR #268 removed selfdestruct from the promoting rules; selfdestruct and bytecode-proxy remain as non-promoting evidence. |
| Anyswap V4 router | stay-No | no (0) | maybe (2) | slither-arbitrary-send-erc20-permit | — | New Slither finding: slither-arbitrary-send-erc20-permit (3 occurrences). |
| Uniswap V2 USDC-WETH pair | stay-No | maybe (2) | no (0) | — | unchecked-flash-callback | Previous unchecked-flash-callback finding is gone; now known_safe. |
| Uniswap V3 USDC-WETH 0.05% pool | stay-No | maybe (2) | no (0) | — | unchecked-flash-callback | Previous unchecked-flash-callback finding is gone; now known_safe. |

96 of 100 contracts had the same verdict, heat, known-safe status and findings, ignoring the new tools-missing finding on every contract.

Remaining false positives: XCarnival XNFT, MonoX pool, Auctus ACOWriter, and the new Anyswap V4 router.

## Reentrancy targets

| Contract | Expected | Run 1 | Run 2 | Run 2 findings |
|---|---|---|---|---|
| The DAO | promote-to-Maybe | maybe | maybe | proxy-implementation-missing |
| SpankChain LedgerChannel | promote-to-Maybe | maybe | maybe | unchecked-ecrecover |
| LendfMe | promote-to-Maybe | no | no | — |
| Cream Finance AMP (ERC-777) | promote-to-Maybe | no | no | — |
| Rari Capital ETH pool | promote-to-Maybe | no | no | tx-origin |
| Visor Finance RewardsHypervisor | promote-to-Maybe | no | no | — |
| Bacon Protocol bHOME (EIP-1967 proxy) | promote-to-Maybe | no | no | bytecode-proxy |
| Revest Finance | promote-to-Maybe | no | no | — |
| Jaypeggers (JAY) | promote-to-Maybe | no | no | — |
| N00d token | promote-to-Maybe | no | no | — |
| Orion Protocol (EIP-1967 proxy) | promote-to-Maybe | maybe | maybe | bytecode-proxy; bytecode-selfdestruct; open-initialize; uninitialized-implementation |
| Unicly uJENNY | promote-to-Maybe | no | no | — |
| NFTTrader | promote-to-Maybe | no | no | — |
| GoodDollar staking (EIP-1967 proxy) | promote-to-Maybe | no | no | bytecode-proxy; tx-origin |
| Sense Finance stETH price feed (EIP-1967 proxy) | promote-to-Maybe | no | no | bytecode-proxy |
| EtherFi AtomicQueue | promote-to-Maybe | no | no | — |
| Uniswap V1 ETH-imBTC pool | promote-to-Maybe | no | no | bytecode-proxy |
| imBTC (ERC-777) | promote-to-Maybe | no | no | bytecode-selfdestruct |
| Curve pETH/ETH pool (Vyper) | stay-No | no | no | — |
| Curve alETH/ETH pool (Vyper) | stay-No | no | no | — |
| Sturdy (proxy) | stay-No | no | no | bytecode-proxy; bytecode-selfdestruct |

No reentrancy target was newly promoted. The DAO and SpankChain remain Maybe only because of the same unrelated findings as run 1. The two Curve pools remained No; both were marked stay-No in the input CSV because they are Vyper contracts.

## Remaining problems

- Fix Heimdall availability and verify each bundled binary during the build.
- Surface individual Slither and Heimdall compilation failures, decompilation failures and timeouts. Only solc 0.8.20 is bundled, while many of these contracts are pre-0.5 Solidity, which is a likely reason Slither finds so little.
- Multi-file contracts run Slither twice: once on the combined source and again on the source tree.
- The deep engines still skip every contract.
- Rubixi remains No.
- DEPUSDT lost its Maybe verdict because plain selfdestruct no longer promotes.

## All 100 contracts: run 1 vs. run 2

| # | Contract | Expected | Run 1 (heat) | Run 2 (heat) | Run 2 result | Run 2 findings | Run 1 ms | Run 2 ms |
|---|---|---|---|---|---|---|---|---|
| 1 | The DAO | promote-to-Maybe | maybe (3) | maybe (3) | promotion hit (partial signal) | proxy-implementation-missing | 3860 | 5255 |
| 2 | SpankChain LedgerChannel | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit (partial signal) | unchecked-ecrecover | 3725 | 6307 |
| 3 | LendfMe | promote-to-Maybe | no (0) | no (0) | false negative | — | 4927 | 6160 |
| 4 | Cream Finance AMP (ERC-777) | promote-to-Maybe | no (0) | no (0) | false negative | — | 4205 | 4478 |
| 5 | Rari Capital ETH pool | promote-to-Maybe | no (0) | no (0) | false negative | tx-origin | 3850 | 5984 |
| 6 | Visor Finance RewardsHypervisor | promote-to-Maybe | no (0) | no (0) | false negative | — | 3801 | 6178 |
| 7 | Bacon Protocol bHOME (EIP-1967 proxy) | promote-to-Maybe | no (0) | no (0) | false negative | bytecode-proxy | 4141 | 7468 |
| 8 | Revest Finance | promote-to-Maybe | no (0) | no (0) | false negative | — | 3882 | 7180 |
| 9 | Jaypeggers (JAY) | promote-to-Maybe | no (0) | no (0) | false negative | — | 2922 | 6136 |
| 10 | N00d token | promote-to-Maybe | no (0) | no (0) | false negative | — | 2843 | 5247 |
| 11 | Orion Protocol (EIP-1967 proxy) | promote-to-Maybe | maybe (3) | maybe (3) | promotion hit | bytecode-proxy; bytecode-selfdestruct; open-initialize; uninitialized-implementation | 3490 | 6808 |
| 12 | Unicly uJENNY | promote-to-Maybe | no (0) | no (0) | false negative | — | 3355 | 6480 |
| 13 | NFTTrader | promote-to-Maybe | no (0) | no (0) | false negative | — | 3271 | 4807 |
| 14 | GoodDollar staking (EIP-1967 proxy) | promote-to-Maybe | no (0) | no (0) | false negative | bytecode-proxy; tx-origin | 3877 | 9104 |
| 15 | Sense Finance stETH price feed (EIP-1967 proxy) | promote-to-Maybe | no (0) | no (0) | false negative | bytecode-proxy | 3320 | 8175 |
| 16 | EtherFi AtomicQueue | promote-to-Maybe | no (0) | no (0) | false negative | — | 2255 | 5645 |
| 17 | KingOfTheEtherThrone | stay-No | no (0) | no (0) | No held | — | 3225 | 4046 |
| 18 | Uniswap V1 ETH-imBTC pool | promote-to-Maybe | no (0) | no (0) | false negative | bytecode-proxy | 2707 | 2869 |
| 19 | imBTC (ERC-777) | promote-to-Maybe | no (0) | no (0) | false negative | bytecode-selfdestruct | 3456 | 3728 |
| 20 | Unverified 0xa89f | promote-to-Maybe | no (0) | no (0) | false negative | bytecode-selfdestruct | 3199 | 3038 |
| 21 | Unverified proxy 0x670471 | promote-to-Maybe | maybe (3) | maybe (3) | promotion hit | bytecode-proxy; open-initialize; uninitialized-implementation | 3246 | 3130 |
| 22 | Unverified 0x6883 | promote-to-Maybe | no (0) | no (0) | false negative | — | 2982 | 5653 |
| 23 | Leverage SIR | promote-to-Maybe | no (0) | no (0) | false negative | — | 5633 | 4506 |
| 24 | Pickle Finance controller | promote-to-Maybe | no (0) | no (0) | false negative | — | 3764 | 4860 |
| 25 | LiFi (diamond) | promote-to-Maybe | no (0) | no (0) | false negative | bytecode-proxy | 2844 | 15777 |
| 26 | CEXISWAP (EIP-1967 proxy) | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | proxy-implementation-missing | 2671 | 4364 |
| 27 | Unverified proxy 0x6f7a (EIP-1967) | promote-to-Maybe | no (0) | no (0) | false negative | bytecode-proxy | 2932 | 4416 |
| 28 | Reddio RedSonic vault (diamond) | promote-to-Maybe | no (0) | no (0) | false negative | bytecode-proxy; bytecode-selfdestruct | 3155 | 15097 |
| 29 | Bao Finance (diamond) | promote-to-Maybe | no (0) | no (0) | false negative | bytecode-proxy; tx-origin | 4084 | 19440 |
| 30 | Parity multisig wallet (2017 first hack) | no-code edge case | no (0) | no (0) | no-code handled | — | 1556 | 1087 |
| 31 | XCarnival XNFT (EIP-1967 proxy) | stay-No | maybe (2) | maybe (2) | false positive | bytecode-proxy; open-initialize; tx-origin; uninitialized-implementation | 4168 | 13558 |
| 32 | Unizen Trade Aggregator (EIP-1967 proxy) | promote-to-Maybe | maybe (3) | maybe (3) | promotion hit | bytecode-proxy; open-initialize; uninitialized-implementation | 4024 | 8294 |
| 33 | MonoX pool (proxy) | stay-No | maybe (2) | maybe (2) | false positive | bytecode-proxy; open-initialize | 3386 | 10229 |
| 34 | LittleEthereumDoubler | promote-to-Maybe | no (0) | no (0) | false negative | — | 3994 | 2310 |
| 35 | PLN token | promote-to-Maybe | no (0) | no (0) | false negative | — | 4992 | 6049 |
| 36 | Unverified 0x16d0 | promote-to-Maybe | no (0) | no (0) | false negative | bytecode-selfdestruct | 3312 | 5928 |
| 37 | Parity WalletLibrary | no-code edge case | no (0) | no (0) | no-code handled | — | 1782 | 1315 |
| 38 | Audius governance (proxy) | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | bytecode-proxy; uninitialized-implementation | 3668 | 12950 |
| 39 | Pike Finance (proxy) | promote-to-Maybe | no (0) | no (0) | false negative | bytecode-proxy; bytecode-selfdestruct | 3244 | 12148 |
| 40 | DEPUSDT (proxy) | promote-to-Maybe | maybe (2) | no (0) | false negative | bytecode-proxy; selfdestruct | 3859 | 15858 |
| 41 | LEVUSDC (proxy) | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | bytecode-proxy; open-mint; selfdestruct | 3689 | 10505 |
| 42 | 88mph MPH NFT (EIP-1167 clone) | promote-to-Maybe | no (0) | no (0) | false negative | bytecode-proxy | 3825 | 9708 |
| 43 | DAO Maker vesting (EIP-1167 clone) | promote-to-Maybe | no (0) | no (0) | false negative | bytecode-proxy | 3120 | 3365 |
| 44 | DODO DVM pool (EIP-1167 clone) | promote-to-Maybe | no (0) | no (0) | false negative | bytecode-proxy; tx-origin | 3347 | 4017 |
| 45 | Nomad Replica (logic) | stay-No | no (0) | no (0) | No held | — | 3609 | 7318 |
| 46 | Chainswap (proxy) | promote-to-Maybe | no (0) | no (0) | false negative | bytecode-proxy | 2942 | 2807 |
| 47 | AzukiDAO Bean | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit (partial signal) | unrestricted-balance-transfer | 3378 | 7324 |
| 48 | 0x0 Privacy DEX | promote-to-Maybe | no (0) | no (0) | false negative | — | 3855 | 4467 |
| 49 | DePayRouter | promote-to-Maybe | no (0) | no (0) | false negative | — | 3382 | 4000 |
| 50 | Laundromat | promote-to-Maybe | no (0) | no (0) | false negative | — | 3384 | 4037 |
| 51 | Lixir vault (EIP-1167 clone) | promote-to-Maybe | no (0) | no (0) | false negative | bytecode-proxy | 3823 | 3842 |
| 52 | Anyswap V4 router | stay-No | no (0) | maybe (2) | false positive | slither-arbitrary-send-erc20-permit | 3697 | 3839 |
| 53 | GiddyVaultV3 | stay-No | no (0) | no (0) | No held | — | 2947 | 7902 |
| 54 | TIME token (EIP-1167 clone, ERC-2771) | stay-No | no (0) | no (0) | No held | bytecode-proxy; bytecode-selfdestruct | 6122 | 8166 |
| 55 | SmartMesh SMT | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | unchecked-ecrecover | 3368 | 3354 |
| 56 | Rubixi | promote-to-Maybe | no (0) | no (0) | false negative | — | 2145 | 3880 |
| 57 | DynamicPyramid | promote-to-Maybe | no (0) | no (0) | false negative | — | 2558 | 3874 |
| 58 | Goodfellas | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | open-ownership | 2542 | 3265 |
| 59 | StackyGame | promote-to-Maybe | maybe (3) | maybe (3) | promotion hit | open-ownership | 3798 | 1827 |
| 60 | Bancor | no-code edge case | no (0) | no (0) | no-code handled | — | 2153 | 1040 |
| 61 | TempleDAO staking | promote-to-Maybe | no (0) | no (0) | false negative | — | 4457 | 4944 |
| 62 | UERII | promote-to-Maybe | no (0) | no (0) | false negative | — | 3172 | 4349 |
| 63 | Rabby SwapRouter | stay-No | no (0) | no (0) | No held | — | 2797 | 4452 |
| 64 | Auctus ACOWriter | stay-No | maybe (2) | maybe (2) | false positive | unrestricted-balance-transfer | 2685 | 3857 |
| 65 | Sandbox LAND | stay-No | no (0) | no (0) | No held | — | 3273 | 8882 |
| 66 | Hedgey Finance | stay-No | no (0) | no (0) | No held | — | 2572 | 7871 |
| 67 | Dexible | stay-No | no (0) | no (0) | No held | bytecode-proxy | 2056 | 3846 |
| 68 | Shezmu collateral token | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | open-mint | 2995 | 5414 |
| 69 | Poly Network EthCrossChainManager | stay-No | no (0) | no (0) | No held | — | 3574 | 4496 |
| 70 | RWAVault | stay-No | no (0) | no (0) | No held | — | 3525 | 7626 |
| 71 | Thetanuts covered-call vault | promote-to-Maybe | no (0) | no (0) | false negative | — | 2704 | 2656 |
| 72 | ResupplyFi pair | promote-to-Maybe | no (0) | no (0) | false negative | — | 4080 | 6887 |
| 73 | sBOLD vault | stay-No | no (0) | no (0) | No held | — | 4191 | 5160 |
| 74 | Edel xStock lending | promote-to-Maybe | no (0) | no (0) | false negative | — | 2814 | 4348 |
| 75 | AlkemiEarn (EIP-1967 proxy) | stay-No | no (0) | no (0) | No held | bytecode-proxy; bytecode-selfdestruct | 3622 | 7923 |
| 76 | MahaLend | stay-No | no (0) | no (0) | No held | bytecode-selfdestruct | 4043 | 6982 |
| 77 | HopeLend (EIP-1967 proxy) | stay-No | no (0) | no (0) | No held | bytecode-proxy | 4321 | 7536 |
| 78 | WiseLending | stay-No | no (0) | no (0) | No held | — | 3008 | 8858 |
| 79 | OnyxDAO NFTLiquidation | stay-No | no (0) | no (0) | No held | — | 2445 | 8635 |
| 80 | BeautyChain BEC | stay-No | no (0) | no (0) | No held | — | 3369 | 7929 |
| 81 | Akutar NFT | stay-No | no (0) | no (0) | No held | — | 3612 | 6717 |
| 82 | Government (ponzi) | stay-No | no (0) | no (0) | No held | — | 3412 | 6197 |
| 83 | TheRun (ponzi) | stay-No | no (0) | no (0) | No held | — | 1923 | 5613 |
| 84 | Euler | stay-No | no (0) | no (0) | No held | — | 3476 | 10119 |
| 85 | Harvest Finance vault (proxy) | stay-No | no (0) | no (0) | No held | bytecode-proxy; tx-origin | 4238 | 10186 |
| 86 | Curve pETH/ETH pool (Vyper) | stay-No | no (0) | no (0) | No held | — | 4168 | 9952 |
| 87 | Curve alETH/ETH pool (Vyper) | stay-No | no (0) | no (0) | No held | — | 2136 | 7985 |
| 88 | Balancer pool | stay-No | no (0) | no (0) | No held | — | 3684 | 8136 |
| 89 | bZx iETH | stay-No | no (0) | no (0) | No held | bytecode-proxy | 2871 | 7338 |
| 90 | Cover Protocol | stay-No | no (0) | no (0) | No held | — | 3062 | 23860 |
| 91 | Beanstalk (diamond facet) | stay-No | no (0) | no (0) | No held | bytecode-proxy | 3191 | 23762 |
| 92 | Sturdy (proxy) | stay-No | no (0) | no (0) | No held | bytecode-proxy; bytecode-selfdestruct | 2956 | 23782 |
| 93 | Raft | stay-No | no (0) | no (0) | No held | — | 2690 | 11985 |
| 94 | Prisma migrator | stay-No | no (0) | no (0) | No held | — | 2995 | 11915 |
| 95 | WETH | stay-No | no (0) | no (0) | No held | — | 2293 | 7154 |
| 96 | USDC (ZeppelinOS proxy) | stay-No | no (0) | no (0) | No held | bytecode-proxy | 3154 | 10036 |
| 97 | DAI | stay-No | no (0) | no (0) | No held | — | 2453 | 9522 |
| 98 | Uniswap V2 USDC-WETH pair | stay-No | maybe (2) | no (0) | No held | — | 3012 | 9582 |
| 99 | Uniswap V3 USDC-WETH 0.05% pool | stay-No | maybe (2) | no (0) | No held | — | 2612 | 5887 |
| 100 | LINK | stay-No | no (0) | no (0) | No held | bytecode-selfdestruct | 2278 | 3414 |

Raw run 2 receipts and scripts: /workspace/bugbounty-test-run2/.
