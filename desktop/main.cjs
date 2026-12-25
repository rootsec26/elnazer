const path = require("node:path");
const crypto = require("node:crypto");
const { app, BrowserWindow, ipcMain, session, shell } = require("electron");

const PROTOCOL = "al-nazir";
const SESSION_PARTITION = "persist:al-nazir";
const SITE_URL = process.env.AL_NAZIR_SITE_URL || "https://elnazer.vercel.app";
const site = new URL(SITE_URL);
const siteOrigin = site.origin;
const startUrl = process.env.AL_NAZIR_START_URL || `${siteOrigin}/`;
const OFFLINE_FILE = path.join(__dirname, "offline.html");
const WINDOW_BOUNDS_KEY = "window-bounds";

let mainWindow = null;
let pendingDeepLink = null;
let authState = null;
let authVerifier = null;
let pendingExchange = null;

function isAllowedSite(url) {
  try {
    const parsed = new URL(url);
    return parsed.origin === siteOrigin;
  } catch {
    return false;
  }
}

function createAuthState() {
  const state = crypto.randomBytes(24).toString("base64url");
  const verifier = crypto.randomBytes(48).toString("base64url");
  const challenge = crypto
    .createHash("sha256")
    .update(verifier, "utf8")
    .digest("base64url");
  return { state, verifier, challenge };
}

const fs = require("node:fs");
const boundsFile = path.join(app.getPath("userData"), "window-bounds.json");

function getBounds() {
  try {
    const saved = JSON.parse(fs.readFileSync(boundsFile, "utf8"));
    if (
      saved &&
      Number.isInteger(saved.width) &&
      Number.isInteger(saved.height) &&
      saved.width >= 900 &&
      saved.height >= 600
    ) {
      return saved;
    }
  } catch {}
  return { width: 1440, height: 900 };
}

function saveBounds() {
  if (!mainWindow || mainWindow.isDestroyed() || mainWindow.isMinimized()) return;
  try {
    fs.writeFileSync(boundsFile, JSON.stringify(mainWindow.getBounds()));
  } catch {}
}

function ensureWindow() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
    return mainWindow;
  }

  const bounds = getBounds();
  mainWindow = new BrowserWindow({
    ...bounds,
    minWidth: 900,
    minHeight: 600,
    title: "منصة الناظر | Al-Nazir",
    backgroundColor: "#F5F8FF",
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      partition: SESSION_PARTITION,
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  mainWindow.once("ready-to-show", () => mainWindow.show());
  mainWindow.on("close", saveBounds);

  const ses = session.fromPartition(SESSION_PARTITION);
  ses.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
  ses.setPermissionCheckHandler(() => false);

  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (!isAllowedSite(url)) {
      event.preventDefault();
      shell.openExternal(url).catch(() => {});
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedSite(url)) {
      return { action: "allow" };
    }
    shell.openExternal(url).catch(() => {});
    return { action: "deny" };
  });

  mainWindow.webContents.on("did-fail-load", (_event, errorCode, _description, validatedURL) => {
    if (errorCode === -3) return;
    if (isAllowedSite(validatedURL)) {
      mainWindow.loadFile(OFFLINE_FILE).catch(() => {});
    }
  });

  mainWindow.loadURL(startUrl).catch(() => {
    mainWindow.loadFile(OFFLINE_FILE).catch(() => {});
  });

  return mainWindow;
}

function parseDeepLink(raw) {
  try {
    const url = new URL(raw);
    if (url.protocol !== `${PROTOCOL}:`) return null;
    return {
      code: url.searchParams.get("code") || "",
      state: url.searchParams.get("state") || "",
    };
  } catch {
    return null;
  }
}

async function exchangeCode(code) {
  // The reCAPTCHA proof (captcha_ok cookie) lives in THIS session partition —
  // the system browser that ran the OAuth callback can't see it. Forward it so
  // /api/auth/desktop/exchange can enforce the captcha gate for fresh sign-ups.
  let captchaCookie = "";
  try {
    const cookies = await session
      .fromPartition(SESSION_PARTITION)
      .cookies.get({ url: siteOrigin });
    const captcha = cookies.find((c) => c.name === "captcha_ok");
    if (captcha?.value) captchaCookie = captcha.value;
  } catch {}

  const response = await fetch(`${siteOrigin}/api/auth/desktop/exchange`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      code,
      code_verifier: authVerifier,
      captcha_cookie: captchaCookie,
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data?.ok || !data?.session) {
    const error = new Error(data?.error || "exchange_failed");
    error.status = response.status;
    throw error;
  }
  return data.session;
}

// The web app reads its Supabase session through document.cookie via
// @supabase/ssr createBrowserClient: storageKey "sb", value
// "base64-" + base64url(JSON.stringify(session)), chunked at 3180 chars
// into "sb", or "sb.0", "sb.1", ... when larger. Cookies MUST stay
// readable by document.cookie (httpOnly: false) or the client can't see
// the session at all.
const SB_COOKIE_KEY = "sb";
const SB_MAX_CHUNK = 3180;
const SB_COOKIE_MAX_AGE_S = 60 * 60 * 24 * 365; // matches cookieOptions.maxAge

