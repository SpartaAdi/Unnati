"use client";

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { tabFromPath, type Tab } from "@/lib/tabs";

const TabContext = createContext<{ tab: Tab; go(tab: Tab): void } | null>(null);

/** Switching a tab changes state and the address. It never asks the network for anything. */
export function TabProvider({ initialTab, children }: { initialTab: Tab; children: React.ReactNode }) {
  const [tab, setTab] = useState(initialTab);
  const current = useRef(initialTab);
  const places = useRef<Partial<Record<Tab, number>>>({});

  const show = useCallback((next: Tab) => {
    if (next === current.current) return false;
    places.current[current.current] = window.scrollY;
    current.current = next;
    setTab(next);
    return true;
  }, []);

  const go = useCallback(
    (next: Tab) => {
      if (show(next)) window.history.pushState(null, "", `/${next}`);
      else window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [show],
  );

  useEffect(() => {
    window.history.scrollRestoration = "manual";
    const onBack = () => show(tabFromPath(window.location.pathname));
    window.addEventListener("popstate", onBack);
    return () => window.removeEventListener("popstate", onBack);
  }, [show]);

  useLayoutEffect(() => {
    window.scrollTo(0, places.current[tab] ?? 0);
  }, [tab]);

  return <TabContext value={{ tab, go }}>{children}</TabContext>;
}

export function useTab() {
  const value = useContext(TabContext);
  if (!value) throw new Error("useTab needs TabProvider");
  return value;
}
