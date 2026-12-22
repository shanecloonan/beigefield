This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## `/email` — free-tier transactional mail

Live compose desk and scriptable send API. Keys stay in the host environment; see `.env.example`.

| Route | Purpose |
| --- | --- |
| `GET /api/email/status` | Which providers are configured, UTC-day counts, and the safe caps. Never returns secret values. |
| `GET /api/email/recipients` | Opt-in list totals: recipient count, current round, and how many have been sent in that round. |
| `POST /api/email/recipients` | Save opt-in addresses. `/email` parses `.xlsx`, `.xls`, or `.csv` in the browser (column B) and POSTs JSON `{ "emails": ["ada@example.com"] }` in chunks. Multipart spreadsheet upload still works for smaller files. Existing send counts are never reset. |
| `POST /api/email/burst` | Send exactly 40 emails from the stored list, lowest `send_count` first. Refuses when fewer than 40 recipients are stored. Same-origin `/email` bursts always use the hardcoded MoneyFund copy. |
| `POST /api/email/send` | Send to one or more recipients. `provider` is `auto` (default), `brevo`, `mailjet`, `resend`, `resend2`, `resend3`, `resend4`, `resend5`, `resend6`, `resend7`, `resend8`, `mailtrap`, `mailgun`, `maileroo`, or `elasticemail`. `/email` only needs `to`. Omitted `subject` defaults to `Urgent Alert`. Omitted `text` / `message` / `html` defaults to the hardcoded MoneyFund body. Same-origin `/email` sends always use that copy. Every send is wrapped in the MoneyFund.com HTML layout with the banner at `/moneyfund-email-header.jpg`. |
| `GET /api/email/logs` | Filterable send history. Query `email`, `q`, `status` (`all`/`sent`/`failed`), `mode` (`all`/`single`/`burst`), `delivery` (`all`/`pending`/`delivered`/`bounced`/`complained`/`delivery_delayed`/`opened`/`clicked`/`sent`/`suppressed`), `from`, `to`, `page`, and `pageSize`. Rows include `deliveryStatus` and `deliveryUpdatedAt`; the payload also returns a `summary` of delivery counts. |
| `POST /api/email/sync-delivery` | Pull recent Resend `last_event` values from every configured slot (`RESEND_API_KEY` and `RESEND_API_KEY_2`..`_8`) and upsert them onto `email_send_logs` by `resend_id`. |
| `POST /api/email/webhook` | Receive Resend delivery webhooks (`email.sent`, `email.delivered`, `email.bounced`, `email.complained`, `email.delivery_delayed`, `email.opened`, `email.clicked`). When `RESEND_WEBHOOK_SECRET` is set, Svix headers are verified. |

Free tiers are Brevo 300/day, Mailjet 200/day, Resend 100/day on each of up to eight accounts, Mailtrap 150/day, Mailgun 100/day, Maileroo ~100/day, and Elastic Email 100/day. Sending stops one below each: **299**, **199**, **99** per Resend slot, **149**, **99**, **99**, **99**, **1736/day** combined. Auto routing uses whichever providers have keys set, fills each Resend slot to 99/day, then spills to the next slot, and fails over on a safe-cap hit, quota/rate-limit, or transient error. Daily counts persist in Supabase (`email_daily_sends`) when the service role is set; otherwise they stay in the server process. `/email` always sends subject `Urgent Alert` and the hardcoded four-paragraph body. If a script omits `subject`, the API uses `Urgent Alert`. If it omits `text`, `message`, and `html`, the API uses that same body.

The desk stores the opt-in list in `email_recipients`. Spreadsheet drops are parsed in the browser so a large workbook is never posted to the serverless function. The desk then saves the deduplicated column B addresses in chunks of 1,500. Each burst sends exactly 40 addresses, ordered by `send_count`, then `last_sent_at`, `created_at`, and `id`, so the full list is mailed once before anyone is mailed twice. Apply `supabase/migrations/20261221040000_email_recipients.sql` on the live database before using the dropzone.

Every `/api/email/send` and `/api/email/burst` attempt is written to `email_send_logs` with the lowercased recipient, subject, exact body, mode, status, provider message id, error, and UTC timestamp. Logging failures never block a send or recipient send-count update. Apply `supabase/migrations/20261221053000_email_send_logs.sql` on the live database before relying on the permanent lookup.

Post-send delivery is tracked on the same table (`delivery_status`, `delivery_updated_at`, `delivery_metadata`). Use **Sync Delivery** on `/email` or point each Resend account webhook at `/api/email/webhook`. Apply `supabase/migrations/20261221060000_email_delivery_tracking.sql` on the live database before syncing or receiving webhooks.

