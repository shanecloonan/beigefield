# Beigefield /bugbounty 100-contract test, run 7

- **Code change:** PR #272, squash-merged to main as 1ec8e35 (`Record decompiled-source compile errors instead of empty Slither failures`). Cursor's branch `cursor/bugbounty-decompile-solc-d917` was not on GitHub, so the fix was implemented on top of a1f9cb3. The branch was deleted after the merge. The only open pull request left is #245, Cosmic Donkey, which is unrelated.
- **What changed:** NUL bytes are stripped from Heimdall output. The cleaned decompile is compiled first. If that compile fails, Slither is skipped and the compiler error is recorded. Source-regex checks still run on the cleaned decompile. A Slither failure with empty output now records the exit code and the compiler error.
- **Deployment:** dpl_55tN1fFjZzSjuN7Pv7J7t96hGWeS (production, READY), commit 1ec8e35ba9fda682912b81153633071926448572.
- **Preview check:** LendfMe came back Maybe. Compound cETH did not record a compile error, because it has verified source and Heimdall was not invoked; Slither finished for solc 0.5.17 and cETH stayed No as a known-safe control. Contracts that were decompiled, such as The DAO, recorded a compiler error instead of an empty failure.
- **Run time:** 2026-12-31 about 10:04 PM CT. POST https://beigefield.vercel.app/api/bugbounty, same 100 addresses, concurrency 3.
- Diffs are against run 6.

## Metrics

| Metric | Run 5 | Run 6 | Run 7 |
|---|---|---|---|
| Successful scans | 100/100 | 100/100 | 100/100 |
| Expected promotions that reached Maybe | 18/56 (32.1%) | 29/56 (51.8%) | 29/56 (51.8%) |
| Expected No that stayed No | 36/41 (87.8%) | 32/41 (78.0%) | 32/41 (78.0%) |
| False positives | 5 | 9 | 9 |
| False negatives | 38 | 27 | 27 |
| No-code edge cases handled | 3/3 | 3/3 | 3/3 |
| Errors / request timeouts | 0 | 0 | 0 |
| Total wall time | 242.6 s | 325.4 s | 308.8 s |
| Median scan | 6.38 s | 8.93 s | 8.31 s |
| Mean scan | 7.25 s | 9.69 s | 9.19 s |
| Max scan | 27.20 s | 30.28 s | 29.81 s |
| Contracts with Slither findings | 7 | 25 | 25 |

No verdict or heat changed against run 6. DODO DVM pool gained slither-reentrancy-balance and stayed Maybe.

## Tools

| Slither result | Run 7 |
|---|---|
| Succeeded | 66 |
| Failed with a compile error | 31 |
| Other failure | 0 |
| Skipped, no code | 3 |
| Empty Slither error text | 0 |

| Heimdall result | Run 7 |
|---|---|
| Decompile ok | 24 |
| Skipped | 76 |
| Error | 0 |

A contract counts as failed with a compile error when Slither did not succeed and the receipt records a compiler error, either because the decompile failed to compile or because Slither failed and the compiler error was captured. Deep engines were left unchanged and were skipped on all 100 contracts.

## Reentrancy targets

