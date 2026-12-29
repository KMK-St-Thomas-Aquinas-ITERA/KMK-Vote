import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const rootDir = process.cwd();
const outDir = path.join(rootDir, "out");
const proxyFile = path.join(rootDir, "src", "proxy.ts");
const backupDir = path.join(rootDir, ".static-build-backup");
const proxyBackup = path.join(backupDir, "proxy.ts");

function moveIfExists(from, to) {
  if (!fs.existsSync(from)) return false;
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.renameSync(from, to);
  return true;
}

let movedProxy = false;

try {
  if (fs.existsSync(backupDir)) {
    throw new Error(`Backup directory already exists (${backupDir}). Resolve it first.`);
  }

  // Next.js static export does not support proxy.ts (middleware)
  movedProxy = moveIfExists(proxyFile, proxyBackup);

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
    process.exitCode = result.status ?? 1;
  } else {
    const expectedFiles = [
      "index.html",
      "masuk/index.html",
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
  }
} finally {
  if (movedProxy) {
    moveIfExists(proxyBackup, proxyFile);
  }
  if (fs.existsSync(backupDir) && fs.readdirSync(backupDir).length === 0) {
    fs.rmdirSync(backupDir);
  }
}
