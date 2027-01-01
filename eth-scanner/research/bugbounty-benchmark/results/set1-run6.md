# Beigefield /bugbounty 100-contract test, run 6

- **Code change:** PR #271, squash-merged to main as a1f9cb3 (`Unpack bundled solc with Node zlib and keep Bug Bounty tool runs per scan`). Cursor's branch `cursor/bugbounty-solc-zlib-d917` was not on GitHub, so the fix was implemented on top of 2c76ce5. The branch was deleted after the merge. The only open pull request left is #245, Cosmic Donkey, which is unrelated.
- **What changed:** bundled `.gz` compilers are unpacked with Node zlib into `/tmp/bugbounty-solc`, atomically, with mode 755, reusing cached copies. The solc wrapper no longer calls `gzip`. Each scan records tool runs in its own list.
- **Deployment:** dpl_EiyXyNh61VXfG4mBnm1qu8UxR9NG (production, READY), commit a1f9cb300c24b18844c84eebe2581da76d798a06.
- **Preview check:** before merge, the preview scanned LendfMe (solc 0.4.26) and Revest (solc 0.8.20). Both reported solc, Slither, and Heimdall available, and Slither finished.
- **Run time:** 2026-12-31 about 8:01 PM CT. POST https://beigefield.vercel.app/api/bugbounty, same 100 addresses, concurrency 3.
- Diffs are against run 5. False positives and false negatives are relative to `/workspace/bugbounty-test-contracts.csv`.

## Metrics

| Metric | Run 4 | Run 5 | Run 6 |
|---|---|---|---|
| Successful scans | 100/100 | 100/100 | 100/100 |
| Expected promotions that reached Maybe | 17/56 (30.4%) | 18/56 (32.1%) | 29/56 (51.8%) |
| Expected No that stayed No | 33/41 (80.5%) | 36/41 (87.8%) | 32/41 (78.0%) |
| False positives | 8 | 5 | 9 |
| False negatives | 39 | 38 | 27 |
| No-code edge cases handled | 3/3 | 3/3 | 3/3 |
| Errors / request timeouts | 0 | 0 | 0 |
| Total wall time | 203.1 s | 242.6 s | 325.4 s |
| Median scan | 5.39 s | 6.38 s | 8.93 s |
| Mean scan | 6.07 s | 7.25 s | 9.69 s |
| Max scan | 16.91 s | 27.20 s | 30.28 s |
| Contracts with Slither findings | 8 | 7 | 25 |
| All four deep engines skipped | 100/100 | 100/100 | 100/100 |

## Tools

Counts below come from each receipt's `bugbounty_tool_runs`. A contract counts as a success for a tool when that receipt records at least one analysis run with status ok.

| Tool status | Run 5 | Run 6 |
|---|---|---|
| solc reported available | 0 | 100 |
| Slither analysis ok | 20 | 66 |
| Slither analysis error, no ok | 71 | 31 |
| Slither analysis skipped | 9 | 3 |
| Contracts with Slither findings | 7 | 25 |
| Heimdall decompile ok | 22 | 24 |
| Heimdall decompile skipped | 78 | 76 |
| Heimdall decompile error | 0 | 0 |
| gzip missing | 100 | 0 |

- solc is invoked through Slither, so the per-scan analysis record for solc is a skip on every contract. Availability is the version check: `bugbounty_tools.solc` is true on all 100. The version-check line itself appears on only 4 receipts, because a successful check is cached for the life of the server process and later scans do not repeat it.
- No receipt has Slither findings without a recorded Slither success, which is consistent with each scan keeping its own tool-run list.
- Remaining Slither errors still say only "produced no JSON", with an empty message after the colon. Many of those are decompiled output compiled as solc 0.8.20, plus the two Vyper Curve pools.
- Deep engines ityfuzz, halmos, medusa, and echidna were skipped on all 100 contracts with "no verified source — compile not attempted".

## Verdict changes against run 5

