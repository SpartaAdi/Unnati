"use client";

import { useEffect } from "react";

async function clearBanners() {
  const registration = await navigator.serviceWorker.getRegistration();
  const banners = await registration?.getNotifications?.();
  banners?.forEach((banner) => banner.close());
}

export function RegisterServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch(() => {
      // The app works without it, only not offline.
    });
    // Once he is here, the banner has done its job.
    const clear = () => {
      if (document.visibilityState === "visible") void clearBanners();
    };
    clear();
    window.addEventListener("focus", clear);
    document.addEventListener("visibilitychange", clear);
    return () => {
      window.removeEventListener("focus", clear);
      document.removeEventListener("visibilitychange", clear);
    };
  }, []);
  return null;
}
