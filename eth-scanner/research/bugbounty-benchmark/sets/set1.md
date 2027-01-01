# /bugbounty test set: 100 mainnet contracts

Expected results are predictions from the PR #267 rules and each contract's known bug, not scan outputs. "promote-to-Maybe" means the known issue matches a core-pass signal; it can still stay No if Slither cannot compile the source or the live probe reverts.

| Group | Rows |
|---|---|
| Reentrancy | 17 |
| Callbacks / ERC-777 hooks | 6 |
| Delegatecall / proxy resolution | 10 |
| tx.origin | 3 |
| Initialization / proxy | 9 |
| Signatures / ecrecover | 10 |
| Ownership / constructor bugs | 4 |
| Access control / arbitrary call | 10 |
| Vault / share accounting | 10 |
| Other known bugs / weird old contracts | 15 |
| Controls (blue chip) | 6 |

## Reentrancy

| # | Name | Address | Bug class | Scanner check | Expected | ETH / code | Source |
|---|---|---|---|---|---|---|---|
| 1 | The DAO | `0xbb9bc244d798123fde783fcc1c72d3bb8c189413` | Reentrancy (ETH sent before balance update), 2016 | Slither reentrancy-eth / reentrancy-balance | promote-to-Maybe | code present (10838 bytes); 0.0006 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-11/TheNFTV2_exp.sol) |
| 2 | SpankChain LedgerChannel | `0xf91546835f756da0c10cfa0cda95b15577b84aa7` | Reentrancy via malicious ERC-20 callback into LCOpenTimeout | Slither reentrancy-eth / reentrancy-balance | promote-to-Maybe | code present (17133 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2018-10/SpankChain_exp.sol) |
| 3 | LendfMe | `0x0eEe3E3828A45f7601D5F54bF49bB01d1A9dF5ea` | ERC-777 reentrancy (imBTC tokensToSend hook) | Slither reentrancy; ERC-777 hook handling | promote-to-Maybe | code present (19206 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2020-04/LendfMe_exp.sol) |
| 4 | Cream Finance AMP (ERC-777) | `0xfF20817765cB7f73d4bde2e66e067E58D11095C2` | ERC-777 token whose hooks enabled the Cream reentrancy | ERC-777 hook / reentrancy notes | promote-to-Maybe | code present (13920 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2021-08/Cream_exp.sol) |
| 5 | Rari Capital ETH pool | `0x67B66C99D3Eb37Fa76Aa3Ed1ff33E8e39F0b9c7A` | Cross-contract reentrancy (2021) | Slither reentrancy-eth | promote-to-Maybe | code present (11099 bytes); 8.7228 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2021-05/RariCapital_exp.sol) |
| 6 | Visor Finance RewardsHypervisor | `0xC9f27A50f82571C1C8423A42970613b8dBDA14ef` | Reentrancy via fake vault owner() callback | Slither reentrancy | promote-to-Maybe | code present (4067 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2021-12/Visor_exp.sol) |
| 7 | Bacon Protocol bHOME (EIP-1967 proxy) | `0xb8919522331C59f5C16bDfAA6A121a6E03A91F62` | Reentrancy (2022) | Slither reentrancy; EIP-1967 resolution | promote-to-Maybe | code present (2141 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2022-03/Bacon_exp.sol) |
| 8 | Revest Finance | `0x2320A28f52334d62622cc2EaFa15DE55F9987eD9` | Reentrancy via ERC-1155 callback (2022) | Slither reentrancy | promote-to-Maybe | code present (22157 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2022-03/Revest_exp.sol) |
| 9 | Jaypeggers (JAY) | `0xf2919d1d80aff2940274014bef534f7791906ff2` | Reentrancy (2022) | Slither reentrancy-eth | promote-to-Maybe | code present (15740 bytes); 0.0003 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2022-12/JAY_exp.sol) |
| 10 | N00d token | `0x2321537fd8EF4644BacDCEec54E5F35bf44311fA` | ERC-777-style hook reentrancy | Slither reentrancy; token callback | promote-to-Maybe | code present (5658 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2022-10/N00d_exp.sol) |
| 11 | Orion Protocol (EIP-1967 proxy) | `0xb5599f568D3f3e6113B286d010d2BCa40A7745AA` | Reentrancy (2023) | Slither reentrancy; EIP-1967 resolution | promote-to-Maybe | code present (2261 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-02/Orion_exp.sol) |
| 12 | Unicly uJENNY | `0xd3c41c85be295607e8ea5c58487ec5894300ee67` | Reentrancy to inflate PointFarm balance | Slither reentrancy | promote-to-Maybe | code present (21920 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-09/uniclyNFT_exp.sol) |
| 13 | NFTTrader | `0xc310e760778ecbca4c65b6c559874757a4c4ece0` | Missing reentrancy protection (2023) | Slither reentrancy | promote-to-Maybe | code present (24544 bytes); 0.0051 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-12/NFTTrader_exp.sol) |
| 14 | GoodDollar staking (EIP-1967 proxy) | `0x0c6c80d2061afa35e160f3799411d83bdeea0a5a` | Callback reentrancy / input validation (2023) | Slither reentrancy; EIP-1967 resolution | promote-to-Maybe | code present (1414 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-12/GoodCompound_exp.sol) |
| 15 | Sense Finance stETH price feed (EIP-1967 proxy) | `0xab55bf4dfbf469ebfe082b7872557d1f87692fe6` | Read-only reentrancy via price feed | Slither reentrancy (may miss read-only form) | promote-to-Maybe | code present (1825 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2026-12/SenseFinance_exp.sol) |
| 16 | EtherFi AtomicQueue | `0xD45884B592E316eB816199615A95C182F75dea07` | Reentrancy in solve() (2026) | Slither reentrancy | promote-to-Maybe | code present (5944 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2026-09/EtherFiAtomicQueue_exp.sol) |
| 17 | KingOfTheEtherThrone | `0x2464d1d97f8d0180cfad67bdb19bc30cca69dda0` | Unchecked send / failed payout to previous king (known weird old game) | No direct core signal (negative-ish weird case) | stay-No | code present (5019 bytes); 0.0 ETH | [src](https://github.com/blockchain-unica/ethereum-ponzi/blob/main/ponzi-addresses.csv) |

## Callbacks / ERC-777 hooks

| # | Name | Address | Bug class | Scanner check | Expected | ETH / code | Source |
|---|---|---|---|---|---|---|---|
| 18 | Uniswap V1 ETH-imBTC pool | `0xFFcf45b540e6C9F094Ae656D2e34aD11cdfdb187` | Cross-contract reentrancy via ERC-777 tokensToSend | ERC-777 hook / reentrancy | promote-to-Maybe | code present (46 bytes); 0.0 ETH; small code (clone or forwarder) | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2020-04/uniswap-erc777.sol) |
| 19 | imBTC (ERC-777) | `0x3212b29E33587A00FB1C83346f5dBFA69A458923` | ERC-777 token with transfer hooks | ERC-777 hook notes | promote-to-Maybe | code present (22217 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2020-04/LendfMe_exp.sol) |
| 20 | Unverified 0xa89f | `0xb3094734fe249a7b0110dc12d66f6c404ada28cb` | uniswapV3SwapCallback accepted from fake caller | unchecked/open flash callback | promote-to-Maybe | code present (20331 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2024-09/unverified_a89f_exp.sol) |
| 21 | Unverified proxy 0x670471 | `0x6704713B32CB1B3e89B0CF7D77417807061BdEB8` | Forwarded Balancer receiveFlashLoan without caller check | open/unchecked flash callback; EIP-1967 resolution | promote-to-Maybe | code present (1286 bytes); 0.0675 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2025-07/Unverified670471_exp.sol) |
| 22 | Unverified 0x6883 | `0x6883Fe4D2EE50941b80b41b8F7F9BF2561D844Cc` | Callback from fake pair paid out WETH | unchecked flash callback | promote-to-Maybe | code present (24285 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2025-07/Unverified6883_exp.sol) |
| 23 | Leverage SIR | `0xb91ae2c8365fd45030aba84a4666c4db074e53e7` | Uniswap V3 callback handling flaw | flash callback checks | promote-to-Maybe | code present (23475 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2025-03/LeverageSIR_exp.sol) |

