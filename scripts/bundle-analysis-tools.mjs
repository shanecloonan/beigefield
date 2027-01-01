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
import { gzipSync } from "node:zlib";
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

const SOLC_VERSIONS = {
  "0.4.24": "665675b9e0431c2572d59d6a7112afbdc752732ea0ce9aecf1a1855f28e02a09",
  "0.4.25": "c9b268750506b88fe71371100050e9dd1e7edcf8f69da34d1cd09557ecb24580",
  "0.4.26": "9f9da5a12fca278d75165f4ca75ee9d290d9f0bd8cabd59f16bf39cf0ac62192",
  "0.5.12": "70b6f0a355385c5aea26c761b2e58b3216aa564f41e4e156813be3c47a66ae9c",
  "0.5.16": "a15f01700ec7e02f91bbdfd4b6ff4450b3c2decae173e4f41910a3cfbaf5d3d3",
  "0.5.17": "c35ce7a4d3ffa5747c178b1e24c8541b2e5d8a82c1db3719eb4433a1f19e16f3",
  "0.6.12": "f6cb519b01dabc61cab4c184a3db11aa591d18151e362fcae850e42cffdfb09a",
  "0.7.6": "bd69ea85427bf2f4da74cb426ad951dd78db9dfdd01d791208eccc2d4958a6bb",
  "0.8.1": "daa7f6d6cc0a316beb2607533183b64904798677b0cb99bda0549ea70e8de61a",
  "0.8.20": "0479d44fdf9c501c25337fdc540419f1593b884a87b47f023da4f1c700fda782",
};

const HEIMDALL = {
  // Heimdall 0.8.4 requires only GLIBC 2.34; 0.9.3 requires GLIBC 2.39.
  x64: {
    url: "https://github.com/Jon-Becker/heimdall-rs/releases/download/0.8.4/heimdall-linux-amd64",
    sha256: "f783e95323540775c8486a8ce3006f3a1526e3947e6ac8ee930b9849367a5c91",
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

  const solcDir = path.join(ANALYSIS, "solc");
  mkdirSync(solcDir, { recursive: true });
  for (const [version, digest] of Object.entries(SOLC_VERSIONS)) {
    const dest = path.join(solcDir, `solc-${version}`);
    const packed = `${dest}.gz`;
    if (!existsSync(dest) || sha256(dest) !== digest) {
      await download(`https://github.com/ethereum/solidity/releases/download/v${version}/solc-static-linux`, dest, digest);
    }
    writeFileSync(packed, gzipSync(readFileSync(dest), { level: 9 }));
    const { unlinkSync } = await import("node:fs");
    unlinkSync(dest);
  }

  const solc = path.join(BIN, "solc");
  const pins = Object.entries(SOLC_VERSIONS).map(([version, digest]) => `${version}:${digest}`).join(" ");
  writeFileSync(
    solc,
    `#!/bin/sh
DIR=$(CDPATH= cd -- "$(dirname "$0")" && pwd)
ANALYSIS=$(CDPATH= cd -- "$DIR/.." && pwd)
VERSION=\${SOLC_VERSION:-0.8.20}
PACKED="$ANALYSIS/solc/solc-$VERSION.gz"
CACHE="/tmp/bugbounty-solc/solc-$VERSION"
if [ -x "$CACHE" ]; then
  exec "$CACHE" "$@"
fi
if [ -f "$PACKED" ] && command -v node >/dev/null 2>&1; then
  mkdir -p /tmp/bugbounty-solc
  node -e 'const fs=require("fs");const z=require("zlib");const packed=process.argv[1];const cache=process.argv[2];if(fs.existsSync(cache)&&fs.statSync(cache).size>0){fs.chmodSync(cache,0o755);process.exit(0)}const tmp=cache+"."+process.pid+"."+Date.now()+".tmp";fs.writeFileSync(tmp,z.gunzipSync(fs.readFileSync(packed)));fs.chmodSync(tmp,0o755);fs.renameSync(tmp,cache);' "$PACKED" "$CACHE" || exit 1
fi
if [ -x "$CACHE" ]; then
  exec "$CACHE" "$@"
fi
CACHE="/tmp/bugbounty-solc/solc-$VERSION"
if [ ! -x "$CACHE" ]; then
  mkdir -p /tmp/bugbounty-solc
  curl -fsSL "https://github.com/ethereum/solidity/releases/download/v\${VERSION}/solc-static-linux" -o "$CACHE" || exit 1
  chmod 755 "$CACHE"
  "$CACHE" --version | grep -q "$VERSION" || exit 1
  EXPECTED=""
  for PIN in ${pins}; do
    case "$PIN" in
      "$VERSION":*) EXPECTED=\${PIN#*:} ;;
    esac
  done
  if [ -n "$EXPECTED" ]; then
    ACTUAL=$(sha256sum "$CACHE" | awk '{print $1}')
    if [ "$ACTUAL" != "$EXPECTED" ]; then
      rm -f "$CACHE"
      echo "solc $VERSION hash mismatch" >&2
      exit 1
    fi
  fi
fi
exec "$CACHE" "$@"
`,
  );
  chmodSync(solc, 0o755);
  const solcCheck = spawnSync(solc, ["--version"], { encoding: "utf8", env: { ...process.env, SOLC_VERSION: "0.4.24" } });
  if (solcCheck.status !== 0 || !String(solcCheck.stdout || "").includes("0.4.24")) {
    throw new Error(`bundled solc wrapper failed: ${(solcCheck.stderr || solcCheck.stdout || "").trim().slice(0, 240)}`);
  }

  const arch = process.arch === "arm64" ? "arm64" : "x64";
  const heimdallPin = HEIMDALL[arch];
  const heimdall = path.join(BIN, "heimdall");
  if (!existsSync(heimdall) || sha256(heimdall) !== heimdallPin.sha256) {
    await download(heimdallPin.url, heimdall, heimdallPin.sha256);
  }

  const libDir = path.join(ANALYSIS, "lib");
  mkdirSync(libDir, { recursive: true });
  const linked = spawnSync("ldd", [heimdall], { encoding: "utf8" });
  const linkedText = `${linked.stdout || ""}\n${linked.stderr || ""}`;
  for (const name of ["libssl.so.3", "libcrypto.so.3"]) {
    const fromLdd = linkedText.match(new RegExp(`${name.replace(".", "\\.")} => (\\S+)`));
    const candidates = [
      fromLdd?.[1],
      `/lib64/${name}`,
      `/usr/lib64/${name}`,
      `/lib/${name}`,
      `/usr/lib/${name}`,
      `/lib/x86_64-linux-gnu/${name}`,
      `/usr/lib/x86_64-linux-gnu/${name}`,
      `/lib/aarch64-linux-gnu/${name}`,
      `/usr/lib/aarch64-linux-gnu/${name}`,
    ].filter(Boolean);
    const source = candidates.find((candidate) => existsSync(candidate));
    if (!source) throw new Error(`missing ${name} for Heimdall`);
    writeFileSync(path.join(libDir, name), readFileSync(source));
  }
  const heimdallCheck = spawnSync(heimdall, ["--version"], {
    encoding: "utf8",
    env: { ...process.env, LD_LIBRARY_PATH: path.join(ANALYSIS, "lib") },
  });
  if (heimdallCheck.status !== 0) {
    throw new Error(`bundled heimdall failed: ${(heimdallCheck.stderr || heimdallCheck.stdout || "").trim().slice(0, 240)}`);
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
