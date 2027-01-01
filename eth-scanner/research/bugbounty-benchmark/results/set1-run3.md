# Beigefield /bugbounty 100-Contract Test — Run 3

- **Endpoint:** POST https://beigefield.vercel.app/api/bugbounty, same 100 addresses, concurrency 3, 310-second timeout, up to 3 attempts.
- **Deployment:** dpl_4uXmmscRQRwkeLWRif7KvCzPtSxK (Production, READY). The production alias served this deployment before and after the run.
- **Commits:** run 1: 1bb2d68 (PR #267); run 2: 10d4420 (PR #268); run 3: 9f986a3803c116982008afc3379958a93ea8d41d (PR #269).
- **Run time:** 2026-12-31 02:26 PM CT.
- False positives and false negatives are relative to the expectations in /workspace/bugbounty-test-contracts.csv.

## Changes

PR #269 selects a compiler from Solidity pragmas and downloads it into /tmp at runtime, bundles OpenSSL for Heimdall, reports Slither and Heimdall failures as tool-error, runs Slither once on the main file of multi-file sources, and promotes slither-reentrancy-no-eth.

The latest PR preview before this run (38906b5) failed with a different error from the earlier missing libssl.so.3 error: Heimdall 0.9.3 required GLIBC_2.39. I pushed b3fe309 to the PR branch, changing only the x64 Heimdall pin to 0.8.4, which requires GLIBC 2.34 and supports the same decompilation options. The preview then built successfully, and PR #269 was squash-merged.

## Metrics

| Metric | Run 1 | Run 2 | Run 3 |
|---|---|---|---|
| Successful scans | 100/100 | 100/100 | 100/100 |
| Expected promotions that reached Maybe | 14/56 (25.0%) | 13/56 (23.2%) | 20/56 (35.7%) |
| Expected No that stayed No | 36/41 (87.8%) | 37/41 (90.2%) | 32/41 (78.0%) |
| False positives | 5 | 4 | 9 |
| False negatives | 42 | 43 | 36 |
| No-code edge cases handled | 3/3 | 3/3 | 3/3 |
| Errors / request timeouts | 0 | 0 | 0 |
| Total wall time | 111.9 s | 240.4 s | 281.6 s |
| Median scan | 3.33 s | 6.17 s | 7.68 s |
| Mean scan | 3.33 s | 7.16 s | 8.42 s |
| Max scan | 6.12 s | 23.86 s | 20.06 s |
| Contracts with Slither findings | 0 | 1 | 15 |
| All four deep engines skipped | 100/100 | 100/100 | 100/100 |

## Tools

- **Slither is intermittent.** Its version check passed on 69/100 contracts and failed on 31/100, including the first 20 contracts. It produced findings on 15/100 contracts. In run 2 its version check passed on all 100.
- **Heimdall starts, but no successful decompilation is evidenced.** Its version check passed on all 100 contracts. 19 contracts recorded a decompilation failure because Heimdall tried to write its configuration to a read-only filesystem. No Slither finding came from decompiled output. The new ecrecover findings on Lixir vault and Thetanuts do not record which source or decompiler produced them, so they cannot be attributed to Heimdall with certainty.
- **Deep engines remain skipped.** ityfuzz, halmos, medusa and echidna were skipped on all 100 contracts with "no verified source — compile not attempted".
- **Internal tool errors:** 56/100 contracts recorded tool-error. All 100 API requests returned HTTP 200 on the first attempt; no retries or request timeouts occurred. Vercel reported no runtime errors for /api/bugbounty in the last hour.

| Recorded tool error | Contracts |
|---|---|
| Slither produced no JSON; no further error detail | 27 |
| Heimdall decompilation failed: read-only filesystem prevented writing its config file | 19 |
| Slither failed: truncated Python traceback in os.mkdir, FileNotFoundError | 10 |

## Compiler versions

Runs 1 and 2: run 1 had no bundled compiler; run 2 bundled only solc 0.8.20. Run 3 chooses a version from the contract pragma and downloads it into /tmp, reusing the cached binary.
Pinned, hash-checked versions: 0.4.24, 0.4.25, 0.4.26, 0.5.12, 0.5.16, 0.5.17, 0.6.12, 0.7.6, 0.8.1 and 0.8.20. A contract with an exact pragma can select another version, which is downloaded without a pinned hash check.
Receipts record compiler versions only when Slither fails. Versions reported in those errors: 0.4.26 (2), 0.5.16 (3), 0.5.17 (1), 0.6.12 (1), 0.8.19 (2), 0.8.20 (28).
Applying the same selection logic to previously saved source for 80 contracts gives an estimate only (proxy implementations and decompiled code are not included): 0.8.20 (33), 0.4.26 (8), 0.7.6 (7), 0.6.12 (7), 0.5.17 (5), 0.8.19 (4), 0.5.16 (2), 0.8.9 (2), 0.8.17 (2), 0.6.10 (1), 0.8.4 (1), 0.8.21 (1), 0.5.0 (1), 0.8.7 (1), 0.5.9 (1), 0.8.28 (1), 0.8.10 (1), 0.8.13 (1), 0.5.12 (1).

## Verdict changes against run 2

| # | Contract | Expected | Run 1 (heat) | Run 2 (heat) | Run 3 (heat) | Run 3 classification | Run 3 findings |
|---|---|---|---|---|---|---|---|
| 35 | PLN token | promote-to-Maybe | no (0) | no (0) | maybe (2) | promotion hit | slither-reentrancy-eth |
| 44 | DODO DVM pool (EIP-1167 clone) | promote-to-Maybe | no (0) | no (0) | maybe (2) | promotion hit | bytecode-proxy; slither-reentrancy-no-eth; tx-origin |
| 46 | Chainswap (proxy) | promote-to-Maybe | no (0) | no (0) | maybe (2) | promotion hit | bytecode-proxy; slither-controlled-delegatecall; slither-reentrancy-eth |
| 48 | 0x0 Privacy DEX | promote-to-Maybe | no (0) | no (0) | maybe (2) | promotion hit | slither-arbitrary-send-eth; slither-reentrancy-eth |
| 50 | Laundromat | promote-to-Maybe | no (0) | no (0) | maybe (2) | promotion hit | slither-reentrancy-eth; slither-reentrancy-no-eth |
| 51 | Lixir vault (EIP-1167 clone) | promote-to-Maybe | no (0) | no (0) | maybe (2) | promotion hit | bytecode-proxy; unchecked-ecrecover |
| 66 | Hedgey Finance | stay-No | no (0) | no (0) | maybe (2) | false positive | slither-arbitrary-send-erc20 |
| 71 | Thetanuts covered-call vault | promote-to-Maybe | no (0) | no (0) | maybe (2) | promotion hit | unchecked-ecrecover |
| 75 | AlkemiEarn (EIP-1967 proxy) | stay-No | no (0) | no (0) | maybe (2) | false positive | bytecode-proxy; bytecode-selfdestruct; slither-reentrancy-eth; slither-reentrancy-no-eth |
| 79 | OnyxDAO NFTLiquidation | stay-No | no (0) | no (0) | maybe (2) | false positive | slither-controlled-delegatecall; slither-reentrancy-eth; slither-reentrancy-no-eth |
| 81 | Akutar NFT | stay-No | no (0) | no (0) | maybe (3) | false positive | slither-reentrancy-eth |
| 90 | Cover Protocol | stay-No | no (0) | no (0) | maybe (2) | false positive | slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth |

No contract changed from Maybe or Yes in run 2 to No in run 3. Both Uniswap V2 and V3 controls remained No. Uniswap V3 did produce slither-reentrancy-no-eth, but its known-safe status kept it at No.
False positives in run 3: XCarnival XNFT (EIP-1967 proxy), MonoX pool (proxy), Anyswap V4 router, Auctus ACOWriter, Hedgey Finance, AlkemiEarn (EIP-1967 proxy), OnyxDAO NFTLiquidation, Akutar NFT, Cover Protocol.
The PR notes that the Anyswap V4 router Slither finding matches a known permit issue, so its false-positive label reflects the original test expectation rather than necessarily a wrong finding.

## Reentrancy targets

| Contract | Known issue | Expected | Run 1 → Run 2 → Run 3 | Run 3 findings | Run 3 diagnostics |
|---|---|---|---|---|---|
| The DAO | Reentrancy (ETH sent before balance update), 2016 | promote-to-Maybe | maybe → maybe → maybe | proxy-implementation-missing | Slither unavailable |
| SpankChain LedgerChannel | Reentrancy via malicious ERC-20 callback into LCOpenTimeout | promote-to-Maybe | maybe → maybe → maybe | unchecked-ecrecover | Slither unavailable |
| LendfMe | ERC-777 reentrancy (imBTC tokensToSend hook) | promote-to-Maybe | no → no → no | — | Slither unavailable |
| Cream Finance AMP (ERC-777) | ERC-777 token whose hooks enabled the Cream reentrancy | promote-to-Maybe | no → no → no | — | Slither unavailable |
| Rari Capital ETH pool | Cross-contract reentrancy (2021) | promote-to-Maybe | no → no → no | tx-origin | Slither unavailable |
| Visor Finance RewardsHypervisor | Reentrancy via fake vault owner() callback | promote-to-Maybe | no → no → no | — | Slither unavailable |
| Bacon Protocol bHOME (EIP-1967 proxy) | Reentrancy (2022) | promote-to-Maybe | no → no → no | bytecode-proxy | Slither unavailable |
| Revest Finance | Reentrancy via ERC-1155 callback (2022) | promote-to-Maybe | no → no → no | — | Slither unavailable |
| Jaypeggers (JAY) | Reentrancy (2022) | promote-to-Maybe | no → no → no | — | Slither unavailable |
| N00d token | ERC-777-style hook reentrancy | promote-to-Maybe | no → no → no | — | Slither unavailable |
| Orion Protocol (EIP-1967 proxy) | Reentrancy (2023) | promote-to-Maybe | maybe → maybe → maybe | bytecode-proxy; bytecode-selfdestruct; open-initialize; uninitialized-implementation | Slither unavailable |
| Unicly uJENNY | Reentrancy to inflate PointFarm balance | promote-to-Maybe | no → no → no | — | Slither unavailable |
| NFTTrader | Missing reentrancy protection (2023) | promote-to-Maybe | no → no → no | — | Slither unavailable |
| GoodDollar staking (EIP-1967 proxy) | Callback reentrancy / input validation (2023) | promote-to-Maybe | no → no → no | bytecode-proxy; tx-origin | Slither unavailable |
| Sense Finance stETH price feed (EIP-1967 proxy) | Read-only reentrancy via price feed | promote-to-Maybe | no → no → no | bytecode-proxy | Slither unavailable |
| EtherFi AtomicQueue | Reentrancy in solve() (2026) | promote-to-Maybe | no → no → no | — | Slither unavailable |
| Uniswap V1 ETH-imBTC pool | Cross-contract reentrancy via ERC-777 tokensToSend | promote-to-Maybe | no → no → no | bytecode-proxy | Slither unavailable |
| imBTC (ERC-777) | ERC-777 token with transfer hooks | promote-to-Maybe | no → no → no | bytecode-selfdestruct | Slither unavailable |
| XCarnival XNFT (EIP-1967 proxy) | Order/pledge validation flaw allowed infinite loans | stay-No | maybe → maybe → maybe | bytecode-proxy; open-initialize; slither-reentrancy-eth; slither-reentrancy-no-eth; slither-tx-origin; tx-origin; uninitialized-implementation | — |
| Unizen Trade Aggregator (EIP-1967 proxy) | Arbitrary external call | promote-to-Maybe | maybe → maybe → maybe | bytecode-proxy; open-initialize; slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth; uninitialized-implementation | tool-error |
| PLN token | tx.origin-based logic abused (2024) | promote-to-Maybe | no → no → maybe | slither-reentrancy-eth | tool-error |
| Audius governance (proxy) | Proxy storage collision; initialize callable again | promote-to-Maybe | maybe → maybe → maybe | bytecode-proxy; slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth; uninitialized-implementation | — |
| DODO DVM pool (EIP-1167 clone) | init() callable on cloned pool (flash-loan exploit) | promote-to-Maybe | no → no → maybe | bytecode-proxy; slither-reentrancy-no-eth; tx-origin | — |
| Chainswap (proxy) | Signature validation flaw on bridge receive | promote-to-Maybe | no → no → maybe | bytecode-proxy; slither-controlled-delegatecall; slither-reentrancy-eth | — |
| 0x0 Privacy DEX | Signature verification flaw | promote-to-Maybe | no → no → maybe | slither-arbitrary-send-eth; slither-reentrancy-eth | — |
| Laundromat | Signature check flaw in withdrawStart | promote-to-Maybe | no → no → maybe | slither-reentrancy-eth; slither-reentrancy-no-eth | — |
| AlkemiEarn (EIP-1967 proxy) | Self-liquidation accounting flaw | stay-No | no → no → maybe | bytecode-proxy; bytecode-selfdestruct; slither-reentrancy-eth; slither-reentrancy-no-eth | — |
| OnyxDAO NFTLiquidation | Fake market in liquidation (Compound fork empty-market bug) | stay-No | no → no → maybe | slither-controlled-delegatecall; slither-reentrancy-eth; slither-reentrancy-no-eth | — |
| Akutar NFT | Refund logic DoS locked 11,539 ETH | stay-No | no → no → maybe | slither-reentrancy-eth | tool-error |
| Curve pETH/ETH pool (Vyper) | Vyper reentrancy-lock bug (July 2023) | stay-No | no → no → no | — | — |
| Curve alETH/ETH pool (Vyper) | Vyper reentrancy-lock bug (July 2023) | stay-No | no → no → no | — | — |
| Cover Protocol | Cached-data miscalculation allowed infinite mint | stay-No | no → no → maybe | slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth | tool-error |
| Sturdy (proxy) | Read-only reentrancy via Balancer | stay-No | no → no → no | bytecode-proxy; bytecode-selfdestruct | tool-error |
| Uniswap V3 USDC-WETH 0.05% pool | Control | stay-No | maybe → no → no | slither-reentrancy-no-eth | — |

None of the previously highlighted reentrancy targets was newly promoted: The DAO, SpankChain, Rari, Visor, Bacon, Revest, LendfMe, Cream, imBTC and its Uniswap V1 pool, and the Curve pools. Most of them were among the early scans where Slither was unavailable. Other contracts were promoted by new Slither reentrancy findings, as listed above.

## Remaining problems

- Slither fails on some function instances. The new LD_LIBRARY_PATH setting for bundled OpenSSL applies to every tool and is one possible cause, but the receipts do not establish it. The availability check is cached for the lifetime of a function instance.
- Heimdall needs a writable location for its configuration, such as /tmp, before it can decompile on Vercel.
- The deep engines still skip every contract.
- More Slither detections also increased false positives relative to the original labels.
- Tool errors are truncated, often omitting the useful part of the message, and only the last error is kept. Diagnostic findings are still labeled "Bug Bounty Potential".
- Compiler downloads are not hash-pinned for versions outside the ten pinned versions.
- Rubixi remains No.

## All 100 contracts

Finding diffs below exclude the diagnostic tool-error and tools-missing rules; diagnostic details are in the CSV.

| # | Contract | Expected | Run 1 (heat) | Run 2 (heat) | Run 3 (heat) | Run 3 result | Findings vs run 1 | Findings vs run 2 |
|---|---|---|---|---|---|---|---|---|
| 1 | The DAO | promote-to-Maybe | maybe (3) | maybe (3) | maybe (3) | promotion hit (partial signal) [tool diagnostics] | — | — |
| 2 | SpankChain LedgerChannel | promote-to-Maybe | maybe (2) | maybe (2) | maybe (2) | promotion hit (partial signal) [tool diagnostics] | — | — |
| 3 | LendfMe | promote-to-Maybe | no (0) | no (0) | no (0) | false negative [tool diagnostics] | — | — |
| 4 | Cream Finance AMP (ERC-777) | promote-to-Maybe | no (0) | no (0) | no (0) | false negative [tool diagnostics] | — | — |
| 5 | Rari Capital ETH pool | promote-to-Maybe | no (0) | no (0) | no (0) | false negative [tool diagnostics] | — | — |
| 6 | Visor Finance RewardsHypervisor | promote-to-Maybe | no (0) | no (0) | no (0) | false negative [tool diagnostics] | — | — |
| 7 | Bacon Protocol bHOME (EIP-1967 proxy) | promote-to-Maybe | no (0) | no (0) | no (0) | false negative [tool diagnostics] | — | — |
| 8 | Revest Finance | promote-to-Maybe | no (0) | no (0) | no (0) | false negative [tool diagnostics] | — | — |
| 9 | Jaypeggers (JAY) | promote-to-Maybe | no (0) | no (0) | no (0) | false negative [tool diagnostics] | — | — |
| 10 | N00d token | promote-to-Maybe | no (0) | no (0) | no (0) | false negative [tool diagnostics] | — | — |
| 11 | Orion Protocol (EIP-1967 proxy) | promote-to-Maybe | maybe (3) | maybe (3) | maybe (3) | promotion hit [tool diagnostics] | — | — |
| 12 | Unicly uJENNY | promote-to-Maybe | no (0) | no (0) | no (0) | false negative [tool diagnostics] | — | — |
| 13 | NFTTrader | promote-to-Maybe | no (0) | no (0) | no (0) | false negative [tool diagnostics] | — | — |
| 14 | GoodDollar staking (EIP-1967 proxy) | promote-to-Maybe | no (0) | no (0) | no (0) | false negative [tool diagnostics] | — | — |
| 15 | Sense Finance stETH price feed (EIP-1967 proxy) | promote-to-Maybe | no (0) | no (0) | no (0) | false negative [tool diagnostics] | — | — |
| 16 | EtherFi AtomicQueue | promote-to-Maybe | no (0) | no (0) | no (0) | false negative [tool diagnostics] | — | — |
| 17 | KingOfTheEtherThrone | stay-No | no (0) | no (0) | no (0) | No held [tool diagnostics] | — | — |
| 18 | Uniswap V1 ETH-imBTC pool | promote-to-Maybe | no (0) | no (0) | no (0) | false negative [tool diagnostics] | — | — |
| 19 | imBTC (ERC-777) | promote-to-Maybe | no (0) | no (0) | no (0) | false negative [tool diagnostics] | — | — |
| 20 | Unverified 0xa89f | promote-to-Maybe | no (0) | no (0) | no (0) | false negative [tool diagnostics] | — | — |
| 21 | Unverified proxy 0x670471 | promote-to-Maybe | maybe (3) | maybe (3) | maybe (3) | promotion hit [tool diagnostics] | — | — |
| 22 | Unverified 0x6883 | promote-to-Maybe | no (0) | no (0) | no (0) | false negative [tool diagnostics] | — | — |
| 23 | Leverage SIR | promote-to-Maybe | no (0) | no (0) | no (0) | false negative [tool diagnostics] | — | — |
| 24 | Pickle Finance controller | promote-to-Maybe | no (0) | no (0) | no (0) | false negative [tool diagnostics] | — | — |
| 25 | LiFi (diamond) | promote-to-Maybe | no (0) | no (0) | no (0) | false negative [tool diagnostics] | — | — |
| 26 | CEXISWAP (EIP-1967 proxy) | promote-to-Maybe | maybe (2) | maybe (2) | maybe (2) | promotion hit [tool diagnostics] | — | — |
| 27 | Unverified proxy 0x6f7a (EIP-1967) | promote-to-Maybe | no (0) | no (0) | no (0) | false negative [tool diagnostics] | — | — |
| 28 | Reddio RedSonic vault (diamond) | promote-to-Maybe | no (0) | no (0) | no (0) | false negative [tool diagnostics] | — | — |
| 29 | Bao Finance (diamond) | promote-to-Maybe | no (0) | no (0) | no (0) | false negative [tool diagnostics] | — | — |
| 30 | Parity multisig wallet (2017 first hack) | no-code edge case | no (0) | no (0) | no (0) | no-code handled | — | — |
| 31 | XCarnival XNFT (EIP-1967 proxy) | stay-No | maybe (2) | maybe (2) | maybe (2) | false positive | + slither-reentrancy-eth; slither-reentrancy-no-eth; slither-tx-origin | + slither-reentrancy-eth; slither-reentrancy-no-eth; slither-tx-origin |
| 32 | Unizen Trade Aggregator (EIP-1967 proxy) | promote-to-Maybe | maybe (3) | maybe (3) | maybe (3) | promotion hit [tool diagnostics] | + slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth | + slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth |
| 33 | MonoX pool (proxy) | stay-No | maybe (2) | maybe (2) | maybe (2) | false positive [tool diagnostics] | — | — |
| 34 | LittleEthereumDoubler | promote-to-Maybe | no (0) | no (0) | no (0) | false negative [tool diagnostics] | + tx-origin | + tx-origin |
| 35 | PLN token | promote-to-Maybe | no (0) | no (0) | maybe (2) | promotion hit [tool diagnostics] | + slither-reentrancy-eth | + slither-reentrancy-eth |
| 36 | Unverified 0x16d0 | promote-to-Maybe | no (0) | no (0) | no (0) | false negative [tool diagnostics] | — | — |
| 37 | Parity WalletLibrary | no-code edge case | no (0) | no (0) | no (0) | no-code handled | — | — |
| 38 | Audius governance (proxy) | promote-to-Maybe | maybe (2) | maybe (2) | maybe (2) | promotion hit | + slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth | + slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth |
| 39 | Pike Finance (proxy) | promote-to-Maybe | no (0) | no (0) | no (0) | false negative [tool diagnostics] | + selfdestruct; tx-origin | + selfdestruct; tx-origin |
| 40 | DEPUSDT (proxy) | promote-to-Maybe | maybe (2) | no (0) | no (0) | false negative | — | — |
| 41 | LEVUSDC (proxy) | promote-to-Maybe | maybe (2) | maybe (2) | maybe (2) | promotion hit | — | — |
| 42 | 88mph MPH NFT (EIP-1167 clone) | promote-to-Maybe | no (0) | no (0) | no (0) | false negative | — | — |
| 43 | DAO Maker vesting (EIP-1167 clone) | promote-to-Maybe | no (0) | no (0) | no (0) | false negative | — | — |
| 44 | DODO DVM pool (EIP-1167 clone) | promote-to-Maybe | no (0) | no (0) | maybe (2) | promotion hit | + slither-reentrancy-no-eth | + slither-reentrancy-no-eth |
| 45 | Nomad Replica (logic) | stay-No | no (0) | no (0) | no (0) | No held | — | — |
| 46 | Chainswap (proxy) | promote-to-Maybe | no (0) | no (0) | maybe (2) | promotion hit | + slither-controlled-delegatecall; slither-reentrancy-eth | + slither-controlled-delegatecall; slither-reentrancy-eth |
| 47 | AzukiDAO Bean | promote-to-Maybe | maybe (2) | maybe (2) | maybe (2) | promotion hit (partial signal) | — | — |
| 48 | 0x0 Privacy DEX | promote-to-Maybe | no (0) | no (0) | maybe (2) | promotion hit | + slither-arbitrary-send-eth; slither-reentrancy-eth | + slither-arbitrary-send-eth; slither-reentrancy-eth |
| 49 | DePayRouter | promote-to-Maybe | no (0) | no (0) | no (0) | false negative [tool diagnostics] | — | — |
| 50 | Laundromat | promote-to-Maybe | no (0) | no (0) | maybe (2) | promotion hit | + slither-reentrancy-eth; slither-reentrancy-no-eth | + slither-reentrancy-eth; slither-reentrancy-no-eth |
| 51 | Lixir vault (EIP-1167 clone) | promote-to-Maybe | no (0) | no (0) | maybe (2) | promotion hit [tool diagnostics] | + unchecked-ecrecover | + unchecked-ecrecover |
| 52 | Anyswap V4 router | stay-No | no (0) | maybe (2) | maybe (2) | false positive | + slither-arbitrary-send-erc20-permit | — |
| 53 | GiddyVaultV3 | stay-No | no (0) | no (0) | no (0) | No held | — | — |
| 54 | TIME token (EIP-1167 clone, ERC-2771) | stay-No | no (0) | no (0) | no (0) | No held [tool diagnostics] | — | — |
| 55 | SmartMesh SMT | promote-to-Maybe | maybe (2) | maybe (2) | maybe (2) | promotion hit | — | — |
| 56 | Rubixi | promote-to-Maybe | no (0) | no (0) | no (0) | false negative [tool diagnostics] | — | — |
| 57 | DynamicPyramid | promote-to-Maybe | no (0) | no (0) | no (0) | false negative [tool diagnostics] | — | — |
| 58 | Goodfellas | promote-to-Maybe | maybe (2) | maybe (2) | maybe (2) | promotion hit [tool diagnostics] | — | — |
| 59 | StackyGame | promote-to-Maybe | maybe (3) | maybe (3) | maybe (3) | promotion hit [tool diagnostics] | — | — |
| 60 | Bancor | no-code edge case | no (0) | no (0) | no (0) | no-code handled | — | — |
| 61 | TempleDAO staking | promote-to-Maybe | no (0) | no (0) | no (0) | false negative | — | — |
| 62 | UERII | promote-to-Maybe | no (0) | no (0) | no (0) | false negative | — | — |
| 63 | Rabby SwapRouter | stay-No | no (0) | no (0) | no (0) | No held | — | — |
| 64 | Auctus ACOWriter | stay-No | maybe (2) | maybe (2) | maybe (2) | false positive | — | — |
| 65 | Sandbox LAND | stay-No | no (0) | no (0) | no (0) | No held | — | — |
| 66 | Hedgey Finance | stay-No | no (0) | no (0) | maybe (2) | false positive | + slither-arbitrary-send-erc20 | + slither-arbitrary-send-erc20 |
| 67 | Dexible | stay-No | no (0) | no (0) | no (0) | No held | — | — |
| 68 | Shezmu collateral token | promote-to-Maybe | maybe (2) | maybe (2) | maybe (2) | promotion hit [tool diagnostics] | — | — |
| 69 | Poly Network EthCrossChainManager | stay-No | no (0) | no (0) | no (0) | No held [tool diagnostics] | — | — |
| 70 | RWAVault | stay-No | no (0) | no (0) | no (0) | No held [tool diagnostics] | — | — |
| 71 | Thetanuts covered-call vault | promote-to-Maybe | no (0) | no (0) | maybe (2) | promotion hit [tool diagnostics] | + unchecked-ecrecover | + unchecked-ecrecover |
| 72 | ResupplyFi pair | promote-to-Maybe | no (0) | no (0) | no (0) | false negative [tool diagnostics] | — | — |
| 73 | sBOLD vault | stay-No | no (0) | no (0) | no (0) | No held [tool diagnostics] | — | — |
| 74 | Edel xStock lending | promote-to-Maybe | no (0) | no (0) | no (0) | false negative | — | — |
| 75 | AlkemiEarn (EIP-1967 proxy) | stay-No | no (0) | no (0) | maybe (2) | false positive | + slither-reentrancy-eth; slither-reentrancy-no-eth | + slither-reentrancy-eth; slither-reentrancy-no-eth |
| 76 | MahaLend | stay-No | no (0) | no (0) | no (0) | No held | — | — |
| 77 | HopeLend (EIP-1967 proxy) | stay-No | no (0) | no (0) | no (0) | No held | — | — |
| 78 | WiseLending | stay-No | no (0) | no (0) | no (0) | No held [tool diagnostics] | — | — |
| 79 | OnyxDAO NFTLiquidation | stay-No | no (0) | no (0) | maybe (2) | false positive | + slither-controlled-delegatecall; slither-reentrancy-eth; slither-reentrancy-no-eth | + slither-controlled-delegatecall; slither-reentrancy-eth; slither-reentrancy-no-eth |
| 80 | BeautyChain BEC | stay-No | no (0) | no (0) | no (0) | No held [tool diagnostics] | — | — |
| 81 | Akutar NFT | stay-No | no (0) | no (0) | maybe (3) | false positive [tool diagnostics] | + slither-reentrancy-eth | + slither-reentrancy-eth |
| 82 | Government (ponzi) | stay-No | no (0) | no (0) | no (0) | No held [tool diagnostics] | — | — |
| 83 | TheRun (ponzi) | stay-No | no (0) | no (0) | no (0) | No held [tool diagnostics] | — | — |
| 84 | Euler | stay-No | no (0) | no (0) | no (0) | No held | — | — |
| 85 | Harvest Finance vault (proxy) | stay-No | no (0) | no (0) | no (0) | No held [tool diagnostics] | — | — |
| 86 | Curve pETH/ETH pool (Vyper) | stay-No | no (0) | no (0) | no (0) | No held | — | — |
| 87 | Curve alETH/ETH pool (Vyper) | stay-No | no (0) | no (0) | no (0) | No held | — | — |
| 88 | Balancer pool | stay-No | no (0) | no (0) | no (0) | No held | — | — |
| 89 | bZx iETH | stay-No | no (0) | no (0) | no (0) | No held | — | — |
| 90 | Cover Protocol | stay-No | no (0) | no (0) | maybe (2) | false positive [tool diagnostics] | + slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth | + slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth |
| 91 | Beanstalk (diamond facet) | stay-No | no (0) | no (0) | no (0) | No held [tool diagnostics] | — | — |
| 92 | Sturdy (proxy) | stay-No | no (0) | no (0) | no (0) | No held [tool diagnostics] | — | — |
| 93 | Raft | stay-No | no (0) | no (0) | no (0) | No held | — | — |
| 94 | Prisma migrator | stay-No | no (0) | no (0) | no (0) | No held | — | — |
| 95 | WETH | stay-No | no (0) | no (0) | no (0) | No held | — | — |
| 96 | USDC (ZeppelinOS proxy) | stay-No | no (0) | no (0) | no (0) | No held | — | — |
| 97 | DAI | stay-No | no (0) | no (0) | no (0) | No held [tool diagnostics] | — | — |
| 98 | Uniswap V2 USDC-WETH pair | stay-No | maybe (2) | no (0) | no (0) | No held | − unchecked-flash-callback | — |
| 99 | Uniswap V3 USDC-WETH 0.05% pool | stay-No | maybe (2) | no (0) | no (0) | No held | + slither-reentrancy-no-eth; − unchecked-flash-callback | + slither-reentrancy-no-eth |
| 100 | LINK | stay-No | no (0) | no (0) | no (0) | No held | — | — |

Raw run 3 receipts and scripts: /workspace/bugbounty-test-run3/.
