import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const viteEntry = path.join(root, "node_modules", "vite", "bin", "vite.js");
const apiEntry = path.join(root, "scripts", "dev-api-server.mjs");
const API_PORT = 8787;

function isApiPortOpen() {
  return new Promise((resolve) => {
    const socket = net.connect({ host: "127.0.0.1", port: API_PORT });
    const done = (open) => {
      socket.destroy();
      resolve(open);
    };
    socket.once("connect", () => done(true));
    socket.once("error", () => done(false));
    socket.setTimeout(500, () => done(false));
  });
}

const children = [];
let shuttingDown = false;

function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (!child.killed) child.kill();
  }
  process.exitCode = code;
}

function start(name, args) {
  const child = spawn(process.execPath, args, {
    cwd: root,
    stdio: "inherit",
  });
  children.push(child);
  child.on("exit", (code, signal) => {
    if (shuttingDown) return;
    const exitCode = code ?? (signal ? 1 : 0);
    console.error(`[dev] ${name} exited${signal ? ` (${signal})` : ` with code ${code}`}`);
    shutdown(exitCode);
  });
  child.on("error", (error) => {
    if (shuttingDown) return;
    console.error(`[dev] failed to start ${name}:`, error);
    shutdown(1);
  });
  return child;
}

const apiAlreadyRunning = await isApiPortOpen();
if (!apiAlreadyRunning) {
  start("api", [apiEntry]);
} else {
  console.log(`[dev] API server already running on :${API_PORT}`);
}
start("vite", [viteEntry]);

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));
process.on("exit", () => {
  for (const child of children) {
    if (!child.killed) child.kill();
  }
});
