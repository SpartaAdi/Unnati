"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Bell,
  BellRing,
  Check,
  Clock,
  Laptop,
  Loader2,
  Plus,
  RotateCcw,
  Send,
  Smartphone,
  Trash2,
} from "lucide-react";
import { useOptionalAppData } from "@/components/app-data-provider";
import {
  detectDeviceLabel,
  detectDevicePlatform,
} from "@/lib/reminders/device";
import { createClient } from "@/lib/supabase/client";
import {
  DEFAULT_MAX_NAGS,
  DEFAULT_NAG_INTERVAL_MINS,
  DEFAULT_REMINDER_SLOTS,
  MAX_NAGS_OPTIONS,
  MAX_REMINDER_SLOTS,
  MIN_REMINDER_SLOTS,
  NAG_INTERVAL_OPTIONS,
  normalizeSlots,
  slotToMinutes,
  urlBase64ToUint8Array,
} from "@/lib/reminders/schedule";
import type {
  PushSubscriptionJson,
  PushSubscriptionRow,
  ReminderSettings,
} from "@/types/database";

interface RemindersManagerProps {
  mode: "live" | "preview";
  userId: string | null;
  initialSettings: ReminderSettings;
  initialDevices: PushSubscriptionRow[];
  vapidPublicKey: string;
}

const IPHONE_STEPS = [
  {
    title: "Add to Home Screen",
    detail: "Open Unnati in Safari → Share → Add to Home Screen.",
  },
  {
    title: "Allow Notifications",
    detail: "Open from Home Screen and tap Enable on This Device.",
  },
  {
    title: "Set Banner to Persistent",
    detail: "iPhone Settings → Notifications → Unnati → Banner Style → Persistent.",
  },
];

const MAC_STEPS = [
  {
    title: "Allow in Browser or Dock App",
    detail:
      "Click Enable on This Device and choose Allow when macOS asks for permission.",
  },
  {
    title: "Check macOS System Settings",
    detail:
      "System Settings → Notifications → Unnati (or your browser) → Allow Notifications.",
  },
];

const emptySubscribe = () => () => {};

function isDesktopLabel(label: string): boolean {
  return /mac|windows|desktop|pc|linux/i.test(label);
}

