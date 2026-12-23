"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useSession, useSettings, useStore } from "@/lib/data-provider";
import { localDate } from "@/lib/day";
import { asData, asText, type Saved } from "@/lib/export";
import { TABLES } from "@/lib/records";

/** A phone has a share sheet, a Mac a downloads folder. */
async function hand(file: File) {
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] }).catch((error: unknown) => {
      if (!(error instanceof DOMException && error.name === "AbortError")) throw error;
    });
    return;
  }
  const url = URL.createObjectURL(file);
  const link = Object.assign(document.createElement("a"), { href: url, download: file.name });
  link.click();
  // Safari reads the file after the click.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function MyCopy() {
  const { status } = useSession();
  const { timeZone } = useSettings();
  const { all } = useStore();
  const [failed, setFailed] = useState(false);
  const take = (kind: "md" | "json") => {
    setFailed(false);
    const now = new Date();
    const saved = Object.fromEntries(TABLES.map((table) => [table, all(table)])) as unknown as Saved;
    const text = kind === "md" ? asText(saved, timeZone, now) : asData(saved, now);
    const type = kind === "md" ? "text/markdown" : "application/json";
    hand(new File([text], `unnati-${localDate(now, timeZone)}.${kind}`, { type })).catch(() => setFailed(true));
  };
  return (
    <section aria-labelledby="my-copy" className="w-full max-w-xl">
      <h2 id="my-copy" className="text-xl font-semibold">
        My copy
      </h2>
      <p className="mt-1 text-[15px] text-muted">Everything you wrote, private entries too. The file is not locked, so keep it somewhere safe.</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <Button variant="quiet" disabled={status !== "ready"} onClick={() => take("md")}>
          To read
        </Button>
        <Button variant="quiet" disabled={status !== "ready"} onClick={() => take("json")}>
          All the data
        </Button>
      </div>
      {failed && (
        <p role="alert" className="mt-3">
          That didn&apos;t work. Please try again.
        </p>
      )}
    </section>
  );
}
