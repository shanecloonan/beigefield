# Beigefield /bugbounty 100-Contract Test — Run 5

- **Code change:** PR #270, squash-merged to main as 2c76ce5 (`Give Bug Bounty tools a writable home and record every tool result`). Branch `cursor/bugbounty-tool-home-d917` was reviewed, its preview built, and the branch was deleted after merge. The only open PR left is #245 (Cosmic Donkey), which is unrelated.
- **What #270 changed:** writable `/tmp/bugbounty-home` for Slither and Heimdall; gzipped solc compilers bundled at build time; retried tool version checks that do not cache failures; receipt field `bugbounty_tool_runs`; known-safe entries for Compound cETH, Compound cDAI, Safe 1.3.0 singleton, and 1inch Aggregation Router V5.
- **Deployment:** dpl_7gHxHeX7dRSSyUu1FAzvEkQU988H (Production, READY), commit 2c76ce591c63230564baa8b8e77366a22150569d. Receipts include `bugbounty_tool_runs`, which only exists after #270.
- **Run time:** 2026-12-31 about 7:06 PM CT. POST https://beigefield.vercel.app/api/bugbounty, same 100 addresses, concurrency 3, 310-second timeout, up to 3 attempts.
- False positives and false negatives are relative to /workspace/bugbounty-test-contracts.csv. Diffs are against run 4.

## Metrics

| Metric | Run 1 | Run 2 | Run 3 | Run 4 | Run 5 |
|---|---|---|---|---|---|
| Successful scans | 100/100 | 100/100 | 100/100 | 100/100 | 100/100 |
| Expected promotions that reached Maybe | 14/56 (25.0%) | 13/56 (23.2%) | 20/56 (35.7%) | 17/56 (30.4%) | 18/56 (32.1%) |
| Expected No that stayed No | 36/41 (87.8%) | 37/41 (90.2%) | 32/41 (78.0%) | 33/41 (80.5%) | 36/41 (87.8%) |
| False positives | 5 | 4 | 9 | 8 | 5 |
| False negatives | 42 | 43 | 36 | 39 | 38 |
| No-code edge cases handled | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 |
| Errors / request timeouts | 0 | 0 | 0 | 0 | 0 |
| Total wall time | 111.9 s | 240.4 s | 281.6 s | 203.1 s | 242.6 s |
| Median scan | 3.33 s | 6.17 s | 7.68 s | 5.39 s | 6.38 s |
| Mean scan | 3.33 s | 7.16 s | 8.42 s | 6.07 s | 7.25 s |
| Max scan | 6.12 s | 23.86 s | 20.06 s | 16.91 s | 27.20 s |
| Contracts with Slither findings | 0 | 1 | 15 | 8 | 7 |
| All four deep engines skipped | 100/100 | 100/100 | 100/100 | 100/100 | 100/100 |

## Tools

The writable home fixed the Heimdall read-only config failure: no receipt mentions a read-only filesystem. Heimdall recorded a successful decompile on 22 contracts. 75 receipts only say decompile was not invoked, and 3 only say there was no bytecode. A few receipts contain both an ok and a skip, which fits the shared tool-run array described below. It recorded no decompile errors.

Slither is still mostly broken, for a new reason. The bundled solc wrapper unpacks compilers with `gzip`, and the Vercel runtime does not have `gzip`:

`/var/task/eth-scanner/.analysis/bin/solc: line 9: gzip: command not found`

That error is on all 100 receipts. `bugbounty_tools.solc` is false on all 100. Slither analysis is recorded as ok on 20 contracts, error on 71, and skip on 9. The recorded successes are compiler versions that were not gzip-bundled (0.5.0, 0.5.9, 0.6.9, 0.6.10, 0.8.2, 0.8.7, 0.8.9, 0.8.10, 0.8.12, 0.8.13, 0.8.17, 0.8.19), which the wrapper still downloads with curl. Failures cluster on bundled versions, especially 0.8.20.

