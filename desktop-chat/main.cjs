const path = require("node:path");
const fs = require("node:fs");
const { app, BrowserWindow, session, shell } = require("electron");

const SITE_URL = process.env.AL_NAZIR_SITE_URL || "https://elnazer.vercel.app";
const site = new URL(SITE_URL);
const siteOrigin = site.origin;
const CHAT_PREFIX = "/chat/";
const startUrl = `${siteOrigin}${CHAT_PREFIX}`;
const OFFLINE_FILE = path.join(__dirname, "offline.html");
const SESSION_PARTITION = "persist:al-nazir-chat";
const WINDOW_BOUNDS_KEY = "window-bounds";

let mainWindow = null;

const boundsFile = path.join(app.getPath("userData"), "window-bounds.json");

function getBounds() {
  try {
    const saved = JSON.parse(fs.readFileSync(boundsFile, "utf8"));
    if (
      saved &&
      Number.isInteger(saved.width) &&
      Number.isInteger(saved.height) &&
      saved.width >= 400 &&
      saved.height >= 560
    ) {
      return saved;
    }
  } catch {}
  return { width: 520, height: 860 };
}

function saveBounds() {
  if (!mainWindow || mainWindow.isDestroyed() || mainWindow.isMinimized()) return;
  try {
    fs.writeFileSync(boundsFile, JSON.stringify(mainWindow.getBounds()));
  } catch {}
}

// In-window navigation is allowed ONLY inside the chat scope on our origin,
// plus the OAuth round-trip domains (Google sign-in + Supabase callback host).
// Everything else opens in the system browser so the main platform never
// loads inside the chat window.
function isAllowedInWindow(rawUrl) {
  try {
    const url = new URL(rawUrl);
    if (url.origin === siteOrigin) {
      return (
        url.pathname === "/chat" ||
        url.pathname === CHAT_PREFIX ||
        url.pathname.startsWith(CHAT_PREFIX)
      );
    }
    const host = url.hostname;
    return (
      host === "accounts.google.com" ||
      host.endsWith(".google.com") ||
      host.endsWith(".supabase.co") ||
      host === "supabase.co"
    );
  } catch {
    return false;
  }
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
    minWidth: 400,
    minHeight: 560,
    title: "الناظر شات | Al-Nazir Chat",
    backgroundColor: "#0B1F4B",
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
    if (!isAllowedInWindow(url)) {
      event.preventDefault();
      shell.openExternal(url).catch(() => {});
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedInWindow(url)) {
      return { action: "allow" };
    }
    shell.openExternal(url).catch(() => {});
    return { action: "deny" };
  });

  mainWindow.webContents.on("did-fail-load", (_event, errorCode, _description, validatedURL) => {
    if (errorCode === -3) return;
    try {
      if (new URL(validatedURL).origin === siteOrigin) {
        mainWindow.loadFile(OFFLINE_FILE).catch(() => {});
      }
    } catch {}
  });

  mainWindow.loadURL(startUrl).catch(() => {
    mainWindow.loadFile(OFFLINE_FILE).catch(() => {});
  });

  return mainWindow;
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    ensureWindow();
  });

  app.whenReady().then(() => {
    ensureWindow();
    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) ensureWindow();
    });
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });
}