| Contract | Expected | Run 6 | Run 7 | Class | Slither result | Findings |
|---|---|---|---|---|---|---|
| The DAO | promote-to-Maybe | maybe (3) | maybe (3) | promotion hit | failed-with-compile-error | proxy-implementation-missing |
| SpankChain LedgerChannel | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | succeeded | slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth; unchecked-ecrecover |
| LendfMe | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | succeeded | slither-reentrancy-no-eth |
| Cream Finance AMP (ERC-777) | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | succeeded | slither-arbitrary-send-erc20; slither-reentrancy-no-eth |
| Rari Capital ETH pool | promote-to-Maybe | maybe (3) | maybe (3) | promotion hit | succeeded | slither-reentrancy-eth; tx-origin |
| Visor Finance RewardsHypervisor | promote-to-Maybe | no (0) | no (0) | false negative | succeeded | — |
| Bacon Protocol bHOME (EIP-1967 proxy) | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | succeeded | bytecode-proxy; slither-reentrancy-no-eth |
| Revest Finance | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | succeeded | slither-reentrancy-eth |
| Jaypeggers (JAY) | promote-to-Maybe | no (0) | no (0) | false negative | succeeded | — |
| N00d token | promote-to-Maybe | no (0) | no (0) | false negative | succeeded | — |
| Orion Protocol (EIP-1967 proxy) | promote-to-Maybe | maybe (3) | maybe (3) | promotion hit | succeeded | bytecode-proxy; bytecode-selfdestruct; open-initialize; uninitialized-implementation |
| Unicly uJENNY | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | succeeded | slither-reentrancy-no-eth |
| NFTTrader | promote-to-Maybe | maybe (3) | maybe (3) | promotion hit | succeeded | slither-arbitrary-send-erc20; slither-reentrancy-eth; slither-reentrancy-no-eth |
| GoodDollar staking (EIP-1967 proxy) | promote-to-Maybe | no (0) | no (0) | false negative | succeeded | bytecode-proxy; tx-origin |
| Sense Finance stETH price feed (EIP-1967 proxy) | promote-to-Maybe | no (0) | no (0) | false negative | succeeded | bytecode-proxy |
| EtherFi AtomicQueue | promote-to-Maybe | no (0) | no (0) | false negative | failed-with-compile-error | — |
| Uniswap V1 ETH-imBTC pool | promote-to-Maybe | no (0) | no (0) | false negative | failed-with-compile-error | bytecode-proxy |
| Curve pETH/ETH pool (Vyper) | stay-No | no (0) | no (0) | No held | failed-with-compile-error | — |
| Curve alETH/ETH pool (Vyper) | stay-No | no (0) | no (0) | No held | failed-with-compile-error | — |
| Sturdy (proxy) | stay-No | no (0) | no (0) | No held | succeeded | bytecode-proxy; bytecode-selfdestruct |

- LendfMe stayed Maybe, heat 2, on slither-reentrancy-no-eth.
- Rari Capital ETH pool stayed Maybe, heat 3.
- Visor Finance stayed No. Slither succeeded and reported no matching detector.
- Both Curve pools stayed No, the expected result. Slither failed with a compile error.
- The DAO stayed Maybe from proxy-implementation-missing. Its decompile failed to compile, and that compiler error is recorded.

## False positives

Same 9 as run 6: XCarnival XNFT, MonoX pool, Anyswap V4 router, Auctus ACOWriter, Hedgey Finance, AlkemiEarn, OnyxDAO NFTLiquidation, Akutar NFT, Cover Protocol.

Controls WETH, USDC, DAI, Uniswap V2, Uniswap V3, and LINK stayed No and known-safe.

## Remaining problems

- 27 expected promotions still stay No.
- 31 contracts still cannot be analyzed by Slither because the source or decompile does not compile. The failure is now explained, but it is still a failure.
- Decompiled Heimdall output often does not compile even after NUL bytes are removed.
- 9 false positives remain.
- Deep engines are still skipped.

## All 100 contracts