`bugbounty_tool_runs` is a module-level array, and scans ran at concurrency 3, so a receipt can contain another request's tool records. Three contracts have Slither findings but no recorded Slither ok: Cream Finance AMP, PLN token, and DODO DVM pool. Treat the 20/71/9 split as the receipt record, not a perfect per-contract measurement. Slither findings, which prove Slither produced detector output, are on 7 contracts.

| Tool status | Run 4 | Run 5 |
|---|---|---|
| Slither version check passed (`bugbounty_tools.slither`) | 51 | 100 |
| Heimdall version check passed | 100 | 100 |
| solc version check passed | 100 | 0 |
| Slither analysis recorded ok | n/a | 20 |
| Slither analysis recorded error | 37 | 71 |
| Slither analysis recorded skip | n/a | 9 |
| Contracts with Slither findings | 8 | 7 |
| Heimdall decompile recorded ok | n/a | 22 |
| Heimdall read-only filesystem errors | 21 | 0 |
| solc wrapper failed: gzip not found | 0 | 100 |
| Deep engines skipped | 100 | 100 |

All four deep engines (ityfuzz, halmos, medusa, echidna) were skipped on all 100 contracts with "no verified source — compile not attempted". All 100 requests returned HTTP 200 with no retries.

## Verdict changes against run 4

| Contract | Expected | Run 4 | Run 5 | Classification change | Added findings | Removed findings |
|---|---|---|---|---|---|---|
| Cream Finance AMP (ERC-777) | promote-to-Maybe | no (0) | maybe (2) | false negative -> promotion hit | slither-arbitrary-send-erc20; slither-reentrancy-no-eth | — |
| PLN token | promote-to-Maybe | no (0) | maybe (2) | false negative -> promotion hit | slither-reentrancy-eth | — |
| DODO DVM pool (EIP-1167 clone) | promote-to-Maybe | no (0) | maybe (2) | false negative -> promotion hit | slither-reentrancy-balance; slither-reentrancy-no-eth | — |
| 0x0 Privacy DEX | promote-to-Maybe | maybe (2) | no (0) | promotion hit -> false negative | — | slither-arbitrary-send-eth; slither-reentrancy-eth |
| Laundromat | promote-to-Maybe | maybe (2) | no (0) | promotion hit -> false negative | — | slither-reentrancy-eth; slither-reentrancy-no-eth |
| Anyswap V4 router | stay-No | maybe (2) | no (0) | false positive -> No held | — | slither-arbitrary-send-erc20-permit |
| Hedgey Finance | stay-No | no (0) | maybe (2) | No held -> false positive | slither-arbitrary-send-erc20; slither-reentrancy-balance | — |
| AlkemiEarn (EIP-1967 proxy) | stay-No | maybe (2) | no (0) | false positive -> No held | — | slither-reentrancy-eth; slither-reentrancy-no-eth |
| OnyxDAO NFTLiquidation | stay-No | maybe (2) | no (0) | false positive -> No held | — | slither-controlled-delegatecall; slither-reentrancy-eth; slither-reentrancy-no-eth |
| Cover Protocol | stay-No | maybe (2) | no (0) | false positive -> No held | — | slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth |

- **New promotion hits vs run 4:** Cream Finance AMP, PLN token, DODO DVM pool. Each gained Slither reentrancy findings.
- **Lost promotion hits vs run 4:** 0x0 Privacy DEX and Laundromat. Both lost their Slither findings.
- **False positives cleared vs run 4:** Anyswap V4 router, AlkemiEarn, OnyxDAO NFTLiquidation, Cover Protocol. Each lost the Slither findings that had promoted it.
- **New false positive vs run 4:** Hedgey Finance, from slither-arbitrary-send-erc20 and slither-reentrancy-balance.
- **All run 5 false positives:** XCarnival XNFT, MonoX pool, Auctus ACOWriter, Hedgey Finance, Akutar NFT.
- Set 1 has none of the four new known-safe controls. Its six controls (WETH, USDC, DAI, Uniswap V2, Uniswap V3, LINK) stayed No and known-safe.

## Reentrancy targets