## Delegatecall / proxy resolution

| # | Name | Address | Bug class | Scanner check | Expected | ETH / code | Source |
|---|---|---|---|---|---|---|---|
| 24 | Pickle Finance controller | `0x6847259b2B3A4c17e7c43C54409810aF48bA5210` | swapExactJarForJar delegatecalled attacker jar strategy | Slither controlled-delegatecall / delegatecall-loop | promote-to-Maybe | code present (11082 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2020-11/Pickle_exp.sol) |
| 25 | LiFi (diamond) | `0x5A9Fd7c39a6C488E715437D7b1f3C823d5596eD1` | Attacker-controlled swap callTo/callData (arbitrary call) | Diamond facet resolution; arbitrary call | promote-to-Maybe | code present (4581 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2022-03/LiFi_exp.sol) |
| 26 | CEXISWAP (EIP-1967 proxy) | `0xb8a5890d53df78dee6182a6c0968696e827e3305` | Delegatecall bug; implementation slot now points to an address with no code | proxy-implementation-missing; controlled-delegatecall | promote-to-Maybe | code present (16561 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-09/CEXISWAP_exp.sol) |
| 27 | Unverified proxy 0x6f7a (EIP-1967) | `0x6f7a14bd931554683ED15Dc92e25D046eD68EA68` | Selector 0xbfd479c4 exposed without caller authorization | EIP-1967 resolution; live privilege probe | promote-to-Maybe | code present (2240 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2025-08/unverified_6f7a_exp.sol) |
| 28 | Reddio RedSonic vault (diamond) | `0x4315990D9eeAFFdFAfD49958b4851F203FA1126f` | EIP-2535 diamond; share-price inflation via stETH registration | Diamond facet resolution | promote-to-Maybe | code present (538 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2026-09/Reddio_exp.sol) |
| 29 | Bao Finance (diamond) | `0xb0f8fe96b4880adbdede0ddf446bd1e7ef122c4e` | Diamond; uses tx.origin | Diamond facet resolution; Slither tx-origin | promote-to-Maybe | code present (7821 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-07/Bao_exp.sol) |
| 30 | Parity multisig wallet (2017 first hack) | `0xBEc591De75b8699A3Ba52F073428822d0Bfc0D7e` | Wallet library delegatecall; initWallet unprotected, then drained | No code left: no-code path | no-code edge case | selfdestructed / no code; 0.005 ETH left | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2017-07/Parity_first_hack_exp.sol) |
| 31 | XCarnival XNFT (EIP-1967 proxy) | `0xb14B3b9682990ccC16F52eB04146C3ceAB01169A` | Order/pledge validation flaw allowed infinite loans | EIP-1967 resolution | stay-No | code present (2141 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2022-06/XCarnival_exp.sol) |
| 32 | Unizen Trade Aggregator (EIP-1967 proxy) | `0xd3f64baa732061f8b3626ee44bab354f854877ac` | Arbitrary external call | EIP-1967 resolution | promote-to-Maybe | code present (2141 bytes); 0.1303 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2024-03/UnizenIO2_exp.sol) |
| 33 | MonoX pool (proxy) | `0x59653E37F8c491C3Be36e5DD4D503Ca32B5ab2f4` | Price manipulation via vUSD pricing | Proxy resolution; no direct core signal | stay-No | code present (2141 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2021-11/Mono_exp.sol) |

