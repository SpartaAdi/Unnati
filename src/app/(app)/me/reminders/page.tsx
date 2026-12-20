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
  const { mode, userId, reminders, loaded } = useAppData();

  const fallback: ReminderSettings = {
    user_id: userId ?? "preview-user",
    enabled: false,
    timezone: DEFAULT_TIMEZONE,
    slots: [...DEFAULT_REMINDER_SLOTS],
    nag_mode: true,
    nag_interval_mins: 2,
    max_nags: 3,
    push_subscription: null,
    last_sent_key: null,
    updated_at: new Date(0).toISOString(),
  };

  if (!loaded && !reminders) {
    return (
      <PageTransition>
        <div className="space-y-3 pt-2" aria-busy="true">
          <div className="bento-card h-24 animate-pulse" />
          <div className="bento-card h-56 animate-pulse" />
        </div>
      </PageTransition>
    );
  }

  return (
    <PageTransition>
      <RemindersManager
        mode={mode}
        userId={userId}
        initialSettings={reminders ?? fallback}
        vapidPublicKey={VAPID_PUBLIC_KEY}
      />
    </PageTransition>
  );
}
