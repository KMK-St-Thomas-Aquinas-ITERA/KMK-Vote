import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const rootDir = process.cwd();
const outDir = path.join(rootDir, "out");

console.log("[voting:build:static] Running next build with BUILD_TARGET=static ...");
const isWindows = process.platform === "win32";
const result = spawnSync(
  isWindows ? "npx.cmd next build" : "npx",
  isWindows ? [] : ["next", "build"],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      BUILD_TARGET: "static",
    },
    shell: isWindows,
  },
);

if (result.status !== 0) {
  process.exit(result.status ?? 1);
}

const expectedFiles = [
  "index.html",
  "masuk/index.html",
  "tentang/index.html",
  "akses-ditolak/index.html",
  "auth/callback/index.html",
  "surat-suara/index.html",
  "selesai/index.html",
];

for (const rel of expectedFiles) {
  const full = path.join(outDir, rel);
  if (!fs.existsSync(full)) {
    throw new Error(`Expected static file missing: out/${rel}`);
  }
}

console.log("[voting:build:static] Verified all static routes in ./out:");
for (const rel of expectedFiles) {
  console.log(`  - out/${rel}`);
}
