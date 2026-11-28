// Local dev server for /api/* Vercel-style functions.
// `vercel dev` needs Windows symlink privileges; this shim serves the same
// handlers with plain Node so `npm run dev` works for local testing.
// Usage: node scripts/dev-api-server.mjs   (listens on :8787)

import http from "node:http";
import { readFileSync, mkdirSync } from "node:fs";
import { build } from "esbuild";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "node_modules", ".cache", "dev-api");

// Load .env.local (Vite only exposes VITE_* to the client; functions need all)
try {
  for (const line of readFileSync(path.join(root, ".env.local"), "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
  }
} catch {}

for (const key of ["VITE_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "RECAPTCHA_SECRET_KEY"]) {
  if (!process.env[key]) {
    console.warn(`[dev-api] missing ${key} — captcha/signup endpoints will fail`);
  }
}

const ROUTES = {
  "/api/recaptcha/verify": "api/recaptcha/verify.ts",
  "/api/captcha/check": "api/captcha/check.ts",
  "/api/signup": "api/signup.ts",
  "/api/auth/desktop/complete": "api/auth/desktop/complete.ts",
  "/api/auth/desktop/exchange": "api/auth/desktop/exchange.ts",
};

mkdirSync(outDir, { recursive: true });

const handlers = {};
for (const [route, file] of Object.entries(ROUTES)) {
  const outfile = path.join(outDir, file.replaceAll("/", "_") + ".mjs");
  await build({
    entryPoints: [path.join(root, file)],
    bundle: true,
    platform: "node",
    format: "esm",
    outfile,
    logLevel: "silent",
  });
  handlers[route] = (await import(pathToFileURL(outfile).href)).default;
}

function readBody(req) {
  return new Promise((resolve) => {
    let data = "";
    req.on("data", (c) => (data += c));
    req.on("end", () => {
      try {
        resolve(JSON.parse(data || "{}"));
      } catch {
        resolve({});
      }
    });
  });
}

// Minimal Vercel-style res adapter: status().json() / setHeader / end
function makeRes(res) {
  return {
    statusCode: 200,
    setHeader(k, v) {
      res.setHeader(k, v);
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(obj) {
      const body = JSON.stringify(obj);
      res.writeHead(this.statusCode, { "Content-Type": "application/json" });
      res.end(body);
    },
    end(body) {
      res.writeHead(this.statusCode);
      res.end(body);
    },
  };
}

http
  .createServer(async (req, res) => {
    const handler = handlers[req.url?.split("?")[0]];
    if (!handler) {
      res.writeHead(404).end("not found");
      return;
    }
    const body = await readBody(req);
    try {
      await handler({ method: req.method, headers: req.headers, body }, makeRes(res));
    } catch (err) {
      console.error("[api]", req.url, err);
      if (!res.headersSent) res.writeHead(500).end(JSON.stringify({ error: "internal" }));
    }
  })
  .listen(8787, () => console.log("[dev-api] listening on http://localhost:8787"));
