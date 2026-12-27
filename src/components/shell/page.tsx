import { TAB_LABELS, type Tab } from "@/lib/tabs";
import { Corner, UnderCover } from "./corner";

/** The frame shared by Growth and Me. */
export function Page({ tab, children }: { tab: Tab; children: React.ReactNode }) {
  return (
    <div className="relative mx-auto max-w-6xl px-6 pb-8 pt-[calc(env(safe-area-inset-top)+40px)] lg:px-14 lg:pt-12">
      <h1 className="text-[34px] font-semibold leading-tight lg:text-5xl">{TAB_LABELS[tab]}</h1>
      <Corner tab={tab} />
      <UnderCover className="mt-6">{children}</UnderCover>
    </div>
  );
}
