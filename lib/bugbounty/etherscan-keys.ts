/**
 * Etherscan keys for the Bug Bounty sampler.
 * Env wins. The same free-tier fallback the shared sampler already uses stays
 * here so a missing key does not change Bug Bounty sampling behavior.
 */

export const TEST_ETHERSCAN_FALLBACK_KEY = "MB89VXUF27QJHA7QYJMPE9W55UGYZNV39C";

export function etherscanApiKeys(): string {
  const fromEnv = (process.env.ETHERSCAN_API_KEYS || "").trim();
  return fromEnv || TEST_ETHERSCAN_FALLBACK_KEY;
}
