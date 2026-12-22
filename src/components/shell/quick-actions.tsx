"use client";

import { createContext, useContext, useMemo, useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { GoodThingForm } from "@/features/good-thing/good-thing-form";

export interface QuickAction {
  id: string;
  label: string;
  open(): void;
}

const ACTIONS: { id: string; label: string; Form: React.ComponentType<{ onDone(): void }> }[] = [
  { id: "good", label: "One good thing", Form: GoodThingForm },
];

const QuickActionsContext = createContext<QuickAction[]>([]);

export function QuickActionsProvider({ children }: { children: React.ReactNode }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const list = useMemo(() => ACTIONS.map(({ id, label }) => ({ id, label, open: () => setOpenId(id) })), []);
  const close = () => setOpenId(null);
  return (
    <QuickActionsContext value={list}>
      {children}
      {ACTIONS.map(({ id, label, Form }) => (
        <Dialog key={id} open={openId === id} onClose={close} title={label}>
          <Form onDone={close} />
        </Dialog>
      ))}
    </QuickActionsContext>
  );
}

/** The one list behind the dock's + and the sidebar button. */
export const useQuickActions = () => useContext(QuickActionsContext);