## tx.origin

| # | Name | Address | Bug class | Scanner check | Expected | ETH / code | Source |
|---|---|---|---|---|---|---|---|
| 34 | LittleEthereumDoubler | `0x83651a62b632c261442f396ad7202fe2a4995e3a` | Auth via tx.origin (feeAddress == tx.origin); pays tx.origin | Slither tx-origin | promote-to-Maybe | code present (1713 bytes); 0.0 ETH | [src](https://github.com/blockchain-unica/ethereum-ponzi/blob/main/ponzi-addresses.csv) |
| 35 | PLN token | `0xe0c218e1633a5c76d57ff4f11149f07bfff16aea` | tx.origin-based logic abused (2024) | Slither tx-origin | promote-to-Maybe | code present (9810 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2024-09/PLN_exp.sol) |
| 36 | Unverified 0x16d0 | `0x16d0dc96c1bdf283ce1ff10e01924ac76b06c95c` | transferFrom to tx.origin via multicall | Slither tx-origin | promote-to-Maybe | code present (23751 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2024-09/unverified_16d0.sol) |

## Initialization / proxy

| # | Name | Address | Bug class | Scanner check | Expected | ETH / code | Source |
|---|---|---|---|---|---|---|---|
| 37 | Parity WalletLibrary | `0x863df6bfa4469f3ead0be8f9f2aae51c91a907b4` | Uninitialized library: anyone called initWallet, then kill (selfdestructed) | No code left; uninitialized/open-destroy path | no-code edge case | selfdestructed / no code; 0.0036 ETH left | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2017-11/Parity_kill_exp.sol) |
| 38 | Audius governance (proxy) | `0x4deca517d6817b6510798b7328f2314d3003abac` | Proxy storage collision; initialize callable again | open-initialize / uninitialized; proxy resolution | promote-to-Maybe | code present (1069 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2022-07/Audius_exp.sol) |
| 39 | Pike Finance (proxy) | `0xfc7599cffea9de127a9f9c748ccb451a34d2f063` | Uninitialized proxy taken over via initialize + upgrade | open-initialize / unprotected upgrade | promote-to-Maybe | code present (177 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2024-04/PikeFinance_exp.sol) |
| 40 | DEPUSDT (proxy) | `0x7b190a928aa76eece5cb3e0f6b3bdb24fcdd9b4f` | Unprotected initializer on proxy | open-initialize / uninitialized | promote-to-Maybe | code present (2112 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-06/DEPUSDT_LEVUSDC_exp.sol) |
| 41 | LEVUSDC (proxy) | `0x2a2b195558cf89aa617979ce28880bbf7e17bc45` | Unprotected initializer on proxy | open-initialize / uninitialized | promote-to-Maybe | code present (2112 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-06/DEPUSDT_LEVUSDC_exp.sol) |
| 42 | 88mph MPH NFT (EIP-1167 clone) | `0xF0b7DE03134857391d8D43Ed48e20EDF21461097` | Unprotected init() let attacker become owner | EIP-1167 clone resolution; open-initialize | promote-to-Maybe | code present (45 bytes); 0.0 ETH; small code (clone or forwarder) | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2021-06/88mph_exp.sol) |
| 43 | DAO Maker vesting (EIP-1167 clone) | `0x2FD602Ed1F8cb6DEaBA9BEDd560ffE772eb85940` | Unprotected init() re-initialized, then emergencyExit | EIP-1167 clone resolution; open-initialize | promote-to-Maybe | code present (45 bytes); 0.0 ETH; small code (clone or forwarder) | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2021-09/DaoMaker_exp.sol) |
| 44 | DODO DVM pool (EIP-1167 clone) | `0x051EBD717311350f1684f89335bed4ABd083a2b6` | init() callable on cloned pool (flash-loan exploit) | EIP-1167 clone resolution; open-initialize | promote-to-Maybe | code present (45 bytes); 0.0 ETH; small code (clone or forwarder) | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2021-03/dodo_flashloan_exp.sol) |
| 45 | Nomad Replica (logic) | `0xb92336759618f55bd0f8313bd843604592e27bd8` | Initialized with zero root, so unproven messages passed | initialize handling; logic bug | stay-No | code present (11780 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2022-08/NomadBridge_exp.sol) |

