import { Page } from "@/components/shell/page";
import { GeminiSection } from "@/features/coach/gemini-section";
import { TalkToSomeone } from "@/features/help/help-provider";
import { MyCopy } from "./my-copy";
import { MyProgress } from "./progress";
import { Reminders } from "./reminders";
import { SignOut } from "./sign-out";
import { ThemeChoice } from "./theme-choice";
import { TimeZone } from "./time-zone";

export function MeScreen() {
  return (
    <Page tab="me">
      <div className="flex flex-col items-start gap-10">
        <MyProgress />
        <Reminders />
        <ThemeChoice />
        <TimeZone />
        <GeminiSection />
        <MyCopy />
        <TalkToSomeone />
        <SignOut />
      </div>
    </Page>
  );
}
