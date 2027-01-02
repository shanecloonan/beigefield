# Beigefield /bugbounty 100-contract test, set 1 run 8

- **Code under test:** current production `main` at 84e60d9, which includes the bytecode drain-surface rules from #273 and the later unlocked-rule gates in #274 and #275.
- **Deployment:** dpl_7ZMahfJismGiLypXaKVQEt7JLNvx (production, READY), commit 84e60d980629b96f4659c359511ca80b69b33e69.
- **Run time:** 2027-01-02 about 3:02 AM UTC. POST https://beigefield.vercel.app/api/bugbounty, same 100 set 1 addresses, concurrency 3.
- Diffs are against set 1 run 7 (1ec8e35). Set 1 had not been rerun after the bytecode-rule PRs.

## Metrics

| Metric | Run 7 | Run 8 |
|---|---:|---:|
| Successful scans | 100/100 | 100/100 |
| Expected promotions that reached Maybe | 29/56 (51.8%) | 30/56 (53.6%) |
| Expected No that stayed No | 32/41 (78.0%) | 31/41 (75.6%) |
| False positives | 9 | 10 |
| False negatives | 27 | 26 |
| No-code edge cases handled | 3/3 | 3/3 |
| Errors / request timeouts | 0 | 0 |
| Total wall time | 308.8 s | 323.3 s |
| Median scan | 8.31 s | 8.22 s |
| Mean scan | 9.19 s | 9.68 s |
| Max scan | 29.81 s | 32.06 s |

One expected promotion moved from No to Maybe: Leverage SIR, on `bytecode-unlocked-call-store`. One expected stay-No moved from No to Maybe: Harvest Finance vault, on `bytecode-guarded-origin-call-store`.

## Key targets and controls

| Contract | Expected | Run 7 | Run 8 | Known-safe | Findings |
|---|---|---|---|---|---|
| LendfMe | promote-to-Maybe | maybe (2) | maybe (2) | False | slither-reentrancy-no-eth; bytecode-unlocked-call-store |
| Rari Capital ETH pool | promote-to-Maybe | maybe (3) | maybe (3) | False | tx-origin; slither-reentrancy-eth; bytecode-guarded-origin-call-store |
| WETH | stay-No | no (0) | no (0) | True | — |
| USDC (ZeppelinOS proxy) | stay-No | no (0) | no (0) | True | bytecode-proxy |
| DAI | stay-No | no (0) | no (0) | True | — |
| Uniswap V2 USDC-WETH pair | stay-No | no (0) | no (0) | True | tool-error |
| Uniswap V3 USDC-WETH 0.05% pool | stay-No | no (0) | no (0) | True | slither-reentrancy-no-eth |
| LINK | stay-No | no (0) | no (0) | True | bytecode-selfdestruct |

- LendfMe stayed Maybe and now also records `bytecode-unlocked-call-store`.
- Rari Capital ETH pool stayed Maybe and now also records `bytecode-guarded-origin-call-store`.
- The six set 1 blue-chip controls stayed No and known-safe. Neither new bytecode rule fired on them.

## New bytecode rules

| Contract | Expected | Run 8 | Rule | Class |
|---|---|---|---|---|
| SpankChain LedgerChannel | promote-to-Maybe | maybe (2) | bytecode-unlocked-call-store | promotion hit |
| LendfMe | promote-to-Maybe | maybe (2) | bytecode-unlocked-call-store | promotion hit |
| Rari Capital ETH pool | promote-to-Maybe | maybe (3) | bytecode-guarded-origin-call-store | promotion hit |
| Leverage SIR | promote-to-Maybe | maybe (2) | bytecode-unlocked-call-store | promotion hit |
| XCarnival XNFT (EIP-1967 proxy) | stay-No | maybe (2) | bytecode-guarded-origin-call-store | false positive |
| DODO DVM pool (EIP-1167 clone) | promote-to-Maybe | maybe (2) | bytecode-guarded-origin-call-store | promotion hit |
| Harvest Finance vault (proxy) | stay-No | maybe (2) | bytecode-guarded-origin-call-store | false positive |

