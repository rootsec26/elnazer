export interface DeviceInfo {
  os: string;
  browser: string;
  device_type: string;
}

export function detectDevice(): DeviceInfo {
  if (typeof navigator === "undefined") return { os: "Unknown", browser: "Unknown", device_type: "Unknown" };

  const ua = navigator.userAgent;
  return {
    os: detectOS(ua),
    browser: detectBrowser(ua),
    device_type: detectDeviceType(ua),
  };
}

function detectOS(ua: string): string {
  if (/Windows NT (\d+\.\d+)/i.test(ua)) return "Windows";
  if (/Mac OS X (\d+[._]\d+)/i.test(ua)) {
    if (/iPhone|iPad|iPod/i.test(ua)) return "iOS";
    return "macOS";
  }
  if (/Android (\d+\.\d+)/i.test(ua)) return "Android";
  if (/Linux/i.test(ua)) return "Linux";
  if (/CrOS/i.test(ua)) return "ChromeOS";
  return "Unknown OS";
}

function detectBrowser(ua: string): string {
  if (/Edg/i.test(ua)) return "Edge";
  if (/OPR|Opera/i.test(ua)) return "Opera";
  if (/Chrome/i.test(ua)) return "Chrome";
  if (/Firefox/i.test(ua)) return "Firefox";
  if (/Safari/i.test(ua)) return "Safari";
  return "Unknown Browser";
}

function detectDeviceType(ua: string): string {
  if (/iPhone|iPad|iPod/i.test(ua)) return "mobile";
  if (/Android/i.test(ua) && /Mobile/i.test(ua)) return "mobile";
  if (/Android/i.test(ua)) return "tablet";
  if (/Windows NT/i.test(ua) || /Mac OS X/i.test(ua) || /Linux/i.test(ua) || /CrOS/i.test(ua)) return "desktop";
  return "Unknown";
}
