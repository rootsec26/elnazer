import { cpSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const desktopDir = path.join(root, "desktop");
const releaseDir = path.join(desktopDir, "release");
const targetDir = path.join(root, "public", "downloads");
const exeName = "al-nazir-setup.exe";
const exePath = path.join(releaseDir, exeName);

function run(command, args, cwd) {
  const result = spawnSync(command, args, {
    cwd,
    stdio: "inherit",
    shell: process.platform === "win32",
    env: process.env,
  });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

mkdirSync(targetDir, { recursive: true });

run("npm", ["install", "--no-audit", "--no-fund"], desktopDir);
run("npm", ["run", "dist"], desktopDir);

if (!existsSync(exePath)) {
  console.error(`Missing built installer: ${exePath}`);
  process.exit(1);
}

cpSync(exePath, path.join(targetDir, exeName), { overwrite: true });
console.log(`Copied ${exeName} to public/downloads/`);
