# /bugbounty test set 2: 100 new mainnet contracts

No address in this set appears in /workspace/bugbounty-test-contracts.csv. Protocols used in set 1 were avoided where possible: Cream, Balancer exploit pools, and Nomad were dropped for that reason. The Balancer V2 Vault is included only as a blue-chip control.

Expected results follow the same rules as set 1. "promote-to-Maybe" means the known bug matches a core-pass surface signal the scanner can plausibly see. "stay-No" means the bug is economic, accounting, governance, off-chain, or otherwise outside those signals, or the row is a control. No-code rows test the empty-code path.

Every address was checked against the cited source and against mainnet code. Where a DeFiHackLabs proof of concept labels a vulnerable contract, that labeled address is the one used. Three ponzi addresses from the ethereum-ponzi dataset now have no code; TheGame2 still holds about 8.01 ETH.

| Group | Rows | promote-to-Maybe | stay-No | no-code |
|---|---|---|---|---|
| Reentrancy | 10 | 9 | 1 | 0 |
| Price oracle manipulation | 7 | 0 | 7 | 0 |
| Flash-loan logic | 3 | 1 | 2 | 0 |
| Rounding / precision | 6 | 0 | 6 | 0 |
| Signature / approval | 4 | 2 | 2 | 0 |
| Access control | 11 | 11 | 0 | 0 |
| Integer overflow / underflow | 5 | 0 | 5 | 0 |
| Arbitrary call / bad approval | 17 | 16 | 1 | 0 |
| Governance | 4 | 0 | 4 | 0 |
| Bridge | 7 | 1 | 6 | 0 |
| Other logic | 6 | 1 | 5 | 0 |
| Honeypot / ponzi | 7 | 0 | 7 | 0 |
| Control | 10 | 0 | 10 | 0 |
| No-code edge case | 3 | 0 | 0 | 3 |
| Total | 100 | 41 | 56 | 3 |

## Reentrancy

| # | Name | Address | Bug class | Scanner check | Expected | ETH / code | Source |
|---|---|---|---|---|---|---|---|
| 1 | Omni NFT (Doodle vault) | `0x2F131C4DAd4Be81683ABb966b4DE05a549144443` | Reentrancy in NFT vault (2022) | Slither reentrancy | promote-to-Maybe | code present (800 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2022-07/Omni_exp.sol) |
| 2 | DFX Finance pool | `0x46161158b1947D9149E066d6d31AF1283b2d377C` | Flash callback reentrancy (2022) | Slither reentrancy; flash callback | promote-to-Maybe | code present (13206 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2022-11/DFX_exp.sol) |
| 3 | EarningFram ENF_ETHLEV | `0x5655c442227371267c165101048E4838a762675d` | Reentrancy (2023) | Slither reentrancy | promote-to-Maybe | code present (2112 bytes); 0.0000 ETH; proxy/clone -> 0x863e572b215fd67c855d973f870266cf827aea5e | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-08/EarningFram_exp.sol) |
| 4 | Barley Finance BARL | `0x3e2324342bF5B8A1Dca42915f0489497203d640E` | Reentrancy (2024) | Slither reentrancy | promote-to-Maybe | code present (3092 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2024-01/BarleyFinance_exp.sol) |
| 5 | Peapods Finance ppPP | `0xdbB20A979a92ccCcE15229e41c9B082D5b5d7E31` | Reentrancy (2024) | Slither reentrancy | promote-to-Maybe | code present (16530 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2024-01/PeapodsFinance_exp.sol) |
| 6 | EGGX claim contract | `0xFb35DE57B117FA770761C1A344784075745F84F9` | Reentrancy (2024) | Slither reentrancy | promote-to-Maybe | code present (6217 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2024-02/EGGX_exp.sol) |
| 7 | RuggedArt market | `0xFe380fe1DB07e531E3519b9AE3EA9f7888CE20C6` | Reentrancy (2024) | Slither reentrancy | promote-to-Maybe | code present (8561 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2024-02/RuggedArt_exp.sol) |
| 8 | Game contract | `0x52d69c67536f55EfEfe02941868e5e762538dBD6` | Reentrancy and business logic flaw (2024) | Slither reentrancy | promote-to-Maybe | code present (6881 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2024-02/Game_exp.sol) |
| 9 | Penpie PendleStaking | `0x6E799758CEE75DAe3d84e09D40dc416eCf713652` | Reentrancy via fake market registration (2024) | Slither reentrancy | promote-to-Maybe | code present (2068 bytes); 0.0000 ETH; proxy/clone -> 0xadec92ad24029e74dcb91abbb2e0cffc63d17cf7 | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2024-09/Penpiexyzio_exp.sol) |
| 10 | Conic ETH pool | `0xBb787d6243a8D450659E09ea6fD82F1C859691e9` | Read-only reentrancy via Curve (2023) | Slither reentrancy (read-only form hard) | stay-No | code present (24491 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-07/Conic_exp.sol) |