## Changes against run 7

Only verdict, heat, or non-diagnostic finding changes are listed. `tool-error` is omitted here because run 7 stored those notes as diagnostics.

| Contract | Expected | Run 7 | Run 8 | Class | Added findings | Removed findings |
|---|---|---|---|---|---|---|
| SpankChain LedgerChannel | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | bytecode-unlocked-call-store | — |
| LendfMe | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | bytecode-unlocked-call-store | — |
| Rari Capital ETH pool | promote-to-Maybe | maybe (3) | maybe (3) | promotion hit | bytecode-guarded-origin-call-store | — |
| Leverage SIR | promote-to-Maybe | no (0) | maybe (2) | promotion hit | bytecode-unlocked-call-store | — |
| XCarnival XNFT (EIP-1967 proxy) | stay-No | maybe (2) | maybe (2) | false positive | bytecode-guarded-origin-call-store | — |
| DODO DVM pool (EIP-1167 clone) | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | bytecode-guarded-origin-call-store | — |
| Harvest Finance vault (proxy) | stay-No | no (0) | maybe (2) | false positive | bytecode-guarded-origin-call-store | — |

## Reentrancy targets

| Contract | Expected | Run 7 | Run 8 | Class | Findings |
|---|---|---|---|---|---|
| The DAO | promote-to-Maybe | maybe (3) | maybe (3) | promotion hit | proxy-implementation-missing; tool-error |
| SpankChain LedgerChannel | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | slither-reentrancy-eth; slither-reentrancy-no-eth; slither-arbitrary-send-eth; unchecked-ecrecover; bytecode-unlocked-call-store |
| LendfMe | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | slither-reentrancy-no-eth; bytecode-unlocked-call-store |
| Cream Finance AMP (ERC-777) | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | slither-arbitrary-send-erc20; slither-reentrancy-no-eth |
| Rari Capital ETH pool | promote-to-Maybe | maybe (3) | maybe (3) | promotion hit | tx-origin; slither-reentrancy-eth; bytecode-guarded-origin-call-store |
| Visor Finance RewardsHypervisor | promote-to-Maybe | no (0) | no (0) | false negative | — |
| Bacon Protocol bHOME (EIP-1967 proxy) | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | slither-reentrancy-no-eth; bytecode-proxy |
| Revest Finance | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | slither-reentrancy-eth |
| Jaypeggers (JAY) | promote-to-Maybe | no (0) | no (0) | false negative | — |
| N00d token | promote-to-Maybe | no (0) | no (0) | false negative | — |
| Orion Protocol (EIP-1967 proxy) | promote-to-Maybe | maybe (3) | maybe (3) | promotion hit | bytecode-selfdestruct; uninitialized-implementation; bytecode-proxy; open-initialize; tool-error |
| Unicly uJENNY | promote-to-Maybe | maybe (2) | maybe (2) | promotion hit | slither-reentrancy-no-eth |
| NFTTrader | promote-to-Maybe | maybe (3) | maybe (3) | promotion hit | slither-reentrancy-eth; slither-reentrancy-no-eth; slither-arbitrary-send-erc20 |
| GoodDollar staking (EIP-1967 proxy) | promote-to-Maybe | no (0) | no (0) | false negative | tx-origin; bytecode-proxy |
| Sense Finance stETH price feed (EIP-1967 proxy) | promote-to-Maybe | no (0) | no (0) | false negative | bytecode-proxy; tool-error |
| EtherFi AtomicQueue | promote-to-Maybe | no (0) | no (0) | false negative | tool-error |
| KingOfTheEtherThrone | stay-No | no (0) | no (0) | No held | tool-error |
| Uniswap V1 ETH-imBTC pool | promote-to-Maybe | no (0) | no (0) | false negative | bytecode-proxy; tool-error |
| Curve pETH/ETH pool (Vyper) | stay-No | no (0) | no (0) | No held | tool-error |
| Curve alETH/ETH pool (Vyper) | stay-No | no (0) | no (0) | No held | tool-error |
| Sturdy (proxy) | stay-No | no (0) | no (0) | No held | bytecode-selfdestruct; bytecode-proxy; tool-error |

