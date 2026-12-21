import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isVapidConfigured, sendMoodCheckPush } from "@/lib/reminders/push";
import type { PushSubscriptionJson } from "@/types/database";

interface TargetDevice {
  id: string | null;
  device_label: string;
  subscription: PushSubscriptionJson;
}

export async function POST() {
  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 },
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isVapidConfigured()) {
    return NextResponse.json(
      {
        error:
          "VAPID keys are missing on the server. Add NEXT_PUBLIC_VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY to env vars.",
      },
      { status: 503 },
    );
  }

  const [{ data: devicesRows, error: devErr }, { data: legacySettings }] =
    await Promise.all([
      supabase
        .from("push_subscriptions")
        .select("id, device_label, subscription, endpoint")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("reminder_settings")
        .select("push_subscription")
        .eq("user_id", user.id)
        .maybeSingle(),
    ]);

  if (devErr) {
    return NextResponse.json({ error: devErr.message }, { status: 500 });
  }

  const targets: TargetDevice[] = (devicesRows ?? []).map((row) => ({
    id: row.id,
    device_label: row.device_label || "Device",
    subscription: row.subscription,
  }));

  if (targets.length === 0 && legacySettings?.push_subscription) {
    targets.push({
      id: null,
      device_label: "Device",
      subscription: legacySettings.push_subscription,
    });
  }

  if (targets.length === 0) {
    return NextResponse.json(
      {
        error:
          "Tap 'Enable on This Device' first so at least one device is registered.",
      },
      { status: 400 },
    );
  }

  const outcomes = await Promise.all(
    targets.map(async (target) => {
      const result = await sendMoodCheckPush(target.subscription, {
        isTest: true,
      });

      if (result.expired && target.id) {
        await supabase
          .from("push_subscriptions")
          .delete()
          .eq("id", target.id)
          .eq("user_id", user.id);
      } else if (result.expired && !target.id) {
        await supabase
          .from("reminder_settings")
          .update({
            push_subscription: null,
            updated_at: new Date().toISOString(),
          })
          .eq("user_id", user.id);
      }

      return { target, result };
    }),
  );

  const sentCount = outcomes.filter((o) => o.result.ok).length;
  const removedExpired = outcomes.filter((o) => o.result.expired).length;
  const failed = outcomes.filter((o) => !o.result.ok && !o.result.expired);

  if (sentCount === 0) {
    const firstErr = failed[0]?.result ?? outcomes[0]?.result;
    return NextResponse.json(
      {
        error:
          removedExpired === outcomes.length
            ? "All saved device subscriptions expired. Re-enable push on this device."
            : (firstErr?.error ?? "Could not send test notification."),
        statusCode: firstErr?.statusCode ?? (removedExpired > 0 ? 410 : 500),
        body: firstErr?.body ?? null,
        removedExpired,
      },
      { status: removedExpired === outcomes.length ? 410 : 500 },
    );
  }

  const deviceNames = outcomes
    .filter((o) => o.result.ok)
    .map((o) => o.target.device_label)
    .join(", ");

  return NextResponse.json({
    ok: true,
    sentCount,
    totalDevices: targets.length,
    removedExpired,
    message:
      sentCount === 1
        ? `Test sent to ${deviceNames}! Check your banner.`
        : `Test sent to ${sentCount} devices (${deviceNames})!`,
  });
}