## Price oracle manipulation

| # | Name | Address | Bug class | Scanner check | Expected | ETH / code | Source |
|---|---|---|---|---|---|---|---|
| 11 | Indexed Finance DEFI5 pool | `0xfa6de2697D59E88Ed7Fc4dFE5A33daC43565ea41` | Index pool weight manipulation (2021) | Economic; no direct core signal | stay-No | code present (522 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2021-10/IndexedFinance_exp.sol) |
| 12 | Inverse Finance anchor | `0x4dCf7407AE5C07f8681e1659f626E114A7667339` | Flash-loan oracle manipulation (2022) | Economic; no direct core signal | stay-No | code present (1508 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2022-06/InverseFinance_exp.sol) |
| 13 | Zunami UZD | `0xb40b6608B2743E691C9B54DdBDEe7bf03cd79f1c` | Price manipulation via cached price (2023) | Economic; no direct core signal | stay-No | code present (14165 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-08/Zunami_exp.sol) |
| 14 | UwU Lend pool | `0x2409aF0251DCB89EE3Dee572629291f9B087c668` | Oracle manipulation (2024) | Economic; no direct core signal | stay-No | code present (1779 bytes); 0.0000 ETH; proxy/clone -> 0x05bfa9157e92690b179033ca2f6dd1e86b25ea4d | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2024-06/UwuLend_First_exp.sol) |
| 15 | ERC20TokenBank exchange | `0x765b8d7Cd8FF304f796f4B6fb1BCf78698333f6D` | Price manipulation (2023) | Economic; no direct core signal | stay-No | code present (3142 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-05/ERC20TokenBank_exp.sol) |
| 16 | vETH | `0x280A8955A11FcD81D72bA1F99d265A48ce39aC2E` | Price depends on manipulable pair reserves (2024) | Economic; no direct core signal | stay-No | code present (5238 bytes); 0.3465 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2024-11/vETH_exp.sol) |
| 17 | Swerve swUSD pool | `0x329239599afB305DA0A2eC69c58F8a6697F9F88d` | StableSwap invariant manipulation (2026) | Economic; no direct core signal | stay-No | code present (1961 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2026-12/Swerve_exp.sol) |

## Flash-loan logic

| # | Name | Address | Bug class | Scanner check | Expected | ETH / code | Source |
|---|---|---|---|---|---|---|---|
| 18 | Opyn Convexity | `0x951D51bAeFb72319d9FBE941E1615938d89ABfe2` | msg.value reused inside a loop (2020) | Logic flaw; no direct core signal | stay-No | code present (16766 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2020-08/Opyn_exp.sol) |
| 19 | EFLeverVault | `0xe39fd820B58f83205Db1D9225f28105971c3D309` | Flash-loan callback not verified (2022) | open/unchecked flash callback | promote-to-Maybe | code present (24489 bytes); 0.0004 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2022-10/EFLeverVault_exp.sol) |
| 20 | Saddle USD pool | `0x824dcD7b044D60df2e89B1bB888e66D8BCf41491` | Metapool swap logic flaw (2022) | Economic; no direct core signal | stay-No | code present (16676 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2022-04/Saddle_exp.sol) |

## Rounding / precision

