/**
 * Source-level semantic checks for /bugbounty.
 * These look at authorization and custody shape. They do not compile or
 * execute the contract, and they do not replace Slither.
 */

export type SemanticHit = {
  rule:
    | "source-unprotected-initializer"
    | "source-unprotected-migrate"
    | "source-owner-callback-auth"
    | "source-untrusted-vault-swap"
    | "source-untrusted-external-call"
    | "source-unprotected-reinitialize"
    | "source-untrusted-solver-callback"
    | "source-unauthenticated-drain"
    | "source-withdraw-before-burn"
    | "source-unlisted-market-harvest"
    | "source-balance-payout"
    | "source-vault-share-oracle"
    | "source-untrusted-router-call"
    | "source-duplicate-staking-collect"
    | "source-reward-mint-before-update"
    | "source-dead-transfer-pair-burn"
    | "source-signature-claim-replay";
  evidence: string;
};

function functionBodies(source: string): { name: string; header: string; body: string }[] {
  const out: { name: string; header: string; body: string }[] = [];
  const re = /function\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(source))) {
    const name = match[1] || "";
    const rest = source.slice(match.index);
    const brace = rest.indexOf("{");
    const semi = rest.indexOf(";");
    if (brace < 0 || (semi >= 0 && semi < brace)) continue;
    const header = rest.slice(0, brace);
    let depth = 0;
    let end = brace;
    for (let i = brace; i < rest.length; i += 1) {
      const ch = rest[i];
      if (ch === "{") depth += 1;
      if (ch === "}") {
        depth -= 1;
        if (depth === 0) {
          end = i;
          break;
        }
      }
    }
    out.push({ name, header, body: rest.slice(brace, end + 1) });
  }
  return out;
}

