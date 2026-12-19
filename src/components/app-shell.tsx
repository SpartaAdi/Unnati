import type { ReactNode } from "react";
import { BottomNav } from "@/components/bottom-nav";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-canvas">
      <main className="mx-auto w-full max-w-[440px] px-4 pb-32 safe-pt">
        {children}
      </main>
      <BottomNav />
    </div>
  );
}