## False positives

Run 8 false positives: XCarnival XNFT (EIP-1967 proxy), MonoX pool (proxy), Anyswap V4 router, Auctus ACOWriter, Hedgey Finance, AlkemiEarn (EIP-1967 proxy), OnyxDAO NFTLiquidation, Akutar NFT, Harvest Finance vault (proxy), Cover Protocol.

Harvest Finance vault is the only new false positive versus run 7. It stayed No in run 7 even though `tx-origin` was recorded, because source-level `tx-origin` does not promote. Run 8 promotes it on `bytecode-guarded-origin-call-store`.

## Remaining problems

- 26 expected promotions still stay No.
- 10 false positives remain.
- `bytecode-guarded-origin-call-store` also fired on XCarnival, DODO DVM, and Harvest Finance. XCarnival and DODO were already Maybe in run 7.
- Deep engines were not part of this scan path.

## All 100 contracts

| # | Contract | Expected | Run 7 | Run 8 | Heat | Class | Findings |
|---|---|---|---|---|---|---|---|
| 1 | The DAO | promote-to-Maybe | maybe | maybe | 3 | promotion hit | proxy-implementation-missing; tool-error |
| 2 | SpankChain LedgerChannel | promote-to-Maybe | maybe | maybe | 2 | promotion hit | slither-reentrancy-eth; slither-reentrancy-no-eth; slither-arbitrary-send-eth; unchecked-ecrecover; bytecode-unlocked-call-store |
| 3 | LendfMe | promote-to-Maybe | maybe | maybe | 2 | promotion hit | slither-reentrancy-no-eth; bytecode-unlocked-call-store |
| 4 | Cream Finance AMP (ERC-777) | promote-to-Maybe | maybe | maybe | 2 | promotion hit | slither-arbitrary-send-erc20; slither-reentrancy-no-eth |
| 5 | Rari Capital ETH pool | promote-to-Maybe | maybe | maybe | 3 | promotion hit | tx-origin; slither-reentrancy-eth; bytecode-guarded-origin-call-store |
| 6 | Visor Finance RewardsHypervisor | promote-to-Maybe | no | no | 0 | false negative | — |
| 7 | Bacon Protocol bHOME (EIP-1967 proxy) | promote-to-Maybe | maybe | maybe | 2 | promotion hit | slither-reentrancy-no-eth; bytecode-proxy |
| 8 | Revest Finance | promote-to-Maybe | maybe | maybe | 2 | promotion hit | slither-reentrancy-eth |
| 9 | Jaypeggers (JAY) | promote-to-Maybe | no | no | 0 | false negative | — |
| 10 | N00d token | promote-to-Maybe | no | no | 0 | false negative | — |
| 11 | Orion Protocol (EIP-1967 proxy) | promote-to-Maybe | maybe | maybe | 3 | promotion hit | bytecode-selfdestruct; uninitialized-implementation; bytecode-proxy; open-initialize; tool-error |
| 12 | Unicly uJENNY | promote-to-Maybe | maybe | maybe | 2 | promotion hit | slither-reentrancy-no-eth |
| 13 | NFTTrader | promote-to-Maybe | maybe | maybe | 3 | promotion hit | slither-reentrancy-eth; slither-reentrancy-no-eth; slither-arbitrary-send-erc20 |
| 14 | GoodDollar staking (EIP-1967 proxy) | promote-to-Maybe | no | no | 0 | false negative | tx-origin; bytecode-proxy |
| 15 | Sense Finance stETH price feed (EIP-1967 proxy) | promote-to-Maybe | no | no | 0 | false negative | bytecode-proxy; tool-error |
| 16 | EtherFi AtomicQueue | promote-to-Maybe | no | no | 0 | false negative | tool-error |
| 17 | KingOfTheEtherThrone | stay-No | no | no | 0 | No held | tool-error |
| 18 | Uniswap V1 ETH-imBTC pool | promote-to-Maybe | no | no | 0 | false negative | bytecode-proxy; tool-error |
| 19 | imBTC (ERC-777) | promote-to-Maybe | no | no | 0 | false negative | bytecode-selfdestruct |
| 20 | Unverified 0xa89f | promote-to-Maybe | no | no | 0 | false negative | bytecode-selfdestruct; tx-origin; tool-error |
| 21 | Unverified proxy 0x670471 | promote-to-Maybe | maybe | maybe | 3 | promotion hit | tx-origin; uninitialized-implementation; bytecode-proxy; open-initialize; tool-error |
| 22 | Unverified 0x6883 | promote-to-Maybe | no | no | 0 | false negative | tool-error |
| 23 | Leverage SIR | promote-to-Maybe | no | maybe | 2 | promotion hit | bytecode-unlocked-call-store |
| 24 | Pickle Finance controller | promote-to-Maybe | no | no | 0 | false negative | — |
| 25 | LiFi (diamond) | promote-to-Maybe | no | no | 0 | false negative | bytecode-proxy |
| 26 | CEXISWAP (EIP-1967 proxy) | promote-to-Maybe | maybe | maybe | 2 | promotion hit | proxy-implementation-missing; tool-error |
| 27 | Unverified proxy 0x6f7a (EIP-1967) | promote-to-Maybe | maybe | maybe | 2 | promotion hit | slither-controlled-delegatecall; bytecode-proxy; tool-error |
| 28 | Reddio RedSonic vault (diamond) | promote-to-Maybe | no | no | 0 | false negative | bytecode-selfdestruct; bytecode-proxy; tool-error |
| 29 | Bao Finance (diamond) | promote-to-Maybe | maybe | maybe | 2 | promotion hit | tx-origin; slither-reentrancy-no-eth; bytecode-proxy |
| 30 | Parity multisig wallet (2017 first hack) | no-code edge case | no | no | 0 | no-code handled | — |
| 31 | XCarnival XNFT (EIP-1967 proxy) | stay-No | maybe | maybe | 2 | false positive | tx-origin; slither-reentrancy-eth; slither-reentrancy-no-eth; slither-tx-origin; bytecode-guarded-origin-call-store; uninitialized-implementation; bytecode-proxy; open-initialize |
| 32 | Unizen Trade Aggregator (EIP-1967 proxy) | promote-to-Maybe | maybe | maybe | 3 | promotion hit | slither-reentrancy-eth; slither-reentrancy-no-eth; slither-arbitrary-send-eth; uninitialized-implementation; bytecode-proxy; open-initialize |
| 33 | MonoX pool (proxy) | stay-No | maybe | maybe | 2 | false positive | bytecode-proxy; open-initialize |
| 34 | LittleEthereumDoubler | promote-to-Maybe | no | no | 0 | false negative | tx-origin; tool-error |
| 35 | PLN token | promote-to-Maybe | maybe | maybe | 2 | promotion hit | slither-reentrancy-eth |
| 36 | Unverified 0x16d0 | promote-to-Maybe | no | no | 0 | false negative | bytecode-selfdestruct; tool-error |
| 37 | Parity WalletLibrary | no-code edge case | no | no | 0 | no-code handled | — |
| 38 | Audius governance (proxy) | promote-to-Maybe | maybe | maybe | 2 | promotion hit | slither-reentrancy-no-eth; slither-reentrancy-eth; slither-arbitrary-send-eth; uninitialized-implementation; bytecode-proxy |
| 39 | Pike Finance (proxy) | promote-to-Maybe | no | no | 0 | false negative | bytecode-selfdestruct; tx-origin; selfdestruct; bytecode-proxy; tool-error |
| 40 | DEPUSDT (proxy) | promote-to-Maybe | no | no | 0 | false negative | selfdestruct; bytecode-proxy |
| 41 | LEVUSDC (proxy) | promote-to-Maybe | maybe | maybe | 2 | promotion hit | selfdestruct; bytecode-proxy; open-mint |
| 42 | 88mph MPH NFT (EIP-1167 clone) | promote-to-Maybe | no | no | 0 | false negative | bytecode-proxy; tool-error |
| 43 | DAO Maker vesting (EIP-1167 clone) | promote-to-Maybe | no | no | 0 | false negative | bytecode-proxy; tool-error |
| 44 | DODO DVM pool (EIP-1167 clone) | promote-to-Maybe | maybe | maybe | 2 | promotion hit | bytecode-proxy; tx-origin; slither-reentrancy-balance; slither-reentrancy-no-eth; bytecode-guarded-origin-call-store; tool-error |
| 45 | Nomad Replica (logic) | stay-No | no | no | 0 | No held | — |
| 46 | Chainswap (proxy) | promote-to-Maybe | maybe | maybe | 2 | promotion hit | slither-controlled-delegatecall; slither-reentrancy-eth; bytecode-proxy |
| 47 | AzukiDAO Bean | promote-to-Maybe | maybe | maybe | 2 | promotion hit | unrestricted-balance-transfer |
| 48 | 0x0 Privacy DEX | promote-to-Maybe | maybe | maybe | 2 | promotion hit | slither-arbitrary-send-eth; slither-reentrancy-eth |
| 49 | DePayRouter | promote-to-Maybe | no | no | 0 | false negative | tool-error |
| 50 | Laundromat | promote-to-Maybe | maybe | maybe | 2 | promotion hit | slither-reentrancy-eth; slither-reentrancy-no-eth |
| 51 | Lixir vault (EIP-1167 clone) | promote-to-Maybe | maybe | maybe | 2 | promotion hit | bytecode-proxy; unchecked-ecrecover; tool-error |
| 52 | Anyswap V4 router | stay-No | maybe | maybe | 2 | false positive | slither-arbitrary-send-erc20-permit |
| 53 | GiddyVaultV3 | stay-No | no | no | 0 | No held | tool-error |
| 54 | TIME token (EIP-1167 clone, ERC-2771) | stay-No | no | no | 0 | No held | bytecode-proxy; bytecode-selfdestruct; tool-error |
| 55 | SmartMesh SMT | promote-to-Maybe | maybe | maybe | 2 | promotion hit | unchecked-ecrecover |
| 56 | Rubixi | promote-to-Maybe | no | no | 0 | false negative | tool-error |
| 57 | DynamicPyramid | promote-to-Maybe | no | no | 0 | false negative | tool-error |
| 58 | Goodfellas | promote-to-Maybe | maybe | maybe | 2 | promotion hit | open-ownership; tool-error |
| 59 | StackyGame | promote-to-Maybe | maybe | maybe | 3 | promotion hit | open-ownership; tool-error |
| 60 | Bancor | no-code edge case | no | no | 0 | no-code handled | — |
| 61 | TempleDAO staking | promote-to-Maybe | no | no | 0 | false negative | — |
| 62 | UERII | promote-to-Maybe | no | no | 0 | false negative | — |
| 63 | Rabby SwapRouter | stay-No | no | no | 0 | No held | tool-error |
| 64 | Auctus ACOWriter | stay-No | maybe | maybe | 2 | false positive | unrestricted-balance-transfer |
| 65 | Sandbox LAND | stay-No | no | no | 0 | No held | — |
| 66 | Hedgey Finance | stay-No | maybe | maybe | 2 | false positive | slither-reentrancy-balance; slither-arbitrary-send-erc20 |
| 67 | Dexible | stay-No | no | no | 0 | No held | bytecode-proxy |
| 68 | Shezmu collateral token | promote-to-Maybe | maybe | maybe | 2 | promotion hit | open-mint |
| 69 | Poly Network EthCrossChainManager | stay-No | no | no | 0 | No held | tool-error |
| 70 | RWAVault | stay-No | no | no | 0 | No held | tool-error |
| 71 | Thetanuts covered-call vault | promote-to-Maybe | maybe | maybe | 2 | promotion hit | unchecked-ecrecover; tool-error |
| 72 | ResupplyFi pair | promote-to-Maybe | no | no | 0 | false negative | tool-error |
| 73 | sBOLD vault | stay-No | no | no | 0 | No held | — |
| 74 | Edel xStock lending | promote-to-Maybe | no | no | 0 | false negative | — |
| 75 | AlkemiEarn (EIP-1967 proxy) | stay-No | maybe | maybe | 2 | false positive | slither-reentrancy-eth; slither-reentrancy-no-eth; bytecode-selfdestruct; bytecode-proxy |
| 76 | MahaLend | stay-No | no | no | 0 | No held | bytecode-selfdestruct |
| 77 | HopeLend (EIP-1967 proxy) | stay-No | no | no | 0 | No held | bytecode-proxy |
| 78 | WiseLending | stay-No | no | no | 0 | No held | tool-error |
| 79 | OnyxDAO NFTLiquidation | stay-No | maybe | maybe | 2 | false positive | slither-reentrancy-eth; slither-reentrancy-no-eth; slither-controlled-delegatecall |
| 80 | BeautyChain BEC | stay-No | no | no | 0 | No held | — |
| 81 | Akutar NFT | stay-No | maybe | maybe | 3 | false positive | slither-reentrancy-eth |
| 82 | Government (ponzi) | stay-No | no | no | 0 | No held | tool-error |
| 83 | TheRun (ponzi) | stay-No | no | no | 0 | No held | tool-error |
| 84 | Euler | stay-No | no | no | 0 | No held | — |
| 85 | Harvest Finance vault (proxy) | stay-No | no | maybe | 2 | false positive | tx-origin; bytecode-guarded-origin-call-store; bytecode-proxy |
| 86 | Curve pETH/ETH pool (Vyper) | stay-No | no | no | 0 | No held | tool-error |
| 87 | Curve alETH/ETH pool (Vyper) | stay-No | no | no | 0 | No held | tool-error |
| 88 | Balancer pool | stay-No | no | no | 0 | No held | — |
| 89 | bZx iETH | stay-No | no | no | 0 | No held | bytecode-proxy |
| 90 | Cover Protocol | stay-No | maybe | maybe | 2 | false positive | slither-arbitrary-send-eth; slither-reentrancy-eth; slither-reentrancy-no-eth |
| 91 | Beanstalk (diamond facet) | stay-No | no | no | 0 | No held | bytecode-proxy |
| 92 | Sturdy (proxy) | stay-No | no | no | 0 | No held | bytecode-selfdestruct; bytecode-proxy; tool-error |
| 93 | Raft | stay-No | no | no | 0 | No held | tool-error |
| 94 | Prisma migrator | stay-No | no | no | 0 | No held | — |
| 95 | WETH | stay-No | no | no | 0 | No held | — |
| 96 | USDC (ZeppelinOS proxy) | stay-No | no | no | 0 | No held | bytecode-proxy |
| 97 | DAI | stay-No | no | no | 0 | No held | — |
| 98 | Uniswap V2 USDC-WETH pair | stay-No | no | no | 0 | No held | tool-error |
| 99 | Uniswap V3 USDC-WETH 0.05% pool | stay-No | no | no | 0 | No held | slither-reentrancy-no-eth |
| 100 | LINK | stay-No | no | no | 0 | No held | bytecode-selfdestruct |