export function RemindersManager({
  mode,
  userId,
  initialSettings,
  initialDevices,
  vapidPublicKey,
}: RemindersManagerProps) {
  const router = useRouter();
  const appData = useOptionalAppData();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const detectedPlatform = mounted ? detectDevicePlatform() : "mac";
  const detectedLabel = mounted ? detectDeviceLabel() : "This Device";

  const [enabled, setEnabled] = useState(initialSettings.enabled);
  const [timezone, setTimezone] = useState(initialSettings.timezone);
  const [slots, setSlots] = useState<string[]>(() =>
    normalizeSlots(initialSettings.slots),
  );
  const [nagMode, setNagMode] = useState(Boolean(initialSettings.nag_mode));
  const [nagIntervalMins, setNagIntervalMins] = useState<number>(() => {
    const raw = initialSettings.nag_interval_mins;
    return NAG_INTERVAL_OPTIONS.includes(
      raw as (typeof NAG_INTERVAL_OPTIONS)[number],
    )
      ? raw
      : DEFAULT_NAG_INTERVAL_MINS;
  });
  const [maxNags, setMaxNags] = useState<number>(() => {
    const raw = initialSettings.max_nags;
    return MAX_NAGS_OPTIONS.includes(raw as (typeof MAX_NAGS_OPTIONS)[number])
      ? raw
      : DEFAULT_MAX_NAGS;
  });
  const [localDevices, setLocalDevices] = useState<PushSubscriptionRow[]>(initialDevices);
  const [localEndpoint, setLocalEndpoint] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [guideTabOverride, setGuideTabOverride] = useState<"mac" | "ios" | null>(
    null,
  );
  const guideTab: "mac" | "ios" =
    guideTabOverride ?? (detectedPlatform === "ios" ? "ios" : "mac");
  const devices = appData ? appData.pushSubscriptions : localDevices;

  const [saving, setSaving] = useState(false);
  const [enablingPush, setEnablingPush] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window)
    ) {
      return;
    }
    let cancelled = false;
    void navigator.serviceWorker
      .getRegistration()
      .then((reg) => reg?.pushManager.getSubscription())
      .then((sub) => {
        if (!cancelled) setLocalEndpoint(sub?.endpoint ?? null);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const currentDeviceRegistered = Boolean(
    localEndpoint && devices.some((d) => d.endpoint === localEndpoint),
  );

  const persistPatch = async (
    patch: Partial<ReminderSettings>,
    toast?: string,
  ) => {
    setErrorMessage(null);
    setStatusMessage(null);
    appData?.patchReminders(patch);

    if (mode !== "live" || !userId) {
      setStatusMessage(toast ?? "Preview mode — sign in to save settings.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      if (!supabase) return;

      const { error } = await supabase.from("reminder_settings").upsert(
        {
          user_id: userId,
          enabled,
          timezone,
          slots,
          nag_mode: nagMode,
          nag_interval_mins: nagIntervalMins,
          max_nags: maxNags,
          ...patch,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" },
      );

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      if (toast) setStatusMessage(toast);
      if (!appData) router.refresh();
    } finally {
      setSaving(false);
    }
  };

  const handleToggleEnabled = () => {
    const next = !enabled;
    setEnabled(next);
    void persistPatch(
      { enabled: next },
      next ? "Reminders turned ON." : "Reminders paused.",
    );
  };

  const handleToggleNag = () => {
    const next = !nagMode;
    setNagMode(next);
    void persistPatch(
      {
        nag_mode: next,
        nag_interval_mins: nagIntervalMins,
        max_nags: maxNags,
      },
      next
        ? `Follow-up ping ON (every ${nagIntervalMins}m, up to ${maxNags}×).`
        : "Single-ping reminders ON.",
    );
  };

  const handleSelectInterval = (mins: number) => {
    setNagIntervalMins(mins);
    void persistPatch(
      { nag_interval_mins: mins },
      `Repeat interval set to ${mins} min.`,
    );
  };

  const handleSelectMaxNags = (count: number) => {
    setMaxNags(count);
    void persistPatch({ max_nags: count }, `Max repeats set to ${count}.`);
  };

  const handleSlotChange = (index: number, nextValue: string) => {
    if (!nextValue) return;
    if (slots.some((item, i) => i !== index && item === nextValue)) {
      setErrorMessage(
        `Slot ${nextValue} already exists — pick a different time.`,
      );
      return;
    }
    const updated = slots
      .map((item, i) => (i === index ? nextValue : item))
      .sort((a, b) => slotToMinutes(a) - slotToMinutes(b));
    setSlots(updated);
    void persistPatch({ slots: updated }, "Schedule saved.");
  };

  const handleAddSlot = () => {
    if (slots.length >= MAX_REMINDER_SLOTS) return;
    const candidates = ["07:30", "10:30", "13:30", "16:30", "19:30", "22:30"];
    const nextSlot =
      candidates.find((c) => !slots.includes(c)) ??
      (() => {
        for (let h = 6; h <= 23; h += 1) {
          const val = `${String(h).padStart(2, "0")}:00`;
          if (!slots.includes(val)) return val;
        }
        return "22:00";
      })();
    const updated = [...slots, nextSlot].sort(
      (a, b) => slotToMinutes(a) - slotToMinutes(b),
    );
    setSlots(updated);
    void persistPatch({ slots: updated }, `Added ${nextSlot}.`);
  };

  const handleRemoveSlot = (index: number) => {
    if (slots.length <= MIN_REMINDER_SLOTS) return;
    const updated = slots.filter((_, i) => i !== index);
    setSlots(updated);
    void persistPatch({ slots: updated }, "Slot removed.");
  };

  const handleResetSlots = () => {
    const defaults = [...DEFAULT_REMINDER_SLOTS];
    setSlots(defaults);
    void persistPatch({ slots: defaults }, "Reset to 3-hour default rhythm.");
  };

  const handleEnablePush = async () => {
    setErrorMessage(null);
    setStatusMessage(null);

    if (
      typeof window === "undefined" ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window) ||
      !("Notification" in window)
    ) {
      setErrorMessage(
        "Web Push isn't available in this browser view. On iPhone, add Unnati to your Home Screen from Safari first. On Mac, use Safari, Chrome, Edge, or Dock app.",
      );
      return;
    }

    if (!vapidPublicKey) {
      setErrorMessage("NEXT_PUBLIC_VAPID_PUBLIC_KEY is missing in env vars.");
      return;
    }

    setEnablingPush(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setErrorMessage(
          "Notification permission was denied. Enable it in System Settings → Notifications → Unnati / Browser.",
        );
        return;
      }

      const registration = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;

      const existingSub = await registration.pushManager.getSubscription();
      if (existingSub) {
        await existingSub.unsubscribe();
      }

      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey.trim()),
      });

      const subJson = subscription.toJSON() as unknown as PushSubscriptionJson;
      const endpoint = subJson.endpoint;
      const deviceLabel = detectDeviceLabel();
      const detectedTz =
        Intl.DateTimeFormat().resolvedOptions().timeZone || timezone;

      setTimezone(detectedTz);
      setLocalEndpoint(endpoint);
      setEnabled(true);

      if (mode !== "live" || !userId) {
        setStatusMessage(
          `${deviceLabel} registered in preview mode — sign in to persist.`,
        );
        return;
      }

      const supabase = createClient();
      if (!supabase) return;

      const { data: savedSub, error: subErr } = await supabase
        .from("push_subscriptions")
        .upsert(
          {
            user_id: userId,
            endpoint,
            subscription: subJson,
            device_label: deviceLabel,
          },
          { onConflict: "endpoint" },
        )
        .select("*")
        .single();

      if (subErr) {
        setErrorMessage(subErr.message);
        return;
      }

      if (savedSub) {
        setLocalDevices((prev) => [
          savedSub,
          ...prev.filter(
            (d) => d.id !== savedSub.id && d.endpoint !== savedSub.endpoint,
          ),
        ]);
        appData?.upsertPushSubscription(savedSub);
      }

      await persistPatch(
        { timezone: detectedTz, enabled: true },
        `${deviceLabel} enabled! All connected devices will ring together.`,
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Could not enable push notifications.",
      );
    } finally {
      setEnablingPush(false);
    }
  };

  const handleRemoveDevice = async (device: PushSubscriptionRow) => {
    if (removingId) return;
    setRemovingId(device.id);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      if (mode === "live" && userId) {
        const supabase = createClient();
        if (supabase) {
          const { error } = await supabase
            .from("push_subscriptions")
            .delete()
            .eq("id", device.id)
            .eq("user_id", userId);
          if (error) {
            setErrorMessage(error.message);
            return;
          }
        }
      }

      if (device.endpoint === localEndpoint && "serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        const sub = await reg?.pushManager.getSubscription();
        if (sub && sub.endpoint === device.endpoint) {
          await sub.unsubscribe().catch(() => undefined);
        }
        setLocalEndpoint(null);
      }

      setLocalDevices((prev) => prev.filter((d) => d.id !== device.id));
      appData?.removePushSubscription(device.id);
      setStatusMessage(`Removed ${device.device_label}.`);
    } finally {
      setRemovingId(null);
    }
  };

  const handleSendTest = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    setSendingTest(true);

    try {
      const response = await fetch("/api/reminders/test", { method: "POST" });
      const data = (await response.json()) as {
        error?: string;
        statusCode?: number;
        body?: string | null;
        message?: string;
      };
      if (!response.ok) {
        const detail = [
          data.error ?? "Test notification failed.",
          data.statusCode ? `(HTTP ${data.statusCode})` : "",
          data.body ? `— ${data.body}` : "",
        ]
          .filter(Boolean)
          .join(" ");
        setErrorMessage(detail);
        return;
      }
      setStatusMessage(data.message ?? "Test notification sent!");
    } catch {
      setErrorMessage("Network error sending test notification.");
    } finally {
      setSendingTest(false);
    }
  };

  const guideSteps = guideTab === "mac" ? MAC_STEPS : IPHONE_STEPS;

  return (
    <div className="space-y-4 pb-6 lg:space-y-6">
      <header className="mb-2 flex items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-3">
          <Link
            href="/me"
            aria-label="Back to Me"
            className="flex h-11 w-11 items-center justify-center rounded-2xl border border-border-subtle bg-surface text-ink transition active:scale-95"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
              Me · Settings
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-ink lg:text-[30px]">
              Reminders
            </h1>
          </div>
        </div>
        <span className="rounded-full bg-surface-muted px-3 py-1 text-[11px] font-semibold text-ink-muted">
          {saving ? "Saving..." : timezone}
        </span>
      </header>

      <div className="grid gap-4 lg:grid-cols-2 lg:items-start lg:gap-6">
        {/* Left column: Master Toggle + Connected Devices */}
        <div className="space-y-4 lg:space-y-6">
          <section className="bento-card space-y-4 p-5">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                    enabled
                      ? "bg-emerald-soft text-emerald"
                      : "bg-surface-muted text-ink-muted"
                  }`}
                >
                  <Bell className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-base font-semibold text-ink">
                    Mood Check Reminders
                  </p>
                  <p className="text-xs text-ink-secondary">
                    {enabled
                      ? `${slots.length} gentle pings daily`
                      : "Currently paused"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={enabled}
                aria-label="Toggle mood check reminders"
                onClick={handleToggleEnabled}
                className={`relative h-8 w-14 shrink-0 rounded-full p-1 transition ${
                  enabled ? "bg-emerald" : "bg-border-strong"
                }`}
              >
                <motion.span
                  layout
                  transition={{ type: "spring", stiffness: 500, damping: 32 }}
                  className={`block h-6 w-6 rounded-full bg-white shadow-xs ${
                    enabled ? "ml-auto" : "ml-0"
                  }`}
                />
              </button>
            </div>

            <div className="grid gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => void handleEnablePush()}
                disabled={enablingPush}
                className={`flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-semibold transition active:scale-[0.99] disabled:opacity-60 ${
                  currentDeviceRegistered
                    ? "border border-emerald/30 bg-emerald-soft text-emerald"
                    : "bg-ink text-canvas"
                }`}
              >
                {enablingPush ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Enabling on {detectedLabel}...
                  </>
                ) : currentDeviceRegistered ? (
                  <>
                    <Check className="h-4 w-4" />
                    {detectedLabel} Connected (Refresh)
                  </>
                ) : (
                  <>
                    <BellRing className="h-4 w-4" />
                    Enable on This Device ({detectedLabel})
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => void handleSendTest()}
                disabled={sendingTest || devices.length === 0}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-border-subtle bg-canvas px-4 text-xs font-semibold text-ink transition active:scale-[0.99] disabled:opacity-50"
              >
                {sendingTest ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Sending to {devices.length} device
                    {devices.length === 1 ? "" : "s"}...
                  </>
                ) : (
                  <>
                    <Send className="h-3.5 w-3.5 text-indigo" />
                    Send Test to All Devices ({devices.length})
                  </>
                )}
              </button>
            </div>

            {statusMessage && (
              <p className="flex items-center gap-2 rounded-2xl bg-emerald-soft px-3.5 py-2.5 text-xs font-semibold text-emerald">
                <Check className="h-4 w-4 shrink-0" />
                {statusMessage}
              </p>
            )}

            {errorMessage && (
              <p className="rounded-2xl bg-coral-soft px-3.5 py-2.5 text-xs font-medium text-coral">
                {errorMessage}
              </p>
            )}
          </section>

          {/* Connected Devices List */}
          <section className="bento-card p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-ink">
                Connected Devices
              </h2>
              <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-ink-muted">
                {devices.length} active
              </span>
            </div>

            {devices.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-border-strong bg-canvas px-4 py-4 text-center text-xs text-ink-muted">
                No devices connected yet. Tap &ldquo;Enable on This Device&rdquo;
                above on your Mac and iPhone so both receive reminders together.
              </p>
            ) : (
              <ul className="space-y-2">
                {devices.map((device) => {
                  const isThis = Boolean(
                    localEndpoint && device.endpoint === localEndpoint,
                  );
                  const desktop = isDesktopLabel(device.device_label);
                  return (
                    <li
                      key={device.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-canvas px-3.5 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-soft text-emerald">
                          {desktop ? (
                            <Laptop className="h-4 w-4" />
                          ) : (
                            <Smartphone className="h-4 w-4" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="truncate text-sm font-semibold text-ink">
                              {device.device_label}
                            </p>
                            <span className="rounded-full bg-emerald-soft px-2 py-0.5 text-[10px] font-semibold text-emerald">
                              Active
                            </span>
                            {isThis && (
                              <span className="rounded-full bg-indigo-soft px-2 py-0.5 text-[10px] font-semibold text-indigo">
                                This device
                              </span>
                            )}
                          </div>
                          <p className="truncate text-[11px] text-ink-muted">
                            Added{" "}
                            {new Intl.DateTimeFormat("en-US", {
                              month: "short",
                              day: "numeric",
                            }).format(new Date(device.created_at))}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={removingId === device.id}
                        onClick={() => void handleRemoveDevice(device)}
                        aria-label={`Remove ${device.device_label}`}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-ink-muted transition hover:text-coral disabled:opacity-40"
                      >
                        {removingId === device.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* OS-Aware Setup Guide */}
          <section className="bento-card p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-indigo">
                {guideTab === "mac" ? (
                  <Laptop className="h-4 w-4" />
                ) : (
                  <Smartphone className="h-4 w-4" />
                )}
                <h2 className="text-sm font-semibold text-ink">
                  {guideTab === "mac"
                    ? "macOS Notification Setup"
                    : "iPhone Notification Setup"}
                </h2>
              </div>

              <div className="flex rounded-full bg-surface-muted p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setGuideTabOverride("mac")}
                  className={`rounded-full px-2.5 py-1 transition ${
                    guideTab === "mac"
                      ? "bg-surface text-ink shadow-xs"
                      : "text-ink-muted"
                  }`}
                >
                  Mac
                </button>
                <button
                  type="button"
                  onClick={() => setGuideTabOverride("ios")}
                  className={`rounded-full px-2.5 py-1 transition ${
                    guideTab === "ios"
                      ? "bg-surface text-ink shadow-xs"
                      : "text-ink-muted"
                  }`}
                >
                  iPhone
                </button>
              </div>
            </div>

            <ol className="space-y-2.5">
              {guideSteps.map((step, index) => (
                <li
                  key={step.title}
                  className="flex items-start gap-3 rounded-2xl border border-border-subtle bg-canvas px-3.5 py-3"
                >
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-soft text-xs font-bold text-indigo">
                    {index + 1}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-ink">
                      {step.title}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-ink-secondary">
                      {step.detail}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* Right column: Daily Slots + Gentle Nag Mode */}
        <div className="space-y-4 lg:space-y-6">
          <section className="bento-card p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-indigo" />
                <h2 className="text-sm font-semibold text-ink">
                  Daily Slots ({slots.length}/{MAX_REMINDER_SLOTS})
                </h2>
              </div>
              <button
                type="button"
                onClick={handleResetSlots}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-full px-3 text-[11px] font-semibold text-ink-muted hover:text-ink"
              >
                <RotateCcw className="h-3 w-3" />
                Default 3h
              </button>
            </div>

            <p className="mb-3 text-xs text-ink-secondary">
              Keep between {MIN_REMINDER_SLOTS} and {MAX_REMINDER_SLOTS} calm
              check-in times each day.
            </p>

            <div className="space-y-2">
              {slots.map((slot, index) => (
                <div
                  key={index}
                  className="flex items-center gap-2.5 rounded-2xl border border-border-subtle bg-canvas px-3.5 py-2"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface text-xs font-bold text-ink-muted">
                    {index + 1}
                  </span>
                  <input
                    type="time"
                    value={slot}
                    aria-label={`Reminder slot ${index + 1}`}
                    onChange={(e) => handleSlotChange(index, e.target.value)}
                    className="min-h-[44px] flex-1 bg-transparent text-base font-semibold tabular-nums text-ink focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveSlot(index)}
                    disabled={slots.length <= MIN_REMINDER_SLOTS}
                    aria-label={`Remove slot ${slot}`}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink-muted transition hover:text-coral disabled:opacity-30"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={handleAddSlot}
              disabled={slots.length >= MAX_REMINDER_SLOTS}
              className="mt-3 flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-border-strong bg-canvas text-xs font-semibold text-ink transition active:scale-[0.99] disabled:opacity-40"
            >
              <Plus className="h-4 w-4" />
              Add Time Slot
            </button>
          </section>

          <section className="bento-card space-y-4 p-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-ink">
                    Gentle Nag Mode
                  </p>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      nagMode
                        ? "bg-amber-soft text-amber"
                        : "bg-surface-muted text-ink-muted"
                    }`}
                  >
                    {nagMode
                      ? `Every ${nagIntervalMins}m · ${maxNags}×`
                      : "Single ping"}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                  {nagMode
                    ? `Re-pings every ${nagIntervalMins} min (up to ${maxNags} ${maxNags === 1 ? "repeat" : "repeats"}) if no mood is logged during the slot. Stops instantly once you check in.`
                    : "Off by default for one calm notification per slot."}
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={nagMode}
                aria-label="Toggle Gentle Nag Mode"
                onClick={handleToggleNag}
                className={`relative h-8 w-14 shrink-0 rounded-full p-1 transition ${
                  nagMode ? "bg-amber" : "bg-border-strong"
                }`}
              >
                <motion.span
                  layout
                  transition={{ type: "spring", stiffness: 500, damping: 32 }}
                  className={`block h-6 w-6 rounded-full bg-white shadow-xs ${
                    nagMode ? "ml-auto" : "ml-0"
                  }`}
                />
              </button>
            </div>

            {nagMode && (
              <div className="space-y-3 border-t border-border-subtle pt-4">
                <div>
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    Repeat interval
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {NAG_INTERVAL_OPTIONS.map((mins) => {
                      const selected = nagIntervalMins === mins;
                      return (
                        <button
                          key={mins}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => handleSelectInterval(mins)}
                          className={`min-h-[44px] rounded-2xl border text-xs font-semibold transition active:scale-95 ${
                            selected
                              ? "border-ink bg-ink text-canvas"
                              : "border-border-subtle bg-canvas text-ink-secondary hover:text-ink"
                          }`}
                        >
                          {mins} min
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    Max repeats
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {MAX_NAGS_OPTIONS.map((count) => {
                      const selected = maxNags === count;
                      return (
                        <button
                          key={count}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => handleSelectMaxNags(count)}
                          className={`min-h-[44px] rounded-2xl border text-xs font-semibold transition active:scale-95 ${
                            selected
                              ? "border-ink bg-ink text-canvas"
                              : "border-border-subtle bg-canvas text-ink-secondary hover:text-ink"
                          }`}
                        >
                          {count} {count === 1 ? "repeat" : "repeats"}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