| # | Name | Address | Bug class | Scanner check | Expected | ETH / code | Source |
|---|---|---|---|---|---|---|---|
| 21 | KyberSwap Elastic pool | `0xFd7B111AA83b9b6F547E617C7601EfD997F64703` | Precision loss in tick math (2023) | Precision; no direct core signal | stay-No | code present (24229 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-11/KyberSwap_exp.eth.1.sol) |
| 22 | DeFiPlaza | `0xE68c1d72340aEeFe5Be76eDa63AE2f4bc7514110` | Loss of precision (2024) | Precision; no direct core signal | stay-No | code present (19064 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2024-07/DeFiPlaza_exp.sol) |
| 23 | Abracadabra CauldronV4 (MIMSpell) | `0x7259e152103756e1616A77Ae982353c3751A6a90` | Precision loss (2024) | Precision; no direct core signal | stay-No | code present (45 bytes); 0.0000 ETH; proxy/clone -> 363d3d373d3d3d363d73 | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2024-01/MIMSpell2_exp.sol) |
| 24 | DAD USDC vault | `0xE3a6c116BeE3aA23431dBE35d9182338cA4e6bfc` | Share price rounded down on burn (2026) | ERC-4626 rounding checks | stay-No | code present (7852 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2026-12/DadUSDC_exp.sol) |
| 25 | kTAF (CompoundV2 fork) | `0xf5140fC35C6f94D02d7466f793fEB0216082d7E5` | CompoundV2 inflation and rounding (2023) | Inflation checks | stay-No | code present (21094 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-10/kTAF_exp.sol) |
| 26 | MetaLend | `0x5578f2E245e932a599c46215a0cA88707230F17B` | CompoundV2 inflation (2023) | Inflation checks | stay-No | code present (24501 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-11/MetaLend_exp.sol) |

## Signature / approval

| # | Name | Address | Bug class | Scanner check | Expected | ETH / code | Source |
|---|---|---|---|---|---|---|---|
| 27 | Redacted Cartel wxBTRFLY | `0x186E55C0BebD2f69348d94C4A27556d93C5Bd36C` | Custom approval logic flaw (2022) | Approval logic; no direct core signal | stay-No | code present (7367 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2022-03/RedactedCartel_exp.sol) |
| 28 | MureDistribution (proxy) | `0x365083717eFB17F3895290BA38f20F568C7A4D8a` | Signature verification bypass (2026) | unchecked-ecrecover | promote-to-Maybe | code present (133 bytes); 0.0000 ETH; proxy/clone -> 0xc35c629d68ea3ba30ce5d0842a3b6d34362c7cd8 | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2026-05/MureDistribution_exp.sol) |
| 29 | TrustedVolumes RFQ proxy | `0xeEeEEe53033F7227d488ae83a27Bc9A9D5051756` | Signature replay (2026) | unchecked-ecrecover | promote-to-Maybe | code present (4401 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2026-05/TrustedVolumes_exp.sol) |
| 30 | Argent-style execution module (proxy) | `0x4e50aDFc953551286BBD7Fee2b2b846D1D227394` | Signature replay: relayed signatures carry no nonce (2026) | unchecked-ecrecover only if recovery is unchecked; replay itself is logic | stay-No | code present (2240 bytes); 0.0000 ETH; proxy/clone -> 0x7cd62b0258cc51ca988cafc6ff0597516c844b03 | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2026-10/Argent_exp.sol) |

## Access control

| # | Name | Address | Bug class | Scanner check | Expected | ETH / code | Source |
|---|---|---|---|---|---|---|---|
| 31 | FlippazOne NFT | `0xE85A08Cf316F695eBE7c13736C8Cc38a7Cc3e944` | Missing access control (2022) | open privilege probes | promote-to-Maybe | code present (11291 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2022-07/FlippazOne_exp.sol) |
| 32 | CIVNFT | `0xF169BD68ED72B2fdC3C9234833197171AA000580` | Lack of access control (2023) | open privilege probes | promote-to-Maybe | code present (2141 bytes); 0.0000 ETH; proxy/clone -> 0x78bd317a87d2eab65b666e9402182a949ab4eeb9 | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-07/CIVNFT_exp.sol) |
| 33 | USDT staking contract | `0x800cfD4A2ba8CE93eA2cc814Fce26c3635169017` | Lack of access control (2023) | open privilege probes | promote-to-Maybe | code present (11493 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-07/USDTStakingContract28_exp.sol) |
| 34 | NOON token | `0x6fEAc5F3792065b21f85BC118D891b33e0673bD8` | Wrong function visibility (2023) | open privilege probes | promote-to-Maybe | code present (2516 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-05/NOON_exp.sol) |
| 35 | INUMI | `0xdb27D4ff4bE1cd04C34A7cB6f47402c37Cb73459` | Access control (2024) | open privilege probes | promote-to-Maybe | code present (9369 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2024-09/INUMI_exp.sol) |
| 36 | EFVault (storage collision) | `0xBDB515028A6fA6CD1634B5A9651184494aBfD336` | Storage collision let an attacker become owner (2023) | open-initialize / proxy checks | promote-to-Maybe | code present (2141 bytes); 0.0000 ETH; proxy/clone -> 0x80cb73074a6965f60df59bf8fa3ce398ffa2702c | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-02/EFVault_exp.sol) |
| 37 | CGT | `0xF56b164efd3CFc02BA739b719B6526A6FA1cA32a` | Incorrect access control (2024) | open privilege probes | promote-to-Maybe | code present (4440 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2024-03/CGT_exp.sol) |
| 38 | DAO SoulMate | `0x82C063AFEFB226859aBd427Ae40167cB77174b68` | Incorrect access control (2024) | open privilege probes | promote-to-Maybe | code present (12469 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2024-01/DAO_SoulMate_exp.sol) |
| 39 | FILX DN404 (proxy) | `0x2c7112245Fc4af701EBf90399264a7e89205Dad4` | Access control (2024) | open privilege probes | promote-to-Maybe | code present (2227 bytes); 0.0000 ETH; proxy/clone -> 0xe58acb560fc33e283ab70c700a0f2eed0e333e0a | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2024-02/DN404_exp.sol) |
| 40 | GFOX | `0x47c4b3144de2C87a458D510C0c0911d1903d1686` | Lack of access control (2024) | open privilege probes | promote-to-Maybe | code present (3623 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2024-05/GFOX_exp.sol) |
| 41 | SuperRare RareStakingV1 | `0xfFB512B9176D527C5D32189c3e310Ed4aB2Bb9eC` | Access control (2025) | open privilege probes | promote-to-Maybe | code present (11982 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2025-07/SuperRare_exp.sol) |

