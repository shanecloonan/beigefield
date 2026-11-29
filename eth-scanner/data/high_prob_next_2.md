# Next high-probability DefiLlama tranche (500 contracts)

Generated 2026-11-29T05:16:42Z · chain: ethereum · 500 contracts

Same method as `high_prob_next.json`. Addresses come from the public DefiLlama adapter source. A public Ethereum RPC measured the balance, and the account has code. `high_prob_next.json` is unchanged.

## Cutoff

- **Band:** measured ETH plus major tokens (WETH, USDC, USDT, DAI, WBTC, stETH, wstETH, USDe, and other priced mainnet assets), at least $5,000 and at most $9,000,000.
- **RPC:** public Ethereum endpoint only. Alchemy compute units used: 0.
- **Prior:** the same drain-probability prior as the first tranche (structural signals, unaudited one step higher, floor 0.1, cap 0.5).
- **Not this file:** the master list, list 2, `high_prob_next.json`, the held-candidate pool, every small-value queue, the signal-rerun seed, and the seen skip list.
- **Pool:** 19354 adapter addresses were new. 502 measured inside the band and had code. This file keeps the first 500 by prior, then dollars.

## Queue

| # | address | protocol | category | est_usd_held | drain_probability | audits |
|---|---|---|---|---|---|---|
| 1 | `0xfec2adfa296fe189f53089fd5ccd8c28dd559cf2` | mStable V2 | CDP | 1037100.58 | 0.40 | 0 |
| 2 | `0x1ab9e92cfde84f38868753d30ffc43f812b803c5` | ZeroLend Vaults | Risk Curators | 281516.63 | 0.40 | 0 |
| 3 | `0xeb85b2e12320a123d447ca0da26b49e666b799db` | Percent Finance | Lending | 36274.57 | 0.40 | 0 |
| 4 | `0xe867be952ee17d2d294f2de62b13b9f4af521e9a` | Percent Finance | Lending | 29879.75 | 0.40 | 0 |
| 5 | `0x19c56cb20e6e9598fc4d22318436f34981e481f9` | Pine Protocol | NFT Lending | 7309.51 | 0.40 | 0 |
| 6 | `0x3fc5c0e19b6287f25eb271c2e8e7ba898fe7ab29` | DYAD | CDP | 5513.75 | 0.40 | 0 |
| 7 | `0xf820fb4680712cd7263a0d3d024d5b5aea82fd70` | Lista Lending | Lending | 7420560.45 | 0.30 | 2 |
| 8 | `0x1637e4e9941d55703a7a5e7807d6ada3f7dcd61b` | Inverse Finance FiRM | CDP | 3596426.57 | 0.30 | 2 |
| 9 | `0x3dfd23a6c5e8bbcfc9581d2e864a68feb6a076d3` | Aave V1 | Lending | 3334275.99 | 0.30 | 2 |
| 10 | `0x983aeaaa0d0426839158435c43725ea7f45d4137` | cap | Lending | 1469230.56 | 0.30 | 2 |
| 11 | `0x01980bd1b58313bd3767f6adc75af8b6464f3db7` | Flying Tulip Lend | Lending | 1177020.54 | 0.30 | 2 |
| 12 | `0x5052d3cc819f53116641e89b96ff4cd1ee80b182` | Decentralized Euro | CDP | 1147488.62 | 0.30 | 2 |
| 13 | `0xf047ab4c75cebf0eb9ed34ae2c186f3611aeafa6` | Fluid Lending | Lending | 692976.78 | 0.30 | 2 |
| 14 | `0x25751853eab4d0eb3652b5eb6ecb102a2789644b` | Ribbon | Options Vault | 616933.31 | 0.30 | 2 |
| 15 | `0x62d63197660c080236193ca60b70e49a08e90368` | Aave V4 | Lending | 545204.22 | 0.30 | 2 |
| 16 | `0xd4937682df3c8aef4fe912a96a74121c0829e664` | Fluidity Money | CDP | 508455.19 | 0.30 | 2 |
| 17 | `0x629e39da1db5654fe59cae31d48caebb8dc2a9c6` | Clearpool Lending | Uncollateralized Lending | 454635.02 | 0.30 | 2 |
| 18 | `0x7127bb9d9ad0f47b8da9087e634d67f3946f840e` | Flying Tulip Lend | Lending | 301840.31 | 0.30 | 2 |
| 19 | `0x70e36f6bf80a52b3b46b3af8e106cc0ed743e8e4` | Wing Finance | Lending | 291827.67 | 0.30 | 2 |
| 20 | `0x26fa3fffb6efe8c1e69103acb4044c26b9a106a9` | Abracadabra Spell | CDP | 289523.08 | 0.30 | 2 |
| 21 | `0x38ea452219524bb87e18de1c24d3bb59510bd783` | Abracadabra Spell | CDP | 264796.40 | 0.30 | 2 |
| 22 | `0x476310e34d2810f7d79c43a74e4d79405bd7a925` | VETRO | CDP | 264259.81 | 0.30 | 2 |
| 23 | `0xb97e6219b0836e21ae671358e746f03dcdbcb6d8` | River Omni-CDP | CeDeFi | 224513.70 | 0.30 | 2 |
| 24 | `0x173ae6283a717b6cdd5491eac5f82c082a8c674b` | Parallel Protocol V2 | CDP | 210981.93 | 0.30 | 2 |
| 25 | `0x6042755ecca71a1be9c7091441ca5beaa6b520e4` | JPY DeFi | CDP | 162187.12 | 0.30 | 2 |
| 26 | `0x808c3ba97268dbf9695b1ec10729e09c7e67a9e3` | BiFi | Lending | 162090.06 | 0.30 | 2 |
| 27 | `0x0fabaf48bbf864a3947bdd0ba9d764791a60467a` | Ribbon | Options Vault | 157024.27 | 0.30 | 2 |
| 28 | `0xc02392336420bb54ce2da8a8aa4b118f2dceeb04` | Beta Finance V1 | Lending | 140917.13 | 0.30 | 2 |
| 29 | `0x917cee801a67f933f2e6b33fc0cd1ed2d5909d88` | Fluid Lending | Lending | 139202.22 | 0.30 | 2 |
| 30 | `0xe04e8ae290965ad4f7e40c68041c493d2e89cdc3` | Ribbon | Options Vault | 124497.87 | 0.30 | 2 |
| 31 | `0x98eb27e5f24fb83b7d129d789665b08c258b4ccf` | QiDao | CDP | 106104.18 | 0.30 | 2 |
| 32 | `0x434558cb1ebe9950e8a66f1ef8a15a473dce7d8c` | cap | Lending | 81484.17 | 0.30 | 2 |
| 33 | `0x7fdcdad3b4a67e00d9fd5f22f4fd89a5fa4f57ba` | dForce Lending | Lending | 74374.68 | 0.30 | 2 |
| 34 | `0x128647690c7733593aa3dd149eebc5e256e79217` | BiFi | Lending | 61589.25 | 0.30 | 2 |
| 35 | `0x74cac868f2254f1a6b7ca951f0d86eac4a65c132` | Beta Finance V1 | Lending | 58400.74 | 0.30 | 2 |
| 36 | `0x70c4f75ebaf99e24d775c91867b1a844da6ef6fd` | Fungify | Lending | 55974.36 | 0.30 | 2 |
| 37 | `0xa62571ebdffabc3051a2e5b9e1f57b23d830c8fd` | cap | Lending | 55128.17 | 0.30 | 2 |
| 38 | `0x355c665e101b9da58704a8fddb5feef210ef20c0` | dForce Lending | Lending | 50935.99 | 0.30 | 2 |
| 39 | `0x9bd52f2805c6af014132874124686e7b248c2cbb` | Reservoir Protocol | CDP | 42089.86 | 0.30 | 2 |
| 40 | `0xf4d2888d29d722226fafa5d9b24f9164c092421e` | Beta Finance V1 | Lending | 37939.44 | 0.30 | 2 |
| 41 | `0x6efeddf9269c3683ba516cb0e2124fe335f262a2` | Parallel Protocol V3 | CDP | 35652.28 | 0.30 | 2 |
| 42 | `0xb8374e4dff99202292da2fe34425e1de665b67e6` | River Omni-CDP | CeDeFi | 35590.72 | 0.30 | 2 |
| 43 | `0xab2726daf820aa9270d14db9b18c8d187cbf2f30` | Reservoir Protocol | CDP | 35107.61 | 0.30 | 2 |
| 44 | `0x4809010926aec940b550d34a46a52739f996d75d` | Reservoir Protocol | CDP | 29532.91 | 0.30 | 2 |
| 45 | `0x3c3e283353f4349f6424151583a8353e8f40f2b1` | Wing Finance | Lending | 27135.92 | 0.30 | 2 |
| 46 | `0xba98fc35c9dfd69178ad5dce9fa29c64554783b5` | Reservoir Protocol | CDP | 22443.83 | 0.30 | 2 |
| 47 | `0xac586e941d5846b79cef71c8aef3ecc50be12dcb` | River Omni-CDP | CeDeFi | 22122.87 | 0.30 | 2 |
| 48 | `0x40d16fc0246ad3160ccc09b8d0d3a2cd28ae6c2f` | Reservoir Protocol | CDP | 19998.66 | 0.30 | 2 |
| 49 | `0x08650bb9dc722c9c8c62e79c2bafa2d3fc5b3293` | Impermax V2 | Lending | 19904.56 | 0.30 | 2 |
| 50 | `0xdf0770df86a8034b3efef0a1bb3c889b8332ff56` | Abracadabra Spell | CDP | 19544.52 | 0.30 | 2 |
| 51 | `0xa1da0580fa96129e753d736a5901c31df5ec5edf` | Ribbon | Options Vault | 18276.40 | 0.30 | 2 |
| 52 | `0xacd147a5bbcb7166c5bb13a9354ad7a59b99fb4d` | 3Jane Options | Options Vault | 17993.77 | 0.30 | 2 |
| 53 | `0xcdc3dd86c99b58749de0f697dfc1abe4be22216d` | Paladin Vote | Lending | 16123.06 | 0.30 | 2 |
| 54 | `0x33d0568941c0c64ff7e0fb4fba0b11bd37deed9f` | Ramp | CDP | 9467.63 | 0.30 | 2 |
| 55 | `0xfb2f545a9ad62f38fe600e24f75ecd790d30a7ba` | SYNC Network | NFT Lending | 8574.51 | 0.30 | 2 |
| 56 | `0x15315dfc9e2cc4f7f5456323ab7010a1a74a337d` | MYSO V1 | Lending | 8274.87 | 0.30 | 2 |
| 57 | `0x1ed460d149d48fa7d91703bf4890f97220c09437` | TrueFi | Uncollateralized Lending | 7871.69 | 0.30 | 2 |
| 58 | `0x19854c9a5ffa8116f48f984bdf946fb9cea9b5f7` | Ribbon | Options Vault | 6725.19 | 0.30 | 2 |
| 59 | `0xa47c8bf37f92abed4a126bda807a7b7498661acd` | Abracadabra Spell | CDP | 6555.18 | 0.30 | 2 |
| 60 | `0xcccc62962d17b8914c62d74ffb843d73b2a3cccc` | cap | Lending | 5747.76 | 0.30 | 2 |
| 61 | `0x1db1afd9552eeb28e2e36597082440598b7f1320` | Gravita Protocol | CDP | 5225.87 | 0.30 | 2 |
| 62 | `0x39aa39c021dfbae8fac545936693ac917d5e7563` | Set Protocol | Indexes | 3043818.00 | 0.20 | 2 |
| 63 | `0x5b67871c3a857de81a1ca0f9f7945e5670d986dc` | Set Protocol | Indexes | 629118.31 | 0.20 | 2 |
| 64 | `0x64187ae08781b09368e6253f9e94951243a493d5` | Opyn Squeeth | Derivatives | 402787.03 | 0.20 | 0 |
| 65 | `0xd87a19ff681ae98bf10d2220d1ae3fbd374ade4e` | CIAN Yield Layer | Yield Aggregator | 247111.09 | 0.20 | 0 |
| 66 | `0xaedcfcdd80573c2a312d15d6bb9d921a01e4fb0f` | Reserve Protocol | Indexes | 181695.32 | 0.20 | 2 |
| 67 | `0xaaaaaaaaa24eeeb8d57d431224f73832bc34f688` | Ambient | Dexs | 154672.13 | 0.20 | 0 |
| 68 | `0x47110d43175f7f2c2425e7d15792acc5817eb44f` | Index Coop | Indexes | 130390.81 | 0.20 | 2 |
| 69 | `0x2af1df3ab0ab157e1e2ad8f88a7d04fbea0c7dc6` | Index Coop | Indexes | 75117.09 | 0.20 | 2 |
| 70 | `0x69d210d3b60e939bfa6e87cccc4fab7e8f44c16b` | Katana Pre-Launch | Farm | 72993.90 | 0.20 | 0 |
| 71 | `0xb8b295df2cd735b15be5eb419517aa626fc43cd5` | stake.link liquid | Liquid Staking | 72070.24 | 0.20 | 0 |
| 72 | `0xaa3cb36be406e6cf208d218fd214e0f1a71e957d` | UltraYield Curator | Risk Curators | 59446.21 | 0.20 | 0 |
| 73 | `0xfc0d6cf33e38bce7ca7d89c0e292274031b7157a` | UniFarm | Yield | 53896.21 | 0.20 | 2 |
| 74 | `0xb6260b8b0bcdcbb7a57f86b074a7e03a095106f0` | Hashflow | DEX Aggregator | 52156.30 | 0.20 | 0 |
| 75 | `0x33d63ba1e57e54779f7ddaeaa7109349344cf5f1` | Index Coop | Indexes | 51200.55 | 0.20 | 2 |
| 76 | `0xf3bcedab2998933c6aad1cb31430d8bab329dd8c` | Alongside | Indexes | 50258.07 | 0.20 | 2 |
| 77 | `0xb13aa2d0345b0439b064f26b82d8dcf3f508775d` | CIAN Yield Layer | Yield Aggregator | 42873.53 | 0.20 | 0 |
| 78 | `0xec1d6163e05b3f5d0fb8f354881f6c8b793ad612` | Faroo | Liquid Staking | 40839.83 | 0.20 | 0 |
| 79 | `0x7d1afa7b718fb893db30a3abc0cfc608aacfebb0` | Hashflow | DEX Aggregator | 40696.38 | 0.20 | 0 |
| 80 | `0x80128dbb9f07b93dde62a6daeadb69ed14a7d354` | Spark Savings | Yield | 33552.00 | 0.20 | 0 |
| 81 | `0x443366a7a5821619d8d57405511e4fadd9964771` | Cryptex V1 | Indexes | 26638.94 | 0.20 | 2 |
| 82 | `0xada0a1202462085999652dc5310a7a9e2bf3ed42` | Index Coop | Indexes | 18057.99 | 0.20 | 2 |
| 83 | `0x86c077092018077df34ff44d5d7d3f9a2df03bef` | Memento DFM | Indexes | 16277.58 | 0.20 | 2 |
| 84 | `0x5afe266ab4e43c32bad5459fe8df116dd5541222` | Hashflow | DEX Aggregator | 14989.13 | 0.20 | 0 |
| 85 | `0xe794ffecc16a8e5f5c7d7818322ba7fe41a63f72` | Hashflow | DEX Aggregator | 14557.65 | 0.20 | 0 |
| 86 | `0xbdfe29d9e42ea541c581eef6cf3a2bb27b51e2c4` | Cook Finance | Indexes | 11601.18 | 0.20 | 2 |
| 87 | `0xe76ffee8722c21b390eebe71b67d95602f58237f` | unshETH | Indexes | 11251.90 | 0.20 | 2 |
| 88 | `0x9702230a8ea53601f5cd2dc00fdbc13d4df4a8c7` | Hashflow | DEX Aggregator | 11185.45 | 0.20 | 0 |
| 89 | `0x0a9ea3a5a26ac80535046f0fd004523cf5c03bb5` | CIAN Yield Layer | Yield Aggregator | 11000.44 | 0.20 | 0 |
| 90 | `0x60c5bf43140d6341bebfe13293567fafbe01d65b` | DeHive | Indexes | 6179.95 | 0.20 | 2 |
| 91 | `0xf7cb66145c5fbc198cd4e43413b61786fb12df95` | CIAN Yield Layer | Yield Aggregator | 5878.85 | 0.20 | 0 |
| 92 | `0xe5018913f2fdf33971864804ddb5fca25c539032` | Ora Protocol | Farm | 5649.79 | 0.20 | 0 |
| 93 | `0x472425cc95be779126afa4aa17980210d299914f` | UltraYield Curator | Risk Curators | 5626.05 | 0.20 | 0 |
| 94 | `0x8d782c5806607e9aafb2ac38c1da3838edf8bd03` | BasketDAO | Indexes | 5298.81 | 0.20 | 2 |
| 95 | `0x36c833eed0d376f75d1ff9dfdee260191336065e` | Index Coop | Indexes | 5147.34 | 0.20 | 2 |
| 96 | `0xfe895436dbbdf64930c4480136f851e41d7db948` | Hashflow | DEX Aggregator | 5085.50 | 0.20 | 0 |
| 97 | `0x841d3b6660663ed4b0d9b9edaee6642e05a4e182` | NEOPIN Liquid | Liquid Staking | 5069.06 | 0.20 | 0 |
| 98 | `0xb1748c79709f4ba2dd82834b8c82d4a505003f27` | Frax | Algo-Stables | 8973823.01 | 0.10 | 2 |
| 99 | `0x3557bd3d422300198719710cc3f00194e1c20a46` | Tokenlon AMM | Dexs | 8781965.12 | 0.10 | 2 |
| 100 | `0x5fbaa3a3b489199338fbd85f7e3d444dc0504f33` | Frax | Algo-Stables | 7902226.79 | 0.10 | 2 |
| 101 | `0xaa10db8804d076601999c7cd769e02e44a99d5b2` | KuCoin | CEX | 7524355.56 | 0.10 | 0 |
| 102 | `0x37e4d1cd3fe31edf473ebcf3b6a75f419c8839d1` | KuCoin | CEX | 7500016.34 | 0.10 | 0 |
| 103 | `0xec6b8a3f3605b083f7044c0f31f2cac0caf1d469` | Convex Finance | Yield | 7367941.78 | 0.10 | 2 |
| 104 | `0xf0bb20865277abd641a307ece5ee04e79073416c` | Veda | Onchain Capital Allocator | 7327323.58 | 0.10 | 2 |
| 105 | `0x356b8d89c1e1239cbbb9de4815c39a1474d5ba7d` | Spark Liquidity Layer | Onchain Capital Allocator | 7197270.66 | 0.10 | 2 |
| 106 | `0xdd276dc5223d0120f9bf1776f38957cc8da23cb0` | KuCoin | CEX | 7070215.43 | 0.10 | 0 |
| 107 | `0xdc71366effa760804dcfc3edf87fa2a6f1623304` | Morph Bridge | Bridge | 7054293.73 | 0.10 | 0 |
| 108 | `0xd91efec7e42f80156d1d9f660a69847188950747` | KuCoin | CEX | 6444934.65 | 0.10 | 0 |
| 109 | `0x3ed3b47dd13ec9a98b44e6204a523e766b225811` | Hinkal | Privacy | 6222815.13 | 0.10 | 2 |
| 110 | `0x76237bcfdbe8e06fb774663add96216961df4ff3` | Hinkal | Privacy | 6004455.29 | 0.10 | 2 |
| 111 | `0xdf1ac1ac255d91f5f4b1e3b4aef57c5350f64c7a` | MorpheusAI | AI Agents | 5878242.78 | 0.10 | 2 |
| 112 | `0xb5ce3ca2c774b72955c25875022fdd91f7a7b938` | KPK | Risk Curators | 5694605.99 | 0.10 | 2 |
| 113 | `0x41836676f779c4188499c301df67aa9a0510fd6f` | OKX | CEX | 5557929.84 | 0.10 | 0 |
| 114 | `0xb47e3cd837ddf8e4c57f05d70ab865de6e193bbb` | TokenWorks | NFT Automated Strategies | 4866795.12 | 0.10 | 0 |
| 115 | `0x816f722424b49cf1275cc86da9840fbd5a6167e9` | Orderly Bridge | Bridge | 4845903.07 | 0.10 | 2 |
| 116 | `0x7dee0120739b7ec048b469939efb178adbbb19b2` | Sentora Curator | Risk Curators | 4773971.14 | 0.10 | 0 |
| 117 | `0x70a0a7be87deb51e1fab16d4f2bf00be1510e476` | treasury |  | 4764923.02 | 0.10 | — |
| 118 | `0x52cb8a621610cc3ccf498a1981a8ae7ad6b8ab2a` | Rumpel Labs | Synthetics | 4509457.23 | 0.10 | 2 |
| 119 | `0x65c9a641afceb9c0e6034e558a319488fa0fa3be` | Concentrator | Yield | 4130676.01 | 0.10 | 2 |
| 120 | `0xe8c15aad9d4cd3f59c9dfa18828b91a8b2c49596` | KuCoin | CEX | 4000000.00 | 0.10 | 0 |
| 121 | `0x32a6268f9ba3642dda7892add74f1d34469a4259` | Spark Liquidity Layer | Onchain Capital Allocator | 3996970.35 | 0.10 | 2 |
| 122 | `0xc128a9954e6c874ea3d62ce62b468ba073093f25` | Aura | Yield | 3781607.22 | 0.10 | 2 |
| 123 | `0x1982b2f5814301d4e9a8b0201555376e62f82428` | CIAN Automation | Yield | 3394148.30 | 0.10 | 2 |
| 124 | `0x5b8c556b8b2a78696f0b9b830b3d67623122e270` | Yearn Finance | Yield Aggregator | 3348156.83 | 0.10 | 2 |
| 125 | `0x77b2043768d28e9c9ab44e1abfc95944bce57931` | Stargate V2 | Cross Chain Bridge | 3325633.30 | 0.10 | 2 |
| 126 | `0xf7b52be96b229dc63e6301bea175a1b5f756c274` | OKX | CEX | 3111462.65 | 0.10 | 0 |
| 127 | `0x5198cb44d7b2e993ebdda9cad3b9a0eaa32769d2` | Rumpel Labs | Synthetics | 3099390.75 | 0.10 | 2 |
| 128 | `0xa1e2481a9cd0cb0447eeb1cbc26f1b3fff3bec20` | Sonic Gateway | Canonical Bridge | 3045357.02 | 0.10 | 2 |
| 129 | `0xd793281182a0e3e023116004778f45c29fc14f19` | Gate | CEX | 3006212.87 | 0.10 | 0 |
| 130 | `0x933597a323eb81cae705c5bc29985172fd5a3973` | Stargate V2 | Cross Chain Bridge | 3004409.48 | 0.10 | 2 |
| 131 | `0x5e362eb2c0706bd1d134689ec75176018385430b` | Rumpel Labs | Synthetics | 2876713.24 | 0.10 | 2 |
| 132 | `0x1aa23cdfc941f6b54251c72012a9bfa4bf5394d6` | NaraUSD | RWA | 2757128.91 | 0.10 | 2 |
| 133 | `0xc21b08c16458202593d4d9b26b9984ee67b38bbd` | ZyFAI | AI Agents | 2625084.90 | 0.10 | 2 |
| 134 | `0xc8418af6358ffdda74e09ca9cc3fe03ca6adc5b0` | Convex Finance | Yield | 2613581.74 | 0.10 | 2 |
| 135 | `0x86fb84e92c1eedc245987d28a42e123202bd6701` | Unslashed | Insurance | 2448013.82 | 0.10 | 2 |
| 136 | `0xec417ccb6dd26868cca993a92f37217b1d4b3c2f` | Theo Network thUSD | RWA | 2411092.58 | 0.10 | 2 |
| 137 | `0x90c1f9220d90d3966fbee24045edd73e1d588ad5` | Cove Boosties | Yield Aggregator | 2385732.46 | 0.10 | 2 |
| 138 | `0xbc4b4ac47582c3e38ce5940b80da65401f4628f1` | K3 Capital | Risk Curators | 2231872.76 | 0.10 | 2 |
| 139 | `0xcf5ea1b38380f6af39068375516daf40ed70d299` | Stader | Liquid Staking | 2183804.85 | 0.10 | 2 |
| 140 | `0xebf6c883a1d60ab38c8ed4780aadbfe4c805ed4f` | OKX | CEX | 2108981.08 | 0.10 | 0 |
| 141 | `0x783129e4d7ba0af0c896c239e57c06df379aae8c` | Stargate V2 | Cross Chain Bridge | 2087467.19 | 0.10 | 2 |
| 142 | `0x1498bd576454159bb81b5ce532692a8752d163e8` | Delta Financial | Options | 2086991.29 | 0.10 | 0 |
| 143 | `0x649765821d9f64198c905ec0b2b037a4a52bc373` | Bancor V3 | Dexs | 1973318.72 | 0.10 | 2 |
| 144 | `0x21dbba985eea6ba7f27534a72ccb292eba1d2c7c` | Turtle Club | Onchain Capital Allocator | 1962175.54 | 0.10 | 0 |
| 145 | `0x586675a3a46b008d8408933cf42d8ff6c9cc61a1` | YO Protocol | Yield Aggregator | 1819989.97 | 0.10 | 2 |
| 146 | `0xef417fce1883c6653e7dc6af7c6f85ccde84aa09` | Veda | Onchain Capital Allocator | 1783935.86 | 0.10 | 2 |
| 147 | `0x87d0d6c8cdd71a658ecf1566f13e4cbc562beaf9` | OKX | CEX | 1769795.37 | 0.10 | 0 |
| 148 | `0x4832517f832f63b983fd43cfb15150fad4ffc5f0` | OKX | CEX | 1681503.29 | 0.10 | 0 |
| 149 | `0x616de58c011f8736fa20c7ae5352f7f6fb9f0669` | KPK | Risk Curators | 1661135.53 | 0.10 | 2 |
| 150 | `0xac0047886a985071476a1186be89222659970d65` | Hinkal | Privacy | 1652390.42 | 0.10 | 2 |
| 151 | `0xfc6e18e22ad11592494b3d541ba25af63a807527` | treasury |  | 1611478.74 | 0.10 | — |
| 152 | `0x308861a430be4cce5502d0a12724771fc6daf216` | ether.fi Stake | Liquid Staking | 1605153.14 | 0.10 | 2 |
| 153 | `0xa9d17f6d3285208280a1fd9b94479c62e0aaba64` | KPK | Risk Curators | 1557652.79 | 0.10 | 2 |
| 154 | `0xdff2aea378e41632e45306a6de26a7e0fd93ab07` | treasury |  | 1450417.37 | 0.10 | — |
| 155 | `0xb8f275fbf7a959f4bce59999a2ef122a099e81a8` | Symbiosis | Cross Chain Bridge | 1434326.90 | 0.10 | 2 |
| 156 | `0xee6ef8ba56a6f969eac852473c6bac522221893a` | OKX | CEX | 1416795.07 | 0.10 | 0 |
| 157 | `0x3a43aec53490cb9fa922847385d82fe25d0e9de7` | YO Protocol | Yield Aggregator | 1333756.46 | 0.10 | 2 |
| 158 | `0xfa59075dfce274e028b58bddfcc3d709960f594a` | Veno Finance | Liquid Staking | 1330730.61 | 0.10 | 2 |
| 159 | `0xd3d2e2692501a5c9ca623199d38826e513033a17` | Homora V2 | Leveraged Farming | 1254165.65 | 0.10 | 2 |
| 160 | `0xdac29737b5fb121f11ee7f17db0212f82b4ab009` | treasury |  | 1250000.00 | 0.10 | — |
| 161 | `0xbcbc8cb4d1e8ed048a6276a5e94a3e952660bcbc` | YO Protocol | Yield Aggregator | 1244972.16 | 0.10 | 2 |
| 162 | `0x17bfafa932d2e23bd9b909fd5b4d2e2a27043fb1` | Zircuit | Canonical Bridge | 1238526.40 | 0.10 | 0 |
| 163 | `0x101816545f6bd2b1076434b54383a1e633390a2e` | Hinkal | Privacy | 1215832.30 | 0.10 | 2 |
| 164 | `0x57f5e098cad7a3d1eed53991d4d66c45c9af7812` | zkLink Nova | Chain | 1201489.84 | 0.10 | 2 |
| 165 | `0x1b8de2a8144bd40166ba49fc404e94582d28ffcc` | OKX | CEX | 1174308.21 | 0.10 | 0 |
| 166 | `0x245cc372c84b3645bf0ffe6538620b04a217988b` | Olympus DAO | Reserve Currency | 1152004.76 | 0.10 | 2 |
| 167 | `0x0c0d01abf3e6adfca0989ebba9d6e85dd58eab1e` | ZyFAI | AI Agents | 1049691.29 | 0.10 | 2 |
| 168 | `0x7623e9dc0da6ff821ddb9ebaba794054e078f8c4` | ether.fi Stake | Liquid Staking | 1004326.60 | 0.10 | 2 |
| 169 | `0x9485711f11b17f73f2ccc8561bcae05bdc7e9ad9` | StakeStone STONE | Liquid Staking | 971183.61 | 0.10 | 2 |
| 170 | `0x2dabcea55a12d73191aece59f508b191fb68adac` | Rumpel Labs | Synthetics | 958426.76 | 0.10 | 2 |
| 171 | `0x10a19e7ee7d7f8a52822f6817de8ea18204f2e4f` | treasury |  | 953003.81 | 0.10 | — |
| 172 | `0xceff51756c56ceffca006cd410b03ffc46dd3a58` | OnX Finance | Yield Aggregator | 901906.84 | 0.10 | 2 |
| 173 | `0x5d3a536e4d6dbd6114cc1ead35777bab948e3643` | Pendle V2 | Yield | 868547.48 | 0.10 | 2 |
| 174 | `0x955256b31097ddf47a9e47a95adfdfb4460d8522` | NEMO Trading | Risk Curators | 860638.39 | 0.10 | 0 |
| 175 | `0xf666814c2ae92ca0e06667f80dac1eb8a97e48ae` | Bitstamp | CEX | 847635.64 | 0.10 | 0 |
| 176 | `0x90a48d5cf7343b08da12e067680b4c6dbfe551be` | treasury |  | 843187.09 | 0.10 | — |
| 177 | `0x0efccbb9e2c09ea29551879bd9da32362b32fc89` | treasury |  | 818306.82 | 0.10 | — |
| 178 | `0x00000000000014aa86c5d3c41765bb24e11bd701` | Ekubo | Dexs | 786360.49 | 0.10 | 2 |
| 179 | `0x220a9f0dd581cbc58fcfb907de0454cbf3777f76` | MCDEX | Dexs | 771588.61 | 0.10 | 1 |
| 180 | `0x0e5caa5c889bdf053c9a76395f62267e653afbb0` | fx Protocol | Dual-Token Stablecoin | 756045.62 | 0.10 | 2 |
| 181 | `0xdd9bc35ae942ef0cfa76930954a156b3ff30a4e1` | SSV Network | Staking Pool | 738473.68 | 0.10 | 2 |
| 182 | `0xe1237aa7f535b0cc33fd973d66cbf830354d16c7` | Yearn Finance | Yield Aggregator | 707902.14 | 0.10 | 2 |
| 183 | `0xb8fd82169a574eb97251bf43e443310d33ff056c` | Gauntlet | Risk Curators | 704279.01 | 0.10 | 0 |
| 184 | `0xf3d913de4b23ddb9cfdfaf955bac5634cbae95f4` | treasury |  | 696875.13 | 0.10 | — |
| 185 | `0x2677c4c8757da1857cc7cc4071e0e0dd32ccb975` | KuCoin | CEX | 694361.38 | 0.10 | 0 |
| 186 | `0xba1951df0c0a52af23857c5ab48b4c43a57e7ed1` | treasury |  | 675724.65 | 0.10 | — |
| 187 | `0x5934807cc0654d46755ebd2848840b616256c6ef` | Opyn Gamma | Options | 662128.31 | 0.10 | 2 |
| 188 | `0x377c3bd93f2a2984e1e7be6a5c22c525ed4a4815` | Spark Liquidity Layer | Onchain Capital Allocator | 662023.64 | 0.10 | 2 |
| 189 | `0x6a091a3406e0073c3cd6340122143009adac0eda` | Illuvium | Gaming | 651280.36 | 0.10 | 2 |
| 190 | `0x7924a818013f39cf800f5589ff1f1f0def54f31f` | Tokenlon AMM | Dexs | 625840.06 | 0.10 | 2 |
| 191 | `0x9ee91f9f426fa633d227f7a9b000e28b9dfd8599` | Lido | Liquid Staking | 615311.70 | 0.10 | 2 |
| 192 | `0x85b78aca6deae198fbf201c82daf6ca21942acc6` | Origin ARM | Yield | 569209.51 | 0.10 | 2 |
| 193 | `0xa28c23a459ff8773eb4dbe0e7250d93f79f1fe2b` | K3 Capital | Risk Curators | 555661.41 | 0.10 | 2 |
| 194 | `0xaf07131c497e06361dc2f75de63dc1d3e113f7cb` | Gauntlet | Risk Curators | 551735.48 | 0.10 | 0 |
| 195 | `0xbd8ec7444db271635584cc38f5d06c72eab762f5` | KPK | Risk Curators | 546639.12 | 0.10 | 2 |
| 196 | `0xe5c405c5578d84c5231d3a9a29ef4374423fa0c2` | IDEX Classic | Dexs | 532102.55 | 0.10 | 2 |
| 197 | `0xe39b5f5638a209c1a6b6cdffe5d37f7ac99fcc84` | Rumpel Labs | Synthetics | 517098.27 | 0.10 | 2 |
| 198 | `0x06da0fd433c1a5d7a4faa01111c044910a184553` | OnX Finance | Yield Aggregator | 509442.92 | 0.10 | 2 |
| 199 | `0xa2107fa5b38d9bbd2c461d6edf11b11a50f6b974` | Homora V2 | Leveraged Farming | 499784.28 | 0.10 | 2 |
| 200 | `0x7873f890a3eec30909bdb2cf65c4fa70db905aac` | KPK | Risk Curators | 495505.16 | 0.10 | 2 |
| 201 | `0xc59b0e4de5f1248c1140964e0ff287b192407e0c` | Gnosis Protocol v1 | Prediction Market | 490188.85 | 0.10 | 2 |
| 202 | `0xc2adda861f89bbb333c90c492cb837741916a225` | Homora V2 | Leveraged Farming | 462190.13 | 0.10 | 2 |
| 203 | `0xd3d13a578a53685b4ac36a1bab31912d2b2a2f36` | AUTOfinance | Yield | 460612.59 | 0.10 | 2 |
| 204 | `0x386b76d9ca5f5fb150b6bfb35cf5379b22b26dd8` | Zircuit | Canonical Bridge | 460105.79 | 0.10 | 0 |
| 205 | `0x470e8de2ebaef52014a47cb5e6af86884947f08c` | AUTOfinance | Yield | 417876.70 | 0.10 | 2 |
| 206 | `0x0c30476f66034e11782938df8e4384970b6c9e8a` | Stake DAO Yield | Yield | 412528.79 | 0.10 | 2 |
| 207 | `0x9b7dad79fc16106b47a3dab791f389c167e15eb0` | Homora V2 | Leveraged Farming | 409499.91 | 0.10 | 2 |
| 208 | `0x82ba8da44cd5261762e629dd5c605b17715727bd` | Frax Ether | Liquid Staking | 405641.79 | 0.10 | 2 |
| 209 | `0x69be413d648ae00f0fbd9856f1355e22b36ee5e0` | KuCoin | CEX | 403168.65 | 0.10 | 0 |
| 210 | `0x256c8919ce1ab0e33974cf6aa9c71561ef3017b6` | Across | Cross Chain Bridge | 400011.44 | 0.10 | 2 |
| 211 | `0x110daa3f3fac2a54bb508ac94f31f9df77057b29` | Binance CEX | CEX | 391997.26 | 0.10 | 0 |
| 212 | `0x1ce8aafb51e79f6bdc0ef2ebd6fd34b00620f6db` | diva |  | 389742.84 | 0.10 | — |
| 213 | `0x0120c2748545a4d9c875cddfb439f786d6f1b460` | JPEG Trading | Risk Curators | 387476.82 | 0.10 | 0 |
| 214 | `0xacd43e627e64355f1861cec6d3a6688b31a6f952` | Yearn Finance | Yield Aggregator | 380966.09 | 0.10 | 2 |
| 215 | `0x4971dd016127f390a3ef6b956ff944d0e2e1e462` | treasury |  | 371255.37 | 0.10 | — |
| 216 | `0x04bda0cf6ad025948af830e75228ed420b0e860d` | AUTOfinance | Yield | 371164.92 | 0.10 | 2 |
| 217 | `0x74ad2f789ed583dbd141bbdafc673fe1f033718b` | Sentora Curator | Risk Curators | 356374.73 | 0.10 | 0 |
| 218 | `0x958c41181182e76f221331b2755b77d9e1426a98` | Fake World Assets V2 | Luck Games | 352699.59 | 0.10 | 0 |
| 219 | `0xcd18eaa163733da39c232722cbc4e8940b1d8888` | Sablier Legacy | Payments | 351117.96 | 0.10 | 2 |
| 220 | `0xedb171c18ce90b633db442f2a6f72874093b49ef` | Hinkal | Privacy | 341385.22 | 0.10 | 2 |
| 221 | `0x6a7efa964cf6d9ab3bc3c47ebddb853a8853c502` | Frax FPI | Algo-Stables | 333033.15 | 0.10 | 0 |
| 222 | `0xa422c3018c46ba90a14acd14f96cb60616f5c91b` | NEMO Trading | Risk Curators | 322834.12 | 0.10 | 0 |
| 223 | `0x781ba968d5cc0b40eb592d5c8a9a3a4000063885` | fx Protocol | Dual-Token Stablecoin | 308268.56 | 0.10 | 2 |
| 224 | `0xe0a80d35bb6618cba260120b279d357978c42bce` | K3 Capital | Risk Curators | 308176.33 | 0.10 | 2 |
| 225 | `0x6d265c7dd8d76f25155f1a7687c693fdc1220d12` | Hyperlane | Cross Chain Bridge | 302361.79 | 0.10 | 0 |
| 226 | `0x6f400810b62df8e13fded51be75ff5393eaa841f` | Gnosis Protocol v1 | Prediction Market | 293434.33 | 0.10 | 2 |
| 227 | `0xc0b5b49a3949ec4b520ef21bacfe16e3695f3b5d` | The Interfold | Privacy | 285099.95 | 0.10 | 2 |
| 228 | `0x5a753021ce28cbc5a7c51f732ba83873d673d8cc` | TrustSwap | Token Locker | 276457.08 | 0.10 | 0 |
| 229 | `0x422f5accc812c396600010f224b320a743695f85` | Rumpel Labs | Synthetics | 272495.16 | 0.10 | 2 |
| 230 | `0x9ed15383940cc380faef0a75edace507cc775f22` | Nucleus | Yield Aggregator | 259629.54 | 0.10 | 2 |
| 231 | `0x7223442cad8e9ca474fc40109ab981608f8c4273` | Veda | Onchain Capital Allocator | 258370.81 | 0.10 | 2 |
| 232 | `0xc3f279090a47e80990fe3a9c30d24cb117ef91a8` | AUTOfinance | Yield | 249994.75 | 0.10 | 2 |
| 233 | `0xf81b08cb4669049049b9c2a38c7d27d480655bb3` | alphagrowth | Risk Curators | 236190.94 | 0.10 | 0 |
| 234 | `0x9ca85572e6a3ebf24dedd195623f188735a5179f` | Yearn Finance | Yield Aggregator | 231669.70 | 0.10 | 2 |
| 235 | `0xaa0c3f5f7dfd688c6e646f66cd2a6b66acdbe434` | Frax | Algo-Stables | 228798.24 | 0.10 | 2 |
| 236 | `0xdb25ca703181e7484a155dd612b06f57e12be5f0` | Yearn Finance | Yield Aggregator | 227477.93 | 0.10 | 2 |
| 237 | `0xf17d23136b4fead139f54fb766c8795faae09660` | Liquis | Yield | 227246.25 | 0.10 | 2 |
| 238 | `0x49d9fd20f1d61648fa9434a8c0c33174f5614eb8` | alphagrowth | Risk Curators | 223883.01 | 0.10 | 0 |
| 239 | `0xd9632d09518d940e307580dd1d7b4abd22a77dd4` | PRDT | Prediction Market | 218826.78 | 0.10 | 2 |
| 240 | `0x397ff1542f962076d0bfe58ea045ffa2d347aca0` | Pendle V2 | Yield | 216008.77 | 0.10 | 2 |
| 241 | `0x7ff566e1d69deff32a7b244ae7276b9f90e9d0f6` | Yearn Finance | Yield Aggregator | 214851.42 | 0.10 | 2 |
| 242 | `0x8078198fc424986ae89ce4a910fc109587b6abf3` | Yearn Finance | Yield Aggregator | 202380.56 | 0.10 | 2 |
| 243 | `0x7cbcfc4f64be199ede6db1d916ddcdb69f666b57` | ZyFAI | AI Agents | 197338.00 | 0.10 | 2 |
| 244 | `0x971e5b5d4baa5607863f3748febf287c7bf82618` | ether.fi Stake | Liquid Staking | 197309.57 | 0.10 | 2 |
| 245 | `0xc6625129c9df3314a4dd604845488f4ba62f9db8` | treasury |  | 195590.03 | 0.10 | — |
| 246 | `0x8e53d04644e9ab0412a8c6bd228c84da7664cfe3` | KPK | Risk Curators | 191112.62 | 0.10 | 2 |
| 247 | `0xca8711daf13d852ed2121e4be3894dae366039e4` | Veda | Onchain Capital Allocator | 185013.56 | 0.10 | 2 |
| 248 | `0xd166337499e176bbc38a1fbd113ab144e5bd2df7` | Saturn | Stablecoin Wrapper | 181116.55 | 0.10 | 2 |
| 249 | `0x3ba6930bac1630873f5fd206e293ca543fcea7a2` | Gauntlet | Risk Curators | 174773.69 | 0.10 | 0 |
| 250 | `0xe0e0e08a6a4b9dc7bd67bcb7aade5cf48157d444` | Ekubo | Dexs | 174009.25 | 0.10 | 2 |
| 251 | `0x8306300ffd616049fd7e4b0354a64da835c1a81c` | Frax Ether | Liquid Staking | 172013.95 | 0.10 | 2 |
| 252 | `0xc3d03e4f041fd4cd388c549ee2a29a9e5075882f` | OnX Finance | Yield Aggregator | 162211.55 | 0.10 | 2 |
| 253 | `0x83f798e925bcd4017eb265844fddabb448f1707d` | Curve DEX | Dexs | 158934.56 | 0.10 | 2 |
| 254 | `0x597ad1e0c13bfe8025993d9e79c69e1c0233522e` | Yearn Finance | Yield Aggregator | 145950.83 | 0.10 | 2 |
| 255 | `0x475d3eb031d250070b63fa145f0fcfc5d97c304a` | Rumpel Labs | Synthetics | 136429.20 | 0.10 | 2 |
| 256 | `0x313603fa690301b0caeef8069c065862f9162162` | K3 Capital | Risk Curators | 135494.23 | 0.10 | 2 |
| 257 | `0xfceaaaeb8d564a9d0e71ef36f027b9d162bc334e` | Wan Bridge | Bridge | 132141.70 | 0.10 | 2 |
| 258 | `0x2f08119c6f07c006695e079aafc638b8789faf18` | Yearn Finance | Yield Aggregator | 129703.46 | 0.10 | 2 |
| 259 | `0xba4cfe5741b357fa371b506e5db0774abfecf8fc` | Vesper V1 | Yield Aggregator | 128194.06 | 0.10 | 2 |
| 260 | `0x6de5bdc580f55bc9dacafcb67b91674040a247e3` | ZKSwap | Chain | 126879.34 | 0.10 | 0 |
| 261 | `0x08c6f91e2b681faf5e17227f2a44c307b3c1364c` | Veda | Onchain Capital Allocator | 123993.90 | 0.10 | 2 |
| 262 | `0x131fb74c6fede6d6710ff224e07ce0ed8123f144` | InsureDAO | Insurance | 122077.61 | 0.10 | 2 |
| 263 | `0xacbbe1d537bda855797776f969612df7bbb98215` | Sherlock | Insurance | 121378.39 | 0.10 | 2 |
| 264 | `0xe846ca062ab869b66ae8dcd811973f628ba82eaf` | K3 Capital | Risk Curators | 116631.79 | 0.10 | 2 |
| 265 | `0x97c4adc5d28a86f9470c70dd91dc6cc2f20d2d4d` | Frax | Algo-Stables | 115339.73 | 0.10 | 2 |
| 266 | `0xe82906b6b1b04f631d126c974af57a3a7b6a99d9` | Clipper | Dexs | 115053.78 | 0.10 | 2 |
| 267 | `0x5f46d540b6ed704c3c8789105f30e075aa900726` | Veda | Onchain Capital Allocator | 114437.97 | 0.10 | 2 |
| 268 | `0x19d0d8e6294b7a04a2733fe433444704b791939a` | Rumpel Labs | Synthetics | 112493.58 | 0.10 | 2 |
| 269 | `0xb40eed68d7d6b3b6d6f4e93de6239b7c53efc786` | APX Bridge | Bridge | 111921.62 | 0.10 | 0 |
| 270 | `0xa877d5bb0274dccba8556154a30e1ca4021a275f` | KPK | Risk Curators | 111741.53 | 0.10 | 2 |
| 271 | `0xd8b27cf359b7d15710a5be299af6e7bf904984c2` | K3 Capital | Risk Curators | 110638.18 | 0.10 | 2 |
| 272 | `0x8245fd9ae99a482dfe76576dd4298f799c041d61` | Lagoon | Onchain Capital Allocator | 110374.13 | 0.10 | 2 |
| 273 | `0x036676389e48133b63a802f8635ad39e752d375d` | Kelp | Liquid Restaking | 110299.01 | 0.10 | 2 |
| 274 | `0xe1886be2ba8b2496c2044a77516f63a734193082` | Re | RWA | 109855.80 | 0.10 | 2 |
| 275 | `0xee9801669c6138e84bd50deb500827b776777d28` | O3 Swap | Cross Chain Bridge | 99255.51 | 0.10 | 2 |
| 276 | `0x0865a889183039689034da55c1fd12af5083eabf` | Sherlock | Insurance | 96199.92 | 0.10 | 2 |
| 277 | `0xcaae49fb7f74ccfbe8a05e6104b01c097a78789f` | Sentora Curator | Risk Curators | 95651.16 | 0.10 | 0 |
| 278 | `0x5bc5ec5130f66f13d5c21ac6811a7e624ed3c7c6` | entities |  | 95137.66 | 0.10 | — |
| 279 | `0x38b86004842d3fa4596f0b7a0b53de90745ab654` | Swell Earn | Yield Aggregator | 93792.09 | 0.10 | 2 |
| 280 | `0x593ccca4c4bf58b7526a4c164ceef4003c6388db` | Nucleus | Yield Aggregator | 92708.98 | 0.10 | 2 |
| 281 | `0xd4e7a6e2d03e4e48dfc27dd3f46df1c176647e38` | AUTOfinance | Yield | 92287.36 | 0.10 | 2 |
| 282 | `0xd0a7a8b98957b9cd3cfb9c0425abe44551158e9e` | treasury |  | 87295.17 | 0.10 | — |
| 283 | `0xb17640796e4c27a39af51887aff3f8dc0daf9567` | Stake DAO Yield | Yield | 86325.91 | 0.10 | 2 |
| 284 | `0x042b32ac6b453485e357938bdc38e0340d4b9276` | treasury |  | 85807.95 | 0.10 | — |
| 285 | `0x795065dcc9f64b5614c407a6efdc400da6221fb0` | AUTOfinance | Yield | 83898.33 | 0.10 | 2 |
| 286 | `0x76bf2d1e6dfda645c0c17440b17eccc181dfc351` | Veno Finance | Liquid Staking | 82754.91 | 0.10 | 2 |
| 287 | `0xe25397734a184053cf382e5c4e32ca7ef8335f31` | entities |  | 81648.81 | 0.10 | — |
| 288 | `0xbbe0de9757f93e3306adbfebe906ab285edd13da` | treasury |  | 81331.07 | 0.10 | — |
| 289 | `0x9fb9a33956351cf4fa040f65a13b835a3c8764e3` | Multichain | Bridge | 80827.37 | 0.10 | 2 |
| 290 | `0x4265f5d6c0cf127d733eefa16d66d0df4b650d53` | Elixir | Yield | 78769.63 | 0.10 | 2 |
| 291 | `0xd1c117319b3595fbc39b471ab1fd485629eb05f2` | Alchemix V2 | Synthetics | 74084.03 | 0.10 | 2 |
| 292 | `0x7cb60446d7635c68edf1c568cac74a1f98c1cfa4` | Hinkal | Privacy | 72417.22 | 0.10 | 2 |
| 293 | `0xa345dcb63f984ed1c6d1a8901e0cdbd13b2b4d19` | Binance CEX | CEX | 71417.34 | 0.10 | 0 |
| 294 | `0x16770d642e882e1769ce4ac8612b8bc0601506fc` | diva |  | 71409.90 | 0.10 | — |
| 295 | `0x7f50786a0b15723d741727882ee99a0bf34e3466` | treasury |  | 70399.53 | 0.10 | — |
| 296 | `0x28ce95124fb0d5febe6ab258072848f5fe1010ec` | xToken | Liquidity Manager | 66725.02 | 0.10 | 2 |
| 297 | `0xea9c5a2717d5ab75afaac340151e73a7e37d99a7` | APY Finance | Yield | 65821.84 | 0.10 | 2 |
| 298 | `0x9fe9bb6b66958f2271c4b0ad23f6e8dda8c221be` | Delta Financial | Options | 65279.44 | 0.10 | 0 |
| 299 | `0x47f3e6c1ef0cbe69502167095b592e61de108baa` | OnX Finance | Yield Aggregator | 65183.84 | 0.10 | 2 |
| 300 | `0x36e2fcccc59e5747ff63a03ea2e5c0c2c14911e7` | OnX Finance | Yield Aggregator | 64533.34 | 0.10 | 2 |
| 301 | `0x69af81e73a73b40adf4f3d4223cd9b1ece623074` | Hinkal | Privacy | 61396.66 | 0.10 | 2 |
| 302 | `0x55d31f68975e446a40a2d02ffa4b0e1bfb233c2f` | Tokenlon AMM | Dexs | 60384.56 | 0.10 | 2 |
| 303 | `0xe7ea85080426e69388ac444b72b6c4c5409d29fc` | Sentora Curator | Risk Curators | 59945.11 | 0.10 | 0 |
| 304 | `0xf3e621395fc714b90da337aa9108771597b4e696` | Turtle Club | Onchain Capital Allocator | 58965.25 | 0.10 | 0 |
| 305 | `0xa2b04f8133fc25887a436812eae384e32a8a84f2` | CVI Finance | Synthetics | 58493.58 | 0.10 | 2 |
| 306 | `0x6c3ea9036406852006290770bedfcaba0e23a0e8` | Spark Liquidity Layer | Onchain Capital Allocator | 58477.76 | 0.10 | 2 |
| 307 | `0xcffdded873554f362ac02f8fb1f02e5ada10516f` | Homora V2 | Leveraged Farming | 55636.01 | 0.10 | 2 |
| 308 | `0x8301ae4fc9c624d1d396cbdaa1ed877821d7c511` | Bent Finance | Yield | 55590.02 | 0.10 | 2 |
| 309 | `0x2e81ec0b8b4022fac83a21b2f2b4b8f5ed744d70` | Homora V2 | Leveraged Farming | 54330.76 | 0.10 | 2 |
| 310 | `0x352180974c71f84a934953cf49c4e538a6f9c997` | Veda | Onchain Capital Allocator | 53861.60 | 0.10 | 2 |
| 311 | `0x716fbc68e0c761684d9280484243ff094cc5ffab` | Velora | DEX Aggregator | 53080.97 | 0.10 | 2 |
| 312 | `0x77fba179c79de5b7653f68b5039af940ada60ce0` | Hinkal | Privacy | 52005.89 | 0.10 | 2 |
| 313 | `0x09aa30b182488f769a9824f15e6ce58591da4781` | Spark Liquidity Layer | Onchain Capital Allocator | 51622.24 | 0.10 | 2 |
| 314 | `0xc1e088fc1323b20bcbee9bd1b9fc9546db5624c5` | Beanstalk | Algo-Stables | 48764.37 | 0.10 | 2 |
| 315 | `0x83599937c2c9bea0e0e8ac096c6f32e86486b410` | ether.fi Liquid | Onchain Capital Allocator | 48719.19 | 0.10 | 0 |
| 316 | `0x2fdbadf3c4d5a8666bc06645b8358ab803996e28` | Homora V2 | Leveraged Farming | 48364.95 | 0.10 | 2 |
| 317 | `0x2791bca1f2de4661ed88a30c99a7a9449aa84174` | Symbiosis | Cross Chain Bridge | 47137.31 | 0.10 | 2 |
| 318 | `0x8b4334d4812c530574bd4f2763fcd22de94a969b` | AUTOfinance | Yield | 47056.05 | 0.10 | 2 |
| 319 | `0xbafa44efe7901e04e39dad13167d089c559c1138` | Frax Ether | Liquid Staking | 46030.04 | 0.10 | 2 |
| 320 | `0x0a36f9565c6fb862509ad8d148941968344a55d8` | SandClock | Yield | 45671.68 | 0.10 | 2 |
| 321 | `0x9e405601b645d3484baeecf17bbf7ad87680f6e8` | Gauntlet | Risk Curators | 44578.37 | 0.10 | 0 |
| 322 | `0x8dac80ce96f69f9762bc450faa4d7fbd5891ae18` | KuCoin | CEX | 44388.79 | 0.10 | 0 |
| 323 | `0xfcf8eda095e37a41e002e266daad7efc1579bc0a` | treasury |  | 43190.99 | 0.10 | — |
| 324 | `0x088ee5007c98a9677165d78dd2109ae4a3d04d0c` | OnX Finance | Yield Aggregator | 42986.35 | 0.10 | 2 |
| 325 | `0x1676d23711186076fa74aa53511dda750a1f0d9a` | treasury |  | 42748.60 | 0.10 | — |
| 326 | `0x96ea6af74af09522fcb4c28c269c26f59a31ced6` | Yearn Finance | Yield Aggregator | 42090.18 | 0.10 | 2 |
| 327 | `0xbc0f3b23930fff9f4894914bd745ababa9588265` | Veda | Onchain Capital Allocator | 41744.82 | 0.10 | 2 |
| 328 | `0x68025a4615407993a680102b08a23a61d11c657c` | Origin ARM | Yield | 41237.47 | 0.10 | 2 |
| 329 | `0xce84867c3c02b05dc570d0135103d3fb9cc19433` | AUTOfinance | Yield | 41103.18 | 0.10 | 2 |
| 330 | `0x468c34703f6c648ccf39dbab11305d17c70ba011` | ether.fi Stake | Liquid Staking | 40598.88 | 0.10 | 2 |
| 331 | `0x7355efc63ae731f584380a9838292c7046c1e433` | Across | Cross Chain Bridge | 40103.94 | 0.10 | 2 |
| 332 | `0x98585dfc8d9e7d48f0b1ae47ce33332cf4237d96` | Synapse Cross Chain Bridge | Cross Chain Bridge | 40000.00 | 0.10 | 0 |
| 333 | `0xbc10c4f7b9fe0b305e8639b04c536633a3db7065` | Stake DAO Yield | Yield | 39779.89 | 0.10 | 2 |
| 334 | `0x9e3a7026e5767f2d7ff5e83b0ed011005f45a170` | Origin ARM | Yield | 38994.59 | 0.10 | 2 |
| 335 | `0x39254033945aa2e4809cc2977e7087bee48bd7ab` | Origin Ether | Liquid Staking | 37531.51 | 0.10 | 2 |
| 336 | `0x5dd8bfa6c5c68d05d25ef6143e05c11e26c4cdb7` | YO Protocol | Yield Aggregator | 37168.04 | 0.10 | 2 |
| 337 | `0xc76225124f3caab07f609b1d147a31de43926cd6` | Homora V2 | Leveraged Farming | 35688.35 | 0.10 | 2 |
| 338 | `0xdbd87325d7b1189dcc9255c4926076ff4a96a271` | Sentora Curator | Risk Curators | 35519.49 | 0.10 | 0 |
| 339 | `0xb09f761cb13baca8ec087ac476647361b6314f98` | Lagoon | Onchain Capital Allocator | 35443.96 | 0.10 | 2 |
| 340 | `0xf8fde8a259a3698902c88bdb1e13ff28cd7f6f09` | Hinkal | Privacy | 35284.43 | 0.10 | 2 |
| 341 | `0xeacadc656c9394fb09af25aebc0897fdffe484a1` | Hinkal | Privacy | 35041.17 | 0.10 | 2 |
| 342 | `0x37d19d1c4e1fa9dc47bd1ea12f742a0887eda74a` | Yearn Finance | Yield Aggregator | 34862.05 | 0.10 | 2 |
| 343 | `0xd3541ad19c9523c268ede8792310867c57be39e4` | Primitive | Dexs | 34527.22 | 0.10 | 2 |
| 344 | `0x31503dcb60119a812fee820bb7042752019f2355` | OnX Finance | Yield Aggregator | 34083.26 | 0.10 | 2 |
| 345 | `0x81fbef4704776cc5bba0a5df3a90056d2c6900b3` | Homora V2 | Leveraged Farming | 33856.77 | 0.10 | 2 |
| 346 | `0x43ae24960e5534731fc831386c07755a2dc33d47` | AUTOfinance | Yield | 33770.95 | 0.10 | 2 |
| 347 | `0x82a91a0d599a45d8e9af781d67f695d7c72869bd` | SPOT Cash | Algo-Stables | 33555.10 | 0.10 | 0 |
| 348 | `0xe1ce9af672f8854845e5474400b6ddc7ae458a10` | K3 Capital | Risk Curators | 33456.13 | 0.10 | 2 |
| 349 | `0x126d4dbf752aaf61f3eaada24ab0db84fecf6891` | ether.fi Stake | Liquid Staking | 32828.33 | 0.10 | 2 |
| 350 | `0xe1573b9d29e2183b1af0e743dc2754979a40d237` | Frax | Algo-Stables | 32762.76 | 0.10 | 2 |
| 351 | `0x58b6a8a3302369daec383334672404ee733ab239` | Hinkal | Privacy | 32600.50 | 0.10 | 2 |
| 352 | `0x940750a267c64f3bbce31b948b67cd168f0843fa` | Rumpel Labs | Synthetics | 32479.61 | 0.10 | 2 |
| 353 | `0x8c1bed5b9a0928467c9b1341da1d7bd5e10b6549` | Liquid Collective | Liquid Staking | 32346.14 | 0.10 | 2 |
| 354 | `0x3da1313ae46132a397d90d95b1424a9a7e3e0fce` | Homora V2 | Leveraged Farming | 32070.51 | 0.10 | 2 |
| 355 | `0x51c2cef9efa48e08557a361b52db34061c025a1b` | treasury |  | 32049.45 | 0.10 | — |
| 356 | `0x02b758ce469af940c57a42ad1de5d404122bc283` | DotOracle | Bridge | 31805.23 | 0.10 | 0 |
| 357 | `0xb95bd0793bcc5524af358ffaae3e38c3903c7626` | treasury |  | 31493.97 | 0.10 | — |
| 358 | `0xf930ebbd05ef8b25b1797b9b2109ddc9b0d43063` | treasury |  | 31411.52 | 0.10 | — |
| 359 | `0x84ca8bc7997272c7cfb4d0cd3d55cd942b3c9419` | Gnosis Protocol v1 | Prediction Market | 31367.44 | 0.10 | 2 |
| 360 | `0x593f39a4ba26a9c8ed2128ac95d109e8e403c485` | Velora | DEX Aggregator | 30283.76 | 0.10 | 2 |
| 361 | `0x3f0c3e32bb166901acd0abc9452a3f0c5b8b2c9d` | ELYFI | RWA | 30080.75 | 0.10 | 2 |
| 362 | `0xb208dec45edbd1179d9e275c5d459e6282d606ea` | Wasabix | Yield | 29837.72 | 0.10 | 2 |
| 363 | `0x9d1233cc46795e94029fda81aaadc1455d510f15` | Zai Finance | Algo-Stables | 29763.12 | 0.10 | 0 |
| 364 | `0xaea97b739dcd6f5b586586cb7a538d60ba96a757` | entities |  | 29555.20 | 0.10 | — |
| 365 | `0xf89f49e21a2bd1fb24332462cb21dc1378aa25e1` | treasury |  | 29454.94 | 0.10 | — |
| 366 | `0xa5adc5484f9997fbf7d405b9aa62a7d88883c345` | Balmy | DCA Tools | 29238.53 | 0.10 | 2 |
| 367 | `0x383518188c0c6d7730d91b2c03a03c837814a899` | AUTOfinance | Yield | 28970.89 | 0.10 | 2 |
| 368 | `0x3f4d749675b3e48bccd932033808a7079328eb48` | SuperRare | NFT Marketplace | 28795.83 | 0.10 | 0 |
| 369 | `0x290a6a7460b308ee3f19023d2d00de604bcf5b42` | Uniswap V3 | Dexs | 28628.84 | 0.10 | 2 |
| 370 | `0x7c280dbdef569e96c7919251bd2b0edf0734c5a8` | K3 Capital | Risk Curators | 28581.60 | 0.10 | 2 |
| 371 | `0x6c8550167bbd06d4610a6a443ecbed84bd1accd6` | Bracket LST | Liquid Staking | 28547.22 | 0.10 | 2 |
| 372 | `0x4c83a7f819a5c37d64b4c5a2f8238ea082fa1f4e` | Uniswap V3 | Dexs | 28468.99 | 0.10 | 2 |
| 373 | `0x944d749017053e0d37ec206c9898716a21e0b2e2` | Yearn Finance | Yield Aggregator | 26902.41 | 0.10 | 2 |
| 374 | `0xd1074e0ae85610ddba0147e29ebe0d8e5873a000` | Veda | Onchain Capital Allocator | 26597.68 | 0.10 | 2 |
| 375 | `0xb76e40277b79b78dfa954cbec863d0e4fd0656ca` | treasury |  | 26485.46 | 0.10 | — |
| 376 | `0xdfc14d2af169b0d36c4eff567ada9b2e0cae044f` | Homora V2 | Leveraged Farming | 26004.04 | 0.10 | 2 |
| 377 | `0xea1a6307d9b18f8d1cbf1c3dd6aad8416c06a221` | Veda | Onchain Capital Allocator | 25737.33 | 0.10 | 2 |
| 378 | `0x3b484b82567a09e2588a13d54d032153f0c0aee0` | The Open DAO SOS | Services | 25471.90 | 0.10 | 2 |
| 379 | `0x63fe55b3fe3f74b42840788cfbe6229869590f83` | fx Protocol | Dual-Token Stablecoin | 25020.91 | 0.10 | 2 |
| 380 | `0xceda2d856238aa0d12f6329de20b9115f07c366d` | Origin ARM | Yield | 22022.96 | 0.10 | 2 |
| 381 | `0x37922c69b08babcceae735a31235c81f1d1e8e43` | Pendle V2 | Yield | 21844.24 | 0.10 | 2 |
| 382 | `0xbd7c6d2ede836b6b27c461799c4e9ecb8f4e8a66` | Charm Finance V1 | Liquidity Manager | 21617.50 | 0.10 | 2 |
| 383 | `0x1ee312a6d5fe7b4b8c25f0a32fca6391209ebebf` | CVI Finance | Synthetics | 21556.11 | 0.10 | 2 |
| 384 | `0xd75c669b3da058cf589bf0076fdaceda40380c4d` | Olive Network | Farm | 21214.00 | 0.10 | 2 |
| 385 | `0xc62d0265adce0719373661fff26d93980f5e6fc0` | Balmy | DCA Tools | 21059.85 | 0.10 | 2 |
| 386 | `0xd22fff18b5e25ef1f07f8e194b89966652d44f5b` | BTCD | Yield | 20948.25 | 0.10 | 2 |
| 387 | `0x8092ca384d44260ea4feaf7457b629b8dc6f88f0` | Lagoon | Onchain Capital Allocator | 20531.31 | 0.10 | 2 |
| 388 | `0xd065f89b0d379cce0bc375f8dafde01fb9af6f5a` | Gauntlet | Risk Curators | 20206.80 | 0.10 | 0 |
| 389 | `0x0d0d65e7a7db277d3e0f5e1676325e75f3340455` | Homora V2 | Leveraged Farming | 19883.18 | 0.10 | 2 |
| 390 | `0x523732d31b4432bcdd4baad108f7ebe54ad478b0` | KPK | Risk Curators | 19755.03 | 0.10 | 2 |
| 391 | `0x3835a58ca93cdb5f912519ad366826ac9a752510` | Hinkal | Privacy | 19425.27 | 0.10 | 2 |
| 392 | `0x0c969cec0729487d264716e55f232b404299032c` | Rumpel Labs | Synthetics | 18956.63 | 0.10 | 2 |
| 393 | `0x0b75e167f8a37179b7044414ee43e94cabeaa2fa` | Mitosis | Onchain Capital Allocator | 18914.52 | 0.10 | 2 |
| 394 | `0x9c0823d3a1172f9ddf672d438dec79c39a64f448` | ether.fi Stake | Liquid Staking | 18122.82 | 0.10 | 2 |
| 395 | `0xe6354ed5bc4b393a5aad09f21c46e101e692d447` | Curve DEX | Dexs | 17799.03 | 0.10 | 2 |
| 396 | `0xcd69123b3fbbfc666e1f6a501da27b564c00de54` | RockawayX | Risk Curators | 17767.06 | 0.10 | 0 |
| 397 | `0x5fa464cefe8901d66c09b85d5fcdc55b3738c688` | AUTOfinance | Yield | 17764.27 | 0.10 | 2 |
| 398 | `0x2e9d63788249371f1dfc918a52f8d799f4a38c94` | AUTOfinance | Yield | 17705.00 | 0.10 | 2 |
| 399 | `0xcc8fa225d80b9c7d42f96e9570156c65d6caaa25` | Hinkal | Privacy | 17485.38 | 0.10 | 2 |
| 400 | `0x328646cdfbad730432620d845b8f5a2f7d786c01` | K3 Capital | Risk Curators | 17413.75 | 0.10 | 2 |
| 401 | `0xa32523371390b0cc4e11f6bb236ecf4c2cdea101` | evolutionland |  | 16954.24 | 0.10 | — |
| 402 | `0xd94a9fbae86e662350ffebb352f70c3cbeb9e96e` | Olive Network | Farm | 16836.05 | 0.10 | 2 |
| 403 | `0x5da07af8913a4eaf09e5f569c20138b658906c17` | treasury |  | 16824.12 | 0.10 | — |
| 404 | `0x9b577e849b128ee1a69144b218e809b8bb98c35d` | NAOS Finance | RWA | 16600.28 | 0.10 | 2 |
| 405 | `0x629c759d1e83efbf63d84eb3868b564d9521c129` | Yearn Finance | Yield Aggregator | 16590.05 | 0.10 | 2 |
| 406 | `0x21c5918ccb42d20a2368bdca8feda0399ebfd2f6` | Gro | Yield | 16520.49 | 0.10 | 2 |
| 407 | `0xbbcf169ee191a1ba7371f30a1c344bfc498b29cf` | Pickle | Yield Aggregator | 16379.06 | 0.10 | 3 |
| 408 | `0xa41d2f8ee4f47d3b860a149765a7df8c3287b7f0` | Syncus | Reserve Currency | 15960.26 | 0.10 | 0 |
| 409 | `0x6731a6a2586a0d555dcff7eb4d8fb7444bdfde2a` | Bella Protocol | Yield | 15468.25 | 0.10 | 2 |
| 410 | `0x25f8087ead173b73d6e8b84329989a8eea16cf73` | Hinkal | Privacy | 15341.88 | 0.10 | 2 |
| 411 | `0x6c28aef8977c9b773996d0e8376d2ee379446f2f` | Hinkal | Privacy | 15162.27 | 0.10 | 2 |
| 412 | `0x67b66c99d3eb37fa76aa3ed1ff33e8e39f0b9c7a` | Homora V2 | Leveraged Farming | 14791.57 | 0.10 | 2 |
| 413 | `0x792b18ec0d39093f10f8b34676e2f8669a495e9b` | PRDT | Prediction Market | 14157.34 | 0.10 | 2 |
| 414 | `0x0d8a21f2ea15269b7470c347083ee1f85e6a723b` | Pendle V2 | Yield | 14014.70 | 0.10 | 2 |
| 415 | `0x2b9dc65253c035eb21778cb3898eab5a0ada0cce` | Swarm Markets | Dexs | 13818.09 | 0.10 | 2 |
| 416 | `0x91a6194f1278f6cf25ae51b604029075695a74e5` | SandClock | Yield | 13348.30 | 0.10 | 2 |
| 417 | `0x2fc52c61fb0c03489649311989ce2689d93dc1a2` | Keep3r Network | Derivatives | 13188.57 | 0.10 | 2 |
| 418 | `0xd41fdb03ba84762dd66a0af1a6c8540ff1ba5dfb` | Hinkal | Privacy | 13052.25 | 0.10 | 2 |
| 419 | `0x67fadbd9bf8899d7c578db22d7af5e2e500e13e5` | treasury |  | 12996.45 | 0.10 | — |
| 420 | `0x502b965d3d51d4fd531e6a1c1fa9bfa50337ba55` | SingularityDAO | Yield | 12918.96 | 0.10 | 2 |
| 421 | `0xba2e7fed597fd0e3e70f5130bcdbbfe06bb94fe1` | Yearn Finance | Yield Aggregator | 12914.12 | 0.10 | 2 |
| 422 | `0x4c2e59d098df7b6cbae0848d66de2f8a4889b9c3` | FODL Finance | Leveraged Farming | 12873.26 | 0.10 | 2 |
| 423 | `0xe1b4d34e8754600962cd944b535180bd758e6c2e` | K3 Capital | Risk Curators | 12828.81 | 0.10 | 2 |
| 424 | `0xa4fc358455febe425536fd1878be67ffdbdec59a` | Sablier Legacy | Payments | 11895.40 | 0.10 | 2 |
| 425 | `0xdf410ad448a0f7165181fbdb32f8896f4a0d9449` | zk.money | Privacy | 11767.02 | 0.10 | 0 |
| 426 | `0x571f39d351513146248acafa9d0509319a327c4d` | Hats.V1 | Bug Bounty | 11724.02 | 0.10 | 2 |
| 427 | `0x24959f75d7bda1884f1ec9861f644821ce233c7d` | treasury |  | 11531.18 | 0.10 | — |
| 428 | `0x86ca569eef865f255e10d91e1c7b094a1737eeae` | treasury |  | 11470.67 | 0.10 | — |
| 429 | `0xe8e8041cb5e3158a0829a19e014ca1cf91098554` | treasury |  | 11309.43 | 0.10 | — |
| 430 | `0x626e8036deb333b408be468f951bdb42433cbf18` | Hinkal | Privacy | 11230.63 | 0.10 | 2 |
| 431 | `0x720cd16b011b987da3518fbf38c3071d4f0d1495` | Hinkal | Privacy | 11000.00 | 0.10 | 2 |
| 432 | `0xaf988aff99d3d0cb870812c325c588d8d8cb7de8` | Keep3r Network | Derivatives | 10953.69 | 0.10 | 2 |
| 433 | `0x3472a5a71965499acd81997a54bba8d852c6e53d` | Across | Cross Chain Bridge | 10840.07 | 0.10 | 2 |
| 434 | `0x04bc0ab673d88ae9dbc9da2380cb6b79c4bca9ae` | Curve DEX | Dexs | 10820.44 | 0.10 | 2 |
| 435 | `0x83e6f1e41cdd28eaceb20cb649155049fac3d5aa` | Hinkal | Privacy | 10740.00 | 0.10 | 2 |
| 436 | `0x66761fa41377003622aee3c7675fc7b5c1c2fac5` | Hinkal | Privacy | 10712.83 | 0.10 | 2 |
| 437 | `0x4fe83213d56308330ec302a8bd641f1d0113a4cc` | Hinkal | Privacy | 10604.36 | 0.10 | 2 |
| 438 | `0x20d2c17d1928ef4290bf17f922a10eaa2770bf43` | NFT20 | NFT Marketplace | 10596.02 | 0.10 | 0 |
| 439 | `0x6fc13eace26590b80cccab1ba5d51890577d83b2` | Umbrella Network | Oracle | 10475.40 | 0.10 | 2 |
| 440 | `0xfd0a40bc83c5fae4203dec7e5929b446b07d1c76` | Frax | Algo-Stables | 10364.59 | 0.10 | 2 |
| 441 | `0xd1d2eb1b1e90b638588728b4130137d262c87cae` | Hinkal | Privacy | 10216.29 | 0.10 | 2 |
| 442 | `0x5caf454ba92e6f2c929df14667ee360ed9fd5b26` | Dev Protocol | Yield | 10000.00 | 0.10 | 2 |
| 443 | `0xb14b9464b52f502b0edf51ba3a529bc63706b458` | EthicHub | RWA | 9942.46 | 0.10 | 2 |
| 444 | `0xb62132e35a6c13ee1ee0f84dc5d40bad8d815206` | Nexo | CEX | 9929.18 | 0.10 | 0 |
| 445 | `0xc803737d3e12cc4034dde0b2457684322100ac38` | AUTOfinance | Yield | 9906.65 | 0.10 | 2 |
| 446 | `0x994be2994471d5ef93c600cf78c2752c5e96f5a7` | Bella Protocol | Yield | 9815.24 | 0.10 | 2 |
| 447 | `0x3cc0d33b1aeac3d23ea89214b3ac5b4607032167` | Sentora Curator | Risk Curators | 9806.88 | 0.10 | 0 |
| 448 | `0x1118e1c057211306a40a4d7006c040dbfe1370cb` | treasury |  | 9733.44 | 0.10 | — |
| 449 | `0x9546a22c244497b6fb5338e4ff7c74c5accb3ddd` | IXS | Dexs | 9660.05 | 0.10 | 2 |
| 450 | `0x3425519651e4c42833633fe5c0e24ed89c1023a3` | OKX | CEX | 9515.83 | 0.10 | 0 |
| 451 | `0x5f526a59bc92b4547ab0b044538412958347227b` | treasury |  | 9400.00 | 0.10 | — |
| 452 | `0xfceed70c8e9f38a0c3a0062d40d0ab06493063a1` | insrt_finance |  | 9167.24 | 0.10 | — |
| 453 | `0xc40d16476380e4037e6b1a2594caf6a6cc8da967` | OnX Finance | Yield Aggregator | 9039.86 | 0.10 | 2 |
| 454 | `0xb85095c4b18a7d16559a0bfd764f51f0d030587f` | Loop | Leveraged Farming | 8643.20 | 0.10 | 2 |
| 455 | `0x9477df934574d47f240e18cd232e013118666690` | KPK | Risk Curators | 8594.39 | 0.10 | 2 |
| 456 | `0x0b4c655bc989baafe728f8270ff988a7c2b40fd1` | afiprotocol |  | 8575.83 | 0.10 | — |
| 457 | `0x4556c4488cc16d5e9552cc1a99a529c1392e4fe9` | Pendle V2 | Yield | 8296.78 | 0.10 | 2 |
| 458 | `0xf0d1109e723cb06e400e2e57d0b6c7c32bedf61a` | Bella Protocol | Yield | 8256.96 | 0.10 | 2 |
| 459 | `0x03b51826a4868780db375ee27e5b0adaac5274ee` | Collection.xyz | NFT Marketplace | 8209.81 | 0.10 | 2 |
| 460 | `0xf17e65822b568b3903685a7c9f496cf7656cc6c2` | Hinkal | Privacy | 8028.48 | 0.10 | 2 |
| 461 | `0x9998e05030aee3af9ad3df35a34f5c51e1628779` | Veda | Onchain Capital Allocator | 7983.97 | 0.10 | 2 |
| 462 | `0x19d3364a399d251e894ac732651be8b0e4e85001` | Yearn Finance | Yield Aggregator | 7948.27 | 0.10 | 2 |
| 463 | `0x26ea744e5b887e5205727f55dfbe8685e3b21951` | Curve DEX | Dexs | 7736.85 | 0.10 | 2 |
| 464 | `0xc2cb1040220768554cf699b0d863a3cd4324ce32` | Curve DEX | Dexs | 7726.56 | 0.10 | 2 |
| 465 | `0x056f3a2e41d2778d3a0c0714439c53af2987718e` | K3 Capital | Risk Curators | 7706.30 | 0.10 | 2 |
| 466 | `0x3b27f92c0e212c671ea351827edf93db27cc0c65` | Yearn Finance | Yield Aggregator | 7607.76 | 0.10 | 2 |
| 467 | `0x458cd345b4c05e8df39d0a07220feb4ec19f5e6f` | treasury |  | 7452.92 | 0.10 | — |
| 468 | `0x8c240c385305aeb2d5ceb60425aabcb3488fa93d` | treasury |  | 7083.81 | 0.10 | — |
| 469 | `0x7da96a3891add058ada2e826306d812c638d87a7` | Yearn Finance | Yield Aggregator | 6990.21 | 0.10 | 2 |
| 470 | `0x685d32f394a5f03e78a1a0f6a91b4e2bf6f52cfe` | Pendle V2 | Yield | 6741.71 | 0.10 | 2 |
| 471 | `0xf5503d3d4bd254c2c17690eed523bcb2935db6de` | K3 Capital | Risk Curators | 6642.04 | 0.10 | 2 |
| 472 | `0x4691937a7508860f876c9c0a2a617e7d9e945d4b` | WOO X | CEX | 6534.47 | 0.10 | 0 |
| 473 | `0x9205c82d529a79b941a9df2f621a160891f57a0d` | MEV Capital | Risk Curators | 6372.33 | 0.10 | 0 |
| 474 | `0xba100000625a3754423978a60c9317c58a424e3d` | Balancer V2 | Dexs | 6239.06 | 0.10 | 2 |
| 475 | `0x9e98deac1a416c9ce3c892bd8eef586f1291ca35` | Bella Protocol | Yield | 6164.98 | 0.10 | 2 |
| 476 | `0x268ca24daeff1fac2ed883c598200ccbb79e931d` | Stargate V2 | Cross Chain Bridge | 6159.02 | 0.10 | 2 |
| 477 | `0x9f3e781b25501a6b9051556b8058812d7ba30549` | Olive Network | Farm | 6135.63 | 0.10 | 2 |
| 478 | `0xfe0c30065b384f05761f15d0cc899d4f9f9cc0eb` | ether.fi Stake | Liquid Staking | 6107.27 | 0.10 | 2 |
| 479 | `0x54d2252757e1672eead234d27b1270728ff90581` | Bitget | CEX | 6085.12 | 0.10 | 0 |
| 480 | `0x774b4cbc2703ce83fb3b828b7c782d1cd983b04a` | Yearn Finance | Yield Aggregator | 5947.19 | 0.10 | 2 |
| 481 | `0x4b5ab61593a2401b1075b90c04cbcdd3f87ce011` | Uniswap V3 | Dexs | 5940.53 | 0.10 | 2 |
| 482 | `0xa8b607aa09b6a2e306f93e74c282fb13f6a80452` | Alchemix V2 | Synthetics | 5848.37 | 0.10 | 2 |
| 483 | `0x9ed880b7f75a220c0450e4884521ba8d500eb4bb` | xToken | Liquidity Manager | 5830.76 | 0.10 | 2 |
| 484 | `0x0ae055097c6d159879521c384f1d2123d1f195e6` | xDAI Stake Bridge | Canonical Bridge | 5820.76 | 0.10 | 2 |
| 485 | `0xb65cef03b9b89f99517643226d76e286ee999e77` | treasury |  | 5764.92 | 0.10 | — |
| 486 | `0x42a03534dbe07077d705311854e3b6933dd6af85` | Veda | Onchain Capital Allocator | 5606.18 | 0.10 | 2 |
| 487 | `0xf629cbd94d3791c9250152bd8dfbdf380e2a3b9c` | Hinkal | Privacy | 5532.23 | 0.10 | 2 |
| 488 | `0x0f51bb10119727a7e5ea3538074fb341f56b09ad` | DAO Maker Vesting | Services | 5485.28 | 0.10 | 2 |
| 489 | `0x750d30a8259e63ed72a075f5b6630f08ce7996d0` | Bella Protocol | Yield | 5365.48 | 0.10 | 2 |
| 490 | `0x18c15607c91c6fc51db6429e7fdf5f6165deed83` | Loop | Leveraged Farming | 5290.91 | 0.10 | 2 |
| 491 | `0xf13a49eb6b2f6918500ee5cf8b39bb15a38f5b32` | XUSD Money | Algo-Stables | 5202.04 | 0.10 | 0 |
| 492 | `0x94671a3cee8c7a12ea72602978d1bb84e920efb2` | AUTOfinance | Yield | 5174.45 | 0.10 | 2 |
| 493 | `0x5fa4370164a2fabeef159b893299d59ff5dc1e6d` | Bent Finance | Yield | 5172.60 | 0.10 | 2 |
| 494 | `0x74641ed232dbb8cbd9847484dd020d44453f0368` | SingularityDAO | Yield | 5138.81 | 0.10 | 2 |
| 495 | `0x25e5e82f5702a27c3466fe68f14abdbbadfca826` | Hinkal | Privacy | 5123.50 | 0.10 | 2 |
| 496 | `0x5888641e3e6cbea6d84ba81edb217bd691d3be38` | Uniswap V4 | Dexs | 5109.69 | 0.10 | 2 |
| 497 | `0x53c8395465a84955c95159814461466053dedede` | DeGate | Dexs | 5072.28 | 0.10 | 2 |
| 498 | `0x5920cb60b1c62dc69467bf7c6edfcfb3f98548c0` | Premia V2 | Options | 5064.34 | 0.10 | 2 |
| 499 | `0x5e272ca4bd94e57ec5c51d26703621ccac1a7089` | Veda | Onchain Capital Allocator | 5036.64 | 0.10 | 2 |
| 500 | `0xb55ee890426341fe45ee6dc788d2d93d25b59063` | Love.io | SoFi | 5020.04 | 0.10 | 0 |
