# Beigefield /bugbounty 100-Contract Test — Run 4

- **Changes:** None since run 3. Main had no commits after 9f986a3, and there were no new /bugbounty pull requests. Runs 3 and 4 used the same deployment, so differences between them show run-to-run variation.
- **Deployment:** dpl_4uXmmscRQRwkeLWRif7KvCzPtSxK (Production, READY), commit 9f986a3803c116982008afc3379958a93ea8d41d. beigefield.vercel.app served this deployment before and after the run.
- **Commits:** run 1: 1bb2d68; run 2: 10d4420; runs 3 and 4: 9f986a3.
- **Run time:** 2026-12-31 05:18 PM CT. POST https://beigefield.vercel.app/api/bugbounty, same 100 addresses, concurrency 3, 310-second timeout, up to 3 attempts.
- False positives and false negatives are relative to /workspace/bugbounty-test-contracts.csv.

## Metrics

| Metric | Run 1 | Run 2 | Run 3 | Run 4 |
|---|---|---|---|---|
| Successful scans | 100/100 | 100/100 | 100/100 | 100/100 |
| Expected promotions that reached Maybe | 14/56 (25.0%) | 13/56 (23.2%) | 20/56 (35.7%) | 17/56 (30.4%) |
| Expected No that stayed No | 36/41 (87.8%) | 37/41 (90.2%) | 32/41 (78.0%) | 33/41 (80.5%) |
| False positives | 5 | 4 | 9 | 8 |
| False negatives | 42 | 43 | 36 | 39 |
| No-code edge cases handled | 3/3 | 3/3 | 3/3 | 3/3 |
| Errors / request timeouts | 0 | 0 | 0 | 0 |
| Total wall time | 111.9 s | 240.4 s | 281.6 s | 203.1 s |
| Median scan | 3.33 s | 6.17 s | 7.68 s | 5.39 s |
| Mean scan | 3.33 s | 7.16 s | 8.42 s | 6.07 s |
| Max scan | 6.12 s | 23.86 s | 20.06 s | 16.91 s |
| Contracts with Slither findings | 0 | 1 | 15 | 8 |
| All four deep engines skipped | 100/100 | 100/100 | 100/100 | 100/100 |

## Tools

Receipts do not record a success status for each tool invocation, and they keep only the last tool error. A Slither finding proves Slither succeeded at least once for that contract. Absence of an error does not prove success, because the tool may not have been invoked or an earlier error may have been overwritten.

| Tool status | Run 3 | Run 4 |
|---|---|---|
| Slither version check passed | 69 | 51 |
| Slither version check failed | 31 | 49 |
| Slither confirmed successful by producing findings | 15 | 8 |
| Slither error recorded | 37 | 37 |
| Slither error with truncated Python traceback in os.mkdir | 10 | 22 |
| Heimdall version check passed | 100 | 100 |
| Heimdall error recorded | 19 | 21 |
| Heimdall failed writing config to read-only filesystem | 19 | 21 |
| Findings explicitly from decompiled output | 0 | 0 |
| solc version check passed | 100 | 100 |
| Contracts with any tool-error | 56 | 58 |

- In run 4, 2 contracts had both Slither findings and a Slither error, meaning one Slither invocation succeeded and another failed.
- Slither availability changed for 22 contracts between runs 3 and 4: 20 went from available to unavailable and 2 went from unavailable to available.
- The remaining Slither errors say only that Slither produced no JSON.
- All four deep engines (ityfuzz, halmos, medusa, echidna) were skipped on all 100 contracts with "no verified source — compile not attempted".
- All 100 API requests returned HTTP 200 on the first attempt. There were no retries or request timeouts, and Vercel reported no runtime errors for /api/bugbounty in the last hour.
- Compiler selection is unchanged from run 3: the scanner chooses a version from the Solidity pragma and downloads it into /tmp. Compiler errors in run 4 mention 0.4.26, 0.5.17, 0.6.10, 0.6.12, 0.7.6, 0.8.19, 0.8.20.

## Verdict changes against run 3