function base64urlEncode(input) {
  return Buffer.from(input, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function sessionCookieChunks(sessionData) {
  const encoded = "base64-" + base64urlEncode(JSON.stringify(sessionData));
  // base64url output is URI-safe, so chunk boundaries need no escape handling.
  if (encoded.length <= SB_MAX_CHUNK) {
    return [{ name: SB_COOKIE_KEY, value: encoded }];
  }
  const chunks = [];
  for (let i = 0, off = 0; off < encoded.length; i += 1, off += SB_MAX_CHUNK) {
    chunks.push({ name: `${SB_COOKIE_KEY}.${i}`, value: encoded.slice(off, off + SB_MAX_CHUNK) });
  }
  return chunks;
}

async function installSessionCookies(sessionData) {
  const ses = session.fromPartition(SESSION_PARTITION);
  const secure = site.protocol === "https:";
  const expirationDate = Math.floor(Date.now() / 1000) + SB_COOKIE_MAX_AGE_S;

  // Drop any previous "sb" / "sb.N" cookies so stale chunks can't shadow
  // the fresh session (mirrors ssr's deleteChunks behaviour).
  const existing = await ses.cookies.get({ url: siteOrigin });
  await Promise.all(
    existing
      .filter((c) => c.name === SB_COOKIE_KEY || /^sb\.\d+$/.test(c.name))
      .map((c) => ses.cookies.remove(siteOrigin, c.name)),
  );

  for (const chunk of sessionCookieChunks(sessionData)) {
    await ses.cookies.set({
      url: siteOrigin,
      name: chunk.name,
      value: chunk.value,
      path: "/",
      httpOnly: false,
      secure,
      sameSite: "lax",
      expirationDate,
    });
  }
}

async function finishAuth(payload) {
  if (!payload || payload.state !== authState?.state || !payload.code) {
    throw new Error("invalid_state");
  }
  const sessionData = await exchangeCode(payload.code);
  await installSessionCookies(sessionData);
  authState = null;
  authVerifier = null;
  pendingDeepLink = null;
  pendingExchange = null;
  if (mainWindow && !mainWindow.isDestroyed()) {
    await mainWindow.loadURL(`${siteOrigin}/`);
  } else {
    ensureWindow();
  }
}

function beginDesktopAuth() {
  const next = createAuthState();
  authState = next;
  authVerifier = next.verifier;
  const authUrl = new URL(`${siteOrigin}/auth/desktop`);
  authUrl.searchParams.set("challenge", next.challenge);
  authUrl.searchParams.set("state", next.state);
  shell.openExternal(authUrl.toString()).catch(() => {});
}

async function handleDeepLink(raw) {
  const payload = parseDeepLink(raw);
  if (!payload) return;

  const win = ensureWindow();
  win.webContents.executeJavaScript(
    `document.body && document.body.insertAdjacentHTML('beforeend', '<div id="al-nazir-auth-status" style="position:fixed;inset:auto 16px 16px auto;z-index:99999;padding:10px 14px;border-radius:999px;background:#0b1f4b;color:#fff;font:700 13px Tahoma,Arial">جاري إكمال تسجيل الدخول...</div>')`,
  ).catch(() => {});

  try {
    await finishAuth(payload);
  } catch (error) {
    const message =
      error?.status === 401
        ? "انتهت صلاحية رابط الدخول أو تم استخدامه من قبل. ارجع للتطبيق وجرّب تسجيل الدخول مرة أخرى."
        : error?.message === "captcha_required"
          ? "مطلوب إكمال التحقق الأمني (Captcha) قبل إنشاء الحساب. ارجع لصفحة إنشاء حساب في التطبيق وحل التحقق ثم حاول مرة أخرى."
          : "تعذر إكمال تسجيل الدخول. تأكد من اتصالك بالإنترنت ثم أعد المحاولة من التطبيق.";
    pendingExchange = { error: message };
    win.webContents.executeJavaScript(
      `document.getElementById('al-nazir-auth-status')?.remove(); document.body && document.body.insertAdjacentHTML('beforeend', '<div style="position:fixed;inset:0;z-index:99999;display:grid;place-items:center;background:rgba(11,31,75,.72);color:#fff;font:800 18px Tahoma,Arial;padding:24px;text-align:center">${message}</div>')`,
    ).catch(() => {});
  }
}

ipcMain.handle("desktop:begin-auth", () => {
  beginDesktopAuth();
  return { ok: true };
});

ipcMain.handle("desktop:auth-status", () => ({
  pending: !!pendingExchange,
  error: pendingExchange?.error || null,
}));

ipcMain.handle("desktop:reload", async () => {
  if (!mainWindow || mainWindow.isDestroyed()) return { ok: false };
  try {
    await mainWindow.loadURL(startUrl);
    return { ok: true };
  } catch {
    await mainWindow.loadFile(OFFLINE_FILE).catch(() => {});
    return { ok: false };
  }
});

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", (_event, argv) => {
    const link = argv.find((arg) => arg.startsWith(`${PROTOCOL}://`));
    if (link) {
      pendingDeepLink = link;
      handleDeepLink(link);
    } else {
      ensureWindow();
    }
  });

  app.on("open-url", (event, url) => {
    event.preventDefault();
    pendingDeepLink = url;
    handleDeepLink(url);
  });

  app.whenReady().then(() => {
    if (process.defaultApp) {
      // Dev mode (`electron .`): register electron.exe + this app path so
      // al-nazir:// links still reach the dev build on Windows.
      app.setAsDefaultProtocolClient(PROTOCOL, process.execPath, [
        path.resolve(process.argv[1] || __dirname),
      ]);
    } else {
      app.setAsDefaultProtocolClient(PROTOCOL);
    }
    ensureWindow();
    const launchLink = process.argv.find((arg) => arg.startsWith(`${PROTOCOL}://`));
    if (launchLink) {
      pendingDeepLink = launchLink;
      handleDeepLink(launchLink);
    }
    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) ensureWindow();
    });
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });
}