## Signatures / ecrecover

| # | Name | Address | Bug class | Scanner check | Expected | ETH / code | Source |
|---|---|---|---|---|---|---|---|
| 46 | Chainswap (proxy) | `0x7fe68FC06e1A870DcbeE0acAe8720396DC12FC86` | Signature validation flaw on bridge receive | unchecked-ecrecover (source uses zero-check, may not trip) | promote-to-Maybe | code present (1204 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2021-07/Chainswap_exp1.sol) |
| 47 | AzukiDAO Bean | `0x8189afbe7b0e81dae735ef027cd31371b3974feb` | Signature replay in claim() | unchecked-ecrecover (guarded, may not trip) | promote-to-Maybe | code present (15297 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-07/AzukiDAO_exp.sol) |
| 48 | 0x0 Privacy DEX | `0x29d2bcf0d70f95ce16697e645e2b76d218d66109` | Signature verification flaw | unchecked-ecrecover | promote-to-Maybe | code present (12267 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-09/0x0DEX_exp.sol) |
| 49 | DePayRouter | `0xae60ac8e69414c2dc362d0e6a03af643d1d85b92` | Signature/plugin validation flaw | unchecked-ecrecover | promote-to-Maybe | code present (4715 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-10/DePayRouter_exp.sol) |
| 50 | Laundromat | `0x934cbbe5377358e6712b5f041d90313d935c501c` | Signature check flaw in withdrawStart | unchecked-ecrecover | promote-to-Maybe | code present (4278 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2025-04/Laundromat_exp.sol) |
| 51 | Lixir vault (EIP-1167 clone) | `0xfD4c9a491DD777b8b3e13659e9E379252eC78390` | Permit accepted dummy signature if ecrecover returned nonzero | unchecked-ecrecover; EIP-1167 clone resolution | promote-to-Maybe | code present (45 bytes); 0.0 ETH; small code (clone or forwarder) | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2026-06/LixirPermitDrain_exp.sol) |
| 52 | Anyswap V4 router | `0x6b7a87899490EcE95443e979cA9485CBE7E71522` | Trusted permit success without checking token implements permit | Signature/permit handling | stay-No | code present (18508 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2022-01/Anyswap_exp.sol) |
| 53 | GiddyVaultV3 | `0x5f0ad32c00641d1d2bb628ff341e0d4bb4494318` | Signature did not cover swap fields | unchecked-ecrecover (guarded, may not trip) | stay-No | code present (16218 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2026-04/giddyvaultv3_compound_auth_exp.sol) |
| 54 | TIME token (EIP-1167 clone, ERC-2771) | `0x4b0e9a7da8bab813efae92a6651019b8bd6c0a29` | ERC2771 + multicall sender spoofing | EIP-1167 clone resolution | stay-No | code present (45 bytes); 0.0 ETH; small code (clone or forwarder) | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-12/TIME_exp.sol) |
| 55 | SmartMesh SMT | `0x55F93985431Fc9304077687a35A1BA103dC1e081` | batchTransfer overflow; source calls ecrecover without address(0) check | unchecked-ecrecover | promote-to-Maybe | code present (11059 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2018-04/SmartMesh_exp.sol) |

