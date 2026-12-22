"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

export function DevKit() {
  const [open, setOpen] = useState(false);
  return (
    <main className="mx-auto max-w-xl p-6">
      <Button onClick={() => setOpen(true)}>Open dialog</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Sample dialog">
        <p>Hello</p>
      </Dialog>
    </main>
  );
}