| Contract | Expected | Run 1 (heat) | Run 3 (heat) | Run 4 (heat) | Removed findings vs run 3 | Run 4 Slither available |
|---|---|---|---|---|---|---|
| PLN token | promote-to-Maybe | no (0) | maybe (2) | no (0) | slither-reentrancy-eth | False |
| DODO DVM pool (EIP-1167 clone) | promote-to-Maybe | no (0) | maybe (2) | no (0) | slither-reentrancy-no-eth | False |
| Chainswap (proxy) | promote-to-Maybe | no (0) | maybe (2) | no (0) | slither-controlled-delegatecall; slither-reentrancy-eth | False |
| Hedgey Finance | stay-No | no (0) | maybe (2) | no (0) | slither-arbitrary-send-erc20 | False |

- **New false positives vs run 3:** none.
- **False positives from run 3 now No:** Hedgey Finance. Hedgey Finance returned No while Slither was unavailable, so this is not a confirmed fix.
- **All run 4 false positives:** XCarnival XNFT (EIP-1967 proxy), MonoX pool (proxy), Anyswap V4 router, Auctus ACOWriter, AlkemiEarn (EIP-1967 proxy), OnyxDAO NFTLiquidation, Akutar NFT, Cover Protocol.
- Uniswap V2 and V3 controls remained No. Uniswap V3 again produced slither-reentrancy-no-eth without being promoted because it is known-safe.

## Reentrancy targets

| Contract | Expected | Run 1 → Run 3 → Run 4 | Run 4 findings | Run 4 Slither available |
|---|---|---|---|---|
| The DAO | promote-to-Maybe | maybe → maybe → maybe | proxy-implementation-missing | False |
| SpankChain LedgerChannel | promote-to-Maybe | maybe → maybe → maybe | unchecked-ecrecover | False |
| LendfMe | promote-to-Maybe | no → no → no | — | False |
| Cream Finance AMP (ERC-777) | promote-to-Maybe | no → no → no | — | False |
| Rari Capital ETH pool | promote-to-Maybe | no → no → no | tx-origin | False |
| Visor Finance RewardsHypervisor | promote-to-Maybe | no → no → no | — | False |
| Bacon Protocol bHOME (EIP-1967 proxy) | promote-to-Maybe | no → no → no | bytecode-proxy | False |
| Revest Finance | promote-to-Maybe | no → no → no | — | False |
| Jaypeggers (JAY) | promote-to-Maybe | no → no → no | — | False |
| N00d token | promote-to-Maybe | no → no → no | — | False |
| Orion Protocol (EIP-1967 proxy) | promote-to-Maybe | maybe → maybe → maybe | bytecode-proxy; bytecode-selfdestruct; open-initialize; uninitialized-implementation | False |
| Unicly uJENNY | promote-to-Maybe | no → no → no | — | False |
| NFTTrader | promote-to-Maybe | no → no → no | — | False |
| GoodDollar staking (EIP-1967 proxy) | promote-to-Maybe | no → no → no | bytecode-proxy; tx-origin | False |
| Sense Finance stETH price feed (EIP-1967 proxy) | promote-to-Maybe | no → no → no | bytecode-proxy | False |
| EtherFi AtomicQueue | promote-to-Maybe | no → no → no | — | False |
| Uniswap V1 ETH-imBTC pool | promote-to-Maybe | no → no → no | bytecode-proxy | False |
| imBTC (ERC-777) | promote-to-Maybe | no → no → no | bytecode-selfdestruct | False |
| XCarnival XNFT (EIP-1967 proxy) | stay-No | maybe → maybe → maybe | bytecode-proxy; open-initialize; tx-origin; uninitialized-implementation | False |
| Unizen Trade Aggregator (EIP-1967 proxy) | promote-to-Maybe | maybe → maybe → maybe | bytecode-proxy; open-initialize; uninitialized-implementation | False |
| PLN token | promote-to-Maybe | no → maybe → no | — | False |
| Audius governance (proxy) | promote-to-Maybe | maybe → maybe → maybe | bytecode-proxy; uninitialized-implementation | False |
| DODO DVM pool (EIP-1167 clone) | promote-to-Maybe | no → maybe → no | bytecode-proxy; tx-origin | False |
| Chainswap (proxy) | promote-to-Maybe | no → maybe → no | bytecode-proxy | False |
| 0x0 Privacy DEX | promote-to-Maybe | no → maybe → maybe | slither-arbitrary-send-eth; slither-reentrancy-eth | True |
| Laundromat | promote-to-Maybe | no → maybe → maybe | slither-reentrancy-eth; slither-reentrancy-no-eth | True |
| AlkemiEarn (EIP-1967 proxy) | stay-No | no → maybe → maybe | bytecode-proxy; bytecode-selfdestruct; slither-reentrancy-eth; slither-reentrancy-no-eth | True |
| OnyxDAO NFTLiquidation | stay-No | no → maybe → maybe | slither-controlled-delegatecall; slither-reentrancy-eth; slither-reentrancy-no-eth | True |
| Akutar NFT | stay-No | no → maybe → maybe | slither-reentrancy-eth | True |
| Curve pETH/ETH pool (Vyper) | stay-No | no → no → no | — | False |
| Curve alETH/ETH pool (Vyper) | stay-No | no → no → no | — | True |
| Cover Protocol | stay-No | no → maybe → maybe | slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth | True |
| Sturdy (proxy) | stay-No | no → no → no | bytecode-proxy; bytecode-selfdestruct | True |
| Uniswap V3 USDC-WETH 0.05% pool | stay-No | maybe → no → no | slither-reentrancy-no-eth | True |