## Integer overflow / underflow

| # | Name | Address | Bug class | Scanner check | Expected | ETH / code | Source |
|---|---|---|---|---|---|---|---|
| 42 | Umbrella Network staking | `0xB3FB1D01B07A706736Ca175f827e4F56021b85dE` | Underflow in withdraw (2022) | Arithmetic; no direct core signal | stay-No | code present (11962 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2022-03/Umbrella_exp.sol) |
| 43 | PANDORA token | `0xddaDF1bf44363D07E750C20219C2347Ed7D826b9` | Integer underflow (2024) | Arithmetic; no direct core signal | stay-No | code present (9191 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2024-02/PANDORA_exp.sol) |
| 44 | SCROLL token | `0xe51D3dE9b81916D383eF97855C271250852eC7B7` | Integer underflow (2024) | Arithmetic; no direct core signal | stay-No | code present (11337 bytes); 0.0036 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2024-05/SCROLL_exp.sol) |
| 45 | Truebit purchase contract | `0x764C64b2A09b09Acb100B80d8c505Aa6a0302EF2` | Overflow in purchase pricing (2026) | Arithmetic; no direct core signal | stay-No | code present (2240 bytes); 16.4513 ETH; proxy/clone -> 0xc186e6f0163e21be057e95aa135edd52508d14d3 | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2026-01/Truebit_exp.sol) |
| 46 | SNOOD token | `0xD45740aB9ec920bEdBD9BAb2E863519E59731941` | Miscalculation in _spendAllowance (2022) | Arithmetic; no direct core signal | stay-No | code present (2141 bytes); 0.0000 ETH; proxy/clone -> 0xeac2a259f3ebb8fd1097aeccaa62e73b6e43d5bf | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2022-06/Snood_exp.sol) |

## Arbitrary call / bad approval

