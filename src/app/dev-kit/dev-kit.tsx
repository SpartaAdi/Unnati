"use client";

import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { LongText } from "@/components/ui/long-text";

const never = () => () => {};

export function DevKit() {
  const ready = useSyncExternalStore(never, () => true, () => false);
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState<string[]>([]);

  async function save(text: string) {
    const mode = new URLSearchParams(window.location.search).get("save");
    if (mode === "fail") throw new Error("test");
    if (mode === "slow") await new Promise((r) => setTimeout(r, 500));
    setSaved((all) => [...all, text]);
  }

  if (!ready) return null;
  return (
    <main className="mx-auto max-w-xl p-6">
      <Button onClick={() => setOpen(true)}>Open dialog</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Sample dialog">
        <p>Hello</p>
      </Dialog>
      <LongText draftKey="kit" label="What happened?" onSubmit={save} submitLabel="Save it" />
      <ul data-testid="saved">
        {saved.map((text, i) => (
          <li key={i}>{text}</li>
        ))}
      </ul>
    </main>
  );
}
