import * as webPush from "web-push";
import type { PushSubscriptionJson } from "@/types/database";

const FALLBACK_VAPID_SUBJECT = "mailto:support@unnati.app";

export interface PushSendResult {
  ok: boolean;
  expired?: boolean;
  statusCode?: number;
  body?: string;
  error?: string;
}

export function getVapidPublicKey(): string {
  return (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "").trim();
}

export function getVapidPrivateKey(): string {
  return (process.env.VAPID_PRIVATE_KEY ?? "").trim();
}

export function getVapidSubject(): string {
  const raw = (process.env.VAPID_SUBJECT ?? "").trim();
  if (raw.startsWith("https://")) {
    return raw;
  }
  if (raw.startsWith("mailto:")) {
    const addr = raw.slice("mailto:".length).trim();
    // Apple APNs rejects localhost or malformed mailto addresses.
    if (addr.includes("@") && addr.split("@")[1]?.includes(".")) {
      return `mailto:${addr}`;
    }
  }
  return FALLBACK_VAPID_SUBJECT;
}

export function isVapidConfigured(): boolean {
  return Boolean(getVapidPublicKey() && getVapidPrivateKey());
}

let lastVapidSignature = "";

function ensureVapid() {
  const publicKey = getVapidPublicKey();
  const privateKey = getVapidPrivateKey();
  const subject = getVapidSubject();

  if (!publicKey || !privateKey) {
    throw new Error(
      "Missing VAPID keys. Add NEXT_PUBLIC_VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY to environment variables.",
    );
  }

  const signature = `${subject}|${publicKey}|${privateKey}`;
  if (lastVapidSignature !== signature) {
    webPush.setVapidDetails(subject, publicKey, privateKey);
    lastVapidSignature = signature;
  }
}

export async function sendMoodCheckPush(
  subscription: PushSubscriptionJson,
  options?: { isNag?: boolean; attempt?: number; isTest?: boolean; slot?: string },
): Promise<PushSendResult> {
  if (!isVapidConfigured()) {
    return {
      ok: false,
      statusCode: 503,
      error:
        "VAPID keys are not configured on the server (NEXT_PUBLIC_VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY).",
    };
  }

  try {
    ensureVapid();

    // Single consistent tag replaces any previous Mood Check banner instead of stacking.
    const payload = JSON.stringify({
      title: "Mood Check",
      body: options?.isTest
        ? "Notifications work! Tap straight to Mood Check."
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
    const pushErr = err as { statusCode?: number; body?: string; message?: string };
    const statusCode =
      typeof pushErr?.statusCode === "number" ? pushErr.statusCode : undefined;
    const body =
      typeof pushErr?.body === "string"
        ? pushErr.body
        : pushErr?.body
          ? JSON.stringify(pushErr.body)
          : undefined;

    if (statusCode === 404 || statusCode === 410) {
      return {
        ok: false,
        expired: true,
        statusCode,
        body,
        error: "Push subscription expired. Tap Enable iPhone Push again.",
      };
    }

    return {
      ok: false,
      statusCode,
      body,
      error:
        err instanceof Error ? err.message : "Failed to send push notification.",
    };
  }
}
