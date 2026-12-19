import * as webPush from "web-push";
import type { PushSubscriptionJson } from "@/types/database";

export interface PushSendResult {
  ok: boolean;
  expired?: boolean;
  error?: string;
}

export function isVapidConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY &&
      process.env.VAPID_PRIVATE_KEY,
  );
}

export function getVapidPublicKey(): string {
  return process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";
}

let vapidInitialized = false;

function ensureVapid() {
  if (vapidInitialized) return;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || "mailto:unnati@example.com";

  if (!publicKey || !privateKey) {
    throw new Error(
      "Missing VAPID keys. Add NEXT_PUBLIC_VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY to environment variables.",
    );
  }

  webPush.setVapidDetails(subject, publicKey, privateKey);
  vapidInitialized = true;
}

export async function sendMoodCheckPush(
  subscription: PushSubscriptionJson,
  options?: { isNag?: boolean; attempt?: number; isTest?: boolean },
): Promise<PushSendResult> {
  if (!isVapidConfigured()) {
    return {
      ok: false,
      error:
        "VAPID keys are not configured on the server (NEXT_PUBLIC_VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY).",
    };
  }

  try {
    ensureVapid();

    const payload = JSON.stringify({
      title: "Unnati · Mood Check",
      body: options?.isTest
        ? "Notifications work! 3-second check-in taps straight to Mood Check."
        : "3-second check-in: how are you feeling right now?",
      url: "/pulse",
      tag: options?.isTest ? "unnati-mood-test" : "unnati-mood-check",
      renotify: true,
    });

    await webPush.sendNotification(subscription, payload, {
      TTL: 120,
      urgency: "high",
    });

    return { ok: true };
  } catch (err) {
    const statusCode =
      typeof err === "object" && err !== null && "statusCode" in err
        ? Number((err as { statusCode?: number }).statusCode)
        : undefined;

    if (statusCode === 404 || statusCode === 410) {
      return {
        ok: false,
        expired: true,
        error: "Push subscription expired. Tap Enable iPhone Push again.",
      };
    }

    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to send push notification.",
    };
  }
}