| # | Name | Address | Bug class | Scanner check | Expected | ETH / code | Source |
|---|---|---|---|---|---|---|---|
| 47 | MEV bot 0xbadc0de | `0xbaDc0dEfAfCF6d4239BDF0b66da4D7Bd36fCF05A` | Arbitrary call (2022) | arbitrary call | promote-to-Maybe | code present (5328 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2022-09/MEVbadc0de_exp.sol) |
| 48 | BrahTOPG zapper | `0xD248B30A3207A766d318C7A87F5Cf334A439446D` | Arbitrary external call (2022) | arbitrary call | promote-to-Maybe | code present (5043 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2022-11/BrahTOPG_exp.sol) |
| 49 | Rubic proxy | `0x3335A88bb18fD3b6824b59Af62b50CE494143333` | Arbitrary external call (2022) | arbitrary call | promote-to-Maybe | code present (14070 bytes); 0.0053 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2022-12/Rubic_exp.sol) |
| 50 | CowSwap SwapGuard | `0xcD07a7695E3372aCD2B2077557DE93e667B92bd8` | Arbitrary external call (2023) | arbitrary call | promote-to-Maybe | code present (2445 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-02/CowSwap_exp.sol) |
| 51 | Revert Finance utils | `0x531110418d8591C92e9cBBFC722Db8FFb604FAFD` | Arbitrary external call (2023) | arbitrary call | promote-to-Maybe | code present (15484 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-02/RevertFinance_exp.sol) |
| 52 | SushiSwap RouteProcessor2 | `0x044b75f554b886A065b9567891e45c79542d7357` | Unchecked user input to an external call (2023) | arbitrary call | promote-to-Maybe | code present (11861 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-04/Sushi_Router_exp.sol) |
| 53 | Abracadabra ZeroXStargateLPSwapper (MIMSpell) | `0xa5564a2d1190a141CAC438c9fde686aC48a18A79` | Arbitrary external call (2023) | arbitrary call | promote-to-Maybe | code present (2557 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-06/MIMSpell_exp.sol) |
| 54 | Maestro Router 2 | `0x80a64c6D7f12C47B7c66c5B4E20E72bc1FCd5d9e` | Arbitrary external call (2023) | arbitrary call | promote-to-Maybe | code present (797 bytes); 0.0800 ETH; proxy/clone -> 0x71ea8223a24b82456f22716f787219bc15db812b | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-10/MaestroRouter2_exp.sol) |
| 55 | UniBot router | `0x126c9FbaB3A2FCA24eDfd17322E71a5e36E91865` | Arbitrary external call (2023) | arbitrary call | promote-to-Maybe | code present (23718 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-10/UniBot_exp.sol) |
| 56 | Socket Gateway | `0x3a23F943181408EAC424116Af7b7790c94Cb97a5` | Missing calldata validation (2024) | arbitrary call | promote-to-Maybe | code present (24305 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2024-01/SocketGateway_exp.sol) |
| 57 | Seneca Chamber | `0x65c210c59B43EB68112b7a4f75C8393C36491F06` | Arbitrary external call (2024) | arbitrary call | promote-to-Maybe | code present (45 bytes); 0.0000 ETH; proxy/clone -> 363d3d373d3d3d363d73 | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2024-02/Seneca_exp.sol) |
| 58 | Yodl router | `0xE3A0bc3483AE5a04DB7eF2954315133a6F7D228E` | Arbitrary call (2024) | arbitrary call | promote-to-Maybe | code present (12535 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2024-08/YodlRouter_exp.sol) |
| 59 | RnsPay | `0x4c7f92d77b331EA74092e2E347c9FD026FAA1c3f` | Arbitrary external call (2025) | arbitrary call | promote-to-Maybe | code present (7660 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2025-03/RnsPay_exp.sol) |
| 60 | 0x MainnetSettler | `0x0d0E364aa7852291883C162B22D6D81f6355428F` | Arbitrary external call (2025) | arbitrary call | promote-to-Maybe | code present (24024 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2025-03/ZeroExSettler_exp.sol) |
| 61 | Silo leverage helper (clone) | `0x160287E2D3fdCDE9E91317982fc1Cc01C1f94085` | Arbitrary call (2025) | arbitrary call | promote-to-Maybe | code present (45 bytes); 0.0000 ETH; proxy/clone -> 363d3d373d3d3d363d73 | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2025-06/SiloFinance_exp.sol) |
| 62 | Paraswap AugustusV6 | `0x00000000FdAC7708D0D360BDDc1bc7d097F47439` | Incorrect access control (2024) | arbitrary call / access control | promote-to-Maybe | code present (22508 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2024-03/Paraswap_exp.sol) |
| 63 | tCDP token | `0xda4C9Ee8373Fd1095379a3Dd457A0c78968aAF03` | Broken transferFrom allowance check (2025) | Allowance logic; no direct core signal | stay-No | code present (13823 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2025-04/tcdp_exp.sol) |

## Governance