No reentrancy target was newly promoted compared with run 3. LendfMe, Rari, Visor, Cream, both Curve pools, Bacon, Revest, imBTC and the Uniswap V1 imBTC pool remain No.

## Remaining problems

- Identical deployments produce different verdicts because Slither availability varies between scans. The availability check is cached per function instance.
- Heimdall still cannot write its configuration on Vercel's read-only filesystem.
- The deep engines still skip every contract.
- Receipts keep only the last, truncated tool error and do not record successful tool invocations.
- Rubixi remains No.

## All 100 contracts

Finding diffs exclude tool-error and tools-missing; the CSV includes those diagnostics for every run.

| # | Contract | Expected | Run 1 (heat) | Run 3 (heat) | Run 4 (heat) | Run 4 result | Findings vs run 1 | Findings vs run 3 |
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
| 30 | Parity multisig wallet (2017 first hack) | no-code edge case | no (0) | no (0) | no (0) | no-code handled [tool diagnostics] | — | — |
| 31 | XCarnival XNFT (EIP-1967 proxy) | stay-No | maybe (2) | maybe (2) | maybe (2) | false positive [tool diagnostics] | — | − slither-reentrancy-eth; slither-reentrancy-no-eth; slither-tx-origin |
| 32 | Unizen Trade Aggregator (EIP-1967 proxy) | promote-to-Maybe | maybe (3) | maybe (3) | maybe (3) | promotion hit [tool diagnostics] | — | − slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth |
| 33 | MonoX pool (proxy) | stay-No | maybe (2) | maybe (2) | maybe (2) | false positive [tool diagnostics] | — | — |
| 34 | LittleEthereumDoubler | promote-to-Maybe | no (0) | no (0) | no (0) | false negative [tool diagnostics] | — | − tx-origin |
| 35 | PLN token | promote-to-Maybe | no (0) | maybe (2) | no (0) | false negative [tool diagnostics] | — | − slither-reentrancy-eth |
| 36 | Unverified 0x16d0 | promote-to-Maybe | no (0) | no (0) | no (0) | false negative [tool diagnostics] | — | — |
| 37 | Parity WalletLibrary | no-code edge case | no (0) | no (0) | no (0) | no-code handled [tool diagnostics] | — | — |
| 38 | Audius governance (proxy) | promote-to-Maybe | maybe (2) | maybe (2) | maybe (2) | promotion hit [tool diagnostics] | — | − slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth |
| 39 | Pike Finance (proxy) | promote-to-Maybe | no (0) | no (0) | no (0) | false negative [tool diagnostics] | — | − selfdestruct; tx-origin |
| 40 | DEPUSDT (proxy) | promote-to-Maybe | maybe (2) | no (0) | no (0) | false negative [tool diagnostics] | — | — |
| 41 | LEVUSDC (proxy) | promote-to-Maybe | maybe (2) | maybe (2) | maybe (2) | promotion hit [tool diagnostics] | — | — |
| 42 | 88mph MPH NFT (EIP-1167 clone) | promote-to-Maybe | no (0) | no (0) | no (0) | false negative [tool diagnostics] | — | — |
| 43 | DAO Maker vesting (EIP-1167 clone) | promote-to-Maybe | no (0) | no (0) | no (0) | false negative [tool diagnostics] | — | — |
| 44 | DODO DVM pool (EIP-1167 clone) | promote-to-Maybe | no (0) | maybe (2) | no (0) | false negative [tool diagnostics] | — | − slither-reentrancy-no-eth |
| 45 | Nomad Replica (logic) | stay-No | no (0) | no (0) | no (0) | No held [tool diagnostics] | — | — |
| 46 | Chainswap (proxy) | promote-to-Maybe | no (0) | maybe (2) | no (0) | false negative [tool diagnostics] | — | − slither-controlled-delegatecall; slither-reentrancy-eth |
| 47 | AzukiDAO Bean | promote-to-Maybe | maybe (2) | maybe (2) | maybe (2) | promotion hit (partial signal) [tool diagnostics] | — | — |
| 48 | 0x0 Privacy DEX | promote-to-Maybe | no (0) | maybe (2) | maybe (2) | promotion hit [tool diagnostics] | + slither-arbitrary-send-eth; slither-reentrancy-eth | — |
| 49 | DePayRouter | promote-to-Maybe | no (0) | no (0) | no (0) | false negative [tool diagnostics] | — | — |
| 50 | Laundromat | promote-to-Maybe | no (0) | maybe (2) | maybe (2) | promotion hit | + slither-reentrancy-eth; slither-reentrancy-no-eth | — |
| 51 | Lixir vault (EIP-1167 clone) | promote-to-Maybe | no (0) | maybe (2) | maybe (2) | promotion hit [tool diagnostics] | + unchecked-ecrecover | — |
| 52 | Anyswap V4 router | stay-No | no (0) | maybe (2) | maybe (2) | false positive [tool diagnostics] | + slither-arbitrary-send-erc20-permit | — |
| 53 | GiddyVaultV3 | stay-No | no (0) | no (0) | no (0) | No held | — | — |
| 54 | TIME token (EIP-1167 clone, ERC-2771) | stay-No | no (0) | no (0) | no (0) | No held [tool diagnostics] | — | — |
| 55 | SmartMesh SMT | promote-to-Maybe | maybe (2) | maybe (2) | maybe (2) | promotion hit [tool diagnostics] | — | — |
| 56 | Rubixi | promote-to-Maybe | no (0) | no (0) | no (0) | false negative [tool diagnostics] | — | — |
| 57 | DynamicPyramid | promote-to-Maybe | no (0) | no (0) | no (0) | false negative [tool diagnostics] | — | — |
| 58 | Goodfellas | promote-to-Maybe | maybe (2) | maybe (2) | maybe (2) | promotion hit | — | — |
| 59 | StackyGame | promote-to-Maybe | maybe (3) | maybe (3) | maybe (3) | promotion hit | — | — |
| 60 | Bancor | no-code edge case | no (0) | no (0) | no (0) | no-code handled | — | — |
| 61 | TempleDAO staking | promote-to-Maybe | no (0) | no (0) | no (0) | false negative | — | — |
| 62 | UERII | promote-to-Maybe | no (0) | no (0) | no (0) | false negative | — | — |
| 63 | Rabby SwapRouter | stay-No | no (0) | no (0) | no (0) | No held | — | — |
| 64 | Auctus ACOWriter | stay-No | maybe (2) | maybe (2) | maybe (2) | false positive | — | — |
| 65 | Sandbox LAND | stay-No | no (0) | no (0) | no (0) | No held | — | — |
| 66 | Hedgey Finance | stay-No | no (0) | maybe (2) | no (0) | No held [tool diagnostics] | — | − slither-arbitrary-send-erc20 |
| 67 | Dexible | stay-No | no (0) | no (0) | no (0) | No held | — | — |
| 68 | Shezmu collateral token | promote-to-Maybe | maybe (2) | maybe (2) | maybe (2) | promotion hit [tool diagnostics] | — | — |
| 69 | Poly Network EthCrossChainManager | stay-No | no (0) | no (0) | no (0) | No held [tool diagnostics] | — | — |
| 70 | RWAVault | stay-No | no (0) | no (0) | no (0) | No held | — | — |
| 71 | Thetanuts covered-call vault | promote-to-Maybe | no (0) | maybe (2) | maybe (2) | promotion hit [tool diagnostics] | + unchecked-ecrecover | — |
| 72 | ResupplyFi pair | promote-to-Maybe | no (0) | no (0) | no (0) | false negative | — | — |
| 73 | sBOLD vault | stay-No | no (0) | no (0) | no (0) | No held | — | — |
| 74 | Edel xStock lending | promote-to-Maybe | no (0) | no (0) | no (0) | false negative | — | — |
| 75 | AlkemiEarn (EIP-1967 proxy) | stay-No | no (0) | maybe (2) | maybe (2) | false positive | + slither-reentrancy-eth; slither-reentrancy-no-eth | — |
| 76 | MahaLend | stay-No | no (0) | no (0) | no (0) | No held | — | — |
| 77 | HopeLend (EIP-1967 proxy) | stay-No | no (0) | no (0) | no (0) | No held | — | — |
| 78 | WiseLending | stay-No | no (0) | no (0) | no (0) | No held [tool diagnostics] | — | — |
| 79 | OnyxDAO NFTLiquidation | stay-No | no (0) | maybe (2) | maybe (2) | false positive | + slither-controlled-delegatecall; slither-reentrancy-eth; slither-reentrancy-no-eth | — |
| 80 | BeautyChain BEC | stay-No | no (0) | no (0) | no (0) | No held | — | — |
| 81 | Akutar NFT | stay-No | no (0) | maybe (3) | maybe (3) | false positive | + slither-reentrancy-eth | — |
| 82 | Government (ponzi) | stay-No | no (0) | no (0) | no (0) | No held | — | — |
| 83 | TheRun (ponzi) | stay-No | no (0) | no (0) | no (0) | No held | — | — |
| 84 | Euler | stay-No | no (0) | no (0) | no (0) | No held | — | — |
| 85 | Harvest Finance vault (proxy) | stay-No | no (0) | no (0) | no (0) | No held | — | — |
| 86 | Curve pETH/ETH pool (Vyper) | stay-No | no (0) | no (0) | no (0) | No held [tool diagnostics] | — | — |
| 87 | Curve alETH/ETH pool (Vyper) | stay-No | no (0) | no (0) | no (0) | No held [tool diagnostics] | — | — |
| 88 | Balancer pool | stay-No | no (0) | no (0) | no (0) | No held | — | — |
| 89 | bZx iETH | stay-No | no (0) | no (0) | no (0) | No held | — | — |
| 90 | Cover Protocol | stay-No | no (0) | maybe (2) | maybe (2) | false positive | + slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth | — |
| 91 | Beanstalk (diamond facet) | stay-No | no (0) | no (0) | no (0) | No held | — | — |
| 92 | Sturdy (proxy) | stay-No | no (0) | no (0) | no (0) | No held [tool diagnostics] | — | — |
| 93 | Raft | stay-No | no (0) | no (0) | no (0) | No held [tool diagnostics] | — | — |
| 94 | Prisma migrator | stay-No | no (0) | no (0) | no (0) | No held | — | — |
| 95 | WETH | stay-No | no (0) | no (0) | no (0) | No held | — | — |
| 96 | USDC (ZeppelinOS proxy) | stay-No | no (0) | no (0) | no (0) | No held | — | — |
| 97 | DAI | stay-No | no (0) | no (0) | no (0) | No held | — | — |
| 98 | Uniswap V2 USDC-WETH pair | stay-No | maybe (2) | no (0) | no (0) | No held | − unchecked-flash-callback | — |
| 99 | Uniswap V3 USDC-WETH 0.05% pool | stay-No | maybe (2) | no (0) | no (0) | No held | + slither-reentrancy-no-eth; − unchecked-flash-callback | — |
| 100 | LINK | stay-No | no (0) | no (0) | no (0) | No held | — | — |

Raw run 4 receipts and scripts: /workspace/bugbounty-test-run4/.
