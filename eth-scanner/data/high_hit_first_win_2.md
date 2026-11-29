# High-hit proxies, second batch (59 contracts)

Chain: ethereum. Discovery did not use Alchemy.

These are verified EIP-1967 proxies that are not in the first high-hit file. For each one, `initialize()` on the implementation succeeds when called by an outsider, a garbage selector reverts, the initialize selector is in the implementation bytecode, and a prestate trace shows the implementation storage change. That is the `admin-uninit-impl` check. One implementation shared with the first file was left out.

Balances were not measured. The backlog command sets the engine floor to $0 for this run, so an empty contract can still reach that check. This file is scanned first, in this order, ahead of the first high-hit file and ahead of the heat and balance sort.

A confirmed `initialize()` is still a Maybe. Yes needs a measured conservation break: the caller’s balance goes up and the contract’s balance goes down. This file does not change that rule.

## Not this file

The first high-hit file, the master list, list 2, both high-probability tranches, the held-candidate pool, every small-value queue, and the excluded-hand list. Alchemy compute units used to build the file: 0.
