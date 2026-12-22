"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useSession, type Unsaved } from "@/lib/data-provider";

function question({ waiting, text }: Unsaved) {
  const entries = waiting === 1 ? "1 entry hasn't synced" : `${waiting} entries haven't synced`;
  if (!text) return `${entries}. Sign out and lose ${waiting === 1 ? "it" : "them"}?`;
  return waiting
    ? `${entries}, and you have unsaved text. Sign out and lose them?`
    : "You have unsaved text. Sign out and lose it?";
}

export function SignOut() {
  const { signOut } = useSession();
  const [unsaved, setUnsaved] = useState<Unsaved | null>(null);
  const [busy, setBusy] = useState(false);

  async function leave(force: boolean) {
    setBusy(true);
    try {
      const left = await signOut(force);
      setUnsaved(left.waiting || left.text ? left : null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <Button variant="quiet" disabled={busy} onClick={() => leave(false)}>
        Sign out
      </Button>
      <Dialog open={!!unsaved} onClose={() => setUnsaved(null)} title="Not everything is saved">
        <p>{unsaved && question(unsaved)}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button onClick={() => setUnsaved(null)}>Cancel</Button>
          <Button variant="quiet" onClick={() => leave(true)}>
            Sign out
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
