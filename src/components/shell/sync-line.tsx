"use client";

import { useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { SignInForm } from "@/features/sign-in/sign-in-form";
import { useSession } from "@/lib/data-provider";

/** Says nothing while everything is fine. */
export function SyncLine({ className = "" }: { className?: string }) {
  const { status, sync, needsSignIn } = useSession();
  const [asking, setAsking] = useState(false);
  const text =
    sync === "offline"
      ? "Offline. Entries are saved on this device."
      : sync === "error"
        ? "Some entries haven't synced yet. Trying again."
        : null;
  if (status !== "ready" || (!text && !needsSignIn)) return null;
  return (
    <div className={`text-[15px] text-muted ${className}`}>
      <div data-testid="sync-line" role="status">
        {needsSignIn ? (
          <button
            type="button"
            onClick={() => setAsking(true)}
            className="min-h-11 font-semibold text-ink underline underline-offset-4"
          >
            Sign in to sync
          </button>
        ) : (
          text
        )}
      </div>
      <Dialog open={asking} onClose={() => setAsking(false)} title="Sign in to sync">
        <SignInForm onDone={() => setAsking(false)} />
      </Dialog>
    </div>
  );
}