| Contract | Expected | Run 5 | Run 6 | Classification change | Added findings | Removed findings |
|---|---|---|---|---|---|---|
| LendfMe | promote-to-Maybe | no (0) | maybe (2) | false negative -> promotion hit | slither-reentrancy-no-eth | — |
| Rari Capital ETH pool | promote-to-Maybe | no (0) | maybe (3) | false negative -> promotion hit | slither-reentrancy-eth | — |
| Bacon Protocol bHOME (EIP-1967 proxy) | promote-to-Maybe | no (0) | maybe (2) | false negative -> promotion hit | slither-reentrancy-no-eth | — |
| Revest Finance | promote-to-Maybe | no (0) | maybe (2) | false negative -> promotion hit | slither-reentrancy-eth | — |
| Unicly uJENNY | promote-to-Maybe | no (0) | maybe (2) | false negative -> promotion hit | slither-reentrancy-no-eth | — |
| NFTTrader | promote-to-Maybe | no (0) | maybe (3) | false negative -> promotion hit | slither-arbitrary-send-erc20; slither-reentrancy-eth; slither-reentrancy-no-eth | — |
| Unverified proxy 0x6f7a (EIP-1967) | promote-to-Maybe | no (0) | maybe (2) | false negative -> promotion hit | slither-controlled-delegatecall | — |
| Bao Finance (diamond) | promote-to-Maybe | no (0) | maybe (2) | false negative -> promotion hit | slither-reentrancy-no-eth | — |
| Chainswap (proxy) | promote-to-Maybe | no (0) | maybe (2) | false negative -> promotion hit | slither-controlled-delegatecall; slither-reentrancy-eth | — |
| 0x0 Privacy DEX | promote-to-Maybe | no (0) | maybe (2) | false negative -> promotion hit | slither-arbitrary-send-eth; slither-reentrancy-eth | — |
| Laundromat | promote-to-Maybe | no (0) | maybe (2) | false negative -> promotion hit | slither-reentrancy-eth; slither-reentrancy-no-eth | — |
| Anyswap V4 router | stay-No | no (0) | maybe (2) | No held -> false positive | slither-arbitrary-send-erc20-permit | — |
| AlkemiEarn (EIP-1967 proxy) | stay-No | no (0) | maybe (2) | No held -> false positive | slither-reentrancy-eth; slither-reentrancy-no-eth | — |
| OnyxDAO NFTLiquidation | stay-No | no (0) | maybe (2) | No held -> false positive | slither-controlled-delegatecall; slither-reentrancy-eth; slither-reentrancy-no-eth | — |
| Cover Protocol | stay-No | no (0) | maybe (2) | No held -> false positive | slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth | — |

- **New promotion hits:** LendfMe, Rari Capital ETH pool, Bacon Protocol bHOME, Revest Finance, Unicly uJENNY, NFTTrader, unverified proxy 0x6f7a, Bao Finance, Chainswap, 0x0 Privacy DEX, and Laundromat.
- **New false positives:** Anyswap V4 router, AlkemiEarn, OnyxDAO NFTLiquidation, and Cover Protocol. These were false positives in run 4 and dropped to No in run 5 when Slither failed.
- **All run 6 false positives:** XCarnival XNFT, MonoX pool, Anyswap V4 router, Auctus ACOWriter, Hedgey Finance, AlkemiEarn, OnyxDAO NFTLiquidation, Akutar NFT, Cover Protocol.

## Reentrancy targets

