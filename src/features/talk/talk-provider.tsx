"use client";

import { createContext, useContext, useMemo, useState } from "react";
import { ProfileDialog } from "@/features/growth/profile-page";
import { Setup } from "@/features/growth/setup";
import { ReviewDialog } from "@/features/sunday/review-dialog";
import { useReview } from "@/features/sunday/use-review";
import { talkNow } from "@/lib/coach/talk";
import { useSettings, useStore } from "@/lib/data-provider";
import { type LocalDate, localDate } from "@/lib/day";
import { PastOrNow } from "./past-or-now";
import { TalkDialog } from "./talk-dialog";
import { TidyProfile } from "./tidy-profile";

interface Talking {
  /** Starts the first talk, or goes on where he stopped. */
  talk(): void;
  /** Opens his profile. `write`: with new lines from what he has told since. */
  profile(options?: { write?: boolean }): void;
  /** Looks back on the week that waits, or goes on where he stopped. */
  review(): void;
}
const TalkContext = createContext<Talking | null>(null);

/** One way, from Today and from Growth: the talk, then his profile, then his 30 days. And the review of every Sunday. */
export function TalkProvider({ children }: { children: React.ReactNode }) {
  const { all } = useStore();
  const { timeZone } = useSettings();
  const waiting = useReview()?.sunday ?? null;
  const [sunday, setSunday] = useState<LocalDate | null>(null);
  /** Which of the two talks hard words came up in. He goes on there. */
  const [last, setLast] = useState<"talk" | "review">("talk");
  const [open, setOpen] = useState<"talk" | "profile" | "write" | "plan" | null>(null);
  const value = useMemo(
    (): Talking => ({
      talk() {
        setLast("talk");
        setOpen("talk");
      },
      profile: ({ write } = {}) => setOpen(write ? "write" : "profile"),
      review() {
        setLast("review");
        setSunday(waiting);
      },
    }),
    [waiting],
  );
  const close = () => setOpen(null);
  const goOn = () => {
    if (last === "review") setSunday(waiting);
    else setOpen(talkNow(all("talk"), all("app_settings")[0]).over ? "write" : "talk");
  };
  return (
    <TalkContext value={value}>
      {children}
      {open === "talk" && <TalkDialog onClose={close} onDone={() => setOpen("write")} />}
      {(open === "profile" || open === "write") && <ProfileDialog write={open === "write"} onClose={close} onPlan={() => setOpen("plan")} />}
      {open === "plan" && <Setup today={localDate(new Date(), timeZone)} onDone={close} />}
      {sunday && <ReviewDialog key={sunday} sunday={sunday} onClose={() => setSunday(null)} />}
      <PastOrNow onSafe={goOn} />
      <TidyProfile />
    </TalkContext>
  );
}

export function useTalk(): Talking {
  const talk = useContext(TalkContext);
  if (!talk) throw new Error("useTalk needs TalkProvider");
  return talk;
}
