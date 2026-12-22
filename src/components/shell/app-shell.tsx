"use client";

import { BlueprintScreen } from "@/features/blueprint/blueprint-screen";
import { MeScreen } from "@/features/me/me-screen";
import { TodayScreen } from "@/features/today/today-screen";
import { TrendsScreen } from "@/features/trends/trends-screen";
import { TABS, type Tab } from "@/lib/tabs";
import { Dock } from "./dock";
import { Sidebar } from "./sidebar";
import { TabProvider, useTab } from "./tab-context";

const SCREENS: Record<Tab, React.ComponentType> = {
  today: TodayScreen,
  blueprint: BlueprintScreen,
  trends: TrendsScreen,
  me: MeScreen,
};

function Screens() {
  const { tab } = useTab();
  return TABS.map((name) => {
    const Screen = SCREENS[name];
    return (
      <section key={name} data-tab={name} hidden={name !== tab}>
        <Screen />
      </section>
    );
  });
}

export function AppShell({ initialTab }: { initialTab: Tab }) {
  return (
    <TabProvider initialTab={initialTab}>
      <div className="lg:flex">
        <Sidebar />
        <main className="min-w-0 flex-1 pb-[calc(88px+env(safe-area-inset-bottom))] lg:pb-16">
          <Screens />
        </main>
      </div>
      <Dock />
    </TabProvider>
  );
}