| Contract | Expected | Run 5 | Run 6 | Run 6 class | Run 6 findings | Slither | Heimdall |
|---|---|---|---|---|---|---|---|
| The DAO | promote-to-Maybe | maybe (3) | maybe (3) | promotion hit | proxy-implementation-missing | error | ok |
| SpankChain LedgerChannel | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth; unchecked-ecrecover | ok | skip |
| LendfMe | promote-to-Maybe | no (0) | maybe (2) | promotion hit | slither-reentrancy-no-eth | ok | skip |
| Cream Finance AMP (ERC-777) | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | slither-arbitrary-send-erc20; slither-reentrancy-no-eth | ok | skip |
| Rari Capital ETH pool | promote-to-Maybe | no (0) | maybe (3) | promotion hit | slither-reentrancy-eth; tx-origin | ok | skip |
| Visor Finance RewardsHypervisor | promote-to-Maybe | no (0) | no (0) | false negative | — | ok | skip |
| Bacon Protocol bHOME (EIP-1967 proxy) | promote-to-Maybe | no (0) | maybe (2) | promotion hit | bytecode-proxy; slither-reentrancy-no-eth | ok | skip |
| Revest Finance | promote-to-Maybe | no (0) | maybe (2) | promotion hit | slither-reentrancy-eth | ok | skip |
| Jaypeggers (JAY) | promote-to-Maybe | no (0) | no (0) | false negative | — | ok | skip |
| N00d token | promote-to-Maybe | no (0) | no (0) | false negative | — | ok | skip |
| Orion Protocol (EIP-1967 proxy) | promote-to-Maybe | maybe (3) | maybe (3) | promotion hit | bytecode-proxy; bytecode-selfdestruct; open-initialize; uninitialized-implementation | ok | ok |
| Unicly uJENNY | promote-to-Maybe | no (0) | maybe (2) | promotion hit | slither-reentrancy-no-eth | ok | skip |
| NFTTrader | promote-to-Maybe | no (0) | maybe (3) | promotion hit | slither-arbitrary-send-erc20; slither-reentrancy-eth; slither-reentrancy-no-eth | ok | skip |
| GoodDollar staking (EIP-1967 proxy) | promote-to-Maybe | no (0) | no (0) | false negative | bytecode-proxy; tx-origin | ok | skip |
| Sense Finance stETH price feed (EIP-1967 proxy) | promote-to-Maybe | no (0) | no (0) | false negative | bytecode-proxy | ok | ok |
| EtherFi AtomicQueue | promote-to-Maybe | no (0) | no (0) | false negative | — | error | skip |
| Uniswap V1 ETH-imBTC pool | promote-to-Maybe | no (0) | no (0) | false negative | bytecode-proxy | error | ok |
| Curve pETH/ETH pool (Vyper) | stay-No | no (0) | no (0) | No held | — | error | skip |
| Curve alETH/ETH pool (Vyper) | stay-No | no (0) | no (0) | No held | — | error | skip |
| Sturdy (proxy) | stay-No | no (0) | no (0) | No held | bytecode-proxy; bytecode-selfdestruct | ok | skip |

- **LendfMe** promoted to Maybe, heat 2, on slither-reentrancy-no-eth. Slither finished for solc 0.4.26.
- **Rari Capital ETH pool** promoted to Maybe, heat 3, on slither-reentrancy-eth.
- **Visor Finance** stayed No. Slither finished for solc 0.7.6 and reported no matching detector.
- **Curve pETH/ETH and Curve alETH/ETH** stayed No, which is the expected result. Both are Vyper, and Slither produced no JSON for solc 0.8.20.
- The DAO stayed Maybe, but from proxy-implementation-missing, not a Slither reentrancy finding. Its Slither run on decompiled solc 0.8.20 produced no JSON.

## Remaining problems

- 27 expected promotions still stay No, including Visor, Jaypeggers, N00d, GoodDollar, Sense, EtherFi, and Uniswap V1 imBTC.
- Slither still fails on 31 contracts, often on decompiled 0.8.20 source, and the error text is empty.
- False positives rose from 5 to 9 because Slither findings returned on contracts that should stay No.
- Deep engines are still skipped.

## All 100 contracts

