"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Unlock } from "lucide-react";
import { useOptionalAppData } from "@/components/app-data-provider";
import { createClient } from "@/lib/supabase/client";

interface UnlockAllToggleProps {
  profileId: string;
  mode: "live" | "preview";
  initialValue: boolean;
}

export function UnlockAllToggle({
  profileId,
  mode,
  initialValue,
}: UnlockAllToggleProps) {
  const router = useRouter();
  const appData = useOptionalAppData();
  const [enabled, setEnabled] = useState(initialValue);
  const [saving, setSaving] = useState(false);

  const handleToggle = async () => {
    const next = !enabled;
    setEnabled(next);
    appData?.patchProfile({ unlock_all_override: next });
    if (mode !== "live") return;

    setSaving(true);
    try {
      const supabase = createClient();
      if (!supabase) return;
      await supabase
        .from("user_profiles")
        .update({ unlock_all_override: next })
        .eq("id", profileId);
      if (!appData) router.refresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl border border-border-subtle bg-canvas p-4">
      <div className="flex items-start gap-2.5">
        <Unlock className="mt-0.5 h-4 w-4 shrink-0 text-amber" />
        <div>
          <p className="text-sm font-semibold text-ink">Unlock All Features</p>
          <p className="mt-0.5 text-xs text-ink-secondary">
            {saving
              ? "Updating..."
              : enabled
                ? "All Level 2 & 3 tools are open right now."
                : "Skip active-day wait whenever you want."}
          </p>
        </div>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-label="Unlock All Features"
        onClick={() => void handleToggle()}
        className={`relative h-8 w-14 shrink-0 rounded-full p-1 transition ${
          enabled ? "bg-amber" : "bg-border-strong"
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
  );
}
