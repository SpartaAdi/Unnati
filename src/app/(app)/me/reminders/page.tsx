import { PageTransition } from "@/components/page-transition";
import { RemindersManager } from "@/components/reminders-manager";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import {
  DEFAULT_REMINDER_SLOTS,
  DEFAULT_TIMEZONE,
} from "@/lib/reminders/schedule";
import type { ReminderSettings } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function RemindersPage() {
  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

  const fallback: ReminderSettings = {
    user_id: "preview-user",
    enabled: false,
    timezone: DEFAULT_TIMEZONE,
    slots: [...DEFAULT_REMINDER_SLOTS],
    nag_mode: true,
    nag_interval_mins: 2,
    max_nags: 3,
    push_subscription: null,
    last_sent_key: null,
    updated_at: new Date().toISOString(),
  };

  if (!isSupabaseConfigured()) {
    return (
      <PageTransition>
        <RemindersManager
          mode="preview"
          userId={null}
          initialSettings={fallback}
          vapidPublicKey={vapidPublicKey}
        />
      </PageTransition>
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = supabase ? await supabase.auth.getUser() : { data: { user: null } };

  if (!supabase || !user) {
    return (
      <PageTransition>
        <RemindersManager
          mode="preview"
          userId={null}
          initialSettings={fallback}
          vapidPublicKey={vapidPublicKey}
        />
      </PageTransition>
    );
  }

  const { data: settings } = await supabase
    .from("reminder_settings")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  return (
    <PageTransition>
      <RemindersManager
        mode="live"
        userId={user.id}
        initialSettings={settings ?? { ...fallback, user_id: user.id }}
        vapidPublicKey={vapidPublicKey}
      />
    </PageTransition>
  );
}
