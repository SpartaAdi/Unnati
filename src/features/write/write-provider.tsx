"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { Todo } from "@/lib/coach/activities";
import type { Side } from "@/lib/coach/playbook";
import { useTab } from "@/components/shell/tab-context";
import { CleanDrafts } from "./clean-drafts";
import { WriteDialog } from "./write-dialog";

/** What the box opens on. */
export type Start =
  | { kind: "write" }
  /** A tap on Good or Tough outside the box: pick a feeling, or write after all. */
  | { kind: "feel"; side: Side }
  /** An entry that is already saved. */
  | { kind: "entry"; id: string }
  /** Something still open: choose what to do about it. */
  | { kind: "clear"; id: string }
  /** It is done: how did it go? */
  | { kind: "outcome"; id: string }
  /** Something to feel better, for one hard entry or for the day. */
  | { kind: "do"; todo: Todo; entry: string | null };

const WriteContext = createContext<{ open(start: Start): void } | null>(null);

const typing = (target: EventTarget | null) =>
  target instanceof HTMLElement && !!target.closest("input, textarea, select, [contenteditable], dialog");

export function WriteProvider({ children }: { children: React.ReactNode }) {
  const [start, setStart] = useState<Start | null>(null);
  const open = useCallback((next: Start) => setStart(next), []);
  const { go } = useTab();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "n" || event.repeat) return;
      if (event.metaKey || event.ctrlKey || event.altKey || typing(event.target)) return;
      if (document.querySelector("dialog[open]")) return;
      event.preventDefault();
      setStart({ kind: "write" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // The address a reminder opens. It becomes Today, so going back or reloading does not open the box again.
  useEffect(() => {
    if (window.location.pathname !== "/pulse") return;
    window.history.replaceState(null, "", "/today");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the page is static, so only the browser knows the address
    setStart({ kind: "write" });
  }, []);

  // A tap on a reminder while the app is already open. If he is in the middle of something, that comes first.
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const onMessage = ({ data, ports }: MessageEvent<{ open?: string } | null>) => {
      if (data?.open !== "/pulse" && data?.open !== "/today") return;
      ports[0]?.postMessage("here"); // without an answer, the worker loads the page
      if (document.querySelector("dialog[open]")) return;
      go("today");
      if (data.open === "/pulse") setStart({ kind: "write" });
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, [go]);

  const value = useMemo(() => ({ open }), [open]);
  return (
    <WriteContext value={value}>
      {children}
      <WriteDialog start={start} onClose={() => setStart(null)} />
      {/* After the dialog, so that it has closed by the time this looks. */}
      <CleanDrafts writing={!!start} />
    </WriteContext>
  );
}

export function useWrite() {
  const value = useContext(WriteContext);
  if (!value) throw new Error("useWrite needs WriteProvider");
  return value;
}
