import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isVapidConfigured, sendMoodCheckPush } from "@/lib/reminders/push";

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

  const { data: settings, error } = await supabase
    .from("reminder_settings")
    .select("push_subscription")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (!settings?.push_subscription) {
    return NextResponse.json(
      { error: "Tap 'Enable iPhone Push' first so this device is registered." },
      { status: 400 },
    );
  }

  const result = await sendMoodCheckPush(settings.push_subscription, {
    isTest: true,
  });

  if (result.expired) {
    await supabase
      .from("reminder_settings")
      .update({
        push_subscription: null,
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", user.id);

    return NextResponse.json(
      {
        error: result.error,
        statusCode: result.statusCode ?? 410,
        body: result.body ?? null,
      },
      { status: 410 },
    );
  }

  if (!result.ok) {
    return NextResponse.json(
      {
        error: result.error ?? "Could not send test notification.",
        statusCode: result.statusCode ?? 500,
        body: result.body ?? null,
      },
      { status: 500 },
    );
  }

  return NextResponse.json({
    ok: true,
    message: "Test notification sent! Check your banner.",
  });
}