| # | Contract | Expected | Run 6 | Run 7 | Heat | Class | Slither | Findings |
|---|---|---|---|---|---|---|---|---|
| 1 | The DAO | promote-to-Maybe | maybe | maybe | 3 | promotion hit | failed-with-compile-error | proxy-implementation-missing |
| 2 | SpankChain LedgerChannel | promote-to-Maybe | maybe | maybe | 2 | promotion hit | succeeded | slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth; unchecked-ecrecover |
| 3 | LendfMe | promote-to-Maybe | maybe | maybe | 2 | promotion hit | succeeded | slither-reentrancy-no-eth |
| 4 | Cream Finance AMP (ERC-777) | promote-to-Maybe | maybe | maybe | 2 | promotion hit | succeeded | slither-arbitrary-send-erc20; slither-reentrancy-no-eth |
| 5 | Rari Capital ETH pool | promote-to-Maybe | maybe | maybe | 3 | promotion hit | succeeded | slither-reentrancy-eth; tx-origin |
| 6 | Visor Finance RewardsHypervisor | promote-to-Maybe | no | no | 0 | false negative | succeeded | — |
| 7 | Bacon Protocol bHOME (EIP-1967 proxy) | promote-to-Maybe | maybe | maybe | 2 | promotion hit | succeeded | bytecode-proxy; slither-reentrancy-no-eth |
| 8 | Revest Finance | promote-to-Maybe | maybe | maybe | 2 | promotion hit | succeeded | slither-reentrancy-eth |
| 9 | Jaypeggers (JAY) | promote-to-Maybe | no | no | 0 | false negative | succeeded | — |
| 10 | N00d token | promote-to-Maybe | no | no | 0 | false negative | succeeded | — |
| 11 | Orion Protocol (EIP-1967 proxy) | promote-to-Maybe | maybe | maybe | 3 | promotion hit | succeeded | bytecode-proxy; bytecode-selfdestruct; open-initialize; uninitialized-implementation |
| 12 | Unicly uJENNY | promote-to-Maybe | maybe | maybe | 2 | promotion hit | succeeded | slither-reentrancy-no-eth |
| 13 | NFTTrader | promote-to-Maybe | maybe | maybe | 3 | promotion hit | succeeded | slither-arbitrary-send-erc20; slither-reentrancy-eth; slither-reentrancy-no-eth |
| 14 | GoodDollar staking (EIP-1967 proxy) | promote-to-Maybe | no | no | 0 | false negative | succeeded | bytecode-proxy; tx-origin |
| 15 | Sense Finance stETH price feed (EIP-1967 proxy) | promote-to-Maybe | no | no | 0 | false negative | succeeded | bytecode-proxy |
| 16 | EtherFi AtomicQueue | promote-to-Maybe | no | no | 0 | false negative | failed-with-compile-error | — |
| 17 | KingOfTheEtherThrone | stay-No | no | no | 0 | No held | failed-with-compile-error | — |
| 18 | Uniswap V1 ETH-imBTC pool | promote-to-Maybe | no | no | 0 | false negative | failed-with-compile-error | bytecode-proxy |
| 19 | imBTC (ERC-777) | promote-to-Maybe | no | no | 0 | false negative | succeeded | bytecode-selfdestruct |
| 20 | Unverified 0xa89f | promote-to-Maybe | no | no | 0 | false negative | failed-with-compile-error | bytecode-selfdestruct; tx-origin |
| 21 | Unverified proxy 0x670471 | promote-to-Maybe | maybe | maybe | 3 | promotion hit | failed-with-compile-error | bytecode-proxy; open-initialize; tx-origin; uninitialized-implementation |
| 22 | Unverified 0x6883 | promote-to-Maybe | no | no | 0 | false negative | failed-with-compile-error | — |
| 23 | Leverage SIR | promote-to-Maybe | no | no | 0 | false negative | succeeded | — |
| 24 | Pickle Finance controller | promote-to-Maybe | no | no | 0 | false negative | succeeded | — |
| 25 | LiFi (diamond) | promote-to-Maybe | no | no | 0 | false negative | succeeded | bytecode-proxy |
| 26 | CEXISWAP (EIP-1967 proxy) | promote-to-Maybe | maybe | maybe | 2 | promotion hit | failed-with-compile-error | proxy-implementation-missing |
| 27 | Unverified proxy 0x6f7a (EIP-1967) | promote-to-Maybe | maybe | maybe | 2 | promotion hit | succeeded | bytecode-proxy; slither-controlled-delegatecall |
| 28 | Reddio RedSonic vault (diamond) | promote-to-Maybe | no | no | 0 | false negative | failed-with-compile-error | bytecode-proxy; bytecode-selfdestruct |
| 29 | Bao Finance (diamond) | promote-to-Maybe | maybe | maybe | 2 | promotion hit | succeeded | bytecode-proxy; slither-reentrancy-no-eth; tx-origin |
| 30 | Parity multisig wallet (2017 first hack) | no-code edge case | no | no | 0 | no-code handled | skipped | — |
| 31 | XCarnival XNFT (EIP-1967 proxy) | stay-No | maybe | maybe | 2 | false positive | succeeded | bytecode-proxy; open-initialize; slither-reentrancy-eth; slither-reentrancy-no-eth; slither-tx-origin; tx-origin; uninitialized-implementation |
| 32 | Unizen Trade Aggregator (EIP-1967 proxy) | promote-to-Maybe | maybe | maybe | 3 | promotion hit | succeeded | bytecode-proxy; open-initialize; slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth; uninitialized-implementation |
| 33 | MonoX pool (proxy) | stay-No | maybe | maybe | 2 | false positive | succeeded | bytecode-proxy; open-initialize |
| 34 | LittleEthereumDoubler | promote-to-Maybe | no | no | 0 | false negative | failed-with-compile-error | tx-origin |
| 35 | PLN token | promote-to-Maybe | maybe | maybe | 2 | promotion hit | succeeded | slither-reentrancy-eth |
| 36 | Unverified 0x16d0 | promote-to-Maybe | no | no | 0 | false negative | failed-with-compile-error | bytecode-selfdestruct |
| 37 | Parity WalletLibrary | no-code edge case | no | no | 0 | no-code handled | skipped | — |
| 38 | Audius governance (proxy) | promote-to-Maybe | maybe | maybe | 2 | promotion hit | succeeded | bytecode-proxy; slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth; uninitialized-implementation |
| 39 | Pike Finance (proxy) | promote-to-Maybe | no | no | 0 | false negative | succeeded | bytecode-proxy; bytecode-selfdestruct; selfdestruct; tx-origin |
| 40 | DEPUSDT (proxy) | promote-to-Maybe | no | no | 0 | false negative | succeeded | bytecode-proxy; selfdestruct |
| 41 | LEVUSDC (proxy) | promote-to-Maybe | maybe | maybe | 2 | promotion hit | succeeded | bytecode-proxy; open-mint; selfdestruct |
| 42 | 88mph MPH NFT (EIP-1167 clone) | promote-to-Maybe | no | no | 0 | false negative | succeeded | bytecode-proxy |
| 43 | DAO Maker vesting (EIP-1167 clone) | promote-to-Maybe | no | no | 0 | false negative | failed-with-compile-error | bytecode-proxy |
| 44 | DODO DVM pool (EIP-1167 clone) | promote-to-Maybe | maybe | maybe | 2 | promotion hit | succeeded | bytecode-proxy; slither-reentrancy-balance; slither-reentrancy-no-eth; tx-origin |
| 45 | Nomad Replica (logic) | stay-No | no | no | 0 | No held | succeeded | — |
| 46 | Chainswap (proxy) | promote-to-Maybe | maybe | maybe | 2 | promotion hit | succeeded | bytecode-proxy; slither-controlled-delegatecall; slither-reentrancy-eth |
| 47 | AzukiDAO Bean | promote-to-Maybe | maybe | maybe | 2 | promotion hit | succeeded | unrestricted-balance-transfer |
| 48 | 0x0 Privacy DEX | promote-to-Maybe | maybe | maybe | 2 | promotion hit | succeeded | slither-arbitrary-send-eth; slither-reentrancy-eth |
| 49 | DePayRouter | promote-to-Maybe | no | no | 0 | false negative | failed-with-compile-error | — |
| 50 | Laundromat | promote-to-Maybe | maybe | maybe | 2 | promotion hit | succeeded | slither-reentrancy-eth; slither-reentrancy-no-eth |
| 51 | Lixir vault (EIP-1167 clone) | promote-to-Maybe | maybe | maybe | 2 | promotion hit | failed-with-compile-error | bytecode-proxy; unchecked-ecrecover |
| 52 | Anyswap V4 router | stay-No | maybe | maybe | 2 | false positive | succeeded | slither-arbitrary-send-erc20-permit |
| 53 | GiddyVaultV3 | stay-No | no | no | 0 | No held | failed-with-compile-error | — |
| 54 | TIME token (EIP-1167 clone, ERC-2771) | stay-No | no | no | 0 | No held | succeeded | bytecode-proxy; bytecode-selfdestruct |
| 55 | SmartMesh SMT | promote-to-Maybe | maybe | maybe | 2 | promotion hit | succeeded | unchecked-ecrecover |
| 56 | Rubixi | promote-to-Maybe | no | no | 0 | false negative | failed-with-compile-error | — |
| 57 | DynamicPyramid | promote-to-Maybe | no | no | 0 | false negative | failed-with-compile-error | — |
| 58 | Goodfellas | promote-to-Maybe | maybe | maybe | 2 | promotion hit | failed-with-compile-error | open-ownership |
| 59 | StackyGame | promote-to-Maybe | maybe | maybe | 3 | promotion hit | failed-with-compile-error | open-ownership |
| 60 | Bancor | no-code edge case | no | no | 0 | no-code handled | skipped | — |
| 61 | TempleDAO staking | promote-to-Maybe | no | no | 0 | false negative | succeeded | — |
| 62 | UERII | promote-to-Maybe | no | no | 0 | false negative | succeeded | — |
| 63 | Rabby SwapRouter | stay-No | no | no | 0 | No held | failed-with-compile-error | — |
| 64 | Auctus ACOWriter | stay-No | maybe | maybe | 2 | false positive | succeeded | unrestricted-balance-transfer |
| 65 | Sandbox LAND | stay-No | no | no | 0 | No held | succeeded | — |
| 66 | Hedgey Finance | stay-No | maybe | maybe | 2 | false positive | succeeded | slither-arbitrary-send-erc20; slither-reentrancy-balance |
| 67 | Dexible | stay-No | no | no | 0 | No held | succeeded | bytecode-proxy |
| 68 | Shezmu collateral token | promote-to-Maybe | maybe | maybe | 2 | promotion hit | succeeded | open-mint |
| 69 | Poly Network EthCrossChainManager | stay-No | no | no | 0 | No held | failed-with-compile-error | — |
| 70 | RWAVault | stay-No | no | no | 0 | No held | failed-with-compile-error | — |
| 71 | Thetanuts covered-call vault | promote-to-Maybe | maybe | maybe | 2 | promotion hit | failed-with-compile-error | unchecked-ecrecover |
| 72 | ResupplyFi pair | promote-to-Maybe | no | no | 0 | false negative | failed-with-compile-error | — |
| 73 | sBOLD vault | stay-No | no | no | 0 | No held | succeeded | — |
| 74 | Edel xStock lending | promote-to-Maybe | no | no | 0 | false negative | succeeded | — |
| 75 | AlkemiEarn (EIP-1967 proxy) | stay-No | maybe | maybe | 2 | false positive | succeeded | bytecode-proxy; bytecode-selfdestruct; slither-reentrancy-eth; slither-reentrancy-no-eth |
| 76 | MahaLend | stay-No | no | no | 0 | No held | succeeded | bytecode-selfdestruct |
| 77 | HopeLend (EIP-1967 proxy) | stay-No | no | no | 0 | No held | succeeded | bytecode-proxy |
| 78 | WiseLending | stay-No | no | no | 0 | No held | failed-with-compile-error | — |
| 79 | OnyxDAO NFTLiquidation | stay-No | maybe | maybe | 2 | false positive | succeeded | slither-controlled-delegatecall; slither-reentrancy-eth; slither-reentrancy-no-eth |
| 80 | BeautyChain BEC | stay-No | no | no | 0 | No held | succeeded | — |
| 81 | Akutar NFT | stay-No | maybe | maybe | 3 | false positive | succeeded | slither-reentrancy-eth |
| 82 | Government (ponzi) | stay-No | no | no | 0 | No held | failed-with-compile-error | — |
| 83 | TheRun (ponzi) | stay-No | no | no | 0 | No held | failed-with-compile-error | — |
| 84 | Euler | stay-No | no | no | 0 | No held | succeeded | — |
| 85 | Harvest Finance vault (proxy) | stay-No | no | no | 0 | No held | succeeded | bytecode-proxy; tx-origin |
| 86 | Curve pETH/ETH pool (Vyper) | stay-No | no | no | 0 | No held | failed-with-compile-error | — |
| 87 | Curve alETH/ETH pool (Vyper) | stay-No | no | no | 0 | No held | failed-with-compile-error | — |
| 88 | Balancer pool | stay-No | no | no | 0 | No held | succeeded | — |
| 89 | bZx iETH | stay-No | no | no | 0 | No held | succeeded | bytecode-proxy |
| 90 | Cover Protocol | stay-No | maybe | maybe | 2 | false positive | succeeded | slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth |
| 91 | Beanstalk (diamond facet) | stay-No | no | no | 0 | No held | succeeded | bytecode-proxy |
| 92 | Sturdy (proxy) | stay-No | no | no | 0 | No held | succeeded | bytecode-proxy; bytecode-selfdestruct |
| 93 | Raft | stay-No | no | no | 0 | No held | failed-with-compile-error | — |
| 94 | Prisma migrator | stay-No | no | no | 0 | No held | succeeded | — |
| 95 | WETH | stay-No | no | no | 0 | No held | succeeded | — |
| 96 | USDC (ZeppelinOS proxy) | stay-No | no | no | 0 | No held | succeeded | bytecode-proxy |
| 97 | DAI | stay-No | no | no | 0 | No held | succeeded | — |
| 98 | Uniswap V2 USDC-WETH pair | stay-No | no | no | 0 | No held | failed-with-compile-error | — |
| 99 | Uniswap V3 USDC-WETH 0.05% pool | stay-No | no | no | 0 | No held | succeeded | slither-reentrancy-no-eth |
| 100 | LINK | stay-No | no | no | 0 | No held | succeeded | bytecode-selfdestruct |
