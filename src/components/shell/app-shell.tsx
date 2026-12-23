"use client";

import { CoachProvider } from "@/features/coach/coach-provider";
import { RepliesProvider } from "@/features/coach/replies";
import { GrowthScreen } from "@/features/growth/growth-screen";
import { MeScreen } from "@/features/me/me-screen";
import { TodayScreen } from "@/features/today/today-screen";
import { Welcome } from "@/features/sign-in/welcome";
import { HelpProvider } from "@/features/help/help-provider";
import { WriteProvider } from "@/features/write/write-provider";
import { DataProvider, useSession } from "@/lib/data-provider";
import { TABS, type Tab } from "@/lib/tabs";
import { Dock } from "./dock";
import { RegisterServiceWorker } from "./register-sw";
import { Sidebar } from "./sidebar";
import { TabProvider, useTab } from "./tab-context";

const SCREENS: Record<Tab, React.ComponentType> = {
  today: TodayScreen,
  growth: GrowthScreen,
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
    <DataProvider>
      <RegisterServiceWorker />
      <Frame initialTab={initialTab} />
    </DataProvider>
  );
}

function Frame({ initialTab }: { initialTab: Tab }) {
  const { status } = useSession();
  if (status === "signed_out" || status === "no_storage")
    return <Welcome canSave={status === "signed_out"} />;
  return (
    <TabProvider initialTab={initialTab}>
      <HelpProvider>
        <CoachProvider>
          <RepliesProvider>
            <WriteProvider>
              <div className="lg:flex">
                <Sidebar />
                <main className="min-w-0 flex-1 pb-[calc(124px+env(safe-area-inset-bottom))] lg:pb-16">
                  <Screens />
                </main>
              </div>
              <Dock />
            </WriteProvider>
          </RepliesProvider>
        </CoachProvider>
      </HelpProvider>
    </TabProvider>
  );
}
