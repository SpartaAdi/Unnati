export type DevicePlatform = "ios" | "mac" | "android" | "windows" | "other";

export function detectDevicePlatform(): DevicePlatform {
  if (typeof navigator === "undefined") return "other";
  const ua = navigator.userAgent || "";
  const platform =
    (navigator as { userAgentData?: { platform?: string } }).userAgentData
      ?.platform ||
    navigator.platform ||
    "";

  if (/iPhone|iPod/i.test(ua)) return "ios";
  if (/iPad/i.test(ua) || (/Mac/i.test(platform) && navigator.maxTouchPoints > 1)) {
    return "ios";
  }
  if (/Android/i.test(ua)) return "android";
  if (/Mac/i.test(platform) || /Macintosh|Mac OS X/i.test(ua)) return "mac";
  if (/Win/i.test(platform) || /Windows/i.test(ua)) return "windows";
  return "other";
}

export function detectDeviceLabel(): string {
  if (typeof navigator === "undefined") return "Device";
  const ua = navigator.userAgent || "";
  const platform = detectDevicePlatform();

  if (platform === "ios") {
    return /iPad/i.test(ua) ? "iPad" : "iPhone";
  }
  if (platform === "mac") return "Mac Desktop";
  if (platform === "android") return "Android Phone";
  if (platform === "windows") return "Windows PC";
  return "Browser Device";
}
