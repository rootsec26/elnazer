export interface DetailedFingerprint {
  // A. Core Environment
  os: string;
  browser: string;
  deviceType: string;
  userAgent: string;

  // B. Hardware Specifications
  cpuCores: number | null;
  deviceMemory: number | null;
  gpuRenderer: string;

  // C. Display & Interface
  screenResolution: string;
  availableResolution: string;
  devicePixelRatio: number;
  colorDepth: string;

  // D. Networking & Localization
  networkEffectiveType: string;
  language: string;
  timezone: string;
}

function detectOS(ua: string): string {
  const match = ua.match(/Windows NT (\d+\.\d+)/);
  if (match) {
    const v = parseFloat(match[1]);
    if (v >= 10) return "Windows 10/11";
    if (v >= 6.3) return "Windows 8.1";
    if (v >= 6.2) return "Windows 8";
    if (v >= 6.1) return "Windows 7";
    return `Windows ${match[1]}`;
  }
  const macMatch = ua.match(/Mac OS X (\d+)[._](\d+)/);
  if (macMatch) {
    if (/iPhone|iPad|iPod/i.test(ua)) return `iOS ${macMatch[1]}.${macMatch[2]}`;
    return `macOS ${macMatch[1]}.${macMatch[2]}`;
  }
  const androidMatch = ua.match(/Android (\d+\.\d+)/);
  if (androidMatch) return `Android ${androidMatch[1]}`;
  if (/Linux/i.test(ua)) return "Linux";
  if (/CrOS/i.test(ua)) return "ChromeOS";
  return "Unknown OS";
}

function detectBrowser(ua: string): string {
  const edgeMatch = ua.match(/Edg\/(\d+)/);
  if (edgeMatch) return `Edge ${edgeMatch[1]}`;
  const operaMatch = ua.match(/(OPR|Opera)\/(\d+)/);
  if (operaMatch) return `Opera ${operaMatch[2]}`;
  const chromeMatch = ua.match(/Chrome\/(\d+)/);
  if (chromeMatch) {
    if (/Edg/i.test(ua)) return `Edge ${chromeMatch[1]}`;
    if (/OPR|Opera/i.test(ua)) return `Opera ${chromeMatch[1]}`;
    return `Chrome ${chromeMatch[1]}`;
  }
  const firefoxMatch = ua.match(/Firefox\/(\d+)/);
  if (firefoxMatch) return `Firefox ${firefoxMatch[1]}`;
  const safariMatch = ua.match(/Version\/(\d+).*Safari/);
  if (safariMatch) return `Safari ${safariMatch[1]}`;
  return "Unknown Browser";
}

function detectDeviceType(ua: string): string {
  if (/iPhone|iPad|iPod/i.test(ua)) return "📱 Mobile";
  if (/Android/i.test(ua) && /Mobile/i.test(ua)) return "📱 Mobile";
  if (/Android/i.test(ua)) return "📟 Tablet";
  if (/Windows NT/i.test(ua) || /Mac OS X/i.test(ua) || /Linux/i.test(ua) || /CrOS/i.test(ua)) return "💻 Desktop";
  return "Unknown";
}

function extractGpu(): string {
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl") || (canvas.getContext("experimental-webgl") as WebGLRenderingContext | null);
    if (!gl) return "Not supported (no WebGL)";
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    if (!ext) return "Not available (WEBGL_debug_renderer_info blocked)";
    const renderer = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
    return typeof renderer === "string" ? renderer : "Unknown GPU";
  } catch {
    return "Error reading GPU";
  }
}

function extractNetworkType(): string {
  try {
    const conn = (navigator as any).connection;
    if (conn?.effectiveType) {
      const t = conn.effectiveType as string;
      if (t === "slow-2g" || t === "2g" || t === "3g" || t === "4g") return t;
      return t;
    }
    if (conn?.type) return conn.type as string;
  } catch {
    // navigator.connection not supported
  }
  return "ethernet/wifi (estimated)";
}

export function getDetailedFingerprint(): DetailedFingerprint {
  if (typeof navigator === "undefined") {
    return {
      os: "Unknown",
      browser: "Unknown",
      deviceType: "Unknown",
      userAgent: "Unknown",
      cpuCores: null,
      deviceMemory: null,
      gpuRenderer: "Unknown",
      screenResolution: "Unknown",
      availableResolution: "Unknown",
      devicePixelRatio: 0,
      colorDepth: "Unknown",
      networkEffectiveType: "Unknown",
      language: "Unknown",
      timezone: "Unknown",
    };
  }

  const ua = navigator.userAgent;

  return {
    os: detectOS(ua),
    browser: detectBrowser(ua),
    deviceType: detectDeviceType(ua),
    userAgent: ua,
    cpuCores: navigator.hardwareConcurrency ?? null,
    deviceMemory: (navigator as any).deviceMemory ?? null,
    gpuRenderer: extractGpu(),
    screenResolution: `${window.screen.width}x${window.screen.height}`,
    availableResolution: `${window.screen.availWidth}x${window.screen.availHeight}`,
    devicePixelRatio: window.devicePixelRatio || 0,
    colorDepth: `${window.screen.colorDepth}-bit`,
    networkEffectiveType: extractNetworkType(),
    language: navigator.language,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
}

// ─── Geo-IP (async — fetched in background, never blocks UI) ─────────────────

export interface GeoIpInfo {
  ipAddress: string;
  ipCity: string;
  ipRegion: string;
  ipIsp: string;
}

async function fetchSingleIpApi(url: string, signal: AbortSignal): Promise<GeoIpInfo | null> {
  const res = await fetch(url, { signal, cache: "no-cache" });
  if (!res.ok) return null;
  const data = await res.json();
  return {
    ipAddress: String(data.ip ?? data.query ?? ""),
    ipCity: String(data.city ?? data.city ?? ""),
    ipRegion: String(data.regionName ?? data.region ?? data.region_name ?? ""),
    ipIsp: String(data.org ?? data.isp ?? data.asn ?? data.as ?? ""),
  };
}

export async function fetchGeoIp(): Promise<GeoIpInfo | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    // Try ipapi.co first, then ip-api.com as fallback
    const result = await fetchSingleIpApi("https://ipapi.co/json/", controller.signal);
    if (result && result.ipAddress && result.ipAddress !== "undefined" && result.ipAddress !== "null") return result;
  } catch {
    // fall through to fallback
  }

  try {
    const result = await fetchSingleIpApi("https://ip-api.com/json/", controller.signal);
    if (result && result.ipAddress && result.ipAddress !== "undefined" && result.ipAddress !== "null") return result;
  } catch {
    // both failed — silent fallback
  } finally {
    clearTimeout(timer);
  }

  return null;
}

// ─── Device-DNA Hash (Iron Grip fingerprint) ──────────────────────────────────

function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash |= 0;
  }
  return "0x" + Math.abs(hash).toString(16).padStart(8, "0");
}

export function generateDeviceDNA(fp: DetailedFingerprint): string {
  const raw = [
    fp.gpuRenderer,
    String(fp.cpuCores ?? ""),
    String(fp.deviceMemory ?? ""),
    fp.screenResolution,
    String(fp.devicePixelRatio),
    fp.colorDepth,
  ].join("|");
  return simpleHash(raw);
}