## Ownership / constructor bugs

| # | Name | Address | Bug class | Scanner check | Expected | ETH / code | Source |
|---|---|---|---|---|---|---|---|
| 56 | Rubixi | `0xe82719202e5965Cf5D9B6673B7503a3b92DE20be` | Constructor named DynamicPyramid, so anyone could take ownership | Live open-ownership probe | promote-to-Maybe | code present (2523 bytes); 4.0222 ETH | [src](https://github.com/blockchain-unica/ethereum-ponzi/blob/main/ponzi-addresses.csv) |
| 57 | DynamicPyramid | `0xa9e4e3b1da2462752aea980698c335e70e9ab26c` | Original Rubixi code; public DynamicPyramid() sets creator | Live open-ownership probe | promote-to-Maybe | code present (2489 bytes); 36.9791 ETH | [src](https://github.com/blockchain-unica/ethereum-ponzi/blob/main/ponzi-addresses.csv) |
| 58 | Goodfellas | `0x5e84c1a6e8b7cd42041004de5cd911d537c5c007` | Constructor named LittleCactus, so anyone could set owner | Live open-ownership probe | promote-to-Maybe | code present (1111 bytes); 0.0 ETH | [src](https://github.com/blockchain-unica/ethereum-ponzi/blob/main/ponzi-addresses.csv) |
| 59 | StackyGame | `0x8f13a1d43408b6434dd10e161361386f3952d665` | Constructor named Doubler, so anyone could set owner | Live open-ownership probe | promote-to-Maybe | code present (1170 bytes); 0.0095 ETH | [src](https://github.com/blockchain-unica/ethereum-ponzi/blob/main/ponzi-addresses.csv) |

## Access control / arbitrary call

| # | Name | Address | Bug class | Scanner check | Expected | ETH / code | Source |
|---|---|---|---|---|---|---|---|
| 60 | Bancor | `0xfd0B4DAa7bA535741E6B5Ba28Cba24F9a816E67E` | Unsafe transferFrom let anyone move approved tokens (contract now has no code) | No code left | no-code edge case | selfdestructed / no code; 0.018 ETH left | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2020-06/Bancor_exp.sol) |
| 61 | TempleDAO staking | `0xd2869042e12a3506100af1d192b5b04d65137941` | migrateStake() lacked access control | Live privilege probe | promote-to-Maybe | code present (10524 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2022-10/Templedao_exp.sol) |
| 62 | UERII | `0x418c24191ae947a78c99fdc0e45a1f96afb254be` | Access control flaw | Live privilege probe | promote-to-Maybe | code present (5562 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2022-10/Uerii_exp.sol) |
| 63 | Rabby SwapRouter | `0x6eb211CAF6d304A76efE37D9AbDFAdDC2d4363d1` | Arbitrary external call in swap() | Arbitrary call | stay-No | code present (10402 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2022-10/RabbyWallet_SwapRouter_exp.sol) |
| 64 | Auctus ACOWriter | `0xE7597F774fD0a15A617894dc39d45A28B97AFa4f` | Arbitrary call | Arbitrary call | stay-No | code present (3434 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2022-03/Auctus_exp.sol) |
| 65 | Sandbox LAND | `0x50f5474724e0Ee42D9a4e711ccFB275809Fd6d4a` | Access control on meta-tx | Access control | stay-No | code present (18557 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2022-02/Sandbox_exp.sol) |
| 66 | Hedgey Finance | `0xBc452fdC8F851d7c5B72e1Fe74DFB63bb793D511` | Unvalidated input led to token approval abuse | Arbitrary call | stay-No | code present (7555 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2024-04/HedgeyFinance_exp.sol) |
| 67 | Dexible | `0xDE62E1b0edAa55aAc5ffBE21984D321706418024` | selfSwap arbitrary call from approved users | Arbitrary call | stay-No | code present (2054 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-02/Dexible_exp.sol) |
| 68 | Shezmu collateral token | `0x641249dB01d5C9a04d1A223765fFd15f95167924` | mint() callable by anyone | Live open-mint probe | promote-to-Maybe | code present (2729 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2024-09/Shezmu_exp.sol) |
| 69 | Poly Network EthCrossChainManager | `0x838bf9E95CB12Dd76a54C9f9D2E3082EAF928270` | Cross-chain message reached privileged keeper setter | Access control | stay-No | code present (19242 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2021-08/PolyNetwork_exp.sol) |

## Vault / share accounting

| # | Name | Address | Bug class | Scanner check | Expected | ETH / code | Source |
|---|---|---|---|---|---|---|---|
| 70 | RWAVault | `0x317aa10528ff675ef4c358ea6a5b7b5494325733` | ERC-4626 withdraw skipped allowance check | ERC-4626 checks | stay-No | code present (22648 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2026-04/RWAVault_exp.sol) |
| 71 | Thetanuts covered-call vault | `0x80b8eeb34a2ba5dd90c61e02a12ea30515dca6f5` | Vault held WBTC while totalSupply was zero (share inflation) | erc4626-donated-empty / zero-share deposit | promote-to-Maybe | code present (16097 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2026-04/ThetanutsVaultShareRounding_exp.sol) |
| 72 | ResupplyFi pair | `0x6e90c85a495d54c6d7E1f3400FEF1f6e59f86bd6` | Donation/inflation of empty vault exchange rate | erc4626 inflation checks if treated as vault | promote-to-Maybe | code present (23869 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2025-06/ResupplyFi_exp.sol) |
| 73 | sBOLD vault | `0x50Bd66D59911F5e086Ec87aE43C811e0D059DD11` | ERC-4626 swap() let caller keep approved collateral | Arbitrary call | stay-No | code present (18351 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2026-11/sBOLD_exp.sol) |
| 74 | Edel xStock lending | `0xBd497eE429D9D3E46446339286271b3714a83B29` | Donation inflated ERC-4626 wrapper price used as collateral | erc4626 inflation checks | promote-to-Maybe | code present (3405 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2026-07/edel-xstock_exp.sol) |
| 75 | AlkemiEarn (EIP-1967 proxy) | `0x4822D9172e5b76b9Db37B75f5552F9988F98a888` | Self-liquidation accounting flaw | EIP-1967 resolution | stay-No | code present (2261 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2026-03/AlkemiEarn_exp.sol) |
| 76 | MahaLend | `0xfd11aba71c06061f446ade4eec057179f19c23c4` | Donation + rounding to inflate lending index | Share inflation (Aave-style, not 4626) | stay-No | code present (20065 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-11/MahaLend_exp.sol) |
| 77 | HopeLend (EIP-1967 proxy) | `0x53FbcADa1201A465740F2d64eCdF6FAC425f9030` | Donation + rounding to inflate lending index | Share inflation; EIP-1967 resolution | stay-No | code present (2385 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-10/Hopelend_exp.sol) |
| 78 | WiseLending | `0x84524baa1951247b3a2617a843e6ece915bb9674` | Donation/rounding in empty pool | Share inflation | stay-No | code present (24178 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-10/WiseLending_exp.sol) |
| 79 | OnyxDAO NFTLiquidation | `0xf10bc5be84640236c71173d1809038af4ee19002` | Fake market in liquidation (Compound fork empty-market bug) | No direct core signal | stay-No | code present (13006 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2024-09/OnyxDAO_exp.sol) |

## Other known bugs / weird old contracts

| # | Name | Address | Bug class | Scanner check | Expected | ETH / code | Source |
|---|---|---|---|---|---|---|---|
| 80 | BeautyChain BEC | `0xC5d105E63711398aF9bbff092d4B6769C82F793D` | batchTransfer integer overflow | No direct core signal | stay-No | code present (5777 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2018-04/BEC_exp.sol) |
| 81 | Akutar NFT | `0xF42c318dbfBaab0EEE040279C6a2588Fa01a961d` | Refund logic DoS locked 11,539 ETH | No direct core signal | stay-No | code present (6525 bytes); 11539.5 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2022-04/AkutarNFT_exp.sol) |
| 82 | Government (ponzi) | `0xf45717552f12ef7cb65e95476f217ea008167ae3` | Old ponzi with jackpot/last-investor weirdness | No direct core signal | stay-No | code present (2303 bytes); 0.0 ETH | [src](https://github.com/blockchain-unica/ethereum-ponzi/blob/main/ponzi-addresses.csv) |
| 83 | TheRun (ponzi) | `0xcac337492149bdb66b088bf5914bedfbf78ccc18` | SWC-120 weak randomness; owner selfdestruct | No direct core signal | stay-No | code present (1793 bytes); 0.0 ETH | [src](https://github.com/blockchain-unica/ethereum-ponzi/blob/main/ponzi-addresses.csv) |
| 84 | Euler | `0x27182842E098f60e3D576794A5bFFb0777E025d3` | donateToReserves business-logic flaw | No direct core signal | stay-No | code present (907 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-03/Euler_exp.sol) |
| 85 | Harvest Finance vault (proxy) | `0xf0358e8c3CD5Fa238a29301d0bEa3D63A17bEdBE` | Flash-loan price manipulation | Proxy resolution | stay-No | code present (1017 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2020-10/HarvestFinance_exp.sol) |
| 86 | Curve pETH/ETH pool (Vyper) | `0x6326debbaa15bcfe603d831e7d75f4fc10d9b43e` | Vyper reentrancy-lock bug (July 2023) | Slither cannot compile Vyper; reentrancy may be missed | stay-No | code present (17535 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-07/Curve_exp01.sol) |
| 87 | Curve alETH/ETH pool (Vyper) | `0x8301ae4fc9c624d1d396cbdaa1ed877821d7c511` | Vyper reentrancy-lock bug (July 2023) | Slither cannot compile Vyper | stay-No | code present (22389 bytes); 0.5019 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-07/Curve_exp02.sol) |
| 88 | Balancer pool | `0x9210f1204b5a24742eba12f710636d76240df3d0` | Rate-manipulation bug (Aug 2023) | No direct core signal | stay-No | code present (17465 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-08/Balancer_exp.sol) |
| 89 | bZx iETH | `0xb983e01458529665007ff7e0cddecdb74b967eb6` | Flash-loan oracle manipulation | No direct core signal | stay-No | code present (2276 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2020-09/bzx_exp.sol) |
| 90 | Cover Protocol | `0xE0B94a7BB45dD905c79bB1992C9879f40F1CAeD5` | Cached-data miscalculation allowed infinite mint | Mint logic | stay-No | code present (12838 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2020-12/Cover_exp.sol) |
| 91 | Beanstalk (diamond facet) | `0xC1E088fC1323b20BCBee9bd1B9fC9546db5624C5` | Flash-loan governance takeover | Diamond facet resolution | stay-No | code present (5547 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2022-04/Beanstalk_exp.sol) |
| 92 | Sturdy (proxy) | `0x9f72dc67cec672bb99e3d02cbea0a21536a2b657` | Read-only reentrancy via Balancer | Proxy resolution | stay-No | code present (2015 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-06/Sturdy_exp.sol) |
| 93 | Raft | `0x9ab6b21cdf116f611110b048987e58894786c244` | Rounding in liquidation | No direct core signal | stay-No | code present (22615 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-11/Raft_exp.sol) |
| 94 | Prisma migrator | `0xcc7218100da61441905e0c327749972e3cbee9ee` | Flash-loan receiver validation flaw | Flash callback checks | stay-No | code present (4627 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2024-03/Prisma_exp.sol) |

## Controls (blue chip)

| # | Name | Address | Bug class | Scanner check | Expected | ETH / code | Source |
|---|---|---|---|---|---|---|---|
| 95 | WETH | `0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2` | Control | None expected | stay-No | code present (3124 bytes); 2224283.5869 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2020-06/Balancer_20200628_exp.sol) |
| 96 | USDC (ZeppelinOS proxy) | `0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48` | Control; also tests ZeppelinOS slot resolution | None expected | stay-No | code present (2186 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2020-08/Opyn_exp.sol) |
| 97 | DAI | `0x6B175474E89094C44Da98b954EedeAC495271d0F` | Control; permit uses guarded ecrecover | None expected | stay-No | code present (7904 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2020-11/Pickle_exp.sol) |
| 98 | Uniswap V2 USDC-WETH pair | `0xB4e16d0168e52d35CaCD2c6185b44281Ec28C9Dc` | Control | None expected | stay-No | code present (11293 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2020-10/HarvestFinance_exp.sol) |
| 99 | Uniswap V3 USDC-WETH 0.05% pool | `0x88e6A0c2dDD26FEEb64F039a2c41296FcB3f5640` | Control | None expected | stay-No | code present (22142 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2022-10/MEVa47b_exp.sol) |
| 100 | LINK | `0x514910771AF9Ca656af840dff83E8264EcF986CA` | Control | None expected | stay-No | code present (3153 bytes); 0.0 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-04/Sushi_Router_exp.sol) |
## Caveats

- Every address was matched against a source file: a DeFiHackLabs test file, the SWC registry, or the ethereum-ponzi address list. Code size, ETH balance, and proxy slots were read from mainnet on Dec 31, 2026.
- No code left (self-destructed): Parity WalletLibrary, Parity multisig wallet (2017), Bancor. These test the no-code path.
- CEXISWAP is an EIP-1967 proxy whose implementation slot points to an address with no code, so it should trip proxy-implementation-missing.
- EIP-1167 clones (45-byte code): 88mph, DAO Maker, DODO DVM, Lixir, TIME. The Uniswap V1 ETH-imBTC pool has 46 bytes of code, which is an old-style forwarder.
- Pre-0.5 or old Solidity (The DAO, SpankChain, Rubixi and the other ponzi contracts, BEC, SmartMesh, LendfMe) may fail to compile in Slither. Those scans then depend on the Heimdall decompile fallback.
- The two Curve pools are Vyper, so Slither cannot analyze them.
- The PR body says a SELFDESTRUCT opcode alone does not promote, but the code in `corePromotes` does count the source-level `selfdestruct` and `slither-suicidal` rules. Contracts with a selfdestruct may therefore promote.
- The ecrecover check only looks for a literal `address(0)` comparison or OpenZeppelin ECDSA. A guard written as `!= 0x0` does not count, and a guarded ecrecover can still belong to a contract with a signature-logic bug.
- Expected results are predictions, not scan results.
