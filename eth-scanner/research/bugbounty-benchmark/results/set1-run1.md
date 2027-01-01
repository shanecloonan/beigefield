# Beigefield `/bugbounty` 100-Contract Test Results

- **Endpoint:** `POST https://beigefield.vercel.app/api/bugbounty`
- **Deployment:** `dpl_HopcNXwGbN8S1TkkkDHEMdH4s8Pe` (`beigefield-hn5c0531u-filedisplay.vercel.app`, Production, Ready)
- **Commit:** `1bb2d6838ca049f6ef106396ab20430ff5e8fc86` (PR #267: Rescore Bug Bounty scans from Slither, EVMole, and decompiled bytecode)
- **Input CSV:** `/workspace/bugbounty-test-contracts.csv` (100 Ethereum mainnet contracts)
- **Run Date:** 2026-12-31 (UTC-6) · Total wall time: 111.9s (concurrency 3) · Median scan: 3347ms · Max: 6122ms

## Summary Counts

| Metric | Count | Notes |
|---|---:|---|
| Total scanned | 100 | 0 HTTP/timeout errors |
| Promoted to Maybe as expected | 14 / 56 (25.0%) | 11 exact signal match, 3 partial (promoted via a different signal than predicted) |
| Stayed No as expected | 36 / 41 (87.8%) | Includes 4/6 controls (WETH, USDC, DAI, LINK) |
| False negatives (expected Maybe, got No) | 42 | Mostly Slither reentrancy / ERC-4626 / ERC-777 / constructor bugs |
| False positives (expected No, got Maybe) | 5 | Includes 2 controls: Uniswap V2 & V3 USDC-WETH pools (`unchecked-flash-callback`) |
| No-code edge cases handled cleanly | 3 / 3 | All 3 self-destructed contracts returned `no`, heat 0 |
| Errors / timeouts | 0 | None |

## Key Systemic Findings

1. **Zero Slither & Heimdall detections fired on Vercel production.** None of the 100 scans produced a Slither finding (`reentrancy-eth`, `reentrancy-balance`, `controlled-delegatecall`, `delegatecall-loop`, or Slither `tx-origin`), and all 4 blend fuzz/symbolic engines (`ityfuzz`, `halmos`, `medusa`, `echidna`) were `skipped` (`no verified source — compile not attempted`). Median scan time was 3.3s — consistent with Slither/Heimdall CLI binaries not being available in the Vercel Node.js serverless runtime (failing fast to `[]`), leaving only RPC live probes, Sourcify/source regex checks, and raw bytecode checks active.
2. **2 of 6 blue-chip controls false-positived.** Both **Uniswap V2 USDC-WETH pair** and **Uniswap V3 USDC-WETH 0.05% pool** were promoted to `maybe` (heat 2) on `unchecked-flash-callback` because they are not in the `known_safe` curated list and emit/contain flash-callback selectors (`uniswapV2Call` / `uniswapV3SwapCallback`). WETH, USDC, DAI, and LINK stayed `no` via `known_safe`.
3. **What actually worked well:** Live RPC probes and proxy/bytecode checks worked reliably — catching `open-ownership` (Goodfellas, StackyGame), `open-mint` (Shezmu, LEVUSDC), `uninitialized-implementation` / `open-initialize` (Audius, Orion, Unizen, Unverified proxy 0x670471), `proxy-implementation-missing` (CEXISWAP), `unchecked-ecrecover` (SmartMesh SMT, SpankChain), `selfdestruct` (DEPUSDT, LEVUSDC), and `unrestricted-balance-transfer` (AzukiDAO Bean, Auctus ACOWriter).
4. **Partial matches (promoted for unexpected reasons):**
   - **The DAO** promoted to `maybe` (heat 3) on `proxy-implementation-missing`, not reentrancy.
   - **SpankChain LedgerChannel** promoted to `maybe` (heat 2) on `unchecked-ecrecover`, not reentrancy.
   - **AzukiDAO Bean** promoted to `maybe` (heat 2) on `unrestricted-balance-transfer`, not `unchecked-ecrecover`.
5. **Non-promoting evidence findings:** `bytecode-proxy` (31 contracts), `bytecode-selfdestruct` (11), and `tx-origin` (6) appeared in `findings` as evidence without promoting on their own unless paired with a promoting core rule.

## Mismatches & Partial Matches (50 rows)

| # | Name | Address | Expected | Actual | Heat | Match | Notes / Signals |
|---:|---|---|---|---|---:|---|---|
| 1 | The DAO | `0xbb9bc244d798123fde783fcc1c72d3bb8c189413` | promote-to-Maybe | maybe | 3 | partial | core_promote=[proxy-implementation-missing] \| The proxy implementation slot points at an address with no code. |
| 2 | SpankChain LedgerChannel | `0xf91546835f756da0c10cfa0cda95b15577b84aa7` | promote-to-Maybe | maybe | 2 | partial | core_promote=[unchecked-ecrecover] \| ecrecover is used without rejecting the zero address. |
| 3 | LendfMe | `0x0eEe3E3828A45f7601D5F54bF49bB01d1A9dF5ea` | promote-to-Maybe | no | 0 | no | evidence only · heat 0 |
| 4 | Cream Finance AMP (ERC-777) | `0xfF20817765cB7f73d4bde2e66e067E58D11095C2` | promote-to-Maybe | no | 0 | no | evidence only · heat 0 |
| 5 | Rari Capital ETH pool | `0x67B66C99D3Eb37Fa76Aa3Ed1ff33E8e39F0b9c7A` | promote-to-Maybe | no | 0 | no | evidence=[tx-origin] \| Source uses tx.origin. |
| 6 | Visor Finance RewardsHypervisor | `0xC9f27A50f82571C1C8423A42970613b8dBDA14ef` | promote-to-Maybe | no | 0 | no | evidence only · heat 0 |
| 7 | Bacon Protocol bHOME (EIP-1967 proxy) | `0xb8919522331C59f5C16bDfAA6A121a6E03A91F62` | promote-to-Maybe | no | 0 | no | evidence=[bytecode-proxy] \| EVMole found a proxy implementation source in runtime bytecode. |
| 8 | Revest Finance | `0x2320A28f52334d62622cc2EaFa15DE55F9987eD9` | promote-to-Maybe | no | 0 | no | evidence only · heat 0 |
| 9 | Jaypeggers (JAY) | `0xf2919d1d80aff2940274014bef534f7791906ff2` | promote-to-Maybe | no | 0 | no | evidence only · heat 0 |
| 10 | N00d token | `0x2321537fd8EF4644BacDCEec54E5F35bf44311fA` | promote-to-Maybe | no | 0 | no | evidence only · heat 0 |
| 12 | Unicly uJENNY | `0xd3c41c85be295607e8ea5c58487ec5894300ee67` | promote-to-Maybe | no | 0 | no | evidence only · heat 0 |
| 13 | NFTTrader | `0xc310e760778ecbca4c65b6c559874757a4c4ece0` | promote-to-Maybe | no | 0 | no | evidence only · heat 0 |
| 14 | GoodDollar staking (EIP-1967 proxy) | `0x0c6c80d2061afa35e160f3799411d83bdeea0a5a` | promote-to-Maybe | no | 0 | no | evidence=[tx-origin, bytecode-proxy] \| Source uses tx.origin. |
| 15 | Sense Finance stETH price feed (EIP-1967 proxy) | `0xab55bf4dfbf469ebfe082b7872557d1f87692fe6` | promote-to-Maybe | no | 0 | no | evidence=[bytecode-proxy] \| EVMole found a proxy implementation source in runtime bytecode. |
| 16 | EtherFi AtomicQueue | `0xD45884B592E316eB816199615A95C182F75dea07` | promote-to-Maybe | no | 0 | no | evidence only · heat 0 |
| 18 | Uniswap V1 ETH-imBTC pool | `0xFFcf45b540e6C9F094Ae656D2e34aD11cdfdb187` | promote-to-Maybe | no | 0 | no | evidence=[bytecode-proxy] \| EVMole found a proxy implementation source in runtime bytecode. |
| 19 | imBTC (ERC-777) | `0x3212b29E33587A00FB1C83346f5dBFA69A458923` | promote-to-Maybe | no | 0 | no | evidence=[bytecode-selfdestruct] \| Runtime bytecode can execute SELFDESTRUCT. |
| 20 | Unverified 0xa89f | `0xb3094734fe249a7b0110dc12d66f6c404ada28cb` | promote-to-Maybe | no | 0 | no | evidence=[bytecode-selfdestruct] \| Runtime bytecode can execute SELFDESTRUCT. |
| 22 | Unverified 0x6883 | `0x6883Fe4D2EE50941b80b41b8F7F9BF2561D844Cc` | promote-to-Maybe | no | 0 | no | evidence only · heat 0 |
| 23 | Leverage SIR | `0xb91ae2c8365fd45030aba84a4666c4db074e53e7` | promote-to-Maybe | no | 0 | no | evidence only · heat 0 |
| 24 | Pickle Finance controller | `0x6847259b2B3A4c17e7c43C54409810aF48bA5210` | promote-to-Maybe | no | 0 | no | evidence only · heat 0 |
| 25 | LiFi (diamond) | `0x5A9Fd7c39a6C488E715437D7b1f3C823d5596eD1` | promote-to-Maybe | no | 0 | no | evidence=[bytecode-proxy] \| EVMole found a proxy implementation source in runtime bytecode. |
| 27 | Unverified proxy 0x6f7a (EIP-1967) | `0x6f7a14bd931554683ED15Dc92e25D046eD68EA68` | promote-to-Maybe | no | 0 | no | evidence=[bytecode-proxy] \| EVMole found a proxy implementation source in runtime bytecode. |
| 28 | Reddio RedSonic vault (diamond) | `0x4315990D9eeAFFdFAfD49958b4851F203FA1126f` | promote-to-Maybe | no | 0 | no | evidence=[bytecode-selfdestruct, bytecode-proxy] \| Runtime bytecode can execute SELFDESTRUCT. |
| 29 | Bao Finance (diamond) | `0xb0f8fe96b4880adbdede0ddf446bd1e7ef122c4e` | promote-to-Maybe | no | 0 | no | evidence=[tx-origin, bytecode-proxy] \| Source uses tx.origin. |
| 31 | XCarnival XNFT (EIP-1967 proxy) | `0xb14B3b9682990ccC16F52eB04146C3ceAB01169A` | stay-No | maybe | 2 | no | core_promote=[tx-origin, uninitialized-implementation, bytecode-proxy, open-initialize] \| Source uses tx.origin. |
| 33 | MonoX pool (proxy) | `0x59653E37F8c491C3Be36e5DD4D503Ca32B5ab2f4` | stay-No | maybe | 2 | no | core_promote=[bytecode-proxy, open-initialize] \| EVMole found a proxy implementation source in runtime bytecode. |
| 34 | LittleEthereumDoubler | `0x83651a62b632c261442f396ad7202fe2a4995e3a` | promote-to-Maybe | no | 0 | no | evidence only · heat 0 |
| 35 | PLN token | `0xe0c218e1633a5c76d57ff4f11149f07bfff16aea` | promote-to-Maybe | no | 0 | no | evidence only · heat 0 |
| 36 | Unverified 0x16d0 | `0x16d0dc96c1bdf283ce1ff10e01924ac76b06c95c` | promote-to-Maybe | no | 0 | no | evidence=[bytecode-selfdestruct] \| Runtime bytecode can execute SELFDESTRUCT. |
| 39 | Pike Finance (proxy) | `0xfc7599cffea9de127a9f9c748ccb451a34d2f063` | promote-to-Maybe | no | 0 | no | evidence=[bytecode-selfdestruct, bytecode-proxy] \| Runtime bytecode can execute SELFDESTRUCT. |
| 42 | 88mph MPH NFT (EIP-1167 clone) | `0xF0b7DE03134857391d8D43Ed48e20EDF21461097` | promote-to-Maybe | no | 0 | no | evidence=[bytecode-proxy] \| EVMole found a proxy implementation source in runtime bytecode. |
| 43 | DAO Maker vesting (EIP-1167 clone) | `0x2FD602Ed1F8cb6DEaBA9BEDd560ffE772eb85940` | promote-to-Maybe | no | 0 | no | evidence=[bytecode-proxy] \| EVMole found a proxy implementation source in runtime bytecode. |
| 44 | DODO DVM pool (EIP-1167 clone) | `0x051EBD717311350f1684f89335bed4ABd083a2b6` | promote-to-Maybe | no | 0 | no | evidence=[bytecode-proxy, tx-origin] \| EVMole found a proxy implementation source in runtime bytecode. |
| 46 | Chainswap (proxy) | `0x7fe68FC06e1A870DcbeE0acAe8720396DC12FC86` | promote-to-Maybe | no | 0 | no | evidence=[bytecode-proxy] \| EVMole found a proxy implementation source in runtime bytecode. |
| 47 | AzukiDAO Bean | `0x8189afbe7b0e81dae735ef027cd31371b3974feb` | promote-to-Maybe | maybe | 2 | partial | core_promote=[unrestricted-balance-transfer] \| A caller can transfer the contract balance. |
| 48 | 0x0 Privacy DEX | `0x29d2bcf0d70f95ce16697e645e2b76d218d66109` | promote-to-Maybe | no | 0 | no | evidence only · heat 0 |
| 49 | DePayRouter | `0xae60ac8e69414c2dc362d0e6a03af643d1d85b92` | promote-to-Maybe | no | 0 | no | evidence only · heat 0 |
| 50 | Laundromat | `0x934cbbe5377358e6712b5f041d90313d935c501c` | promote-to-Maybe | no | 0 | no | evidence only · heat 0 |
| 51 | Lixir vault (EIP-1167 clone) | `0xfD4c9a491DD777b8b3e13659e9E379252eC78390` | promote-to-Maybe | no | 0 | no | evidence=[bytecode-proxy] \| EVMole found a proxy implementation source in runtime bytecode. |
| 56 | Rubixi | `0xe82719202e5965Cf5D9B6673B7503a3b92DE20be` | promote-to-Maybe | no | 0 | no | evidence only · heat 0 |
| 57 | DynamicPyramid | `0xa9e4e3b1da2462752aea980698c335e70e9ab26c` | promote-to-Maybe | no | 0 | no | evidence only · heat 0 |
| 61 | TempleDAO staking | `0xd2869042e12a3506100af1d192b5b04d65137941` | promote-to-Maybe | no | 0 | no | evidence only · heat 0 |
| 62 | UERII | `0x418c24191ae947a78c99fdc0e45a1f96afb254be` | promote-to-Maybe | no | 0 | no | evidence only · heat 0 |
| 64 | Auctus ACOWriter | `0xE7597F774fD0a15A617894dc39d45A28B97AFa4f` | stay-No | maybe | 2 | no | core_promote=[unrestricted-balance-transfer] \| A caller can transfer the contract balance. |
| 71 | Thetanuts covered-call vault | `0x80b8eeb34a2ba5dd90c61e02a12ea30515dca6f5` | promote-to-Maybe | no | 0 | no | evidence only · heat 0 |
| 72 | ResupplyFi pair | `0x6e90c85a495d54c6d7E1f3400FEF1f6e59f86bd6` | promote-to-Maybe | no | 0 | no | evidence only · heat 0 |
| 74 | Edel xStock lending | `0xBd497eE429D9D3E46446339286271b3714a83B29` | promote-to-Maybe | no | 0 | no | evidence only · heat 0 |
| 98 | Uniswap V2 USDC-WETH pair | `0xB4e16d0168e52d35CaCD2c6185b44281Ec28C9Dc` | stay-No | maybe | 2 | no | core_promote=[unchecked-flash-callback] \| uniswapV2Call does not check msg.sender. |
| 99 | Uniswap V3 USDC-WETH 0.05% pool | `0x88e6A0c2dDD26FEEb64F039a2c41296FcB3f5640` | stay-No | maybe | 2 | no | core_promote=[unchecked-flash-callback] \| uniswapV3FlashCallback does not check msg.sender. |

## Full Results (All 100 Contracts)

| # | Name | Address | Bug Class | Expected | Actual | Heat | Match | Notes / Signals | Duration (ms) |
|---:|---|---|---|---|---|---:|---|---|---:|
| 1 | The DAO | `0xbb9bc244d798123fde783fcc1c72d3bb8c189413` | Reentrancy (ETH sent before balance update), 2016 | promote-to-Maybe | maybe | 3 | partial | core_promote=[proxy-implementation-missing] \| The proxy implementation slot points at an address with no code. | 3860 |
| 2 | SpankChain LedgerChannel | `0xf91546835f756da0c10cfa0cda95b15577b84aa7` | Reentrancy via malicious ERC-20 callback into LCOpenTimeout | promote-to-Maybe | maybe | 2 | partial | core_promote=[unchecked-ecrecover] \| ecrecover is used without rejecting the zero address. | 3725 |
| 3 | LendfMe | `0x0eEe3E3828A45f7601D5F54bF49bB01d1A9dF5ea` | ERC-777 reentrancy (imBTC tokensToSend hook) | promote-to-Maybe | no | 0 | no | evidence only · heat 0 | 4927 |
| 4 | Cream Finance AMP (ERC-777) | `0xfF20817765cB7f73d4bde2e66e067E58D11095C2` | ERC-777 token whose hooks enabled the Cream reentrancy | promote-to-Maybe | no | 0 | no | evidence only · heat 0 | 4205 |
| 5 | Rari Capital ETH pool | `0x67B66C99D3Eb37Fa76Aa3Ed1ff33E8e39F0b9c7A` | Cross-contract reentrancy (2021) | promote-to-Maybe | no | 0 | no | evidence=[tx-origin] \| Source uses tx.origin. | 3850 |
| 6 | Visor Finance RewardsHypervisor | `0xC9f27A50f82571C1C8423A42970613b8dBDA14ef` | Reentrancy via fake vault owner() callback | promote-to-Maybe | no | 0 | no | evidence only · heat 0 | 3801 |
| 7 | Bacon Protocol bHOME (EIP-1967 proxy) | `0xb8919522331C59f5C16bDfAA6A121a6E03A91F62` | Reentrancy (2022) | promote-to-Maybe | no | 0 | no | evidence=[bytecode-proxy] \| EVMole found a proxy implementation source in runtime bytecode. | 4141 |
| 8 | Revest Finance | `0x2320A28f52334d62622cc2EaFa15DE55F9987eD9` | Reentrancy via ERC-1155 callback (2022) | promote-to-Maybe | no | 0 | no | evidence only · heat 0 | 3882 |
| 9 | Jaypeggers (JAY) | `0xf2919d1d80aff2940274014bef534f7791906ff2` | Reentrancy (2022) | promote-to-Maybe | no | 0 | no | evidence only · heat 0 | 2922 |
| 10 | N00d token | `0x2321537fd8EF4644BacDCEec54E5F35bf44311fA` | ERC-777-style hook reentrancy | promote-to-Maybe | no | 0 | no | evidence only · heat 0 | 2843 |
| 11 | Orion Protocol (EIP-1967 proxy) | `0xb5599f568D3f3e6113B286d010d2BCa40A7745AA` | Reentrancy (2023) | promote-to-Maybe | maybe | 3 | yes | core_promote=[bytecode-selfdestruct, uninitialized-implementation, bytecode-proxy, open-initialize] \| Runtime bytecode can execute SELFDESTRUCT. | 3490 |
| 12 | Unicly uJENNY | `0xd3c41c85be295607e8ea5c58487ec5894300ee67` | Reentrancy to inflate PointFarm balance | promote-to-Maybe | no | 0 | no | evidence only · heat 0 | 3355 |
| 13 | NFTTrader | `0xc310e760778ecbca4c65b6c559874757a4c4ece0` | Missing reentrancy protection (2023) | promote-to-Maybe | no | 0 | no | evidence only · heat 0 | 3271 |
| 14 | GoodDollar staking (EIP-1967 proxy) | `0x0c6c80d2061afa35e160f3799411d83bdeea0a5a` | Callback reentrancy / input validation (2023) | promote-to-Maybe | no | 0 | no | evidence=[tx-origin, bytecode-proxy] \| Source uses tx.origin. | 3877 |
| 15 | Sense Finance stETH price feed (EIP-1967 proxy) | `0xab55bf4dfbf469ebfe082b7872557d1f87692fe6` | Read-only reentrancy via price feed | promote-to-Maybe | no | 0 | no | evidence=[bytecode-proxy] \| EVMole found a proxy implementation source in runtime bytecode. | 3320 |
| 16 | EtherFi AtomicQueue | `0xD45884B592E316eB816199615A95C182F75dea07` | Reentrancy in solve() (2026) | promote-to-Maybe | no | 0 | no | evidence only · heat 0 | 2255 |
| 17 | KingOfTheEtherThrone | `0x2464d1d97f8d0180cfad67bdb19bc30cca69dda0` | Unchecked send / failed payout to previous king (known weird old game) | stay-No | no | 0 | yes | evidence only · heat 0 | 3225 |
| 18 | Uniswap V1 ETH-imBTC pool | `0xFFcf45b540e6C9F094Ae656D2e34aD11cdfdb187` | Cross-contract reentrancy via ERC-777 tokensToSend | promote-to-Maybe | no | 0 | no | evidence=[bytecode-proxy] \| EVMole found a proxy implementation source in runtime bytecode. | 2707 |
| 19 | imBTC (ERC-777) | `0x3212b29E33587A00FB1C83346f5dBFA69A458923` | ERC-777 token with transfer hooks | promote-to-Maybe | no | 0 | no | evidence=[bytecode-selfdestruct] \| Runtime bytecode can execute SELFDESTRUCT. | 3456 |
| 20 | Unverified 0xa89f | `0xb3094734fe249a7b0110dc12d66f6c404ada28cb` | uniswapV3SwapCallback accepted from fake caller | promote-to-Maybe | no | 0 | no | evidence=[bytecode-selfdestruct] \| Runtime bytecode can execute SELFDESTRUCT. | 3199 |
| 21 | Unverified proxy 0x670471 | `0x6704713B32CB1B3e89B0CF7D77417807061BdEB8` | Forwarded Balancer receiveFlashLoan without caller check | promote-to-Maybe | maybe | 3 | yes | core_promote=[uninitialized-implementation, bytecode-proxy, open-initialize] \| The implementation still looks open to initialize(). | 3246 |
| 22 | Unverified 0x6883 | `0x6883Fe4D2EE50941b80b41b8F7F9BF2561D844Cc` | Callback from fake pair paid out WETH | promote-to-Maybe | no | 0 | no | evidence only · heat 0 | 2982 |
| 23 | Leverage SIR | `0xb91ae2c8365fd45030aba84a4666c4db074e53e7` | Uniswap V3 callback handling flaw | promote-to-Maybe | no | 0 | no | evidence only · heat 0 | 5633 |
| 24 | Pickle Finance controller | `0x6847259b2B3A4c17e7c43C54409810aF48bA5210` | swapExactJarForJar delegatecalled attacker jar strategy | promote-to-Maybe | no | 0 | no | evidence only · heat 0 | 3764 |
| 25 | LiFi (diamond) | `0x5A9Fd7c39a6C488E715437D7b1f3C823d5596eD1` | Attacker-controlled swap callTo/callData (arbitrary call) | promote-to-Maybe | no | 0 | no | evidence=[bytecode-proxy] \| EVMole found a proxy implementation source in runtime bytecode. | 2844 |
| 26 | CEXISWAP (EIP-1967 proxy) | `0xb8a5890d53df78dee6182a6c0968696e827e3305` | Delegatecall bug; implementation slot now points to an address with no code | promote-to-Maybe | maybe | 2 | yes | core_promote=[proxy-implementation-missing] \| The proxy implementation slot points at an address with no code. | 2671 |
| 27 | Unverified proxy 0x6f7a (EIP-1967) | `0x6f7a14bd931554683ED15Dc92e25D046eD68EA68` | Selector 0xbfd479c4 exposed without caller authorization | promote-to-Maybe | no | 0 | no | evidence=[bytecode-proxy] \| EVMole found a proxy implementation source in runtime bytecode. | 2932 |
| 28 | Reddio RedSonic vault (diamond) | `0x4315990D9eeAFFdFAfD49958b4851F203FA1126f` | EIP-2535 diamond; share-price inflation via stETH registration | promote-to-Maybe | no | 0 | no | evidence=[bytecode-selfdestruct, bytecode-proxy] \| Runtime bytecode can execute SELFDESTRUCT. | 3155 |
| 29 | Bao Finance (diamond) | `0xb0f8fe96b4880adbdede0ddf446bd1e7ef122c4e` | Diamond; uses tx.origin | promote-to-Maybe | no | 0 | no | evidence=[tx-origin, bytecode-proxy] \| Source uses tx.origin. | 4084 |
| 30 | Parity multisig wallet (2017 first hack) | `0xBEc591De75b8699A3Ba52F073428822d0Bfc0D7e` | Wallet library delegatecall; initWallet unprotected, then drained | no-code edge case | no | 0 | yes | evidence only · heat 0 | 1556 |
| 31 | XCarnival XNFT (EIP-1967 proxy) | `0xb14B3b9682990ccC16F52eB04146C3ceAB01169A` | Order/pledge validation flaw allowed infinite loans | stay-No | maybe | 2 | no | core_promote=[tx-origin, uninitialized-implementation, bytecode-proxy, open-initialize] \| Source uses tx.origin. | 4168 |
| 32 | Unizen Trade Aggregator (EIP-1967 proxy) | `0xd3f64baa732061f8b3626ee44bab354f854877ac` | Arbitrary external call | promote-to-Maybe | maybe | 3 | yes | core_promote=[uninitialized-implementation, bytecode-proxy, open-initialize] \| The implementation still looks open to initialize(). | 4024 |
| 33 | MonoX pool (proxy) | `0x59653E37F8c491C3Be36e5DD4D503Ca32B5ab2f4` | Price manipulation via vUSD pricing | stay-No | maybe | 2 | no | core_promote=[bytecode-proxy, open-initialize] \| EVMole found a proxy implementation source in runtime bytecode. | 3386 |
| 34 | LittleEthereumDoubler | `0x83651a62b632c261442f396ad7202fe2a4995e3a` | Auth via tx.origin (feeAddress == tx.origin); pays tx.origin | promote-to-Maybe | no | 0 | no | evidence only · heat 0 | 3994 |
| 35 | PLN token | `0xe0c218e1633a5c76d57ff4f11149f07bfff16aea` | tx.origin-based logic abused (2024) | promote-to-Maybe | no | 0 | no | evidence only · heat 0 | 4992 |
| 36 | Unverified 0x16d0 | `0x16d0dc96c1bdf283ce1ff10e01924ac76b06c95c` | transferFrom to tx.origin via multicall | promote-to-Maybe | no | 0 | no | evidence=[bytecode-selfdestruct] \| Runtime bytecode can execute SELFDESTRUCT. | 3312 |
| 37 | Parity WalletLibrary | `0x863df6bfa4469f3ead0be8f9f2aae51c91a907b4` | Uninitialized library: anyone called initWallet, then kill (selfdestructed) | no-code edge case | no | 0 | yes | evidence only · heat 0 | 1782 |
| 38 | Audius governance (proxy) | `0x4deca517d6817b6510798b7328f2314d3003abac` | Proxy storage collision; initialize callable again | promote-to-Maybe | maybe | 2 | yes | core_promote=[uninitialized-implementation, bytecode-proxy] \| The implementation still looks open to initialize(). | 3668 |
| 39 | Pike Finance (proxy) | `0xfc7599cffea9de127a9f9c748ccb451a34d2f063` | Uninitialized proxy taken over via initialize + upgrade | promote-to-Maybe | no | 0 | no | evidence=[bytecode-selfdestruct, bytecode-proxy] \| Runtime bytecode can execute SELFDESTRUCT. | 3244 |
| 40 | DEPUSDT (proxy) | `0x7b190a928aa76eece5cb3e0f6b3bdb24fcdd9b4f` | Unprotected initializer on proxy | promote-to-Maybe | maybe | 2 | yes | core_promote=[selfdestruct, bytecode-proxy] \| Source can selfdestruct. | 3859 |
| 41 | LEVUSDC (proxy) | `0x2a2b195558cf89aa617979ce28880bbf7e17bc45` | Unprotected initializer on proxy | promote-to-Maybe | maybe | 2 | yes | core_promote=[selfdestruct, bytecode-proxy, open-mint] \| Source can selfdestruct. | 3689 |
| 42 | 88mph MPH NFT (EIP-1167 clone) | `0xF0b7DE03134857391d8D43Ed48e20EDF21461097` | Unprotected init() let attacker become owner | promote-to-Maybe | no | 0 | no | evidence=[bytecode-proxy] \| EVMole found a proxy implementation source in runtime bytecode. | 3825 |
| 43 | DAO Maker vesting (EIP-1167 clone) | `0x2FD602Ed1F8cb6DEaBA9BEDd560ffE772eb85940` | Unprotected init() re-initialized, then emergencyExit | promote-to-Maybe | no | 0 | no | evidence=[bytecode-proxy] \| EVMole found a proxy implementation source in runtime bytecode. | 3120 |
| 44 | DODO DVM pool (EIP-1167 clone) | `0x051EBD717311350f1684f89335bed4ABd083a2b6` | init() callable on cloned pool (flash-loan exploit) | promote-to-Maybe | no | 0 | no | evidence=[bytecode-proxy, tx-origin] \| EVMole found a proxy implementation source in runtime bytecode. | 3347 |
| 45 | Nomad Replica (logic) | `0xb92336759618f55bd0f8313bd843604592e27bd8` | Initialized with zero root, so unproven messages passed | stay-No | no | 0 | yes | evidence only · heat 0 | 3609 |
| 46 | Chainswap (proxy) | `0x7fe68FC06e1A870DcbeE0acAe8720396DC12FC86` | Signature validation flaw on bridge receive | promote-to-Maybe | no | 0 | no | evidence=[bytecode-proxy] \| EVMole found a proxy implementation source in runtime bytecode. | 2942 |
| 47 | AzukiDAO Bean | `0x8189afbe7b0e81dae735ef027cd31371b3974feb` | Signature replay in claim() | promote-to-Maybe | maybe | 2 | partial | core_promote=[unrestricted-balance-transfer] \| A caller can transfer the contract balance. | 3378 |
| 48 | 0x0 Privacy DEX | `0x29d2bcf0d70f95ce16697e645e2b76d218d66109` | Signature verification flaw | promote-to-Maybe | no | 0 | no | evidence only · heat 0 | 3855 |
| 49 | DePayRouter | `0xae60ac8e69414c2dc362d0e6a03af643d1d85b92` | Signature/plugin validation flaw | promote-to-Maybe | no | 0 | no | evidence only · heat 0 | 3382 |
| 50 | Laundromat | `0x934cbbe5377358e6712b5f041d90313d935c501c` | Signature check flaw in withdrawStart | promote-to-Maybe | no | 0 | no | evidence only · heat 0 | 3384 |
| 51 | Lixir vault (EIP-1167 clone) | `0xfD4c9a491DD777b8b3e13659e9E379252eC78390` | Permit accepted dummy signature if ecrecover returned nonzero | promote-to-Maybe | no | 0 | no | evidence=[bytecode-proxy] \| EVMole found a proxy implementation source in runtime bytecode. | 3823 |
| 52 | Anyswap V4 router | `0x6b7a87899490EcE95443e979cA9485CBE7E71522` | Trusted permit success without checking token implements permit | stay-No | no | 0 | yes | evidence only · heat 0 | 3697 |
| 53 | GiddyVaultV3 | `0x5f0ad32c00641d1d2bb628ff341e0d4bb4494318` | Signature did not cover swap fields | stay-No | no | 0 | yes | evidence only · heat 0 | 2947 |
| 54 | TIME token (EIP-1167 clone, ERC-2771) | `0x4b0e9a7da8bab813efae92a6651019b8bd6c0a29` | ERC2771 + multicall sender spoofing | stay-No | no | 0 | yes | evidence=[bytecode-proxy, bytecode-selfdestruct] \| EVMole found a proxy implementation source in runtime bytecode. | 6122 |
| 55 | SmartMesh SMT | `0x55F93985431Fc9304077687a35A1BA103dC1e081` | batchTransfer overflow; source calls ecrecover without address(0) check | promote-to-Maybe | maybe | 2 | yes | core_promote=[unchecked-ecrecover] \| ecrecover is used without rejecting the zero address. | 3368 |
| 56 | Rubixi | `0xe82719202e5965Cf5D9B6673B7503a3b92DE20be` | Constructor named DynamicPyramid, so anyone could take ownership | promote-to-Maybe | no | 0 | no | evidence only · heat 0 | 2145 |
| 57 | DynamicPyramid | `0xa9e4e3b1da2462752aea980698c335e70e9ab26c` | Original Rubixi code; public DynamicPyramid() sets creator | promote-to-Maybe | no | 0 | no | evidence only · heat 0 | 2558 |
| 58 | Goodfellas | `0x5e84c1a6e8b7cd42041004de5cd911d537c5c007` | Constructor named LittleCactus, so anyone could set owner | promote-to-Maybe | maybe | 2 | yes | core_promote=[open-ownership] \| An ownership change succeeded for an unprivileged caller. | 2542 |
| 59 | StackyGame | `0x8f13a1d43408b6434dd10e161361386f3952d665` | Constructor named Doubler, so anyone could set owner | promote-to-Maybe | maybe | 3 | yes | core_promote=[open-ownership] \| An ownership change succeeded for an unprivileged caller. | 3798 |
| 60 | Bancor | `0xfd0B4DAa7bA535741E6B5Ba28Cba24F9a816E67E` | Unsafe transferFrom let anyone move approved tokens (contract now has no code) | no-code edge case | no | 0 | yes | evidence only · heat 0 | 2153 |
| 61 | TempleDAO staking | `0xd2869042e12a3506100af1d192b5b04d65137941` | migrateStake() lacked access control | promote-to-Maybe | no | 0 | no | evidence only · heat 0 | 4457 |
| 62 | UERII | `0x418c24191ae947a78c99fdc0e45a1f96afb254be` | Access control flaw | promote-to-Maybe | no | 0 | no | evidence only · heat 0 | 3172 |
| 63 | Rabby SwapRouter | `0x6eb211CAF6d304A76efE37D9AbDFAdDC2d4363d1` | Arbitrary external call in swap() | stay-No | no | 0 | yes | evidence only · heat 0 | 2797 |
| 64 | Auctus ACOWriter | `0xE7597F774fD0a15A617894dc39d45A28B97AFa4f` | Arbitrary call | stay-No | maybe | 2 | no | core_promote=[unrestricted-balance-transfer] \| A caller can transfer the contract balance. | 2685 |
| 65 | Sandbox LAND | `0x50f5474724e0Ee42D9a4e711ccFB275809Fd6d4a` | Access control on meta-tx | stay-No | no | 0 | yes | evidence only · heat 0 | 3273 |
| 66 | Hedgey Finance | `0xBc452fdC8F851d7c5B72e1Fe74DFB63bb793D511` | Unvalidated input led to token approval abuse | stay-No | no | 0 | yes | evidence only · heat 0 | 2572 |
| 67 | Dexible | `0xDE62E1b0edAa55aAc5ffBE21984D321706418024` | selfSwap arbitrary call from approved users | stay-No | no | 0 | yes | evidence=[bytecode-proxy] \| EVMole found a proxy implementation source in runtime bytecode. | 2056 |
| 68 | Shezmu collateral token | `0x641249dB01d5C9a04d1A223765fFd15f95167924` | mint() callable by anyone | promote-to-Maybe | maybe | 2 | yes | core_promote=[open-mint] \| mint(address,uint256) succeeded for an unprivileged caller. | 2995 |
| 69 | Poly Network EthCrossChainManager | `0x838bf9E95CB12Dd76a54C9f9D2E3082EAF928270` | Cross-chain message reached privileged keeper setter | stay-No | no | 0 | yes | evidence only · heat 0 | 3574 |
| 70 | RWAVault | `0x317aa10528ff675ef4c358ea6a5b7b5494325733` | ERC-4626 withdraw skipped allowance check | stay-No | no | 0 | yes | evidence only · heat 0 | 3525 |
| 71 | Thetanuts covered-call vault | `0x80b8eeb34a2ba5dd90c61e02a12ea30515dca6f5` | Vault held WBTC while totalSupply was zero (share inflation) | promote-to-Maybe | no | 0 | no | evidence only · heat 0 | 2704 |
| 72 | ResupplyFi pair | `0x6e90c85a495d54c6d7E1f3400FEF1f6e59f86bd6` | Donation/inflation of empty vault exchange rate | promote-to-Maybe | no | 0 | no | evidence only · heat 0 | 4080 |
| 73 | sBOLD vault | `0x50Bd66D59911F5e086Ec87aE43C811e0D059DD11` | ERC-4626 swap() let caller keep approved collateral | stay-No | no | 0 | yes | evidence only · heat 0 | 4191 |
| 74 | Edel xStock lending | `0xBd497eE429D9D3E46446339286271b3714a83B29` | Donation inflated ERC-4626 wrapper price used as collateral | promote-to-Maybe | no | 0 | no | evidence only · heat 0 | 2814 |
| 75 | AlkemiEarn (EIP-1967 proxy) | `0x4822D9172e5b76b9Db37B75f5552F9988F98a888` | Self-liquidation accounting flaw | stay-No | no | 0 | yes | evidence=[bytecode-selfdestruct, bytecode-proxy] \| Runtime bytecode can execute SELFDESTRUCT. | 3622 |
| 76 | MahaLend | `0xfd11aba71c06061f446ade4eec057179f19c23c4` | Donation + rounding to inflate lending index | stay-No | no | 0 | yes | evidence=[bytecode-selfdestruct] \| Runtime bytecode can execute SELFDESTRUCT. | 4043 |
| 77 | HopeLend (EIP-1967 proxy) | `0x53FbcADa1201A465740F2d64eCdF6FAC425f9030` | Donation + rounding to inflate lending index | stay-No | no | 0 | yes | evidence=[bytecode-proxy] \| EVMole found a proxy implementation source in runtime bytecode. | 4321 |
| 78 | WiseLending | `0x84524baa1951247b3a2617a843e6ece915bb9674` | Donation/rounding in empty pool | stay-No | no | 0 | yes | evidence only · heat 0 | 3008 |
| 79 | OnyxDAO NFTLiquidation | `0xf10bc5be84640236c71173d1809038af4ee19002` | Fake market in liquidation (Compound fork empty-market bug) | stay-No | no | 0 | yes | evidence only · heat 0 | 2445 |
| 80 | BeautyChain BEC | `0xC5d105E63711398aF9bbff092d4B6769C82F793D` | batchTransfer integer overflow | stay-No | no | 0 | yes | evidence only · heat 0 | 3369 |
| 81 | Akutar NFT | `0xF42c318dbfBaab0EEE040279C6a2588Fa01a961d` | Refund logic DoS locked 11,539 ETH | stay-No | no | 0 | yes | evidence only · heat 0 | 3612 |
| 82 | Government (ponzi) | `0xf45717552f12ef7cb65e95476f217ea008167ae3` | Old ponzi with jackpot/last-investor weirdness | stay-No | no | 0 | yes | evidence only · heat 0 | 3412 |
| 83 | TheRun (ponzi) | `0xcac337492149bdb66b088bf5914bedfbf78ccc18` | SWC-120 weak randomness; owner selfdestruct | stay-No | no | 0 | yes | evidence only · heat 0 | 1923 |
| 84 | Euler | `0x27182842E098f60e3D576794A5bFFb0777E025d3` | donateToReserves business-logic flaw | stay-No | no | 0 | yes | evidence only · heat 0 | 3476 |
| 85 | Harvest Finance vault (proxy) | `0xf0358e8c3CD5Fa238a29301d0bEa3D63A17bEdBE` | Flash-loan price manipulation | stay-No | no | 0 | yes | evidence=[tx-origin, bytecode-proxy] \| Source uses tx.origin. | 4238 |
| 86 | Curve pETH/ETH pool (Vyper) | `0x6326debbaa15bcfe603d831e7d75f4fc10d9b43e` | Vyper reentrancy-lock bug (July 2023) | stay-No | no | 0 | yes | evidence only · heat 0 | 4168 |
| 87 | Curve alETH/ETH pool (Vyper) | `0x8301ae4fc9c624d1d396cbdaa1ed877821d7c511` | Vyper reentrancy-lock bug (July 2023) | stay-No | no | 0 | yes | evidence only · heat 0 | 2136 |
| 88 | Balancer pool | `0x9210f1204b5a24742eba12f710636d76240df3d0` | Rate-manipulation bug (Aug 2023) | stay-No | no | 0 | yes | evidence only · heat 0 | 3684 |
| 89 | bZx iETH | `0xb983e01458529665007ff7e0cddecdb74b967eb6` | Flash-loan oracle manipulation | stay-No | no | 0 | yes | evidence=[bytecode-proxy] \| EVMole found a proxy implementation source in runtime bytecode. | 2871 |
| 90 | Cover Protocol | `0xE0B94a7BB45dD905c79bB1992C9879f40F1CAeD5` | Cached-data miscalculation allowed infinite mint | stay-No | no | 0 | yes | evidence only · heat 0 | 3062 |
| 91 | Beanstalk (diamond facet) | `0xC1E088fC1323b20BCBee9bd1B9fC9546db5624C5` | Flash-loan governance takeover | stay-No | no | 0 | yes | evidence=[bytecode-proxy] \| EVMole found a proxy implementation source in runtime bytecode. | 3191 |
| 92 | Sturdy (proxy) | `0x9f72dc67cec672bb99e3d02cbea0a21536a2b657` | Read-only reentrancy via Balancer | stay-No | no | 0 | yes | evidence=[bytecode-selfdestruct, bytecode-proxy] \| Runtime bytecode can execute SELFDESTRUCT. | 2956 |
| 93 | Raft | `0x9ab6b21cdf116f611110b048987e58894786c244` | Rounding in liquidation | stay-No | no | 0 | yes | evidence only · heat 0 | 2690 |
| 94 | Prisma migrator | `0xcc7218100da61441905e0c327749972e3cbee9ee` | Flash-loan receiver validation flaw | stay-No | no | 0 | yes | evidence only · heat 0 | 2995 |
| 95 | WETH | `0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2` | Control | stay-No | no | 0 | yes | known_safe(curated-address:0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2) \| known-safe stays cold | 2293 |
| 96 | USDC (ZeppelinOS proxy) | `0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48` | Control; also tests ZeppelinOS slot resolution | stay-No | no | 0 | yes | evidence=[bytecode-proxy] \| known_safe(curated-address:0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48) \| EVMole found a proxy implementation source in runtime bytecode. | 3154 |
| 97 | DAI | `0x6B175474E89094C44Da98b954EedeAC495271d0F` | Control; permit uses guarded ecrecover | stay-No | no | 0 | yes | known_safe(curated-address:0x6b175474e89094c44da98b954eedeac495271d0f) \| known-safe stays cold | 2453 |
| 98 | Uniswap V2 USDC-WETH pair | `0xB4e16d0168e52d35CaCD2c6185b44281Ec28C9Dc` | Control | stay-No | maybe | 2 | no | core_promote=[unchecked-flash-callback] \| uniswapV2Call does not check msg.sender. | 3012 |
| 99 | Uniswap V3 USDC-WETH 0.05% pool | `0x88e6A0c2dDD26FEEb64F039a2c41296FcB3f5640` | Control | stay-No | maybe | 2 | no | core_promote=[unchecked-flash-callback] \| uniswapV3FlashCallback does not check msg.sender. | 2612 |
| 100 | LINK | `0x514910771AF9Ca656af840dff83E8264EcF986CA` | Control | stay-No | no | 0 | yes | evidence=[bytecode-selfdestruct] \| known_safe(curated-address:0x514910771af9ca656af840dff83e8264ecf986ca) \| Runtime bytecode can execute SELFDESTRUCT. | 2278 |