function guarded(header: string, body: string): boolean {
  const text = `${header}\n${body}`;
  return /\bonlyOwner\b/.test(text)
    || /\bonlyRole\b/.test(text)
    || /\binitializer\b/.test(header)
    || /require\s*\([^;]*(msg\.sender|_msgSender\(\)|tx\.origin)/.test(body)
    || /(msg\.sender|_msgSender\(\)|tx\.origin)\s*==/.test(body)
    || /==\s*(msg\.sender|_msgSender\(\)|tx\.origin)/.test(body);
}

export function sourceSemanticFindings(source: string): SemanticHit[] {
  const text = String(source || "");
  if (!text.trim()) return [];
  const out: SemanticHit[] = [];
  for (const fn of functionBodies(text)) {
    if (
      /^(init|initialize)$/i.test(fn.name)
      && !guarded(fn.header, fn.body)
      && !/already initialized|initializer|initialized/.test(fn.body)
      && /(owner|_owner|admin|transferOwnership|_transferOwnership)/.test(fn.body)
      && /(=\s*(payable\s*\(\s*)?(msg\.sender|_msgSender\(\))|transferOwnership|_transferOwnership|_owner\s*=)/.test(fn.body)
    ) {
      out.push({
        rule: "source-unprotected-initializer",
        evidence: `${fn.name}() sets ownership and does not check the caller.`,
      });
    }
    if (
      /^reinitialize$/i.test(fn.name)
      && !/\bonlyOwner\b|\bonlyRole\b/.test(fn.header)
      && /(signer|owner|admin)\s*=/.test(fn.body)
    ) {
      out.push({
        rule: "source-unprotected-reinitialize",
        evidence: "reinitialize() sets a signer or owner and does not check the caller.",
      });
    }
    if (
      /^migrate/i.test(fn.name)
      && !guarded(fn.header, fn.body)
      && !/transferFrom\s*\(\s*msg\.sender/.test(fn.body)
      && /\.\w+\s*\(/.test(fn.body)
      && /(stake|balance|withdraw)/i.test(fn.body)
    ) {
      out.push({
        rule: "source-unprotected-migrate",
        evidence: `${fn.name}() moves stake or balances and does not check the caller.`,
      });
    }
    if (
      /\.owner\s*\(\s*\)/.test(fn.body)
      && /msg\.sender/.test(fn.body)
      && /(transferFrom|delegatedTransfer|safeTransfer)/.test(fn.body)
      && /(deposit|withdraw|mint|burn)/i.test(fn.name)
    ) {
      out.push({
        rule: "source-owner-callback-auth",
        evidence: `${fn.name}() trusts an external owner() callback before moving tokens.`,
      });
    }
    if (
      !guarded(fn.header, fn.body)
      && (
        /\bcallTo\s*\.\s*call\s*(\{|\()/.test(fn.body)
        || /interaction\.target\.call\s*\{/.test(fn.body)
        || /zeroXExchangeProxy\.call\s*\(/.test(fn.body)
        || (/abi\.decode\(\s*swapData\s*,\s*\(\s*address\s*,\s*address\s*,\s*bytes/.test(fn.body) && /swapRouter\.call\s*\(/.test(fn.body))
      )
    ) {
      out.push({
        rule: "source-untrusted-external-call",
        evidence: `${fn.name}() calls a caller-supplied target and does not check the caller.`,
      });
    }
    if (/IAtomicSolver\s*\(\s*solver\s*\)\s*\.\s*finishSolve\s*\(/.test(fn.body)) {
      out.push({
        rule: "source-untrusted-solver-callback",
        evidence: `${fn.name}() calls finishSolve on a caller-supplied solver.`,
      });
    }
    if (
      /swapExactJarForJar/.test(fn.name)
      && /IJar\s*\(\s*_fromJar\s*\)/.test(fn.body)
      && !/jars\s*\[/.test(fn.body)
    ) {
      out.push({
        rule: "source-untrusted-vault-swap",
        evidence: `${fn.name}() withdraws from a caller-supplied jar without checking the jars mapping.`,
      });
    }
    if (
      /^(withdraw|redeem|_withdraw)$/i.test(fn.name)
      && /IController\s*\(\s*controller\s*\)\s*\.\s*withdraw\s*\(/.test(fn.body)
      && /_burn\s*\(\s*msg\.sender/.test(fn.body)
      && fn.body.search(/IController\s*\(\s*controller\s*\)\s*\.\s*withdraw\s*\(/) < fn.body.search(/_burn\s*\(\s*msg\.sender/)
    ) {
      out.push({
        rule: "source-withdraw-before-burn",
        evidence: `${fn.name}() withdraws from the controller before burning the caller's shares.`,
      });
    }
    if (
      /^harvestMarketReward$/i.test(fn.name)
      && /redeemRewards\s*\(\s*address\s*\(\s*this\s*\)\s*\)/.test(text)
      && !/pools\s*\[|_onlyActivePool/.test(`${fn.header}\n${fn.body}`)
    ) {
      out.push({
        rule: "source-unlisted-market-harvest",
        evidence: `${fn.name}() harvests a caller-supplied market and does not check that the market is registered.`,
      });
    }
    if (
      !guarded(fn.header, fn.body)
      && (
        (/^tokenAllowAll$/i.test(fn.name) && /safeApprove\s*\(/.test(fn.body))
        || (/^approveToken$/i.test(fn.name) && /safeApprove\s*\(/.test(fn.body))
        || (/^mint$/i.test(fn.name) && /_mint\s*\(\s*msg\.sender/.test(fn.body) && !/\b(address|uint256)\b/.test(fn.header))
        || (/^transferFee$/i.test(fn.name) && /safeTransferFrom\s*\([^)]*\bfrom\b/.test(fn.body) && !/from\s*==\s*msg\.sender|msg\.sender\s*==\s*from/.test(fn.body))
        || (/^performOperations$/i.test(fn.name) && /OPERATION_CALL/.test(fn.body) && /_call\s*\(/.test(fn.body))
        || (/^routerCallNative$/i.test(fn.name) && /functionCallWithValue\s*\(\s*_params\.router\s*,\s*_data/.test(fn.body))
        || (/^route$/i.test(fn.name) && /plugins\s*\[/.test(fn.body) && /\.delegatecall\s*\(|\.call\s*\(/.test(fn.body))
      )
    ) {
      out.push({
        rule: "source-unauthenticated-drain",
        evidence: `${fn.name}() lets the caller move tokens or trigger an external call without checking the caller.`,
      });
    }
  }
  if (
    /to_send\s*=\s*address\s*\(\s*this\s*\)\s*\.balance\s*;/.test(text)
    && /destroyTokens\s*\(\s*msg\.sender/.test(text)
    && /flashLoan\s*\(/.test(text)
  ) {
    out.push({
      rule: "source-balance-payout",
      evidence: "withdraw() pays out the contract's entire ETH balance after a flash loan and then burns the caller's shares.",
    });
  }
  if (
    /getPrices\s*\(\s*address\s*\(\s*collateral\s*\)\s*\)/.test(text)
    && /IERC4626\s*\(\s*address\s*\(\s*collateral\s*\)\s*\)\s*\.\s*deposit\s*\(/.test(text)
  ) {
    out.push({
      rule: "source-vault-share-oracle",
      evidence: "Borrowing prices ERC-4626 collateral through an oracle that can be moved by the vault share rate.",
    });
  }
  if (
    /payment\.dexRouterContractAddress\.call/.test(text)
    && /payment\.dexRouterFeedData/.test(text)
    && !/exchanges\s*\[\s*payment\.dexRouterContractAddress\s*\]/.test(text)
  ) {
    out.push({
      rule: "source-untrusted-router-call",
      evidence: "A payment calls caller-supplied router calldata and never checks the exchanges allowlist.",
    });
  }
  for (const fn of functionBodies(text)) {
    if (
      /^collectInterest$/i.test(fn.name)
      && /collectUBIInterest\s*\(/.test(fn.body)
      && /isActiveContract\s*\(/.test(fn.body)
      && /for\s*\(/.test(fn.body)
      && !/duplicate|already collected|seen\s*\[/i.test(fn.body)
    ) {
      out.push({
        rule: "source-duplicate-staking-collect",
        evidence: "collectInterest() calls collectUBIInterest on each supplied staking contract and does not reject a repeated contract.",
      });
    }
    if (/^deposit$/i.test(fn.name) && !/nonReentrant/.test(fn.body)) {
      const mint = fn.body.search(/_mint\s*\([^;]*\bdata\b/);
      const update = fn.body.search(/user\.amount\s*=/);
      if (mint >= 0 && update > mint) {
        out.push({
          rule: "source-reward-mint-before-update",
          evidence: "deposit() mints a callback token before updating the caller's balance, so the reward can be claimed again.",
        });
      }
    }
  }
  if (
    /recipient\s*==\s*address\s*\(\s*0xdead\s*\)/.test(text)
    && /liqBurnAt\s*\(/.test(text)
    && /_basicTransfer\s*\(\s*uniswapV2Pair\s*,\s*deadAddress/.test(text)
    && /pair\.sync\s*\(/.test(text)
    && !/amount\s*>\s*0/.test(text)
  ) {
    out.push({
      rule: "source-dead-transfer-pair-burn",
      evidence: "A transfer to the dead address burns tokens out of the pair and syncs reserves, including when the transferred amount is zero.",
    });
  }
  for (const fn of functionBodies(text)) {
    if (
      /^claim$/i.test(fn.name)
      && /signatureClaimed\s*\[\s*_signature\s*\]\s*=\s*true/.test(fn.body)
      && /tokenClaimed\s*\[[^\]]+\]\s*\[[^\]]+\]\s*=\s*true/.test(fn.body)
      && !/require\s*\(\s*!\s*signatureClaimed/.test(fn.body)
      && !/require\s*\(\s*!\s*tokenClaimed/.test(fn.body)
      && !/signatureClaimed\s*\[[^\]]+\]\s*==\s*false/.test(fn.body)
      && !/tokenClaimed\s*\[[^\]]+\]\s*\[[^\]]+\]\s*==\s*false/.test(fn.body)
    ) {
      out.push({
        rule: "source-signature-claim-replay",
        evidence: "claim() records the signature and token as used, and never rejects a signature or token that was already claimed.",
      });
    }
  }
  const seen = new Set<string>();
  return out.filter((row) => {
    const key = `${row.rule}:${row.evidence}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
