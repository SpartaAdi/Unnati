import crypto from "crypto";
import { NextResponse } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import type { Database, PushSubscriptionJson } from "@/types/database";
import { evaluateDueReminder } from "@/lib/reminders/schedule";
import { isVapidConfigured, sendMoodCheckPush } from "@/lib/reminders/push";

function verifyCronSecret(request: Request): {
  ok: boolean;
  status?: number;
  error?: string;
} {
  const expected = process.env.CRON_SECRET;
  if (!expected) {
    return {
      ok: false,
      status: 503,
      error: "CRON_SECRET is not configured on the server.",
    };
  }

  const authHeader = request.headers.get("authorization") ?? "";
  const bearer = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const headerSecret = request.headers.get("x-cron-secret") ?? "";
  const provided = bearer || headerSecret;

  if (!provided) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }

  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }

  return { ok: true };
}

async function handleCron(request: Request) {
  const auth = verifyCronSecret(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json(
      {
        error:
          "SUPABASE_SERVICE_ROLE_KEY is required on the server for /api/cron/reminders.",
      },
      { status: 503 },
    );
  }

  if (!isVapidConfigured()) {
    return NextResponse.json(
      {
        error:
          "NEXT_PUBLIC_VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY are required.",
      },
      { status: 503 },
    );
  }

  const admin = createSupabaseAdmin<Database>(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const [{ data: rows, error }, { data: subRows, error: subError }] =
    await Promise.all([
      admin.from("reminder_settings").select("*").eq("enabled", true),
      admin
        .from("push_subscriptions")
        .select("id, user_id, endpoint, subscription, device_label"),
    ]);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (subError) {
    return NextResponse.json({ error: subError.message }, { status: 500 });
  }

  const subsByUser = new Map<
    string,
    Array<{
      id: string | null;
      device_label: string;
      subscription: PushSubscriptionJson;
    }>
  >();

  for (const sub of subRows ?? []) {
    const list = subsByUser.get(sub.user_id) ?? [];
    list.push({
      id: sub.id,
      device_label: sub.device_label,
      subscription: sub.subscription,
    });
    subsByUser.set(sub.user_id, list);
  }

  const now = new Date();
  let checked = 0;
  let sent = 0;
  let skippedLogged = 0;
  let cleanedExpired = 0;
  const errors: string[] = [];

  for (const row of rows ?? []) {
    checked += 1;

    const userTargets = subsByUser.get(row.user_id) ?? [];
    if (userTargets.length === 0 && row.push_subscription) {
      userTargets.push({
        id: null,
        device_label: "Legacy Device",
        subscription: row.push_subscription,
      });
    }
    if (userTargets.length === 0) continue;

    const due = evaluateDueReminder({
      now,
      enabled: row.enabled,
      timezone: row.timezone,
      slots: row.slots,
      nagMode: row.nag_mode,
      nagIntervalMins: row.nag_interval_mins,
      maxNags: row.max_nags,
      lastSentKey: row.last_sent_key,
    });

    if (!due) continue;

    // Stop nagging immediately if any Mood Check was logged since the slot started.
    const { data: recentPulse } = await admin
      .from("pulse_logs")
      .select("id")
      .eq("user_id", row.user_id)
      .gte("created_at", due.slotStartedAtIso)
      .limit(1);

    if (recentPulse && recentPulse.length > 0) {
      skippedLogged += 1;
      await admin
        .from("reminder_settings")
        .update({
          last_sent_key: due.sentKey,
          updated_at: now.toISOString(),
        })
        .eq("user_id", row.user_id);
      continue;
    }

    // Fan out to ALL connected devices (macOS + iPhone simultaneously).
    const outcomes = await Promise.all(
      userTargets.map(async (target) => {
        const result = await sendMoodCheckPush(target.subscription, {
          isNag: due.isNag,
          attempt: due.attempt,
          slot: due.slot,
        });

        if (result.ok) {
          sent += 1;
        } else if (result.expired) {
          cleanedExpired += 1;
          if (target.id) {
            await admin
              .from("push_subscriptions")
              .delete()
              .eq("id", target.id);
          } else {
            await admin
              .from("reminder_settings")
              .update({
                push_subscription: null,
                updated_at: now.toISOString(),
              })
              .eq("user_id", row.user_id);
          }
        } else if (result.error) {
          errors.push(
            JSON.stringify({
              user_id: row.user_id,
              device: target.device_label,
              error: result.error,
              statusCode: result.statusCode ?? null,
              body: result.body ?? null,
            }),
          );
        }

        return result;
      }),
    );

    if (outcomes.some((o) => o.ok)) {
      await admin
        .from("reminder_settings")
        .update({
          last_sent_key: due.sentKey,
          updated_at: now.toISOString(),
        })
        .eq("user_id", row.user_id);
    }
  }

  return NextResponse.json({
    ok: true,
    checked,
    sent,
    skippedLogged,
    cleanedExpired,
    errors,
  });
}

export async function GET(request: Request) {
  return handleCron(request);
}

export async function POST(request: Request) {
  return handleCron(request);
}
