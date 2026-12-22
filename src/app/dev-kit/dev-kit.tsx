"use client";

import { useState, useSyncExternalStore } from "react";
import { Skyline } from "@/components/skyline";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { LongText } from "@/components/ui/long-text";
import type { Mark } from "@/lib/ridge";

const never = () => () => {};

export function DevKit() {
  const ready = useSyncExternalStore(never, () => true, () => false);
  const [open, setOpen] = useState(false);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [saved, setSaved] = useState<string[]>([]);

  async function save(text: string) {
    const mode = new URLSearchParams(window.location.search).get("save");
    if (mode === "fail") throw new Error("test");
    if (mode === "slow") await new Promise((r) => setTimeout(r, 500));
    setSaved((all) => [...all, text]);
  }

  if (!ready) return null;
  return (
    <main className="mx-auto max-w-xl">
      <Skyline days={[marks]} />
      <Button onClick={() => setMarks((m) => [...m, { minute: 600, side: "good" }])}>Add good</Button>
      <Button onClick={() => setMarks((m) => [...m, { minute: 840, side: "tough" }])}>Add tough</Button>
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