| Contract | Expected | Run 4 | Run 5 | Run 5 class | Run 5 findings | Slither record | Heimdall record |
|---|---|---|---|---|---|---|---|
| The DAO | promote-to-Maybe | maybe (3) | maybe (3) | promotion hit | proxy-implementation-missing | error | ok |
| SpankChain LedgerChannel | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | unchecked-ecrecover | error | ok |
| LendfMe | promote-to-Maybe | no (0) | no (0) | false negative | — | ok | skip |
| Cream Finance AMP (ERC-777) | promote-to-Maybe | no (0) | maybe (2) | promotion hit | slither-arbitrary-send-erc20; slither-reentrancy-no-eth | error | skip |
| Rari Capital ETH pool | promote-to-Maybe | no (0) | no (0) | false negative | tx-origin | error | skip |
| Visor Finance RewardsHypervisor | promote-to-Maybe | no (0) | no (0) | false negative | — | error | skip |
| Bacon Protocol bHOME (EIP-1967 proxy) | promote-to-Maybe | no (0) | no (0) | false negative | bytecode-proxy | error | skip |
| Revest Finance | promote-to-Maybe | no (0) | no (0) | false negative | — | error | skip |
| Jaypeggers (JAY) | promote-to-Maybe | no (0) | no (0) | false negative | — | error | skip |
| N00d token | promote-to-Maybe | no (0) | no (0) | false negative | — | error | skip |
| Orion Protocol (EIP-1967 proxy) | promote-to-Maybe | maybe (3) | maybe (3) | promotion hit | bytecode-proxy; bytecode-selfdestruct; open-initialize; uninitialized-implementation | error | ok |
| Unicly uJENNY | promote-to-Maybe | no (0) | no (0) | false negative | — | error | skip |
| NFTTrader | promote-to-Maybe | no (0) | no (0) | false negative | — | error | skip |
| GoodDollar staking (EIP-1967 proxy) | promote-to-Maybe | no (0) | no (0) | false negative | bytecode-proxy; tx-origin | error | skip |
| Sense Finance stETH price feed (EIP-1967 proxy) | promote-to-Maybe | no (0) | no (0) | false negative | bytecode-proxy | error | ok |
| EtherFi AtomicQueue | promote-to-Maybe | no (0) | no (0) | false negative | — | error | ok |
| Uniswap V1 ETH-imBTC pool | promote-to-Maybe | no (0) | no (0) | false negative | bytecode-proxy | ok | skip |
| Curve pETH/ETH pool (Vyper) | stay-No | no (0) | no (0) | No held | — | error | skip |
| Curve alETH/ETH pool (Vyper) | stay-No | no (0) | no (0) | No held | — | error | skip |
| Sturdy (proxy) | stay-No | no (0) | no (0) | No held | bytecode-proxy; bytecode-selfdestruct | error | skip |

LendfMe did not promote. It stayed No, heat 0. Slither is recorded as finished for solc 0.6.10 and produced no reentrancy finding. Heimdall was not invoked.

Promoted reentrancy targets: The DAO, SpankChain LedgerChannel, Cream Finance AMP (new), Orion Protocol. The DAO and SpankChain are partial matches: they reached Maybe without a slither-reentrancy finding.

## Remaining problems

- Bundled compilers cannot be unpacked because `gzip` is missing at runtime. solc is reported unavailable on every scan, and Slither fails on the bundled compiler versions.
- `bugbounty_tool_runs` is shared mutable state, so concurrent scans can mix tool records.
- Deep engines are still skipped for lack of verified source.
- LendfMe and most other reentrancy targets still stay No.

## All 100 contracts