| # | Contract | Expected | Run 5 | Run 6 | Heat | Class | Match | Findings |
|---|---|---|---|---|---|---|---|---|
| 1 | The DAO | promote-to-Maybe | maybe | maybe | 3 | promotion hit | partial | proxy-implementation-missing |
| 2 | SpankChain LedgerChannel | promote-to-Maybe | maybe | maybe | 2 | promotion hit | yes | slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth; unchecked-ecrecover |
| 3 | LendfMe | promote-to-Maybe | no | maybe | 2 | promotion hit | yes | slither-reentrancy-no-eth |
| 4 | Cream Finance AMP (ERC-777) | promote-to-Maybe | maybe | maybe | 2 | promotion hit | yes | slither-arbitrary-send-erc20; slither-reentrancy-no-eth |
| 5 | Rari Capital ETH pool | promote-to-Maybe | no | maybe | 3 | promotion hit | yes | slither-reentrancy-eth; tx-origin |
| 6 | Visor Finance RewardsHypervisor | promote-to-Maybe | no | no | 0 | false negative | no | — |
| 7 | Bacon Protocol bHOME (EIP-1967 proxy) | promote-to-Maybe | no | maybe | 2 | promotion hit | yes | bytecode-proxy; slither-reentrancy-no-eth |
| 8 | Revest Finance | promote-to-Maybe | no | maybe | 2 | promotion hit | yes | slither-reentrancy-eth |
| 9 | Jaypeggers (JAY) | promote-to-Maybe | no | no | 0 | false negative | no | — |
| 10 | N00d token | promote-to-Maybe | no | no | 0 | false negative | no | — |
| 11 | Orion Protocol (EIP-1967 proxy) | promote-to-Maybe | maybe | maybe | 3 | promotion hit | yes | bytecode-proxy; bytecode-selfdestruct; open-initialize; uninitialized-implementation |
| 12 | Unicly uJENNY | promote-to-Maybe | no | maybe | 2 | promotion hit | yes | slither-reentrancy-no-eth |
| 13 | NFTTrader | promote-to-Maybe | no | maybe | 3 | promotion hit | yes | slither-arbitrary-send-erc20; slither-reentrancy-eth; slither-reentrancy-no-eth |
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
| 27 | Unverified proxy 0x6f7a (EIP-1967) | promote-to-Maybe | no | maybe | 2 | promotion hit | yes | bytecode-proxy; slither-controlled-delegatecall |
| 28 | Reddio RedSonic vault (diamond) | promote-to-Maybe | no | no | 0 | false negative | no | bytecode-proxy; bytecode-selfdestruct |
| 29 | Bao Finance (diamond) | promote-to-Maybe | no | maybe | 2 | promotion hit | yes | bytecode-proxy; slither-reentrancy-no-eth; tx-origin |
| 30 | Parity multisig wallet (2017 first hack) | no-code edge case | no | no | 0 | no-code handled | yes | — |
| 31 | XCarnival XNFT (EIP-1967 proxy) | stay-No | maybe | maybe | 2 | false positive | no | bytecode-proxy; open-initialize; slither-reentrancy-eth; slither-reentrancy-no-eth; slither-tx-origin; tx-origin; uninitialized-implementation |
| 32 | Unizen Trade Aggregator (EIP-1967 proxy) | promote-to-Maybe | maybe | maybe | 3 | promotion hit | yes | bytecode-proxy; open-initialize; slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth; uninitialized-implementation |
| 33 | MonoX pool (proxy) | stay-No | maybe | maybe | 2 | false positive | no | bytecode-proxy; open-initialize |
| 34 | LittleEthereumDoubler | promote-to-Maybe | no | no | 0 | false negative | no | tx-origin |
| 35 | PLN token | promote-to-Maybe | maybe | maybe | 2 | promotion hit | yes | slither-reentrancy-eth |
| 36 | Unverified 0x16d0 | promote-to-Maybe | no | no | 0 | false negative | no | bytecode-selfdestruct |
| 37 | Parity WalletLibrary | no-code edge case | no | no | 0 | no-code handled | yes | — |
| 38 | Audius governance (proxy) | promote-to-Maybe | maybe | maybe | 2 | promotion hit | yes | bytecode-proxy; slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth; uninitialized-implementation |
| 39 | Pike Finance (proxy) | promote-to-Maybe | no | no | 0 | false negative | no | bytecode-proxy; bytecode-selfdestruct; selfdestruct; tx-origin |
| 40 | DEPUSDT (proxy) | promote-to-Maybe | no | no | 0 | false negative | no | bytecode-proxy; selfdestruct |
| 41 | LEVUSDC (proxy) | promote-to-Maybe | maybe | maybe | 2 | promotion hit | yes | bytecode-proxy; open-mint; selfdestruct |
| 42 | 88mph MPH NFT (EIP-1167 clone) | promote-to-Maybe | no | no | 0 | false negative | no | bytecode-proxy |
| 43 | DAO Maker vesting (EIP-1167 clone) | promote-to-Maybe | no | no | 0 | false negative | no | bytecode-proxy |
| 44 | DODO DVM pool (EIP-1167 clone) | promote-to-Maybe | maybe | maybe | 2 | promotion hit | yes | bytecode-proxy; slither-reentrancy-no-eth; tx-origin |
| 45 | Nomad Replica (logic) | stay-No | no | no | 0 | No held | yes | — |
| 46 | Chainswap (proxy) | promote-to-Maybe | no | maybe | 2 | promotion hit | yes | bytecode-proxy; slither-controlled-delegatecall; slither-reentrancy-eth |
| 47 | AzukiDAO Bean | promote-to-Maybe | maybe | maybe | 2 | promotion hit | partial | unrestricted-balance-transfer |
| 48 | 0x0 Privacy DEX | promote-to-Maybe | no | maybe | 2 | promotion hit | yes | slither-arbitrary-send-eth; slither-reentrancy-eth |
| 49 | DePayRouter | promote-to-Maybe | no | no | 0 | false negative | no | — |
| 50 | Laundromat | promote-to-Maybe | no | maybe | 2 | promotion hit | yes | slither-reentrancy-eth; slither-reentrancy-no-eth |
| 51 | Lixir vault (EIP-1167 clone) | promote-to-Maybe | maybe | maybe | 2 | promotion hit | yes | bytecode-proxy; unchecked-ecrecover |
| 52 | Anyswap V4 router | stay-No | no | maybe | 2 | false positive | no | slither-arbitrary-send-erc20-permit |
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
| 66 | Hedgey Finance | stay-No | maybe | maybe | 2 | false positive | no | slither-arbitrary-send-erc20; slither-reentrancy-balance |
| 67 | Dexible | stay-No | no | no | 0 | No held | yes | bytecode-proxy |
| 68 | Shezmu collateral token | promote-to-Maybe | maybe | maybe | 2 | promotion hit | yes | open-mint |
| 69 | Poly Network EthCrossChainManager | stay-No | no | no | 0 | No held | yes | — |
| 70 | RWAVault | stay-No | no | no | 0 | No held | yes | — |
| 71 | Thetanuts covered-call vault | promote-to-Maybe | maybe | maybe | 2 | promotion hit | yes | unchecked-ecrecover |
| 72 | ResupplyFi pair | promote-to-Maybe | no | no | 0 | false negative | no | — |
| 73 | sBOLD vault | stay-No | no | no | 0 | No held | yes | — |
| 74 | Edel xStock lending | promote-to-Maybe | no | no | 0 | false negative | no | — |
| 75 | AlkemiEarn (EIP-1967 proxy) | stay-No | no | maybe | 2 | false positive | no | bytecode-proxy; bytecode-selfdestruct; slither-reentrancy-eth; slither-reentrancy-no-eth |
| 76 | MahaLend | stay-No | no | no | 0 | No held | yes | bytecode-selfdestruct |
| 77 | HopeLend (EIP-1967 proxy) | stay-No | no | no | 0 | No held | yes | bytecode-proxy |
| 78 | WiseLending | stay-No | no | no | 0 | No held | yes | — |
| 79 | OnyxDAO NFTLiquidation | stay-No | no | maybe | 2 | false positive | no | slither-controlled-delegatecall; slither-reentrancy-eth; slither-reentrancy-no-eth |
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
| 90 | Cover Protocol | stay-No | no | maybe | 2 | false positive | no | slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth |
| 91 | Beanstalk (diamond facet) | stay-No | no | no | 0 | No held | yes | bytecode-proxy |
| 92 | Sturdy (proxy) | stay-No | no | no | 0 | No held | yes | bytecode-proxy; bytecode-selfdestruct |
| 93 | Raft | stay-No | no | no | 0 | No held | yes | — |
| 94 | Prisma migrator | stay-No | no | no | 0 | No held | yes | — |
| 95 | WETH | stay-No | no | no | 0 | No held | yes | — |
| 96 | USDC (ZeppelinOS proxy) | stay-No | no | no | 0 | No held | yes | bytecode-proxy |
| 97 | DAI | stay-No | no | no | 0 | No held | yes | — |
| 98 | Uniswap V2 USDC-WETH pair | stay-No | no | no | 0 | No held | yes | — |
| 99 | Uniswap V3 USDC-WETH 0.05% pool | stay-No | no | no | 0 | No held | yes | slither-reentrancy-no-eth |
| 100 | LINK | stay-No | no | no | 0 | No held | yes | bytecode-selfdestruct |
