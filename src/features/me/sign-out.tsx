"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useSession } from "@/lib/data-provider";

export function SignOut() {
  const { signOut } = useSession();
  const [waiting, setWaiting] = useState(0);
  const [busy, setBusy] = useState(false);

  async function leave(force: boolean) {
    setBusy(true);
    const left = await signOut(force);
    setBusy(false);
    setWaiting(left.waiting);
  }

  return (
    <div>
      <Button variant="quiet" disabled={busy} onClick={() => leave(false)}>
        Sign out
      </Button>
      <Dialog open={waiting > 0} onClose={() => setWaiting(0)} title="Not everything has synced">
        <p>
          {waiting === 1
            ? "1 entry hasn't synced. Sign out and lose it?"
            : `${waiting} entries haven't synced. Sign out and lose them?`}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button onClick={() => setWaiting(0)}>Cancel</Button>
          <Button variant="quiet" onClick={() => leave(true)}>
            Sign out
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
