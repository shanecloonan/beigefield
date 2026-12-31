/**
 * Install Slither, solc, and Heimdall for Bug Bounty core scans on Vercel.
 * Vercel's Node runtime has none of these binaries. A missing tool must not
 * look like a clean scan.
 *
 *   node scripts/bundle-analysis-tools.mjs [--force]
 *
 * On Vercel, `npm run build` always runs this after the portable CPython bundle.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ensurePortablePython } from "./bundle-python-runtime.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RUNTIME = path.join(ROOT, "eth-scanner", ".runtime");
const ANALYSIS = path.join(ROOT, "eth-scanner", ".analysis");
const BIN = path.join(ANALYSIS, "bin");

const SOLC = {
  url: "https://github.com/ethereum/solidity/releases/download/v0.8.20/solc-static-linux",
  sha256: "0479d44fdf9c501c25337fdc540419f1593b884a87b47f023da4f1c700fda782",
};

const HEIMDALL = {
  x64: {
    url: "https://github.com/Jon-Becker/heimdall-rs/releases/download/0.9.3/heimdall-linux-amd64",
    sha256: "8d58c97f56d584d5d0737d0d0895fc8c68b7b8b2b680f2a7842245789f0b4868",
  },
  arm64: {
    url: "https://github.com/Jon-Becker/heimdall-rs/releases/download/0.9.3/heimdall-linux-arm64",
    sha256: "ef1d236e5e194e1722e12552b66303d3172e0c4cc267b096f7bc8a053f168df8",
  },
};

function sha256(file) {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

async function download(url, dest, expected) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`download failed ${response.status} ${url}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  writeFileSync(dest, bytes);
  const digest = sha256(dest);
  if (digest !== expected) throw new Error(`sha256 mismatch for ${url}: ${digest}`);
  chmodSync(dest, 0o755);
}

function run(bin, args) {
  const ran = spawnSync(bin, args, { encoding: "utf8" });
  if (ran.status !== 0) {
    throw new Error(`${bin} ${args.join(" ")} failed: ${(ran.stderr || ran.stdout || "").trim().slice(0, 400)}`);
  }
}

export async function ensureAnalysisTools() {
  if (process.platform !== "linux") {
    throw new Error(`analysis tools bundle is linux only (host is ${process.platform})`);
  }
  mkdirSync(BIN, { recursive: true });
  await ensurePortablePython();
  const python = path.join(RUNTIME, "python", "bin", "python3");
  const pipCheck = spawnSync(python, ["-m", "pip", "--version"], { encoding: "utf8" });
  if (pipCheck.status !== 0) {
    const getPip = path.join(BIN, "get-pip.py");
    const response = await fetch("https://bootstrap.pypa.io/get-pip.py");
    if (!response.ok) throw new Error(`get-pip download failed ${response.status}`);
    writeFileSync(getPip, Buffer.from(await response.arrayBuffer()));
    run(python, [getPip]);
  }
  const site = path.join(ANALYSIS, "site-packages");
  run(python, [
    "-m",
    "pip",
    "install",
    "--disable-pip-version-check",
    "--no-user",
    "--target",
    site,
    "slither-analyzer==0.11.6",
  ]);
  const slither = path.join(BIN, "slither");
  writeFileSync(
    slither,
    "#!/bin/sh\nDIR=$(CDPATH= cd -- \"$(dirname \"$0\")\" && pwd)\nANALYSIS=$(CDPATH= cd -- \"$DIR/..\" && pwd)\nPYTHONNOUSERSITE=1 PYTHONPATH=\"$ANALYSIS/site-packages\" exec \"$ANALYSIS/../.runtime/python/bin/python3\" -m slither \"$@\"\n",
  );
  chmodSync(slither, 0o755);
  const check = spawnSync(slither, ["--version"], { encoding: "utf8" });
  if (check.status !== 0) throw new Error(`bundled slither failed: ${(check.stderr || check.stdout || "").trim().slice(0, 240)}`);

  const solc = path.join(BIN, "solc");
  if (!existsSync(solc) || sha256(solc) !== SOLC.sha256) await download(SOLC.url, solc, SOLC.sha256);

  const arch = process.arch === "arm64" ? "arm64" : "x64";
  const heimdallPin = HEIMDALL[arch];
  const heimdall = path.join(BIN, "heimdall");
  if (!existsSync(heimdall) || sha256(heimdall) !== heimdallPin.sha256) {
    await download(heimdallPin.url, heimdall, heimdallPin.sha256);
  }
  return { slither, solc, heimdall };
}

const invokedDirectly = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invokedDirectly) {
  const force = process.argv.includes("--force") || process.env.VERCEL === "1" || process.env.ETH_SCANNER_BUNDLE_PYTHON === "1";
  if (!force) {
    console.log("bundle-analysis-tools: skip (set ETH_SCANNER_BUNDLE_PYTHON=1, pass --force, or run on Vercel)");
    process.exit(0);
  }
  ensureAnalysisTools()
    .then((tools) => {
      console.log(`bundle-analysis-tools: ${tools.slither} ${tools.solc} ${tools.heimdall}`);
    })
    .catch((err) => {
      console.error(`bundle-analysis-tools: ${err instanceof Error ? err.message : err}`);
      process.exit(1);
    });
}