| # | Name | Address | Bug class | Scanner check | Expected | ETH / code | Source |
|---|---|---|---|---|---|---|---|
| 64 | Build Finance governance | `0x5A6eBeB61A80B2a2a5e0B4D893D731358d888583` | DAO takeover through a proposal (2022) | Governance; no direct core signal | stay-No | code present (7108 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2022-02/BuildF_exp.sol) |
| 65 | Xave Finance DAO module | `0x8f9036732b9aa9b82D8F35e54B71faeb2f573E2F` | Malicious proposal minted tokens and transferred ownership (2022) | Governance; no direct core signal | stay-No | code present (15795 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2022-10/XaveFinance_exp.sol) |
| 66 | Yapeswap WorkersUnion DAO | `0x5D35809b5558FbD8eFa18AE1B202db1973b95DdB` | Zero-quorum governance (2026) | Governance; no direct core signal | stay-No | code present (45 bytes); 0.0000 ETH; proxy/clone -> 363d3d373d3d3d363d73 | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2026-10/Yapeswap_exp.sol) |
| 67 | X100 Senate treasury | `0x79F35A33FE2813414851c4Ae8daeacD14d822A46` | No snapshot or timelock on senate actions (2026) | Governance; no direct core signal | stay-No | code present (22972 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2026-10/X100Senate_exp.sol) |

## Bridge

| # | Name | Address | Bug class | Scanner check | Expected | ETH / code | Source |
|---|---|---|---|---|---|---|---|
| 68 | Qubit QBridge | `0x20E5E35ba29dC3B540a1aee781D0814D5c77Bce6` | address(0).safeTransferFrom did not revert (2022) | Input validation; no direct core signal | stay-No | code present (2141 bytes); 0.0000 ETH; proxy/clone -> 0xcd2cd343cfbe284220677c78a08b1648bfa39865 | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2022-01/Qubit_exp.sol) |
| 69 | Ronin bridge | `0x1A2a1c938CE3eC39b6D47113c7955bAa9DD454F2` | Validator key compromise (2022) | Off-chain keys; no direct core signal | stay-No | code present (1760 bytes); 469.3937 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2022-03/Ronin_exp.sol) |
| 70 | Orbit Chain ETH vault | `0x1Bf68A9d1EaEe7826b3593C20a0ca93293cb489a` | Validator compromise and input validation (2024) | Off-chain keys; no direct core signal | stay-No | code present (7978 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2024-01/OrbitChain_exp.sol) |
| 71 | XBridge | `0x354CCA2F55ddE182d36fE34D673430E226a3cB8C` | Logic flaw (2024) | Logic; no direct core signal | stay-No | code present (21623 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2024-04/XBridge_exp.sol) |
| 72 | zkLink Nova bridge | `0xAd16eDCF7DEB7e90096A259c81269d811544B6B6` | Cross-chain claim authentication flaw (2026) | Logic; no direct core signal | stay-No | code present (1159 bytes); 0.0000 ETH; proxy/clone -> 0x3203e813930bd710043c1d899fe38dd359307352 | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2026-10/ZkLinkNovaBridge_exp.sol) |
| 73 | Verus bridge | `0x71518580f36FeCEFfE0721F06bA4703218cD7F63` | Insufficient validation of cross-chain proof (2026) | Logic; no direct core signal | stay-No | code present (24447 bytes); 0.1324 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2026-05/VerusBridge_exp.sol) |
| 74 | MAP Protocol bridge (proxy) | `0x0000317Bec33Af037b5fAb2028f52d14658F6A56` | Arbitrary mint through the bridge (2026) | open-mint | promote-to-Maybe | code present (133 bytes); 0.0192 ETH; proxy/clone -> 0x5d287a93366c0ada471440699966b34b6cd6bfa6 | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2026-05/MAPProtocol_exp.sol) |

## Other logic

