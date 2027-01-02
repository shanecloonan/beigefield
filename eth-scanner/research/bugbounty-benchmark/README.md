# Bug Bounty benchmark

Known-bug Ethereum mainnet contracts used to measure `/bugbounty` (`POST /api/bugbounty`).

- `sets/set1.*`: 100 contracts (56 expected promote-to-Maybe, 41 stay-No, 3 no-code).
- `sets/set2.*`: 100 different contracts (41 expected Maybe, 56 stay-No, 3 no-code), including 10 blue-chip controls.
- `results/set1-runN.*`, `results/set2-runN.*`: each production run with per-contract verdict, heat, findings and diffs.
- `runner/run.mjs`: the scan script (concurrency 3, with retries). Defaults to `runner/set1-contracts.json` and `/tmp/bugbounty-bench-progress.json`. For set 2: `BUGBOUNTY_BENCH_INPUT=runner/set2-contracts.json BUGBOUNTY_BENCH_PROGRESS=/tmp/bugbounty-bench-set2-progress.json`. Override with `BUGBOUNTY_BENCH_INPUT` and `BUGBOUNTY_BENCH_PROGRESS`.

## Timeline (production)

| Run | Commit | Set 1 Maybe hit | Set 1 FP | Set 2 Maybe hit | Set 2 FP |
|---|---|---:|---:|---:|---:|
| 1 | 1bb2d68 | 14/56 | 5 | | |
| 2 | 10d4420 (#268) | 13/56 | 4 | | |
| 3 | 9f986a3 (#269) | 20/56 | 9 | | |
| 4 | 9f986a3 | 17/56 | 8 | 6/41 | 20 |
| 5 | 2c76ce5 (#270) | 18/56 | 5 | 4/41 | 11 |
| 6 | a1f9cb3 (#271) | 29/56 | 9 | 9/41 | 19 |
| 7 | 1ec8e35 (#272) | 29/56 | 9 | 9/41 | 19 |
| 8 | 9901a0e (#273) | N/A | N/A | 22/41 | 27 |
| 9 | 55dc10c (#274) | N/A | N/A | 11/41 | 20 |
| 10 | edf0486 (#275) | N/A | N/A | 14/41 | 20 |
| 11 | 84e60d9 | 30/56 | 10 | | |

Set 2 FPs are mostly contracts that really were exploited, through economic bugs not expected from a surface scan. All blue-chip controls stay No as of run 10. Set 1 run 8 (`results/set1-run8.*`) is timeline run 11: LendfMe and Rari still promote, the six set 1 controls stay No, Leverage SIR is a new Maybe, and Harvest Finance is a new false positive on `bytecode-guarded-origin-call-store`.

Timeline runs 8–10 are set 2 runs 5–7 (`results/set2-run5.*` through `set2-run7.*`). Set 2 run 7 is the middle-gate unlock recovery: SuperRare, BrahTOPG, and MAP returned to Maybe, with the same 20 false positives as set 2 run 6.