| # | Contract | Expected | Run 4 | Run 5 | Heat | Class | Match | Findings |
|---|---|---|---|---|---|---|---|---|
| 1 | The DAO | promote-to-Maybe | maybe | maybe | 3 | promotion hit | partial | proxy-implementation-missing |
| 2 | SpankChain LedgerChannel | promote-to-Maybe | maybe | maybe | 2 | promotion hit | partial | unchecked-ecrecover |
| 3 | LendfMe | promote-to-Maybe | no | no | 0 | false negative | no | — |
| 4 | Cream Finance AMP (ERC-777) | promote-to-Maybe | no | maybe | 2 | promotion hit | yes | slither-arbitrary-send-erc20; slither-reentrancy-no-eth |
| 5 | Rari Capital ETH pool | promote-to-Maybe | no | no | 0 | false negative | no | tx-origin |
| 6 | Visor Finance RewardsHypervisor | promote-to-Maybe | no | no | 0 | false negative | no | — |
| 7 | Bacon Protocol bHOME (EIP-1967 proxy) | promote-to-Maybe | no | no | 0 | false negative | no | bytecode-proxy |
| 8 | Revest Finance | promote-to-Maybe | no | no | 0 | false negative | no | — |
| 9 | Jaypeggers (JAY) | promote-to-Maybe | no | no | 0 | false negative | no | — |
| 10 | N00d token | promote-to-Maybe | no | no | 0 | false negative | no | — |
| 11 | Orion Protocol (EIP-1967 proxy) | promote-to-Maybe | maybe | maybe | 3 | promotion hit | yes | bytecode-proxy; bytecode-selfdestruct; open-initialize; uninitialized-implementation |
| 12 | Unicly uJENNY | promote-to-Maybe | no | no | 0 | false negative | no | — |
| 13 | NFTTrader | promote-to-Maybe | no | no | 0 | false negative | no | — |
| 14 | GoodDollar staking (EIP-1967 proxy) | promote-to-Maybe | no | no | 0 | false negative | no | bytecode-proxy; tx-origin |
| 15 | Sense Finance stETH price feed (EIP-1967 proxy) | promote-to-Maybe | no | no | 0 | false negative | no | bytecode-proxy |
| 16 | EtherFi AtomicQueue | promote-to-Maybe | no | no | 0 | false negative | no | — |
| 17 | KingOfTheEtherThrone | stay-No | no | no | 0 | No held | yes | — |
| 18 | Uniswap V1 ETH-imBTC pool | promote-to-Maybe | no | no | 0 | false negative | no | bytecode-proxy |
| 19 | imBTC (ERC-777) | promote-to-Maybe | no | no | 0 | false negative | no | bytecode-selfdestruct |
| 20 | Unverified 0xa89f | promote-to-Maybe | no | no | 0 | false negative | no | bytecode-selfdestruct; tx-origin |
| 21 | Unverified proxy 0x670471 | promote-to-Maybe | maybe | maybe | 3 | promotion hit | yes | bytecode-proxy; open-initialize; tx-origin; uninitialized-implementation |
| 22 | Unverified 0x6883 | promote-to-Maybe | no | no | 0 | false negative | no | — |
| 23 | Leverage SIR | promote-to-Maybe | no | no | 0 | false negative | no | — |
| 24 | Pickle Finance controller | promote-to-Maybe | no | no | 0 | false negative | no | — |
| 25 | LiFi (diamond) | promote-to-Maybe | no | no | 0 | false negative | no | bytecode-proxy |
| 26 | CEXISWAP (EIP-1967 proxy) | promote-to-Maybe | maybe | maybe | 2 | promotion hit | yes | proxy-implementation-missing |
| 27 | Unverified proxy 0x6f7a (EIP-1967) | promote-to-Maybe | no | no | 0 | false negative | no | bytecode-proxy |
| 28 | Reddio RedSonic vault (diamond) | promote-to-Maybe | no | no | 0 | false negative | no | bytecode-proxy; bytecode-selfdestruct |
| 29 | Bao Finance (diamond) | promote-to-Maybe | no | no | 0 | false negative | no | bytecode-proxy; tx-origin |
| 30 | Parity multisig wallet (2017 first hack) | no-code edge case | no | no | 0 | no-code handled | yes | — |
| 31 | XCarnival XNFT (EIP-1967 proxy) | stay-No | maybe | maybe | 2 | false positive | no | bytecode-proxy; open-initialize; slither-reentrancy-eth; slither-reentrancy-no-eth; slither-tx-origin; tx-origin; uninitialized-implementation |
| 32 | Unizen Trade Aggregator (EIP-1967 proxy) | promote-to-Maybe | maybe | maybe | 3 | promotion hit | yes | bytecode-proxy; open-initialize; slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth; uninitialized-implementation |
| 33 | MonoX pool (proxy) | stay-No | maybe | maybe | 2 | false positive | no | bytecode-proxy; open-initialize |
| 34 | LittleEthereumDoubler | promote-to-Maybe | no | no | 0 | false negative | no | tx-origin |
| 35 | PLN token | promote-to-Maybe | no | maybe | 2 | promotion hit | yes | slither-reentrancy-eth |
| 36 | Unverified 0x16d0 | promote-to-Maybe | no | no | 0 | false negative | no | bytecode-selfdestruct |
| 37 | Parity WalletLibrary | no-code edge case | no | no | 0 | no-code handled | yes | — |
| 38 | Audius governance (proxy) | promote-to-Maybe | maybe | maybe | 2 | promotion hit | yes | bytecode-proxy; uninitialized-implementation |
| 39 | Pike Finance (proxy) | promote-to-Maybe | no | no | 0 | false negative | no | bytecode-proxy; bytecode-selfdestruct; selfdestruct; tx-origin |
| 40 | DEPUSDT (proxy) | promote-to-Maybe | no | no | 0 | false negative | no | bytecode-proxy; selfdestruct |
| 41 | LEVUSDC (proxy) | promote-to-Maybe | maybe | maybe | 2 | promotion hit | yes | bytecode-proxy; open-mint; selfdestruct |
| 42 | 88mph MPH NFT (EIP-1167 clone) | promote-to-Maybe | no | no | 0 | false negative | no | bytecode-proxy |
| 43 | DAO Maker vesting (EIP-1167 clone) | promote-to-Maybe | no | no | 0 | false negative | no | bytecode-proxy |
| 44 | DODO DVM pool (EIP-1167 clone) | promote-to-Maybe | no | maybe | 2 | promotion hit | yes | bytecode-proxy; slither-reentrancy-balance; slither-reentrancy-no-eth; tx-origin |
| 45 | Nomad Replica (logic) | stay-No | no | no | 0 | No held | yes | — |
| 46 | Chainswap (proxy) | promote-to-Maybe | no | no | 0 | false negative | no | bytecode-proxy |
| 47 | AzukiDAO Bean | promote-to-Maybe | maybe | maybe | 2 | promotion hit | partial | unrestricted-balance-transfer |
| 48 | 0x0 Privacy DEX | promote-to-Maybe | maybe | no | 0 | false negative | no | — |
| 49 | DePayRouter | promote-to-Maybe | no | no | 0 | false negative | no | — |
| 50 | Laundromat | promote-to-Maybe | maybe | no | 0 | false negative | no | — |
| 51 | Lixir vault (EIP-1167 clone) | promote-to-Maybe | maybe | maybe | 2 | promotion hit | yes | bytecode-proxy; unchecked-ecrecover |
| 52 | Anyswap V4 router | stay-No | maybe | no | 0 | No held | yes | — |
| 53 | GiddyVaultV3 | stay-No | no | no | 0 | No held | yes | — |
| 54 | TIME token (EIP-1167 clone, ERC-2771) | stay-No | no | no | 0 | No held | yes | bytecode-proxy; bytecode-selfdestruct |
| 55 | SmartMesh SMT | promote-to-Maybe | maybe | maybe | 2 | promotion hit | yes | unchecked-ecrecover |
| 56 | Rubixi | promote-to-Maybe | no | no | 0 | false negative | no | — |
| 57 | DynamicPyramid | promote-to-Maybe | no | no | 0 | false negative | no | — |
| 58 | Goodfellas | promote-to-Maybe | maybe | maybe | 2 | promotion hit | yes | open-ownership |
| 59 | StackyGame | promote-to-Maybe | maybe | maybe | 3 | promotion hit | yes | open-ownership |
| 60 | Bancor | no-code edge case | no | no | 0 | no-code handled | yes | — |
| 61 | TempleDAO staking | promote-to-Maybe | no | no | 0 | false negative | no | — |
| 62 | UERII | promote-to-Maybe | no | no | 0 | false negative | no | — |
| 63 | Rabby SwapRouter | stay-No | no | no | 0 | No held | yes | — |
| 64 | Auctus ACOWriter | stay-No | maybe | maybe | 2 | false positive | no | unrestricted-balance-transfer |
| 65 | Sandbox LAND | stay-No | no | no | 0 | No held | yes | — |
| 66 | Hedgey Finance | stay-No | no | maybe | 2 | false positive | no | slither-arbitrary-send-erc20; slither-reentrancy-balance |
| 67 | Dexible | stay-No | no | no | 0 | No held | yes | bytecode-proxy |
| 68 | Shezmu collateral token | promote-to-Maybe | maybe | maybe | 2 | promotion hit | yes | open-mint |
| 69 | Poly Network EthCrossChainManager | stay-No | no | no | 0 | No held | yes | — |
| 70 | RWAVault | stay-No | no | no | 0 | No held | yes | — |
| 71 | Thetanuts covered-call vault | promote-to-Maybe | maybe | maybe | 2 | promotion hit | yes | unchecked-ecrecover |
| 72 | ResupplyFi pair | promote-to-Maybe | no | no | 0 | false negative | no | — |
| 73 | sBOLD vault | stay-No | no | no | 0 | No held | yes | — |
| 74 | Edel xStock lending | promote-to-Maybe | no | no | 0 | false negative | no | — |
| 75 | AlkemiEarn (EIP-1967 proxy) | stay-No | maybe | no | 0 | No held | yes | bytecode-proxy; bytecode-selfdestruct |
| 76 | MahaLend | stay-No | no | no | 0 | No held | yes | bytecode-selfdestruct |
| 77 | HopeLend (EIP-1967 proxy) | stay-No | no | no | 0 | No held | yes | bytecode-proxy |
| 78 | WiseLending | stay-No | no | no | 0 | No held | yes | — |
| 79 | OnyxDAO NFTLiquidation | stay-No | maybe | no | 0 | No held | yes | — |
| 80 | BeautyChain BEC | stay-No | no | no | 0 | No held | yes | — |
| 81 | Akutar NFT | stay-No | maybe | maybe | 3 | false positive | no | slither-reentrancy-eth |
| 82 | Government (ponzi) | stay-No | no | no | 0 | No held | yes | — |
| 83 | TheRun (ponzi) | stay-No | no | no | 0 | No held | yes | — |
| 84 | Euler | stay-No | no | no | 0 | No held | yes | — |
| 85 | Harvest Finance vault (proxy) | stay-No | no | no | 0 | No held | yes | bytecode-proxy; tx-origin |
| 86 | Curve pETH/ETH pool (Vyper) | stay-No | no | no | 0 | No held | yes | — |
| 87 | Curve alETH/ETH pool (Vyper) | stay-No | no | no | 0 | No held | yes | — |
| 88 | Balancer pool | stay-No | no | no | 0 | No held | yes | — |
| 89 | bZx iETH | stay-No | no | no | 0 | No held | yes | bytecode-proxy |
| 90 | Cover Protocol | stay-No | maybe | no | 0 | No held | yes | — |
| 91 | Beanstalk (diamond facet) | stay-No | no | no | 0 | No held | yes | bytecode-proxy |
| 92 | Sturdy (proxy) | stay-No | no | no | 0 | No held | yes | bytecode-proxy; bytecode-selfdestruct |
| 93 | Raft | stay-No | no | no | 0 | No held | yes | — |
| 94 | Prisma migrator | stay-No | no | no | 0 | No held | yes | — |
| 95 | WETH | stay-No | no | no | 0 | No held | yes | — |
| 96 | USDC (ZeppelinOS proxy) | stay-No | no | no | 0 | No held | yes | bytecode-proxy |
| 97 | DAI | stay-No | no | no | 0 | No held | yes | — |
| 98 | Uniswap V2 USDC-WETH pair | stay-No | no | no | 0 | No held | yes | — |
| 99 | Uniswap V3 USDC-WETH 0.05% pool | stay-No | no | no | 0 | No held | yes | — |
| 100 | LINK | stay-No | no | no | 0 | No held | yes | bytecode-selfdestruct |