## `/test` — ETH funds-at-risk scanner desk

Architecture and phased plan: [`docs/scanner-roadmap.md`](docs/scanner-roadmap.md).

Live at [`/test`](https://beigefield.vercel.app/test) (linked as **Scanner** from the home page). Defensive triage
only: findings are framed as *funds at risk*, automation never stamps "exploitable", and the desk never generates
exploit or PoC code. Counterexamples, call sequences and long calldata are elided from every engine's output.

Tabs:

- **Lane A** — `python -m eth_scanner` against an address or a local fixture; Lane A/B buckets.
- **Research** — the research stack (`python -m eth_scanner.research`) with receipts.
- **Engines** — one desk over eight engines with a common finding schema
  (`lib/eth-scanner/desk/findings.ts`), cross-referenced to eight vulnerability corpora.

| Engine | Kind | Target | Fork |
| --- | --- | --- | --- |
| Slither | static | fixture source | [shanecloonan/slither](https://github.com/shanecloonan/slither) |
| Aderyn | static | fixture source | [shanecloonan/aderyn](https://github.com/shanecloonan/aderyn) |
| AChecker | bytecode | fixture runtime bytecode | [shanecloonan/AChecker](https://github.com/shanecloonan/AChecker) |
| Echidna | fuzz | `eth-scanner/research/fuzz` harness | [shanecloonan/echidna](https://github.com/shanecloonan/echidna) |
| Medusa | fuzz | harness | [shanecloonan/medusa](https://github.com/shanecloonan/medusa) |
| ityfuzz | fuzz | harness | [shanecloonan/ityfuzz](https://github.com/shanecloonan/ityfuzz) |
| Halmos | symbolic | harness (`check_*`) | [shanecloonan/halmos](https://github.com/shanecloonan/halmos) |
| Mythril | symbolic | fixture source | [shanecloonan/mythril](https://github.com/shanecloonan/mythril) |

Corpora (linked, never vendored — some contain PoCs): smartbugs-curated, Web3Bugs, DeFiVulnLabs,
not-so-smart-contracts, Blockchain-bridge-vulnerabilities, awesome-buggy-erc20-tokens,
clustered-web3-vulnerabilities, bug-bounty-intelligence-mcp (CC0 Sherlock acceptance priors used for triage ranking).

Engines are **adapters**, not bundled tools. `GET /api/test/engines` reports each as `installed`, `stub`
(binary present but `solc`/`forge` missing, or disabled) or `missing`. On Vercel serverless no engine binaries
exist, so all show `missing`; run them on a worker and paste the report into the Engines tab
(`POST /api/test/engines {engine, output}`) to normalize it. Engine processes get a scrubbed env (no API keys),
a temp workdir and a hard timeout, and only run against whitelisted fixtures or the defensive harness.

### Environment (set on Vercel → Project → Settings → Environment Variables)

| Var | Needed | Purpose |
| --- | --- | --- |
| `ETHERSCAN_API_KEYS` | for live ingest | Comma-separated Etherscan keys. Unset → built-in free-tier test key. |
| `ETH_SCANNER_SUPABASE_URL` / `SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` / `SUPABASE_SECRET_KEY` | optional | Live persist. Detailed `/test` rows go to `test_scan_*` (`supabase/migrations/*_test_results.sql`); Lane A also uses `eth_scan_*` when present. Unset → dry-run; detailed persist soft-fails. |
| `ETH_RPC_URL` | optional | Read-only RPC for proxy / storage checks. |
| `ETH_SCANNER_DRY_RUN` | optional | `1` forces local dry-run even with Supabase set. |
| `ETH_SCANNER_PYTHON`, `ETH_SCANNER_WORK_DIR` | local only | Interpreter / work dir override. |

### GitHub Actions deep worker (Phase A)

Workflow: [`.github/workflows/eth-scanner-deep.yml`](.github/workflows/eth-scanner-deep.yml) (hourly + manual). Add these **Actions** secrets (separate from Vercel):

| Secret | Required |
| --- | --- |
| `SUPABASE_URL` | yes |
| `SUPABASE_SECRET_KEY` | yes |
| `ETHERSCAN_API_KEYS` | recommended |
| `ETH_RPC_URL` | recommended |

Details: [`docs/scanner-roadmap.md`](docs/scanner-roadmap.md).
| `ETH_SCANNER_<ENGINE>_BIN`, `ETH_SCANNER_ENGINES_DISABLED` | workers only | Engine binary overrides / force stub. |

See `.env.example` for the full list. `npm run build` downloads a pinned portable CPython on Vercel only
(`scripts/bundle-python-runtime.mjs`). Tests: `npm run test:eth-scanner` and `npm run test:eth-scanner-py`.
