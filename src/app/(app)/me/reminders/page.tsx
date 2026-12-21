"use client";

import { useAppData } from "@/components/app-data-provider";
import { PageTransition } from "@/components/page-transition";
import { RemindersManager } from "@/components/reminders-manager";
import {
  DEFAULT_REMINDER_SLOTS,
  DEFAULT_TIMEZONE,
} from "@/lib/reminders/schedule";
import type { ReminderSettings } from "@/types/database";

const VAPID_PUBLIC_KEY = (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "").trim();

export default function RemindersPage() {
  const { mode, userId, reminders, pushSubscriptions, loaded } = useAppData();

  const fallback: ReminderSettings = {
    user_id: userId ?? "preview-user",
    enabled: false,
    timezone: DEFAULT_TIMEZONE,
    slots: [...DEFAULT_REMINDER_SLOTS],
    nag_mode: false,
    nag_interval_mins: 10,
    max_nags: 1,
    push_subscription: null,
    last_sent_key: null,
    updated_at: new Date(0).toISOString(),
  };

  if (!loaded && !reminders) {
    return (
      <PageTransition>
        <div className="grid gap-4 pt-2 lg:grid-cols-2" aria-busy="true">
          <div className="bento-card h-44 animate-pulse" />
          <div className="bento-card h-56 animate-pulse" />
        </div>
      </PageTransition>
    );
  }

  return (
    <PageTransition>
      <RemindersManager
        key={`${reminders?.user_id ?? "init"}-${reminders?.updated_at ?? "0"}`}
        mode={mode}
        userId={userId}
        initialSettings={reminders ?? fallback}
        initialDevices={pushSubscriptions}
        vapidPublicKey={VAPID_PUBLIC_KEY}
      />
    </PageTransition>
  );
}