| # | Name | Address | Bug class | Scanner check | Expected | ETH / code | Source |
|---|---|---|---|---|---|---|---|
| 75 | Team Finance LockToken | `0x48D118C9185e4dBAFE7f3813F8F29EC8a6248359` | Liquidity migration flaw (2022) | Logic; no direct core signal | stay-No | code present (23411 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2022-10/TeamFinance_exp.sol) |
| 76 | MetaPool mpETH | `0x48AFbBd342F64EF8a9Ab1C143719b63C2AD81710` | Infinite mint via unvalidated ERC-4626 mint (2025) | open-mint | promote-to-Maybe | code present (2227 bytes); 0.0215 ETH; proxy/clone -> 0x56c517308ec9dcbe1db9d38e8b42bc7a948f7ffa | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2025-06/MetaPool_exp.sol) |
| 77 | Unilend position (clone) | `0x4E34DD25Dbd367B1bF82E1B5527DBbE799fAD0d0` | Logic flaw (2025) | Logic; no direct core signal | stay-No | code present (45 bytes); 0.0000 ETH; proxy/clone -> 363d3d373d3d3d363d73 | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2025-01/Unilend_exp.sol) |
| 78 | Swapos V2 | `0x8ce2F9286F50FbE2464BFd881FAb8eFFc8Dc584f` | Incorrect k invariant (2023) | Economic; no direct core signal | stay-No | code present (14946 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2023-04/Swapos_exp.sol) |
| 79 | Bankroll Stack Plus | `0x7B3611b0AfFc27D212A68293831d3B55354B802F` | Incorrect dividend calculation (2025) | Economic; no direct core signal | stay-No | code present (10191 bytes); 0.0000 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2025-06/BankrollStackPlus_exp.sol) |
| 80 | X7 Finance X7Pioneer | `0x70000299Ee8910cCaCD97B1bB560E34F49c9e4f7` | Reward accounting flaw in claimRewards (2026) | Accounting logic; no direct core signal | stay-No | code present (11025 bytes); 0.0216 ETH | [src](https://github.com/SunWeb3Sec/DeFiHackLabs/blob/main/src/test/2026-10/X7Finance_exp.sol) |

## Honeypot / ponzi

| # | Name | Address | Bug class | Scanner check | Expected | ETH / code | Source |
|---|---|---|---|---|---|---|---|
| 81 | EthereumPyramid (ponzi) | `0x7011f3edC7Fa43c81440f9f43a6458174113B162` | Ponzi scheme contract (ethereum-ponzi dataset) | Ponzi economics; no direct core signal | stay-No | code present (3237 bytes); 69.3000 ETH | [src](https://github.com/blockchain-unica/ethereum-ponzi/blob/main/ponzi-addresses.csv) |
| 82 | TreasureChest (ponzi) | `0x4865E85C72a27cA6c362DA75BA6707C07464B953` | Ponzi scheme contract (ethereum-ponzi dataset) | Ponzi economics; no direct core signal | stay-No | code present (1474 bytes); 0.1669 ETH | [src](https://github.com/blockchain-unica/ethereum-ponzi/blob/main/ponzi-addresses.csv) |
| 83 | Ethstick (ponzi) | `0xbA6284cA128d72B25f1353FadD06Aa145D9095Af` | Ponzi scheme contract (ethereum-ponzi dataset) | Ponzi economics; no direct core signal | stay-No | code present (9122 bytes); 0.6620 ETH | [src](https://github.com/blockchain-unica/ethereum-ponzi/blob/main/ponzi-addresses.csv) |
| 84 | Doubler2 (ponzi) | `0xfD2487cc0e5dCe97F08BE1Bc8eF1DCE8D5988B4D` | Ponzi scheme contract (ethereum-ponzi dataset) | Ponzi economics; no direct core signal | stay-No | code present (1110 bytes); 32.4355 ETH | [src](https://github.com/blockchain-unica/ethereum-ponzi/blob/main/ponzi-addresses.csv) |
| 85 | GreedPit (ponzi) | `0x446D1696a5527018453cdA3d67aa4C2cd189b9f6` | Ponzi scheme contract (ethereum-ponzi dataset) | Ponzi economics; no direct core signal | stay-No | code present (8123 bytes); 22.8561 ETH | [src](https://github.com/blockchain-unica/ethereum-ponzi/blob/main/ponzi-addresses.csv) |
| 86 | LuckyDoubler (ponzi) | `0xF767fCA8e65d03fE16D4e38810f5E5376c3372A8` | Ponzi scheme contract (ethereum-ponzi dataset) | Ponzi economics; no direct core signal | stay-No | code present (2680 bytes); 0.2000 ETH | [src](https://github.com/blockchain-unica/ethereum-ponzi/blob/main/ponzi-addresses.csv) |
| 87 | Quadrupler (ponzi) | `0xa379BbdD0aF814502EB9b38D475C7FA7411Bb4eC` | Ponzi scheme contract (ethereum-ponzi dataset) | Ponzi economics; no direct core signal | stay-No | code present (1084 bytes); 1.5000 ETH | [src](https://github.com/blockchain-unica/ethereum-ponzi/blob/main/ponzi-addresses.csv) |

## Control

| # | Name | Address | Bug class | Scanner check | Expected | ETH / code | Source |
|---|---|---|---|---|---|---|---|
| 88 | Aave V3 Pool (proxy) | `0x87870Bca3F3fD6335C3F4ce8392D69350B4fA4E2` | Control | Should stay No | stay-No | code present (2400 bytes); 0.0000 ETH; proxy/clone -> 0x4295fe69b3e978eb511e4558b4407ad871612fcb | [src](https://aave.com/docs/resources/addresses) |
| 89 | Compound cETH | `0x4Ddc2D193948926D02f9B1fE9e1daa0718270ED5` | Control | Should stay No | stay-No | code present (19629 bytes); 19475.5213 ETH | [src](https://docs.compound.finance/v2/) |
| 90 | Compound cDAI | `0x5d3a536E4D6DbD6114cc1Ead35777bAB948E3643` | Control | Should stay No | stay-No | code present (7608 bytes); 0.0000 ETH | [src](https://docs.compound.finance/v2/) |
| 91 | Lido stETH (proxy) | `0xae7ab96520DE3A18E5e111B5EaAb095312D7fE84` | Control | Should stay No | stay-No | code present (1035 bytes); 55706.4239 ETH | [src](https://docs.lido.fi/deployed-contracts/) |
| 92 | Maker Vat | `0x35D1b3F3D7966A1DFe207aa4514C12a259A0492B` | Control | Should stay No | stay-No | code present (13493 bytes); 0.0000 ETH | [src](https://chainlog.makerdao.com/) |
| 93 | Curve 3pool | `0xbEbc44782C7dB0a1A60Cb6fe97d0b483032FF1C7` | Control | Should stay No | stay-No | code present (21199 bytes); 0.0000 ETH | [src](https://docs.curve.finance/) |
| 94 | Balancer V2 Vault | `0xBA12222222228d8Ba445958a75a0704d566BF2C8` | Control | Should stay No | stay-No | code present (24512 bytes); 0.0000 ETH | [src](https://docs.balancer.fi/reference/contracts/deployment-addresses/mainnet.html) |
| 95 | ENS Registry | `0x00000000000C2E074eC69A0dFb2997BA6C7d2e1e` | Control | Should stay No | stay-No | code present (5346 bytes); 0.0000 ETH | [src](https://docs.ens.domains/learn/deployments/) |
| 96 | Safe singleton 1.3.0 | `0xd9Db270c1B5E3Bd161E8c8503c55cEABeE709552` | Control | Should stay No | stay-No | code present (22958 bytes); 0.1634 ETH | [src](https://github.com/safe-global/safe-deployments) |
| 97 | 1inch Aggregation Router V5 | `0x1111111254EEB25477B68fb85Ed929f73A960582` | Control | Should stay No | stay-No | code present (22484 bytes); 0.0000 ETH | [src](https://github.com/1inch/1inch-v5-contracts) |

## No-code edge case

| # | Name | Address | Bug class | Scanner check | Expected | ETH / code | Source |
|---|---|---|---|---|---|---|---|
| 98 | TheGame2 (ponzi, no code) | `0xb5afF01F3E820735faC9aBB594Dc9993CB9E5bD2` | Ponzi contract from the ethereum-ponzi dataset; no code remains on mainnet | No code left: no-code path | no-code edge case | selfdestructed / no code; 8.0100 ETH left | [src](https://github.com/blockchain-unica/ethereum-ponzi/blob/main/ponzi-addresses.csv) |
| 99 | BankWithInterest (ponzi, no code) | `0x99925CC9a57f5E473Ff22314CFE0627A0bfcceb4` | Ponzi contract from the ethereum-ponzi dataset; no code remains on mainnet | No code left: no-code path | no-code edge case | selfdestructed / no code; 0.0 ETH | [src](https://github.com/blockchain-unica/ethereum-ponzi/blob/main/ponzi-addresses.csv) |
| 100 | AFreeEtherADay (ponzi, no code) | `0x9d31FF892f984a83e8b342a5Ece8e8911Ed909e0` | Ponzi contract from the ethereum-ponzi dataset; no code remains on mainnet | No code left: no-code path | no-code edge case | selfdestructed / no code; 0.0 ETH | [src](https://github.com/blockchain-unica/ethereum-ponzi/blob/main/ponzi-addresses.csv) |

## Notes

- Known exploited or disclosed bugs: 87 rows (all groups except the 10 controls and the 3 no-code edge cases).
- Sources: DeFiHackLabs proof-of-concept files, and the ethereum-ponzi dataset for ponzi and no-code rows.
- Dropped during verification: SWC registry example addresses that are on Ropsten or are literals inside sample source rather than deployed mainnet contracts; draft addresses that pointed at a token or pool instead of the labeled vulnerable contract were replaced with the labeled address.
- Proxy and clone rows are scanned at the proxy address, as in set 1.
